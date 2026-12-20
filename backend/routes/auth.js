const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { clean, isBloodGroup, isDate, isPhone, isEmail, isStrongPassword, clampInt } = require('../utils/validate');
const { getPool } = require('../db');
const { auth } = require('../middleware/auth');
const { fail, nextUserCode, hashChainLog, notifyAdmins } = require('../utils/helpers');

// Brute-force protection: 10 failed logins / 15 min per IP; 10 registrations / hour per IP
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many login attempts. Please try again in 15 minutes.' } });
const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many registrations from this network. Try again later.' } });
// Used to keep response time the same whether or not the account exists (prevents user enumeration by timing)
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post('/register', registerLimiter, async (req, res) => {
  try {
    const b = req.body || {};
    const role = b.role === 'recipient' ? 'recipient' : 'donor';
    const name = clean(b.name, 100);
    const phone = clean(b.phone, 20);
    const email = clean(b.email, 120).toLowerCase() || null;
    const password = typeof b.password === 'string' ? b.password : '';
    const blood_group = b.blood_group || null;
    const city = clean(b.city, 60) || 'Lahore';
    const area = clean(b.area, 80) || null;

    if (!name || !phone || !password || !blood_group) return res.status(400).json({ error: 'Missing required fields' });
    if (!isBloodGroup(blood_group)) return res.status(400).json({ error: 'Invalid blood group' });
    if (!isPhone(phone)) return res.status(400).json({ error: 'Invalid phone number' });
    if (!isStrongPassword(password)) return res.status(400).json({ error: 'Password must be 8–72 characters and include a letter and a number' });
    if (email && !isEmail(email)) return res.status(400).json({ error: 'Invalid email' });

    const pool = getPool();
    const [ex] = await pool.query('SELECT id FROM users WHERE phone=? OR (email IS NOT NULL AND email=?)', [phone, email]);
    if (ex.length) return res.status(409).json({ error: 'An account with this phone or email already exists' });

    const hash = await bcrypt.hash(password, 10);
    const code = await nextUserCode(role);
    const nn = v => (v === undefined || v === '' ? null : v);

    const [r] = await pool.query(
      `INSERT INTO users (user_code, role, name, email, phone, password_hash, city, area, address, dob, gender, blood_group,
        hospital, hospital_address, required_units, required_date, urgency, notes, last_donation, is_verified, is_active, is_available)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [code, role, name, email, phone, hash, city, area, nn(clean(b.address, 200)), isDate(b.dob) ? b.dob : null, ['male', 'female', 'other'].includes(b.gender) ? b.gender : null, blood_group,
        role === 'recipient' ? nn(clean(b.hospital, 150)) : null, role === 'recipient' ? nn(clean(b.hospital_address, 200)) : null,
        role === 'recipient' && b.required_units ? clampInt(b.required_units, 1, 20, 1) : null, role === 'recipient' && isDate(b.required_date) ? b.required_date : null,
        role === 'recipient' ? (b.urgency === 'critical' ? 'critical' : 'normal') : null,
        role === 'recipient' ? nn(clean(b.notes, 500)) : null,
        role === 'donor' && isDate(b.last_donation) ? b.last_donation : null,
        role === 'donor' ? 0 : 1, 1, role === 'donor' ? 1 : 0]
    );

    await hashChainLog(r.insertId, role.toUpperCase() + '_REGISTER', 'user', String(r.insertId), code + ':' + phone);
    if (role === 'donor') {
      await notifyAdmins('DONOR_PENDING', 'New donor awaiting verification', name + ' (' + code + ') registered as a donor.', 'user', r.insertId);
    }

    res.json({
      id: r.insertId, user_code: code, role,
      message: role === 'donor' ? 'Registered. Awaiting admin verification.' : 'Registered successfully. You can now sign in.'
    });
  } catch (e) {
    if (e && e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'An account with this phone or email already exists' });
    fail(res, e);
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) return res.status(400).json({ error: 'Missing fields' });
    const idn = clean(identifier, 120);
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM users WHERE phone=? OR email=? LIMIT 1', [idn, idn.toLowerCase()]);
    if (!rows.length) { await bcrypt.compare(String(password).slice(0, 72), DUMMY_HASH); return res.status(401).json({ error: 'Invalid credentials' }); }
    const u = rows[0];
    if (!(await bcrypt.compare(String(password).slice(0, 72), u.password_hash))) return res.status(401).json({ error: 'Invalid credentials' });
    if (!u.is_active) return res.status(403).json({ error: 'Account deactivated. Contact admin.' });

    const token = jwt.sign(
      { id: u.id, role: u.role, name: u.name, code: u.user_code },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d', algorithm: 'HS256' }
    );
    await hashChainLog(u.id, 'USER_LOGIN', 'user', String(u.id), u.role);

    res.json({
      token,
      user: {
        id: u.id, user_code: u.user_code, role: u.role, name: u.name,
        email: u.email, phone: u.phone, blood_group: u.blood_group,
        city: u.city, area: u.area,
        is_verified: !!u.is_verified, is_available: !!u.is_available
      }
    });
  } catch (e) { fail(res, e); }
});

router.get('/me', auth(), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id,user_code,role,name,email,phone,phone2,city,area,address,dob,gender,blood_group,
      hospital,hospital_address,required_units,required_date,urgency,notes,last_donation,
      is_verified,is_active,is_available,created_at FROM users WHERE id=?`,
    [req.user.id]
  );
  res.json(rows[0]);
});

router.patch('/profile', auth(), async (req, res) => {
  try {
    const b = req.body || {};
    const pool = getPool();
    const fields = []; const vals = [];
    const set = (k, v) => { fields.push(k + '=?'); vals.push(v); };

    if (b.name !== undefined && clean(b.name, 100)) set('name', clean(b.name, 100));
    if (b.email !== undefined) {
      const em = clean(b.email, 120).toLowerCase() || null;
      if (em) {
        if (!isEmail(em)) return res.status(400).json({ error: 'Invalid email' });
        const [ex] = await pool.query('SELECT id FROM users WHERE email=? AND id<>?', [em, req.user.id]);
        if (ex.length) return res.status(409).json({ error: 'Email already in use' });
      }
      set('email', em);
    }
    if (b.phone !== undefined) {
      const ph = clean(b.phone, 20);
      if (ph) {
        if (!isPhone(ph)) return res.status(400).json({ error: 'Invalid phone number' });
        const [ex] = await pool.query('SELECT id FROM users WHERE phone=? AND id<>?', [ph, req.user.id]);
        if (ex.length) return res.status(409).json({ error: 'Phone already in use' });
        set('phone', ph);
      }
    }
    const TEXT = { city: 60, area: 80, address: 200, hospital: 150, hospital_address: 200, notes: 500 };
    Object.keys(TEXT).forEach(k => { if (b[k] !== undefined) set(k, clean(b[k], TEXT[k]) || null); });
    ['dob', 'last_donation'].forEach(k => {
      if (b[k] !== undefined) { if (b[k] === '') set(k, null); else if (isDate(b[k])) set(k, b[k]); }
    });
    if (b.blood_group !== undefined) {
      if (!isBloodGroup(b.blood_group)) return res.status(400).json({ error: 'Invalid blood group' });
      set('blood_group', b.blood_group);
    }
    if (b.gender !== undefined) set('gender', ['male', 'female', 'other'].includes(b.gender) ? b.gender : null);
    if (b.required_units !== undefined) set('required_units', b.required_units ? clampInt(b.required_units, 1, 20, 1) : null);
    if (b.required_date !== undefined) set('required_date', isDate(b.required_date) ? b.required_date : null);
    if (b.urgency !== undefined) set('urgency', b.urgency === 'critical' ? 'critical' : 'normal');

    if (!fields.length) return res.json({ ok: true });
    vals.push(req.user.id);
    await pool.query('UPDATE users SET ' + fields.join(',') + ' WHERE id=?', vals);
    await hashChainLog(req.user.id, 'PROFILE_UPDATE', 'user', String(req.user.id), 'updated');
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

module.exports = router;