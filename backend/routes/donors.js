const router = require('express').Router();
const { getPool } = require('../db');
const { auth } = require('../middleware/auth');
const { fail, hashChainLog, COMPAT, maskPhone } = require('../utils/helpers');

router.patch('/availability', auth(['donor']), async (req, res) => {
  const on = !!req.body.is_available;
  const pool = getPool();
  await pool.query('UPDATE users SET is_available=? WHERE id=?', [on ? 1 : 0, req.user.id]);
  await hashChainLog(req.user.id, 'AVAILABILITY', 'donor', String(req.user.id), on ? 'on' : 'off');
  res.json({ ok: true, is_available: on });
});

// Donor directory is for signed-in users only (names/areas are personal data)
router.get('/search', auth(), async (req, res) => {
  try {
    const viewer = { id: req.user.id, role: req.user.role };
    const blood_group = String(req.query.blood_group || ''), city = String(req.query.city || '').slice(0, 60), area = String(req.query.area || '').slice(0, 80), q = String(req.query.q || '').slice(0, 80);
    const { compatible, available } = req.query;
    let groups = null;
    if (blood_group) {
      groups = (compatible && compatible !== '0') ? (COMPAT[blood_group] || [blood_group]) : [blood_group];
    }
    let sql = "SELECT id, user_code, name, blood_group, city, area, is_available, is_verified, last_donation, phone FROM users WHERE role='donor' AND is_verified=1 AND is_active=1";
    const p = [];
    if (blood_group && !COMPAT[blood_group]) return res.status(400).json({ error: 'Invalid blood group' });
    if (groups && groups.length) {
      sql += ' AND blood_group IN (' + groups.map(() => '?').join(',') + ')';
      p.push(...groups);
    }
    if (city) { sql += ' AND city=?'; p.push(city); }
    if (area) { sql += ' AND area LIKE ?'; p.push('%' + area + '%'); }
    if (available === '1') sql += ' AND is_available=1';
    if (q) { sql += ' AND (name LIKE ? OR user_code LIKE ? OR area LIKE ?)'; p.push('%' + q + '%', '%' + q + '%', '%' + q + '%'); }
    sql += ' ORDER BY is_available DESC, id ASC LIMIT 300';

    const pool = getPool();
    const [rows] = await pool.query(sql, p);

    // Get accepted/fulfilled donor IDs for this recipient
    let acceptedDonorIds = new Set();
    if (viewer.id && viewer.role === 'recipient') {
      const [reqs] = await pool.query(
        "SELECT DISTINCT donor_id FROM blood_requests WHERE recipient_id=? AND status IN ('accepted','in_progress','fulfillment_pending','fulfilled')",
        [viewer.id]
      );
      acceptedDonorIds = new Set(reqs.map(r => r.donor_id));
    }

    const donors = rows.map(d => {
      const hasAccepted = acceptedDonorIds.has(d.id);
      return {
        id: d.id, donor_code: d.user_code, name: d.name, blood_group: d.blood_group,
        city: d.city, area: d.area, is_available: !!d.is_available,
        is_verified: !!d.is_verified, last_donation: d.last_donation,
        masked_phone: maskPhone(d.phone),
        phone: hasAccepted ? d.phone : null,
        has_accepted_request: hasAccepted
      };
    });
    res.json({ count: donors.length, donors });
  } catch (e) { fail(res, e); }
});

router.get('/:id', auth(), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid id' });
    const viewer = { id: req.user.id, role: req.user.role };
    const pool = getPool();

    const [rows] = await pool.query(
      "SELECT id, user_code, name, blood_group, city, area, is_available, is_verified, last_donation, phone, email FROM users WHERE id=? AND role='donor' AND is_verified=1",
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Donor not found' });
    const d = rows[0];

    let canSeeContact = false;
    if (viewer.id && viewer.role === 'recipient') {
      const [reqs] = await pool.query(
        "SELECT id FROM blood_requests WHERE recipient_id=? AND donor_id=? AND status IN ('accepted','in_progress','fulfillment_pending','fulfilled') LIMIT 1",
        [viewer.id, id]
      );
      canSeeContact = reqs.length > 0;
    }

    res.json({
      id: d.id, donor_code: d.user_code, name: d.name, blood_group: d.blood_group,
      city: d.city, area: d.area, is_available: !!d.is_available,
      is_verified: true, last_donation: d.last_donation,
      masked_phone: maskPhone(d.phone),
      phone: canSeeContact ? d.phone : null,
      email: canSeeContact ? d.email : null,
      can_see_contact: canSeeContact
    });
  } catch (e) { fail(res, e); }
});

module.exports = router;