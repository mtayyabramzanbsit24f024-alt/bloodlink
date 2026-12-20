const router = require('express').Router();
const { getPool } = require('../db');
const { auth } = require('../middleware/auth');

router.get('/', auth(), async (req, res) => {
  const pool = getPool();
  const [rows] = await pool.query('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100', [req.user.id]);
  res.json({ unread: rows.filter(r => !r.is_read).length, items: rows });
});

router.post('/read-all', auth(), async (req, res) => {
  const pool = getPool();
  await pool.query('UPDATE notifications SET is_read=1 WHERE user_id=?', [req.user.id]);
  res.json({ ok: true });
});

router.post('/:id/read', auth(), async (req, res) => {
  const pool = getPool();
  await pool.query('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [parseInt(req.params.id) || 0, req.user.id]);
  res.json({ ok: true });
});

module.exports = router;