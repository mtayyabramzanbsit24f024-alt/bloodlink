require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { initDB } = require('./db');

const isProd = process.env.NODE_ENV === 'production';

/* ---------- startup safety checks ---------- */
const secret = process.env.JWT_SECRET || '';
if (secret.length < 32 || /change|secret123|password|example/i.test(secret)) {
  const msg = 'JWT_SECRET is weak. Use a random value of 32+ characters (e.g. run: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))").';
  if (isProd) { console.error('FATAL: ' + msg); process.exit(1); }
  console.warn('WARNING: ' + msg);
}

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);   // set when running behind nginx / a host proxy

/* ---------- security headers ---------- */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'");
  if (isProd) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

/* ---------- CORS: same-origin, localhost (dev) and anything listed in CORS_ORIGINS ---------- */
const allowed = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowed.includes(origin)) return cb(null, true);
    try { const h = new URL(origin).hostname; if (!isProd && (h === 'localhost' || h === '127.0.0.1')) return cb(null, true); } catch (e) { }
    cb(null, false);
  },
  maxAge: 600
}));
app.use(express.json({ limit: '100kb' }));

/* ---------- API: never cache, global rate limit ---------- */
app.use('/api', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 1000, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please slow down.' } }));

app.get('/api/health', (req, res) => res.json({ ok: true, name: 'BloodLink API v3' }));

// Makes every async route handler forward its errors to the error middleware (a DB error can no longer crash the server)
function safe(router) {
  router.stack.forEach(l => {
    if (!l.route) return;
    l.route.stack.forEach(s => {
      const h = s.handle;
      if (h.length <= 3) s.handle = (req, res, next) => Promise.resolve(h(req, res, next)).catch(next);
    });
  });
  return router;
}
app.use('/api/public', safe(require('./routes/public')));
app.use('/api/auth', safe(require('./routes/auth')));
app.use('/api/donors', safe(require('./routes/donors')));
app.use('/api/requests', safe(require('./routes/requests')));
app.use('/api/conversations', safe(require('./routes/conversations')));
app.use('/api/notifications', safe(require('./routes/notifications')));
app.use('/api/admin', safe(require('./routes/admin')));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* ---------- web app (frontend folder only) ---------- */
app.use(express.static(path.join(__dirname, '..', 'frontend'), {
  dotfiles: 'ignore', index: 'index.html', maxAge: '1h',
  setHeaders: (res, p) => { if (/[\\/]img[\\/]/.test(p)) res.setHeader('Cache-Control', 'public, max-age=604800'); }
}));

/* ---------- error handler ---------- */
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body' });
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error('[error]', err && err.stack ? err.stack : err);
  if (!res.headersSent) res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
process.on('unhandledRejection', e => console.error('[unhandledRejection]', e));

(async () => {
  await initDB();
  app.listen(process.env.PORT || 5000, () => {
    console.log('BloodLink API v3 -> http://localhost:' + (process.env.PORT || 5000));
  });
})().catch(err => { console.error('Startup failed:', err); process.exit(1); });
