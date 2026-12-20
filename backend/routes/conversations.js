const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const msgLimiter = rateLimit({ windowMs: 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'You are sending messages too quickly. Slow down a little.' } });
const { getPool } = require('../db');
const { auth } = require('../middleware/auth');
const { fail, hashChainLog, notify } = require('../utils/helpers');

router.get('/', auth(), async (req, res) => {
  try {
    const pool = getPool();
    const me = req.user;

    if (me.role === 'admin') {
      const [rows] = await pool.query(
        `SELECT c.id, c.request_id, r.request_code, du.name AS donor_name, du.user_code AS donor_code,
          ru.name AS recipient_name, ru.user_code AS recipient_code,
          (SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
          (SELECT created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_at,
          (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id) AS msg_count
         FROM conversations c
         JOIN blood_requests r ON r.id=c.request_id
         JOIN users du ON du.id=c.donor_id
         JOIN users ru ON ru.id=c.recipient_id
         ORDER BY c.id DESC LIMIT 200`
      );
      return res.json(rows.map(r => ({
        ...r, other_name: r.donor_name + ' ↔ ' + r.recipient_name,
        other_code: r.request_code, unread: 0
      })));
    }

    const [rows] = await pool.query(
      `SELECT c.id, c.request_id, r.request_code,
        CASE WHEN c.donor_id=? THEN c.recipient_id ELSE c.donor_id END AS other_id,
        CASE WHEN c.donor_id=? THEN ru.name ELSE du.name END AS other_name,
        CASE WHEN c.donor_id=? THEN ru.user_code ELSE du.user_code END AS other_code,
        CASE WHEN c.donor_id=? THEN ru.role ELSE du.role END AS other_role,
        (SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
        (SELECT created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_at,
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>? AND m.read_at IS NULL) AS unread
       FROM conversations c
       JOIN blood_requests r ON r.id=c.request_id
       JOIN users du ON du.id=c.donor_id
       JOIN users ru ON ru.id=c.recipient_id
       WHERE c.donor_id=? OR c.recipient_id=?
       ORDER BY last_at DESC`,
      [me.id, me.id, me.id, me.id, me.id, me.id, me.id]
    );
    res.json(rows);
  } catch (e) { fail(res, e); }
});

router.get('/:id', auth(), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [c] = await pool.query('SELECT c.*, r.request_code FROM conversations c JOIN blood_requests r ON r.id=c.request_id WHERE c.id=?', [id]);
    if (!c.length) return res.status(404).json({ error: 'Conversation not found' });
    const conv = c[0];
    const me = req.user;
    const isParticipant = me.id === conv.donor_id || me.id === conv.recipient_id;
    if (!isParticipant && me.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
    if (me.role === 'admin' && !isParticipant) {
      await hashChainLog(me.id, 'ADMIN_VIEW_CONVERSATION', 'conversation', String(id), 'admin read conversation');
    }
    const [msgs] = await pool.query(
      'SELECT m.*, u.name AS sender_name, u.user_code AS sender_code, u.role AS sender_role FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=? ORDER BY m.id ASC',
      [id]
    );
    const [d] = await pool.query('SELECT id,user_code,name,role,phone,email FROM users WHERE id=?', [conv.donor_id]);
    const [r] = await pool.query('SELECT id,user_code,name,role,phone,email FROM users WHERE id=?', [conv.recipient_id]);
    res.json({ conversation: { ...conv, donor: d[0], recipient: r[0] }, messages: msgs });
  } catch (e) { fail(res, e); }
});

router.post('/:id/messages', msgLimiter, auth(), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const body = String((req.body && req.body.body) || '').trim();
    if (!body) return res.status(400).json({ error: 'Message is required' });
    const pool = getPool();
    const [c] = await pool.query('SELECT * FROM conversations WHERE id=?', [id]);
    if (!c.length) return res.status(404).json({ error: 'Conversation not found' });
    const conv = c[0];
    if (req.user.id !== conv.donor_id && req.user.id !== conv.recipient_id) return res.status(403).json({ error: 'Forbidden' });

    const [r] = await pool.query('INSERT INTO messages (conversation_id,sender_id,body) VALUES (?,?,?)', [id, req.user.id, body.slice(0, 2000)]);
    const other = req.user.id === conv.donor_id ? conv.recipient_id : conv.donor_id;
    await notify(other, 'NEW_MESSAGE', 'New message from ' + req.user.name, body.slice(0, 120), 'conversation', id);
    res.json({ ok: true, id: r.insertId });
  } catch (e) { fail(res, e); }
});

router.post('/:id/read', auth(), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pool = getPool();
    const [c] = await pool.query('SELECT * FROM conversations WHERE id=?', [id]);
    if (!c.length) return res.status(404).json({ error: 'Conversation not found' });
    const conv = c[0];
    if (req.user.id !== conv.donor_id && req.user.id !== conv.recipient_id) return res.status(403).json({ error: 'Forbidden' });
    await pool.query('UPDATE messages SET read_at=NOW() WHERE conversation_id=? AND sender_id<>? AND read_at IS NULL', [id, req.user.id]);
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
});

module.exports = router;