/* API base URL
   - Opened from the backend itself (http://localhost:5000)  -> same-origin "/api"
   - Opened as a file or from another local dev server       -> http://localhost:5000/api
   - Deployed on a domain                                    -> same-origin "/api"
   - Override anytime with:  window.BL_API = 'https://your-server/api'  (before this script) */
let API = window.BL_API || '/api';
// Works on ANY port: first try the same server the page came from (/api/health); if that is not the BloodLink backend
// (page opened as a file, or from Live Server on another port) fall back to http://localhost:5000/api
const apiReady = window.BL_API ? Promise.resolve() : (async () => {
  const fallback = 'https://bloodlink-production-b67799d0.up.railway.app';
  if (location.protocol === 'file:') { API = fallback; return; }
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    const j = await r.json();
    if (r.ok && j && j.ok) return;
  } catch (e) { }
  API = fallback;
})();

const S = {
  token: localStorage.getItem('bl_token'),
  user: JSON.parse(localStorage.getItem('bl_user') || 'null'),
  me: null,
  tab: { donor: 'overview', recipient: 'overview', admin: 'overview' },
  conv: null,
  convs: [],
  donors: []
};

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (S.token) headers.Authorization = 'Bearer ' + S.token;
  let res;
  await apiReady;
  try { res = await fetch(API + path, { ...opts, headers }); }
  catch (e) { throw new Error('Cannot reach server. Is the backend running? (run: npm start in the backend folder)'); }
  const data = await res.json().catch(() => ({}));
  // A wrong password on the login form also returns 401 — that must NOT sign the user out / leave the form.
  if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    logoutSilent();
    throw new Error(data.error || 'Session expired — please sign in again');
  }
  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
  return data;
}

function logoutSilent() {
  S.token = null; S.user = null; S.me = null; S.conv = null;
  localStorage.removeItem('bl_token');
  localStorage.removeItem('bl_user');
  if (typeof resetNavHistory === 'function') resetNavHistory();
  if (typeof renderNav === 'function') renderNav();
  if (typeof showView === 'function') showView('landing', { replace: true });
}
function logout() { logoutSilent(); if (typeof toast === 'function') toast('Signed out', 'info'); }