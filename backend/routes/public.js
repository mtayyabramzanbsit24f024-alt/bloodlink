const router = require('express').Router();
const { getPool } = require('../db');
const { fail } = require('../utils/helpers');

router.get('/stats', async (req, res) => {
  try {
    const pool = getPool();
    const [[a]] = await pool.query("SELECT COUNT(*) c FROM users WHERE role='donor' AND is_verified=1 AND is_active=1");
    const [[b]] = await pool.query('SELECT COUNT(*) c FROM blood_requests');
    const [[c]] = await pool.query("SELECT COUNT(*) c FROM blood_requests WHERE status='fulfilled'");
    res.json({ donors: a.c, requests: b.c, fulfilled: c.c });
  } catch (e) { fail(res, e); }
});

module.exports = router;