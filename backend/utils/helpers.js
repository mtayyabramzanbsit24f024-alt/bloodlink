const crypto = require('crypto');
const { getPool } = require('../db');

// Log the real error on the server, send only a generic message to the browser
function fail(res, e, code = 500) {
  console.error('[error]', e && e.stack ? e.stack : e);
  if (!res.headersSent) res.status(code).json({ error: 'Something went wrong. Please try again.' });
}

const pad = (n, l = 4) => String(n).padStart(l, '0');

async function nextUserCode(role) {
  const pool = getPool();
  const prefix = role === 'donor' ? 'D' : role === 'recipient' ? 'R' : 'A';
  const [rows] = await pool.query(
    'SELECT user_code FROM users WHERE user_code LIKE ? ORDER BY user_code DESC LIMIT 1',
    [prefix + '%']
  );
  let next = 1;
  if (rows.length) {
    const n = parseInt(rows[0].user_code.slice(1), 10);
    if (!isNaN(n)) next = n + 1;
  }
  return prefix + pad(next);
}

async function nextRequestCode() {
  const pool = getPool();
  const [rows] = await pool.query('SELECT request_code FROM blood_requests ORDER BY id DESC LIMIT 1');
  let next = 1;
  if (rows.length) {
    const m = rows[0].request_code.match(/(\d+)$/);
    if (m) next = parseInt(m[1], 10) + 1;
  }
  return 'REQ-' + pad(next, 5);
}

let logQueue = Promise.resolve();
function hashChainLog(actorId, action, entity, entityId, data) {
  logQueue = logQueue.then(async () => {
    const pool = getPool();
    const [rows] = await pool.query('SELECT curr_hash FROM audit_logs ORDER BY id DESC LIMIT 1');
    const prevHash = rows.length ? rows[0].curr_hash : '0'.repeat(64);
    const safeData = String(data == null ? '' : data).slice(0, 500);
    const payload = prevHash + '|' + action + '|' + entity + '|' + entityId + '|' + safeData + '|' + Date.now();
    const currHash = crypto.createHash('sha256').update(payload).digest('hex');
    await pool.query(
      'INSERT INTO audit_logs (actor_id, action, entity, entity_id, data, payload, prev_hash, curr_hash) VALUES (?,?,?,?,?,?,?,?)',
      [actorId, action, entity, entityId, safeData, payload, prevHash, currHash]
    );
  }).catch(e => console.error('audit', e.message));
  return logQueue;
}

async function notify(userId, type, title, body, refType = null, refId = null) {
  try {
    const pool = getPool();
    await pool.query(
      'INSERT INTO notifications (user_id,type,title,body,ref_type,ref_id) VALUES (?,?,?,?,?,?)',
      [userId, type, title, String(body || '').slice(0, 500), refType, refId]
    );
  } catch (e) { console.error('notify', e.message); }
}

async function notifyAdmins(type, title, body, refType = null, refId = null) {
  const pool = getPool();
  const [admins] = await pool.query("SELECT id FROM users WHERE role='admin' AND is_active=1");
  for (const a of admins) await notify(a.id, type, title, body, refType, refId);
}

async function addHistory(requestId, status, changedBy, note = null) {
  const pool = getPool();
  await pool.query(
    'INSERT INTO request_status_history (request_id,status,changed_by,note) VALUES (?,?,?,?)',
    [requestId, status, changedBy, note]
  );
}

const COMPAT = {
  'A+': ['A+', 'A-', 'O+', 'O-'], 'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'], 'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'], 'O-': ['O-']
};

function maskPhone(p) {
  if (!p) return null;
  const s = String(p);
  return s.length > 7 ? s.slice(0, 4) + '*'.repeat(s.length - 6) + s.slice(-2) : '****';
}

module.exports = { fail, nextUserCode, nextRequestCode, hashChainLog, notify, notifyAdmins, addHistory, COMPAT, maskPhone };