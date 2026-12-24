const router = require('express').Router();
const { getPool } = require('../db');
const { clean, isBloodGroup, isDate, isPhone, isEmail, isStrongPassword, clampInt } = require('../utils/validate');
const { auth } = require('../middleware/auth');
const { fail, hashChainLog, notify, notifyAdmins, addHistory, nextRequestCode } = require('../utils/helpers');

router.post('/', auth(['recipient']), async (req, res) => {
  try {
    const b = req.body || {};
    const donorId = parseInt(b.donor_id);
    if (!donorId) return res.status(400).json({ error: 'Donor is required' });
    const pool = getPool();
    const [d] = await pool.query('SELECT id, role, is_verified, is_active, is_available, name FROM users WHERE id=?', [donorId]);
    if (!d.length || d[0].role !== 'donor') return res.status(404).json({ error: 'Donor not found' });
    if (!d[0].is_verified || !d[0].is_active) return res.status(400).json({ error: 'Donor is not verified or not active' });
    if (!d[0].is_available) return res.status(400).json({ error: 'Donor is currently unavailable' });
    const [dup] = await pool.query("SELECT id FROM blood_requests WHERE recipient_id=? AND donor_id=? AND status IN ('pending','accepted','in_progress','fulfillment_pending') LIMIT 1", [req.user.id, donorId]);
    if (dup.length) return res.status(409).json({ error: 'You already have an active request with this donor' });
    const [me] = await pool.query('SELECT hospital,hospital_address,city,area,required_units,urgency,blood_group FROM users WHERE id=?', [req.user.id]);
    const m = me[0];
    const nn = v => (v === undefined || v === null || v === '' ? null : v);
    const blood_group = b.blood_group || m.blood_group;
    if (!blood_group) return res.status(400).json({ error: 'Blood group is required' });
    if (!isBloodGroup(blood_group)) return res.status(400).json({ error: 'Invalid blood group' });
    const units = clampInt(b.units, 1, 10, m.required_units || 1);
    const hospital = nn(clean(b.hospital, 150)) || m.hospital;
    const hospital_address = nn(clean(b.hospital_address, 200)) || m.hospital_address;
    const city = nn(clean(b.city, 60)) || m.city;
    const area = nn(clean(b.area, 80)) || m.area;
    const required_date = (isDate(b.required_date) ? b.required_date : null) || m.required_date;
    const urgency = b.urgency === 'critical' ? 'critical' : 'normal';
    const notes = nn(clean(b.notes, 500));
    const code = await nextRequestCode();
    const [r] = await pool.query(
      "INSERT INTO blood_requests (request_code, recipient_id, donor_id, blood_group, units, hospital, hospital_address, city, area, required_date, urgency, notes, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?, 'pending')",
      [code, req.user.id, donorId, blood_group, units, hospital, hospital_address, city, area, required_date, urgency, notes]
    );
    await addHistory(r.insertId, 'pending', req.user.id, 'Request submitted');
    await notify(donorId, 'REQUEST_NEW', 'New blood request',
      req.user.name + ' sent you a blood request (' + blood_group + ', ' + units + ' unit' + (units > 1 ? 's' : '') + ') — ' + (hospital || 'hospital n/a') + '.',
      'request', r.insertId);
    await notifyAdmins('REQUEST_NEW', 'New blood request',
      req.user.name + ' requested ' + blood_group + ' (' + units + ' units) from donor ' + d[0].name + ' — ' + code + '.',
      'request', r.insertId);
    await hashChainLog(req.user.id, 'REQUEST_CREATE', 'request', String(r.insertId), code);
    res.json({ id: r.insertId, request_code: code, message: 'Blood request sent to donor' });
  } catch (e) { fail(res, e); }
});

router.get('/mine', auth(['donor', 'recipient']), async (req, res) => {
  try {
    const pool = getPool();
    if (req.user.role === 'recipient') {
      const [rows] = await pool.query(
        "SELECT r.*, d.user_code AS donor_code, d.name AS donor_name, d.blood_group AS donor_blood, d.city AS donor_city, d.area AS donor_area, d.phone AS _donor_phone, d.email AS _donor_email, c.id AS conversation_id FROM blood_requests r JOIN users d ON d.id=r.donor_id LEFT JOIN conversations c ON c.request_id=r.id WHERE r.recipient_id=? ORDER BY r.created_at DESC",
        [req.user.id]
      );
      const visible = ['accepted', 'in_progress', 'fulfillment_pending', 'fulfilled'];
      res.json(rows.map(r => {
        const v = visible.includes(r.status);
        return {
          id: r.id, request_code: r.request_code, blood_group: r.blood_group, units: r.units,
          hospital: r.hospital, hospital_address: r.hospital_address, city: r.city, area: r.area,
          required_date: r.required_date, urgency: r.urgency, notes: r.notes,
          status: r.status, created_at: r.created_at, accepted_at: r.accepted_at,
          declined_at: r.declined_at, completed_at: r.completed_at,
          actual_donation_date: r.actual_donation_date, completed_units: r.completed_units,
          donor_confirmed: !!r.donor_confirmed, recipient_confirmed: !!r.recipient_confirmed,
          admin_confirmed: !!r.admin_confirmed, conversation_id: r.conversation_id,
          donor_id: r.donor_id, donor_code: r.donor_code, donor_name: r.donor_name,
          donor_blood: r.donor_blood, donor_city: r.donor_city, donor_area: r.donor_area,
          donor_phone: v ? r._donor_phone : null, donor_email: v ? r._donor_email : null
        };
      }));
    } else {
      const [rows] = await pool.query(
        "SELECT r.*, u.user_code AS recipient_code, u.name AS recipient_name, u.phone AS recipient_phone, u.email AS recipient_email, c.id AS conversation_id FROM blood_requests r JOIN users u ON u.id=r.recipient_id LEFT JOIN conversations c ON c.request_id=r.id WHERE r.donor_id=? ORDER BY r.created_at DESC",
        [req.user.id]
      );
      res.json(rows);
    }
  } catch (e) { fail(res, e); }
});

router.get('/:id', auth(), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Request not found' });
    const r = rows[0];
    const me = req.user;
    const isAdmin = me.role === 'admin';
    const isDonor = me.id === r.donor_id;
    const isRecipient = me.id === r.recipient_id;
    if (!isAdmin && !isDonor && !isRecipient) return res.status(403).json({ error: 'Forbidden' });

    const [ru] = await pool.query('SELECT id,user_code,name,phone,email,city,area FROM users WHERE id=?', [r.recipient_id]);
    const [du] = await pool.query('SELECT id,user_code,name,phone,email,blood_group,city,area FROM users WHERE id=?', [r.donor_id]);
    const recipientOut = { ...ru[0] };
    const donorOut = { ...du[0] };

    const visibleToRecipient = ['accepted', 'in_progress', 'fulfillment_pending', 'fulfilled'];

    // ===== FIXED visibility rules =====
    if (!isAdmin) {
      // Recipient:
      // - sees own contact (their data)
      // - sees donor contact ONLY after acceptance
      if (isRecipient && !visibleToRecipient.includes(r.status)) {
        donorOut.phone = null;
        donorOut.email = null;
      }
      // Donor:
      // - sees own contact (their data)
      // - sees recipient contact (recipient sent request directly to them)
      // So no nulling for donor
    }

    const [hist] = await pool.query('SELECT h.*, u.name AS changed_by_name FROM request_status_history h LEFT JOIN users u ON u.id=h.changed_by WHERE h.request_id=? ORDER BY h.id ASC', [id]);
    const [conv] = await pool.query('SELECT id FROM conversations WHERE request_id=?', [id]);
    res.json({ request: r, recipient: recipientOut, donor: donorOut, history: hist, conversation_id: conv.length ? conv[0].id : null });
  } catch (e) { fail(res, e); }
});

router.post('/:id/accept', auth(['donor']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    // Atomic: only update if currently pending
    const [result] = await pool.query(
      "UPDATE blood_requests SET status='accepted', accepted_at=NOW() WHERE id=? AND donor_id=? AND status='pending'",
      [id, req.user.id]
    );
    if (result.affectedRows === 0) {
      const [check] = await pool.query('SELECT status FROM blood_requests WHERE id=? AND donor_id=?', [id, req.user.id]);
      if (!check.length) return res.status(404).json({ error: 'Request not found' });
      return res.status(400).json({ error: 'Request is already ' + check[0].status });
    }
    const [rows] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    const r = rows[0];
    await addHistory(id, 'accepted', req.user.id, 'Donor accepted the request');
    let convId;
    const [c] = await pool.query('SELECT id FROM conversations WHERE request_id=?', [id]);
    if (c.length) convId = c[0].id;
    else {
      const [cr] = await pool.query('INSERT INTO conversations (request_id,donor_id,recipient_id) VALUES (?,?,?)', [id, r.donor_id, r.recipient_id]);
      convId = cr.insertId;
    }
    await notify(r.recipient_id, 'REQUEST_ACCEPTED', 'Request accepted',
      'Your blood request ' + r.request_code + ' was accepted. Contact details are now available.', 'request', id);
    await notifyAdmins('ADMIN_REQUEST_ACCEPTED', 'Request accepted',
      'Request ' + r.request_code + ' accepted by donor ' + req.user.name + '.', 'request', id);
    await hashChainLog(req.user.id, 'REQUEST_ACCEPT', 'request', String(id), r.request_code);
    res.json({ ok: true, status: 'accepted', conversation_id: convId });
  } catch (e) { fail(res, e); }
});

router.post('/:id/decline', auth(['donor']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [result] = await pool.query(
      "UPDATE blood_requests SET status='declined', declined_at=NOW() WHERE id=? AND donor_id=? AND status='pending'",
      [id, req.user.id]
    );
    if (result.affectedRows === 0) {
      const [check] = await pool.query('SELECT status FROM blood_requests WHERE id=? AND donor_id=?', [id, req.user.id]);
      if (!check.length) return res.status(404).json({ error: 'Request not found' });
      return res.status(400).json({ error: 'Request is already ' + check[0].status });
    }
    const [rows] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    const r = rows[0];
    await addHistory(id, 'declined', req.user.id, 'Donor declined the request');
    await notify(r.recipient_id, 'REQUEST_DECLINED', 'Request declined',
      'Your blood request ' + r.request_code + ' was declined. You can search for another donor.', 'request', id);
    await notifyAdmins('ADMIN_REQUEST_DECLINED', 'Request declined',
      'Request ' + r.request_code + ' declined by donor ' + req.user.name + '.', 'request', id);
    await hashChainLog(req.user.id, 'REQUEST_DECLINE', 'request', String(id), r.request_code);
    res.json({ ok: true, status: 'declined' });
  } catch (e) { fail(res, e); }
});

/* ========== FIXED: atomic progress (no duplicate history) ========== */
router.post('/:id/progress', auth(['donor']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [result] = await pool.query(
      "UPDATE blood_requests SET status='in_progress' WHERE id=? AND donor_id=? AND status='accepted'",
      [id, req.user.id]
    );
    if (result.affectedRows === 0) {
      const [check] = await pool.query('SELECT status FROM blood_requests WHERE id=? AND donor_id=?', [id, req.user.id]);
      if (!check.length) return res.status(404).json({ error: 'Request not found' });
      return res.status(400).json({ error: 'Request is already ' + check[0].status });
    }
    const [rows] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    const r = rows[0];
    await addHistory(id, 'in_progress', req.user.id, 'Donor is on the way / donation in progress');
    await notify(r.recipient_id, 'REQUEST_PROGRESS', 'Donation in progress',
      'Donor has started moving for request ' + r.request_code + '.', 'request', id);
    await hashChainLog(req.user.id, 'REQUEST_PROGRESS', 'request', String(id), r.request_code);
    res.json({ ok: true, status: 'in_progress' });
  } catch (e) { fail(res, e); }
});

router.post('/:id/confirm', auth(), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Request not found' });
    let r = rows[0];
    const me = req.user.id;
    if (me !== r.donor_id && me !== r.recipient_id) return res.status(403).json({ error: 'Not authorized' });
    if (!['accepted', 'in_progress', 'fulfillment_pending'].includes(r.status)) {
      return res.status(400).json({ error: 'Request is not in a confirmable state (' + r.status + ')' });
    }
    const isDonor = me === r.donor_id;
    if (isDonor ? r.donor_confirmed : r.recipient_confirmed) {
      return res.status(400).json({ error: 'You have already confirmed this donation' });
    }
    const actual = isDate(req.body.actual_date) ? req.body.actual_date : null;
    const units = req.body.units ? clampInt(req.body.units, 1, 10, null) : null;

    if (isDonor) {
      await pool.query(
        'UPDATE blood_requests SET donor_confirmed=1, donor_confirmed_at=NOW(), actual_donation_date=COALESCE(actual_donation_date, ?), completed_units=COALESCE(completed_units, ?) WHERE id=?',
        [actual, units || r.units, id]
      );
    } else {
      await pool.query(
        'UPDATE blood_requests SET recipient_confirmed=1, recipient_confirmed_at=NOW(), actual_donation_date=COALESCE(actual_donation_date, ?), completed_units=COALESCE(completed_units, ?) WHERE id=?',
        [actual, units || r.units, id]
      );
    }

    const [rr] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    r = rr[0];
    const other = isDonor ? r.recipient_id : r.donor_id;
    await notify(other, 'DONATION_CONFIRMED', 'Donation confirmed',
      (isDonor ? 'The donor' : 'The recipient') + ' confirmed the donation for ' + r.request_code + '.', 'request', id);

    let newStatus = r.status;
    if (r.donor_confirmed && r.recipient_confirmed && r.status !== 'fulfillment_pending') {
      newStatus = 'fulfillment_pending';
      await pool.query("UPDATE blood_requests SET status='fulfillment_pending' WHERE id=?", [id]);
      await addHistory(id, 'fulfillment_pending', me, 'Both parties confirmed — awaiting admin verification');
      await notifyAdmins('ADMIN_DONATION_PENDING', 'Donation awaiting confirmation',
        'Request ' + r.request_code + ' confirmed by both parties. Please review and mark fulfilled.', 'request', id);
    } else {
      await addHistory(id, r.status, me, (isDonor ? 'Donor' : 'Recipient') + ' confirmed the donation');
    }
    await hashChainLog(me, 'DONATION_CONFIRM', 'request', String(id), r.request_code);
    res.json({ ok: true, status: newStatus, donor_confirmed: !!r.donor_confirmed, recipient_confirmed: !!r.recipient_confirmed });
  } catch (e) { fail(res, e); }
});

module.exports = router;