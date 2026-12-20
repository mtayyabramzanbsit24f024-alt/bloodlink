/* ============ SHARED TAB RENDERERS ============ */

async function renderMessagesTab(role) {
  const body = document.getElementById(role + 'Body');
  const convs = await api('/conversations');
  S.convs = convs;
  let threadHtml = '<div class="chat-thread"><div class="empty" style="margin:auto"><span class="e-ico">' + ico('message') + '</span>Select a conversation to start chatting</div></div>';
  if (S.conv) {
    try {
      const d = await api('/conversations/' + S.conv);
      if (role !== 'admin') await api('/conversations/' + S.conv + '/read', { method: 'POST' }).catch(() => {});
      const conv = d.conversation;
      const other = role === 'donor' ? conv.recipient : role === 'recipient' ? conv.donor : null;
      const title = role === 'admin' ? conv.donor.name + ' ↔ ' + conv.recipient.name : other.name + ' (' + other.user_code + ')';
      threadHtml = `<div class="chat-thread">
        <div class="chat-head"><b>${esc(title)}</b><small>${esc(conv.request_code || '')}</small></div>
        <div class="chat-msgs" id="chatMsgs">
          ${d.messages.length ? d.messages.map(m => `<div class="bubble ${m.sender_id === S.user.id ? 'me' : 'other'}">${esc(m.body)}<small>${esc(m.sender_name)} · ${fmtDT(m.created_at)}</small></div>`).join('') : '<div class="empty"><span class="e-ico">' + ico('message') + '</span>No messages yet</div>'}
        </div>
        ${role === 'admin' ? '<div class="chat-note">Admin view — read only, access is logged</div>' :
        `<div class="chat-quick">${['I am on my way.','I will arrive in 15 minutes.','I will arrive in 30 minutes.','I will arrive in 1 hour.','I have reached the hospital.','Please share the exact location.'].map(t => `<button type="button" onclick="fillMsg(this)">${esc(t)}</button>`).join('')}</div>
         <form class="chat-input" onsubmit="sendMsg(event)"><input id="chatInput" placeholder="Type a message…" autocomplete="off" required><button class="btn btn-red btn-sm">${ico('send')} Send</button></form>`}
      </div>`;
    } catch (e) { threadHtml = '<div class="chat-thread"><div class="empty" style="color:var(--red);margin:auto">' + esc(e.message) + '</div></div>'; }
  }
  body.innerHTML = `<div class="panel">
    <div class="p-head"><div><h3>${role === 'admin' ? 'All Conversations' : 'Messages'}</h3><small>${convs.length} conversation${convs.length === 1 ? '' : 's'}</small></div>
    <button class="btn btn-ghost btn-sm" onclick="renderMessagesTab('${role}')">${ico('refresh')} Refresh</button></div>
    <div class="chat-layout ${S.conv ? 'has-conv' : ''}">
      <div class="chat-list">
        ${convs.length ? convs.map(c => `<div class="chat-item ${S.conv === c.id ? 'active' : ''}" onclick="openChat(${c.id})">
          <b>${esc(c.other_name || '')} ${c.unread ? `<span class="un">${c.unread}</span>` : ''}</b>
          <small>${esc(c.last_message || 'No messages')}</small>
          <small style="color:var(--muted)">${c.last_at ? timeAgo(c.last_at) : ''}</small></div>`).join('') : '<div class="empty"><span class="e-ico">' + ico('message') + '</span>No conversations yet</div>'}
      </div>
      ${threadHtml}
    </div></div>`;
  const msgs = document.getElementById('chatMsgs');
  if (msgs) msgs.scrollTop = msgs.scrollHeight;
}
function openChat(id) { goTab(S.user.role, 'messages', { conv: id }); }
function fillMsg(btn) { const i = document.getElementById('chatInput'); if (i) { i.value = btn.textContent; i.focus(); } }
async function sendMsg(e) {
  e.preventDefault();
  const i = document.getElementById('chatInput');
  const body = i.value.trim();
  if (!body || !S.conv) return;
  try { await api('/conversations/' + S.conv + '/messages', { method: 'POST', body: JSON.stringify({ body }) }); i.value = ''; await renderMessagesTab(S.user.role); refreshNavBadges(); }
  catch (err) { toast('✗ ' + err.message, 'error'); }
}

const N_ICONS = { REQUEST_NEW: 'inbox', REQUEST_ACCEPTED: 'checkc', REQUEST_DECLINED: 'xc', REQUEST_PROGRESS: 'nav', DONATION_CONFIRMED: 'handshake', NEW_MESSAGE: 'message', REQUEST_STATUS: 'bell', VERIFICATION: 'shield', ACCOUNT_STATUS: 'user', DONOR_PENDING: 'hourglass', ADMIN_REQUEST_ACCEPTED: 'list', ADMIN_DONATION_PENDING: 'list' };

async function renderNotificationsTab(role) {
  const body = document.getElementById(role + 'Body');
  const d = await api('/notifications');
  body.innerHTML = `<div class="panel">
    <div class="p-head"><div><h3>Notifications</h3><small>${d.unread} unread</small></div>
    <button class="btn btn-ghost btn-sm" onclick="readAll()">${ico('check')} Mark all read</button></div>
    ${d.items.length ? d.items.map(n => `<div class="notif ${n.is_read ? '' : 'unread'}" onclick="readNotif(${n.id})">
      <span class="n-ico">${ico(N_ICONS[n.type] || 'bell')}</span>
      <div style="flex:1"><b>${esc(n.title)}</b><p>${esc(n.body || '')}</p><small>${timeAgo(n.created_at)}</small></div>
      ${!n.is_read ? '<span style="width:9px;height:9px;border-radius:50%;background:var(--red);margin-top:6px;flex-shrink:0"></span>' : ''}
    </div>`).join('') : '<div class="empty"><span class="e-ico">' + ico('bell') + '</span>You are all caught up</div>'}
  </div>`;
}
async function readNotif(id) { try { await api('/notifications/' + id + '/read', { method: 'POST' }); await renderNotificationsTab(S.user.role); refreshNavBadges(); } catch (e) { } }
async function readAll() { try { await api('/notifications/read-all', { method: 'POST' }); await renderNotificationsTab(S.user.role); refreshNavBadges(); toast('All marked as read', 'success'); } catch (e) { toast('✗ ' + e.message, 'error'); } }

function infoItem(icon, label, valueHtml) {
  return `<div class="info-item"><span class="ii">${ico(icon)}</span><div><small>${label}</small><b>${valueHtml}</b></div></div>`;
}

function renderProfileTab() {
  const m = S.me;
  const bg = BLOOD_GROUPS.map(g => `<option ${m.blood_group === g ? 'selected' : ''}>${g}</option>`).join('');

  const infoCard = `
    <div class="panel">
      <div class="p-head"><div><h3>Your Information</h3><small>Read-only overview of your account</small></div>
      <span class="tag ${m.is_verified ? 'ok' : 'amber'}">${m.role === 'admin' ? 'Admin' : m.is_verified ? ico('check') + ' Verified' : ico('hourglass') + ' Pending'}</span></div>
      <div class="info-list">
        ${infoItem('file', 'User Code', '<span style="font-family:ui-monospace,Menlo,monospace">' + esc(m.user_code) + '</span>')}
        ${infoItem('user', 'Full Name', esc(m.name))}
        ${infoItem('phone', 'Phone', '<span style="color:var(--ok)">' + esc(m.phone || '—') + '</span>' + (m.phone2 ? ' <span style="color:var(--muted)">/ ' + esc(m.phone2) + '</span>' : ''))}
        ${infoItem('mail', 'Email', esc(m.email || '—'))}
        ${infoItem('droplet', 'Blood Group', esc(m.blood_group || '—'))}
        ${infoItem('pin', 'Location', esc(m.area || '—') + ', ' + esc(m.city || '—'))}
        ${infoItem('home', 'Address', esc(m.address || '—'))}
        ${infoItem('shield', 'Role', '<span style="text-transform:capitalize">' + esc(m.role) + '</span>')}
        ${m.role === 'recipient' ? `
          ${infoItem('hospital', 'Hospital', esc(m.hospital || '—') + (m.hospital_address ? ', ' + esc(m.hospital_address) : ''))}
          ${infoItem('droplet', 'Units Required', esc(m.required_units || '—'))}
          ${infoItem('alert', 'Urgency', '<span style="text-transform:capitalize">' + esc(m.urgency || '—') + '</span>')}
        ` : ''}
        ${m.role === 'donor' ? `
          ${infoItem('activity', 'Availability', m.is_available ? '<span class="tag ok">Available</span>' : '<span class="tag gray">Busy</span>')}
          ${infoItem('calendar', 'Last Donation', m.last_donation ? fmtD(m.last_donation) : '—')}
        ` : ''}
        ${infoItem('clock', 'Member Since', fmtDT(m.created_at))}
      </div>
    </div>`;

  return `${infoCard}<div class="panel">
    <div class="p-head"><div><h3>Edit Profile</h3><small>Update your information below</small></div></div>
    <form class="form-grid" onsubmit="saveProfile(event)">
      <div class="fg"><label>Name</label><input name="name" value="${esc(m.name)}" required></div>
      <div class="fg"><label>Email</label><input name="email" type="email" value="${esc(m.email || '')}"></div>
      <div class="fg"><label>Phone</label><input name="phone" value="${esc(m.phone || '')}" required></div>
      <div class="fg"><label>Blood Group</label><select name="blood_group">${bg}</select></div>
      <div class="fg"><label>City</label><input name="city" value="${esc(m.city || '')}"></div>
      <div class="fg"><label>Area</label><input name="area" value="${esc(m.area || '')}"></div>
      <div class="fg wide"><label>Address</label><input name="address" value="${esc(m.address || '')}"></div>
      ${m.role === 'recipient' ? `
        <div class="fg"><label>Hospital</label><input name="hospital" value="${esc(m.hospital || '')}"></div>
        <div class="fg"><label>Hospital Address</label><input name="hospital_address" value="${esc(m.hospital_address || '')}"></div>
        <div class="fg"><label>Units Required</label><input name="required_units" type="number" min="1" value="${esc(m.required_units || 1)}"></div>
        <div class="fg"><label>Required Date</label><input name="required_date" type="date" value="${esc(m.required_date || '')}"></div>
        <div class="fg"><label>Urgency</label><select name="urgency"><option value="normal" ${m.urgency !== 'critical' ? 'selected' : ''}>Normal</option><option value="critical" ${m.urgency === 'critical' ? 'selected' : ''}>Critical</option></select></div>
      ` : ''}
      ${m.role === 'donor' ? `
        <div class="fg"><label>Date of Birth</label><input name="dob" type="date" value="${esc(m.dob || '')}"></div>
        <div class="fg"><label>Gender</label><select name="gender"><option value="">Select</option>${['male','female','other'].map(g => `<option value="${g}" ${m.gender === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
        <div class="fg"><label>Last Donation</label><input name="last_donation" type="date" value="${esc(m.last_donation || '')}"></div>
      ` : ''}
      <div class="fg wide"><label>Notes / Additional Info</label><textarea name="notes" rows="2">${esc(m.notes || '')}</textarea></div>
      <div class="fg wide" style="flex-direction:row;gap:10px;flex-wrap:wrap"><button class="btn btn-red" type="submit">${ico('check')} Save Changes</button>
        <button class="btn btn-ghost" type="button" onclick="logout()" style="color:#b91c1c;border-color:#fca5a5">${ico('logout')} Sign out</button></div>
    </form></div>`;
}
async function saveProfile(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const body = {};
  fd.forEach((v, k) => body[k] = v);
  try {
    await api('/auth/profile', { method: 'PATCH', body: JSON.stringify(body) });
    S.me = await api('/auth/me');
    S.user = S.me;
    localStorage.setItem('bl_user', JSON.stringify(S.me));
    toast('✓ Profile updated', 'success');
    await renderTab(S.user.role);
    renderNav();
  } catch (err) { toast('✗ ' + err.message, 'error'); }
}

/* =====================================================================
   NAVIGATION  — real "step back" support
   Every screen change (view / dashboard tab / opened chat) is recorded in the
   browser history, so the app-bar arrow, the phone's back gesture and the
   browser Back button all move exactly ONE step back, like a native app.
   ===================================================================== */
const DASH_ROLES = ['donor', 'recipient', 'admin'];
const NAVH = { idx: 0 };
const isDash = v => DASH_ROLES.includes(v);
function resetNavHistory() { NAVH.idx = 0; }

function getActiveView() {
  const active = document.querySelector('.view.active');
  return active ? active.id.replace('view-', '') : 'landing';
}
function snapshot(view) {
  return { bl: 1, idx: NAVH.idx, v: view, tab: isDash(view) ? S.tab[view] : null, conv: isDash(view) && S.tab[view] === 'messages' ? S.conv : null };
}
function hashOf(st) {
  if (st.v === 'landing') return '#/';
  return '#/' + st.v + (st.tab ? '/' + st.tab : '') + (st.conv ? '/' + st.conv : '');
}
function commit(view, o = {}) {
  const st = snapshot(view);
  const cur = history.state;
  const same = cur && cur.bl && cur.v === st.v && cur.tab === st.tab && cur.conv === st.conv;
  try {
    if (o.replace || same) history.replaceState(st, '', hashOf(st));
    else { NAVH.idx++; st.idx = NAVH.idx; history.pushState(st, '', hashOf(st)); }
  } catch (e) { /* history API unavailable — app still works */ }
}
function activate(id) {
  if (document.getElementById('modal').classList.contains('show')) closeModal();
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + id).classList.add('active');
  window.scrollTo({ top: 0 });
}
function updateBack() {
  const b = document.getElementById('navBack');
  if (!b) return;
  b.classList.toggle('hidden', !(NAVH.idx > 0 || getActiveView() !== 'landing'));
}

function showView(id, o = {}) {
  if (id === 'landing') { renderLanding(); setTimeout(loadPublicStats, 30); }
  activate(id);
  commit(id, o);
  renderNav();
}
function goHome() { showView('landing'); }

// ===== SMART BACK ARROW — one step back =====
function goBack() {
  if (document.getElementById('modal').classList.contains('show')) { closeModal(); return; }
  if (NAVH.idx > 0) { history.back(); return; }
  // No recorded history (page refresh / deep link): walk up the app structure instead
  const v = getActiveView();
  if (isDash(v) && (S.conv || S.tab[v] !== 'overview')) { S.conv = null; goTab(v, 'overview', { replace: true }); return; }
  showView('landing', { replace: true });
}

window.addEventListener('popstate', e => {
  if (document.getElementById('modal').classList.contains('show')) closeModal();
  const st = e.state;
  if (st && st.bl) { NAVH.idx = st.idx || 0; applyState(st); }
  else { NAVH.idx = 0; applyHash(); }
});

function applyState(st) {
  let v = st.v;
  if (isDash(v)) {
    if (!S.user || S.user.role !== v) v = 'landing';
    else { S.tab[v] = st.tab || 'overview'; S.conv = st.conv || null; }
  }
  if (!document.getElementById('view-' + v)) v = 'landing';
  if (v === 'landing') { renderLanding(); setTimeout(loadPublicStats, 30); }
  if (isDash(v)) { if (!document.querySelector('#view-' + v + ' .snav')) renderShell(v); syncShell(v); }
  activate(v);
  renderNav();
  if (isDash(v)) renderTab(v);
}
function applyHash() {
  const parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
  const v = parts[0] || 'landing';
  applyState({ v, tab: parts[1] || 'overview', conv: parts[2] ? Number(parts[2]) : null });
}

function scrollToSec(id) {
  const go = () => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if (getActiveView() === 'landing') { go(); return; }
  showView('landing');
  setTimeout(go, 120);
}
function navRole(role) {
  if (S.user) { enterRole(S.user.role); return; }
  showView('auth');
  setAuthTab('register');
  pickRole(role);
}

async function loadPublicStats() {
  try {
    const s = await api('/public/stats');
    countUp('stDonors', s.donors); countUp('stRequests', s.requests); countUp('stFulfilled', s.fulfilled);
    countUp('imDonors', s.donors); countUp('imRequests', s.requests); countUp('imFulfilled', s.fulfilled);
    const lc = document.getElementById('fcLives'); if (lc) lc.textContent = s.fulfilled;
  } catch (e) { }
}
function countUp(id, to) {
  const el = document.getElementById(id); if (!el) return;
  to = Number(to) || 0;
  if (to === 0) { el.textContent = '0'; return; }
  const t0 = performance.now(), dur = 900;
  const step = t => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ============ APP BAR ============ */
function renderNav() {
  const el = document.getElementById('navActions');
  const view = getActiveView();
  const links = document.getElementById('navLinks');
  if (links) links.classList.toggle('hidden', !!S.user && isDash(view));
  updateBack();
  if (!S.user) {
    el.innerHTML = `<button class="btn btn-ghost btn-sm" onclick="showView('auth');setAuthTab('login')">Login</button>
      <button class="btn btn-red btn-sm" onclick="showView('auth');setAuthTab('register')">Register</button>`;
    return;
  }
  const inDash = isDash(view);
  const role = S.user.role;
  const profTab = role === 'admin' ? 'overview' : 'profile';
  el.innerHTML = `
    <button class="bell" onclick="goNotif()" title="Notifications" aria-label="Notifications">${ico('bell')}<span class="bell-dot ${S.unread > 0 ? '' : 'hidden'}" id="navUnread">${S.unread > 99 ? '99+' : (S.unread || 0)}</span></button>
    <div class="user-menu">
      <button class="nav-user" onclick="toggleUserMenu(event)" aria-label="Account menu">
        <span class="nav-avatar">${initials(S.user.name)}</span>
        <span class="nav-uname">${esc(S.user.name)}<small>${esc(S.user.user_code)} · ${esc(role)}</small></span>
      </button>
      <div class="menu-pop">
        ${inDash ? `<button onclick="showView('landing')">${ico('home')} Home page</button>` : `<button onclick="enterRole('${role}')">${ico('dash')} My dashboard</button>`}
        ${role !== 'admin' ? `<button onclick="goTab('${role}','profile')">${ico('user')} My profile</button>` : ''}
        <button onclick="goNotif()">${ico('bell')} Notifications</button>
        <hr>
        <button class="danger" onclick="logout()">${ico('logout')} Sign out</button>
      </div>
    </div>`;
}

S.unread = 0;
async function refreshNavBadges() {
  if (!S.user) return;
  try {
    const d = await api('/notifications');
    S.unread = d.unread || 0;
    const b = document.getElementById('navUnread');
    if (b) { b.textContent = S.unread > 99 ? '99+' : S.unread; b.classList.toggle('hidden', !(S.unread > 0)); }
    document.querySelectorAll('.snav[data-tab="notifications"] .cnt').forEach(n => n.remove());
    if (S.unread > 0) document.querySelectorAll('.snav[data-tab="notifications"]').forEach(n => n.insertAdjacentHTML('beforeend', '<span class="cnt">' + (S.unread > 99 ? '99+' : S.unread) + '</span>'));
  } catch (e) { }
}
function goNotif() { if (!S.user) return; goTab(S.user.role, 'notifications'); }

/* ============ DASHBOARD SHELL ============ */
const TAB_META = {
  donor: [['overview', 'dash', 'Overview'], ['requests', 'inbox', 'Requests'], ['messages', 'message', 'Messages'], ['notifications', 'bell', 'Alerts'], ['profile', 'user', 'Profile']],
  recipient: [['overview', 'dash', 'Overview'], ['donors', 'search', 'Find Donors'], ['requests', 'list', 'My Requests'], ['messages', 'message', 'Messages'], ['notifications', 'bell', 'Alerts'], ['profile', 'user', 'Profile']],
  admin: [['overview', 'dash', 'Overview'], ['donors', 'users', 'Donors'], ['recipients', 'user', 'Recipients'], ['requests', 'siren', 'Requests'], ['verify', 'shield', 'Verify'], ['reports', 'chart', 'Reports'], ['messages', 'message', 'Messages'], ['notifications', 'bell', 'Alerts'], ['audit', 'link', 'Audit Log']]
};
const TAB_TITLES = { overview: 'Overview', requests: 'Requests', messages: 'Messages', notifications: 'Notifications', profile: 'My Profile', donors: 'Donors', recipients: 'Recipients', verify: 'Verification Queue', reports: 'Reports', audit: 'Audit Log' };

function enterRole(role, o = {}) {
  S.tab[role] = S.tab[role] || 'overview';
  renderShell(role);
  goTab(role, S.tab[role], o);
}

function renderShell(role) {
  const nav = TAB_META[role];
  document.getElementById('view-' + role).innerHTML = `
  <div class="dash">
    <aside class="side">
      <div class="side-user"><span class="avatar">${initials(S.me.name)}</span><div><b>${esc(S.me.name)}</b><small>${esc(S.me.user_code)} · ${role}</small></div></div>
      <div class="side-label">Menu</div>
      <nav class="side-nav">
        ${nav.map(([k, i, l]) => `<button class="snav ${S.tab[role] === k ? 'active' : ''}" data-tab="${k}" onclick="goTab('${role}','${k}')">${ico(i)}<span>${l}</span></button>`).join('')}
      </nav>
      <button class="snav logout" onclick="logout()">${ico('logout')}<span>Sign out</span></button>
    </aside>
    <div class="dash-main">
      <div class="dash-head"><div><h2 id="${role}Title">Overview</h2><p id="${role}Sub"></p></div></div>
      <div id="${role}Body"><div class="loading">Loading…</div></div>
    </div>
  </div>`;
  syncShell(role);
}

function syncShell(role) {
  const tab = S.tab[role];
  document.querySelectorAll('#view-' + role + ' .snav').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const t = document.getElementById(role + 'Title'), s = document.getElementById(role + 'Sub');
  const roleName = role === 'donor' ? 'Donor' : role === 'recipient' ? 'Recipient' : 'Admin';
  if (t) t.textContent = tab === 'overview' ? roleName + ' Dashboard' : (TAB_TITLES[tab] || tab);
  if (s) s.textContent = tab !== 'overview' ? roleName + ' Dashboard' :
    role === 'donor' ? (S.me.is_verified ? 'Verified donor — thank you for saving lives' : 'Pending admin verification') : role === 'recipient' ? 'Find donors and manage your requests' : 'Full system control';
  const body = document.getElementById(role + 'Body');
  if (body && !body.innerHTML.trim()) body.innerHTML = '<div class="loading">Loading…</div>';
}

async function goTab(role, tab, o = {}) {
  if (!S.me) { toast('Please sign in', 'info'); showView('auth'); return; }
  if (role !== S.user.role) { toast('Access denied', 'error'); return; }
  S.tab[role] = tab;
  S.conv = tab === 'messages' ? (o.conv || null) : null;
  if (!document.querySelector('#view-' + role + ' .snav')) renderShell(role);
  syncShell(role);
  activate(role);
  commit(role, o);
  renderNav();
  document.getElementById(role + 'Body').innerHTML = '<div class="loading">Loading…</div>';
  await renderTab(role);
  refreshNavBadges();
}

async function renderTab(role) {
  try {
    if (role === 'donor') await renderDonorTab();
    else if (role === 'recipient') await renderRecipientTab();
    else await renderAdminTab();
  } catch (e) { const b = document.getElementById(role + 'Body'); if (b) b.innerHTML = '<div class="empty" style="color:var(--red)"><span class="e-ico">' + ico('alert') + '</span>' + esc(e.message) + '</div>'; }
}

function helloBanner(title, text, actions) {
  return `<div class="hello"><div><h3>${title}</h3><p>${text}</p></div>${actions ? `<div class="hello-act">${actions}</div>` : ''}</div>`;
}
function statTile(icon, value, label, tone) {
  return `<div class="stat ${tone ? 't-' + tone : ''}"><span class="s-ico">${ico(icon)}</span><div><b>${value}</b><small>${label}</small></div></div>`;
}

/* ============ BOOT ============ */
async function boot() {
  renderAuthView();
  if (S.token) {
    try {
      S.me = await api('/auth/me');
      S.user = S.me;
    } catch (e) {
      S.token = null; S.user = null; S.me = null;
      localStorage.removeItem('bl_token'); localStorage.removeItem('bl_user');
    }
  }
  const parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
  const wanted = parts[0];
  if (S.user && isDash(wanted) && wanted === S.user.role) {
    history.replaceState({ bl: 1, idx: 0, v: 'landing', tab: null, conv: null }, '', '#/');   // keep a landing entry beneath
    NAVH.idx = 0;
    S.tab[wanted] = parts[1] || 'overview';
    S.conv = parts[2] ? Number(parts[2]) : null;
    renderShell(wanted);
    activate(wanted);
    NAVH.idx = 1;
    history.pushState({ bl: 1, idx: 1, v: wanted, tab: S.tab[wanted], conv: S.tab[wanted] === 'messages' ? S.conv : null }, '', location.hash);
    syncShell(wanted);
    renderNav();
    renderTab(wanted);
    refreshNavBadges();
  } else if (wanted === 'auth' && !S.user) {
    renderLanding();
    activate('auth');
    commit('auth', { replace: true });
    renderNav();
  } else {
    renderLanding();
    activate('landing');
    commit('landing', { replace: true });
    renderNav();
    loadPublicStats();
    if (S.user) refreshNavBadges();
  }
  setInterval(() => { if (S.user) refreshNavBadges(); }, 25000);
}
boot();
