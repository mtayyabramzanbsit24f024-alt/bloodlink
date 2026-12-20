const jwt = require('jsonwebtoken');
const { getPool } = require('../db');

function auth(roles = null) {
  return async (req, res, next) => {
    try {
      const hdr = req.headers.authorization || '';
      const token = hdr.startsWith('Bearer ') ? hdr.slice(7).trim() : '';
      if (!token) return res.status(401).json({ error: 'No token' });
      const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      const pool = getPool();
      const [rows] = await pool.query(
        'SELECT id, role, name, user_code, is_active FROM users WHERE id=?',
        [payload.id]
      );
      if (!rows.length) return res.status(401).json({ error: 'Account not found' });
      const u = rows[0];
      if (!u.is_active) return res.status(403).json({ error: 'Account deactivated. Contact admin.' });
      if (roles && !roles.includes(u.role)) return res.status(403).json({ error: 'Forbidden' });
      req.user = u;
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  };
}

module.exports = { auth };