const router = require('express').Router();
const crypto = require('crypto');
const { getPool } = require('../db');
const { auth } = require('../middleware/auth');
const { fail, hashChainLog, notify, addHistory } = require('../utils/helpers');

router.get('/stats', auth(['admin']), async (req, res) => {
  try {
    const pool = getPool();
    const q = async sql => { const [[r]] = await pool.query(sql); return r.c; };
    res.json({
      total_donors: await q("SELECT COUNT(*) c FROM users WHERE role='donor'"),
      total_recipients: await q("SELECT COUNT(*) c FROM users WHERE role='recipient'"),
      total_users: await q("SELECT COUNT(*) c FROM users WHERE role<>'admin'"),
      available_donors: await q("SELECT COUNT(*) c FROM users WHERE role='donor' AND is_available=1 AND is_verified=1 AND is_active=1"),
      verified_donors: await q("SELECT COUNT(*) c FROM users WHERE role='donor' AND is_verified=1"),
      pending_verifications: await q("SELECT COUNT(*) c FROM users WHERE role='donor' AND is_verified=0"),
      total_requests: await q("SELECT COUNT(*) c FROM blood_requests"),
      pending_requests: await q("SELECT COUNT(*) c FROM blood_requests WHERE status='pending'"),
      accepted_requests: await q("SELECT COUNT(*) c FROM blood_requests WHERE status IN ('accepted','in_progress','fulfillment_pending')"),
      declined_requests: await q("SELECT COUNT(*) c FROM blood_requests WHERE status='declined'"),
      cancelled_requests: await q("SELECT COUNT(*) c FROM blood_requests WHERE status IN ('cancelled','expired')"),
      fulfilled_requests: await q("SELECT COUNT(*) c FROM blood_requests WHERE status='fulfilled'"),
      successful_donations: await q("SELECT COUNT(*) c FROM blood_requests WHERE status='fulfilled'"),
      active_conversations: await q('SELECT COUNT(*) c FROM conversations')
    });
  } catch (e) { fail(res, e); }
});

router.get('/users', auth(['admin']), async (req, res) => {
  try {
    const role = req.query.role === 'recipient' ? 'recipient' : 'donor';
    const { q, verified, active } = req.query;
    let sql = 'SELECT id,user_code,name,email,phone,blood_group,city,area,is_verified,is_active,is_available,last_donation,created_at FROM users WHERE role=?';
    const p = [role];
    if (verified === '1') sql += ' AND is_verified=1'; else if (verified === '0') sql += ' AND is_verified=0';
    if (active === '1') sql += ' AND is_active=1'; else if (active === '0') sql += ' AND is_active=0';
    if (q) { sql += ' AND (name LIKE ? OR phone LIKE ? OR email LIKE ? OR user_code LIKE ?)'; p.push(...Array(4).fill('%' + q + '%')); }
    sql += ' ORDER BY id DESC LIMIT 500';
    const pool = getPool();
    const [rows] = await pool.query(sql, p);
    res.json({ count: rows.length, users: rows });
  } catch (e) { fail(res, e); }
});

router.get('/users/:id', auth(['admin']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [u] = await pool.query(
      'SELECT id,user_code,role,name,email,phone,phone2,city,area,address,dob,gender,blood_group,hospital,hospital_address,required_units,required_date,urgency,notes,last_donation,is_verified,is_active,is_available,created_at FROM users WHERE id=?',
      [id]
    );
    if (!u.length) return res.status(404).json({ error: 'User not found' });
    const [reqs] = await pool.query(
      'SELECT r.id, r.request_code, r.status, r.blood_group, r.units, r.created_at, d.name AS donor_name, d.user_code AS donor_code, rc.name AS recipient_name, rc.user_code AS recipient_code FROM blood_requests r JOIN users d ON d.id=r.donor_id JOIN users rc ON rc.id=r.recipient_id WHERE r.donor_id=? OR r.recipient_id=? ORDER BY r.created_at DESC LIMIT 50',
      [id, id]
    );
    res.json({ user: u[0], requests: reqs });
  } catch (e) { fail(res, e); }
});

router.patch('/users/:id', auth(['admin']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const b = req.body || {};
    if (id === req.user.id && b.is_active !== undefined && !b.is_active) return res.status(400).json({ error: 'You cannot deactivate your own admin account' });
    const pool = getPool();
    const sets = []; const p = [];
    if (b.is_active !== undefined) { sets.push('is_active=?'); p.push(b.is_active ? 1 : 0); }
    if (b.is_verified !== undefined) { sets.push('is_verified=?'); p.push(b.is_verified ? 1 : 0); }
    if (!sets.length) return res.json({ ok: true });
    p.push(id);
    await pool.query('UPDATE users SET ' + sets.join(',') + ' WHERE id=?', p);

    const [u] = await pool.query('SELECT id,role,name,user_code FROM users WHERE id=?', [id]);
    if (u.length) {
      if (b.is_verified !== undefined && u[0].role === 'donor') {
        await notify(id, 'VERIFICATION', b.is_verified ? 'Account verified' : 'Verification revoked',
          b.is_verified ? 'Your donor account has been verified. You now appear in donor search.' : 'Your donor verification was revoked.', 'user', id);
      }
      if (b.is_active !== undefined) {
        await notify(id, 'ACCOUNT_STATUS', b.is_active ? 'Account activated' : 'Account deactivated',
          b.is_active ? 'Your account has been activated.' : 'Your account has been deactivated. Contact admin.', 'user', id);
      }
    }
    await hashChainLog(req.user.id, 'ADMIN_USER_UPDATE', 'user', String(id), JSON.stringify({ is_active: b.is_active, is_verified: b.is_verified }));
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

router.get('/verifications', auth(['admin']), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query("SELECT id,user_code,name,email,phone,blood_group,city,area,created_at FROM users WHERE role='donor' AND is_verified=0 ORDER BY created_at DESC");
  res.json(rows);
});

router.post('/verify/:id', auth(['admin']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const action = req.body.action === 'approve' ? 'approve' : 'reject';
    const v = action === 'approve' ? 1 : 0;
    const pool = getPool();
    await pool.query("UPDATE users SET is_verified=? WHERE id=? AND role='donor'", [v, id]);
    await notify(id, 'VERIFICATION', action === 'approve' ? 'Donor account approved' : 'Donor account rejected',
      action === 'approve' ? 'Your account has been verified. You are now visible in donor search.' : 'Your verification was rejected. Contact admin for details.', 'user', id);
    await hashChainLog(req.user.id, 'ADMIN_' + action.toUpperCase(), 'user', String(id), action);
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

router.get('/requests', auth(['admin']), async (req, res) => {
  try {
    const { status, blood_group, from, to, q } = req.query;
    let sql = "SELECT r.id, r.request_code, r.blood_group, r.units, r.hospital, r.city, r.area, r.urgency, r.status, r.created_at, r.accepted_at, r.declined_at, r.completed_at, r.actual_donation_date, r.completed_units, r.donor_confirmed, r.recipient_confirmed, r.admin_confirmed, d.name AS donor_name, d.user_code AS donor_code, d.phone AS donor_phone, u.name AS recipient_name, u.user_code AS recipient_code, u.phone AS recipient_phone, (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE c.request_id=r.id) AS message_count FROM blood_requests r JOIN users d ON d.id=r.donor_id JOIN users u ON u.id=r.recipient_id WHERE 1=1";
    const p = [];
    if (status) { sql += ' AND r.status=?'; p.push(status); }
    if (blood_group) { sql += ' AND r.blood_group=?'; p.push(blood_group); }
    if (from) { sql += ' AND r.created_at>=?'; p.push(from + ' 00:00:00'); }
    if (to) { sql += ' AND r.created_at<=?'; p.push(to + ' 23:59:59'); }
    if (q) { sql += ' AND (r.request_code LIKE ? OR r.hospital LIKE ? OR u.name LIKE ? OR d.name LIKE ?)'; p.push(...Array(4).fill('%' + q + '%')); }
    sql += ' ORDER BY r.created_at DESC LIMIT 500';
    const pool = getPool();
    const [rows] = await pool.query(sql, p);
    res.json({ count: rows.length, requests: rows });
  } catch (e) { fail(res, e); }
});

router.get('/requests/:id', auth(['admin']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [r] = await pool.query(
      "SELECT r.*, d.name AS donor_name, d.user_code AS donor_code, d.phone AS donor_phone, d.email AS donor_email, d.blood_group AS donor_blood, d.city AS donor_city, d.area AS donor_area, u.name AS recipient_name, u.user_code AS recipient_code, u.phone AS recipient_phone, u.email AS recipient_email, u.city AS recipient_city, u.area AS recipient_area FROM blood_requests r JOIN users d ON d.id=r.donor_id JOIN users u ON u.id=r.recipient_id WHERE r.id=?",
      [id]
    );
    if (!r.length) return res.status(404).json({ error: 'Request not found' });
    const [hist] = await pool.query('SELECT h.*, u.name AS changed_by_name FROM request_status_history h LEFT JOIN users u ON u.id=h.changed_by WHERE h.request_id=? ORDER BY h.id ASC', [id]);
    const [conv] = await pool.query('SELECT id FROM conversations WHERE request_id=?', [id]);
    res.json({ request: r[0], history: hist, conversation_id: conv.length ? conv[0].id : null });
  } catch (e) { fail(res, e); }
});

router.patch('/requests/:id/status', auth(['admin']), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const status = req.body.status;
    const allowed = ['cancelled', 'expired', 'fulfilled', 'in_progress', 'accepted', 'declined', 'pending'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM blood_requests WHERE id=?', [id]);
    if (!rows.length) return res.status(404).json({ error: 'Request not found' });
    const r = rows[0];
    if (['fulfilled', 'cancelled', 'expired'].includes(r.status) && r.status !== status) return res.status(400).json({ error: 'This request is already ' + r.status + ' and can no longer be changed' });

    if (status === 'fulfilled') {
      await pool.query(
        "UPDATE blood_requests SET status='fulfilled', admin_confirmed=1, admin_confirmed_at=NOW(), completed_at=COALESCE(completed_at,NOW()), actual_donation_date=COALESCE(actual_donation_date,CURDATE()), completed_units=COALESCE(completed_units, units) WHERE id=?",
        [id]
      );
      await pool.query('UPDATE users SET last_donation=COALESCE((SELECT actual_donation_date FROM blood_requests WHERE id=?), CURDATE()) WHERE id=?', [id, r.donor_id]);
    } else if (status === 'in_progress') {
      await pool.query("UPDATE blood_requests SET status='in_progress', accepted_at=COALESCE(accepted_at,NOW()) WHERE id=?", [id]);
    } else {
      await pool.query('UPDATE blood_requests SET status=? WHERE id=?', [status, id]);
    }

    await addHistory(id, status, req.user.id, 'Admin changed status to ' + status);
    await notify(r.donor_id, 'REQUEST_STATUS', 'Request ' + r.request_code + ' updated', 'Status changed to ' + status + '.', 'request', id);
    await notify(r.recipient_id, 'REQUEST_STATUS', 'Request ' + r.request_code + ' updated', 'Status changed to ' + status + '.', 'request', id);
    await hashChainLog(req.user.id, 'ADMIN_REQUEST_STATUS', 'request', String(id), status);
    res.json({ ok: true, status });
  } catch (e) { fail(res, e); }
});

router.get('/reports', auth(['admin']), async (req, res) => {
  try {
    const { from, to, blood_group } = req.query;
    let where = ' WHERE 1=1'; const p = [];
    if (from) { where += ' AND r.created_at>=?'; p.push(from + ' 00:00:00'); }
    if (to) { where += ' AND r.created_at<=?'; p.push(to + ' 23:59:59'); }
    if (blood_group) { where += ' AND r.blood_group=?'; p.push(blood_group); }
    const pool = getPool();

    const [byStatus] = await pool.query('SELECT r.status, COUNT(*) c FROM blood_requests r ' + where + ' GROUP BY r.status', p);
    const [byGroup] = await pool.query('SELECT r.blood_group, COUNT(*) c FROM blood_requests r ' + where + ' GROUP BY r.blood_group', p);
    const [fulfilled] = await pool.query(
      "SELECT r.request_code, r.blood_group, r.units, r.completed_units, r.actual_donation_date, r.completed_at, r.hospital, d.name AS donor_name, d.user_code AS donor_code, u.name AS recipient_name, u.user_code AS recipient_code FROM blood_requests r JOIN users d ON d.id=r.donor_id JOIN users u ON u.id=r.recipient_id " + where + " AND r.status='fulfilled' ORDER BY r.completed_at DESC LIMIT 200", p);
    const [topDonors] = await pool.query(
      "SELECT d.id, d.name, d.user_code, COUNT(*) donations FROM blood_requests r JOIN users d ON d.id=r.donor_id " + where + " AND r.status='fulfilled' GROUP BY d.id ORDER BY donations DESC LIMIT 10", p);
    const [topRecipients] = await pool.query(
      "SELECT u.id, u.name, u.user_code, COUNT(*) received FROM blood_requests r JOIN users u ON u.id=r.recipient_id " + where + " AND r.status='fulfilled' GROUP BY u.id ORDER BY received DESC LIMIT 10", p);

    res.json({ by_status: byStatus, by_group: byGroup, fulfilled, top_donors: topDonors, top_recipients: topRecipients });
  } catch (e) { fail(res, e); }
});

router.get('/audit', auth(['admin']), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query('SELECT id, actor_id, action, entity, entity_id, data, prev_hash, curr_hash, created_at FROM audit_logs ORDER BY id DESC LIMIT 200');
  res.json(rows);
});

router.get('/audit/verify', auth(['admin']), async (req, res) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM audit_logs ORDER BY id ASC');
    let prev = '0'.repeat(64); let broken = null;
    for (const r of rows) {
      if (r.prev_hash !== prev) { broken = { id: r.id, reason: 'prev_hash mismatch' }; break; }
      const expected = crypto.createHash('sha256').update(r.payload || '').digest('hex');
      if (expected !== r.curr_hash) { broken = { id: r.id, reason: 'curr_hash mismatch' }; break; }
      // The readable columns must still match what was hashed (detects edited action / entity / data)
      const head = r.prev_hash + '|' + r.action + '|' + r.entity + '|' + r.entity_id + '|' + (r.data == null ? '' : r.data) + '|';
      if (!String(r.payload || '').startsWith(head)) { broken = { id: r.id, reason: 'row data altered' }; break; }
      prev = r.curr_hash;
    }
    res.json({ total_entries: rows.length, chain_valid: broken === null, broken });
  } catch (e) { fail(res, e); }
});

module.exports = router;