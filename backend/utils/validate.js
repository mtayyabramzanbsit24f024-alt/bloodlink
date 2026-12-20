// Small input-validation helpers (no extra dependencies)
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const isBloodGroup = v => BLOOD_GROUPS.includes(v);
const clean = (v, max = 255) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const isPhone = v => /^\+?[0-9][0-9\s-]{6,18}[0-9]$/.test(v);
const isEmail = v => v.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
// 8–72 chars (bcrypt only reads 72 bytes), at least one letter and one number
const isStrongPassword = v => typeof v === 'string' && v.length >= 8 && v.length <= 72 && /[A-Za-z]/.test(v) && /\d/.test(v);
const clampInt = (v, min, max, dflt) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt; };
module.exports = { BLOOD_GROUPS, isBloodGroup, clean, isDate, isPhone, isEmail, isStrongPassword, clampInt };
