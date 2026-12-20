async function renderAdminTab() {
  const tab = S.tab.admin;
  const body = document.getElementById('adminBody');
  if (tab === 'overview') {
    const s = await api('/admin/stats');
    const logs = await api('/admin/audit');
    body.innerHTML = `
      ${helloBanner('Admin control centre', s.pending_verifications ? '<b>' + s.pending_verifications + '</b> donor' + (s.pending_verifications > 1 ? 's are' : ' is') + ' waiting for verification.' : 'Everything is up to date. No pending verifications.',
        s.pending_verifications ? `<button class="btn btn-light btn-sm" onclick="goTab('admin','verify')">${ico('shield')} Review now</button>` : '')}
      <div class="analytics-grid">
        ${[['users', s.total_donors, 'Donors', ''], ['user', s.total_recipients, 'Recipients', 'blue'], ['users', s.total_users, 'Users', ''], ['activity', s.available_donors, 'Available', 'green'],
          ['shield', s.verified_donors, 'Verified', 'green'], ['hourglass', s.pending_verifications, 'Pending Verify', 'amber'], ['siren', s.total_requests, 'Requests', ''], ['inbox', s.pending_requests, 'Pending Req', 'amber'],
          ['handshake', s.accepted_requests, 'Active', 'blue'], ['xc', s.declined_requests, 'Declined', ''], ['checkc', s.fulfilled_requests, 'Fulfilled', 'green'], ['message', s.active_conversations, 'Chats', 'purple']]
          .map(([i, v, l, t]) => statTile(i, v, l, t)).join('')}
      </div>
      <div class="panel">
        <div class="p-head"><div><h3>Recent Activity</h3><small>Latest entries from the audit log</small></div>
        <button class="btn btn-ghost btn-sm" onclick="goTab('admin','audit')">Full log ${ico('arrow')}</button></div>
        ${logs.slice(0, 7).map(l => `<div class="rq-card"><div class="rq-info"><div class="blood-chip sm">${esc((l.action || '?')[0])}</div>
          <div><b>${esc(l.action)}</b><small>${esc(l.entity || '')}#${esc(l.entity_id || '')} · ${timeAgo(l.created_at)}</small></div></div></div>`).join('') || '<div class="empty"><span class="e-ico">' + ico('activity') + '</span>No activity yet</div>'}
      </div>`;
  } else if (tab === 'donors' || tab === 'recipients') {
    const role = tab === 'donors' ? 'donor' : 'recipient';
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>All ${role === 'donor' ? 'Donors' : 'Recipients'}</h3><small>Search, verify and manage accounts</small></div></div>
      <form class="filters" onsubmit="event.preventDefault();loadAdminUsers('${role}')">
        <input id="u-${role}-q" placeholder="Search name, phone, email, ID" style="min-width:230px">
        ${role === 'donor' ? `<select id="u-${role}-ver"><option value="">All verification</option><option value="1">Verified</option><option value="0">Pending</option></select>` : ''}
        <select id="u-${role}-act"><option value="">All status</option><option value="1">Active</option><option value="0">Disabled</option></select>
        <button class="btn btn-red btn-sm" type="submit">${ico('search')} Search</button>
      </form>
      <div id="adminUsersBody"><div class="loading">Loading…</div></div>
    </div>`;
    await loadAdminUsers(role);
  } else if (tab === 'requests') {
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>Blood Requests</h3><small>Tap a row to see full details</small></div></div>
      <form class="filters" onsubmit="event.preventDefault();loadAdminRequests()">
        <select id="r-status"><option value="">All Status</option>${Object.keys(STATUS_META).map(s => `<option value="${s}">${STATUS_META[s][0]}</option>`).join('')}</select>
        <select id="r-group"><option value="">All Groups</option>${BLOOD_GROUPS.map(g => '<option>' + g + '</option>').join('')}</select>
        <input id="r-from" type="date" aria-label="From date"><input id="r-to" type="date" aria-label="To date">
        <input id="r-q" placeholder="Search…">
        <button class="btn btn-red btn-sm" type="submit">${ico('search')} Apply</button>
      </form>
      <div id="adminReqBody"><div class="loading">Loading…</div></div>
    </div>`;
    await loadAdminRequests();
  } else if (tab === 'verify') {
    const rows = await api('/admin/verifications');
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>Verification Queue</h3><small>${rows.length} pending</small></div>
      <button class="btn btn-ghost btn-sm" onclick="renderTab('admin')">${ico('refresh')} Refresh</button></div>
      ${rows.length ? rows.map(u => `<div class="rq-card">
        <div class="rq-info"><span class="avatar">${initials(u.name)}</span>
        <div><b>${esc(u.name)} · ${esc(u.phone)}</b><small>${esc(u.user_code)} · ${esc(u.blood_group)} · ${esc(u.area || '—')}, ${esc(u.city)}</small></div></div>
        <div class="rq-acts">
          <button class="btn btn-green btn-sm" onclick="verifyDonor(${u.id},'approve')">${ico('check')} Approve</button>
          <button class="btn btn-ghost btn-sm btn-danger" onclick="verifyDonor(${u.id},'reject')">${ico('x')} Reject</button>
        </div></div>`).join('') : '<div class="empty"><span class="e-ico">' + ico('shield') + '</span>All donors are verified</div>'}
    </div>`;
  } else if (tab === 'reports') {
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>Reports</h3><small>Filter by date and blood group</small></div></div>
      <form class="filters" onsubmit="event.preventDefault();runReports()">
        <input id="rep-from" type="date" aria-label="From date"><input id="rep-to" type="date" aria-label="To date">
        <select id="rep-group"><option value="">All Groups</option>${BLOOD_GROUPS.map(g => '<option>' + g + '</option>').join('')}</select>
        <button class="btn btn-red btn-sm" type="submit">${ico('chart')} Run report</button>
      </form>
      <div id="reportArea"><div class="empty"><span class="e-ico">${ico('chart')}</span>Choose filters and press <b>Run report</b></div></div>
    </div>`;
  } else if (tab === 'messages') { await renderMessagesTab('admin'); }
  else if (tab === 'notifications') { await renderNotificationsTab('admin'); }
  else if (tab === 'audit') {
    const rows = await api('/admin/audit');
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>Audit Log</h3><small>Hash-chained, tamper-evident record of every action</small></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" onclick="renderTab('admin')">${ico('refresh')} Refresh</button>
      <button class="btn btn-red btn-sm" onclick="verifyChain()">${ico('shield')} Verify Chain</button></div></div>
      <div id="chainResult" class="banner" style="display:none"></div>
      <div class="table-wrap"><table><thead><tr><th>#</th><th>Action</th><th>Entity</th><th>Data</th><th>Curr Hash</th><th>Time</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${r.id}</td><td><b>${esc(r.action)}</b></td><td>${esc(r.entity || '—')}#${esc(r.entity_id || '')}</td>
        <td style="color:var(--muted)">${esc(r.data || '—')}</td>
        <td style="font-family:ui-monospace,Menlo,monospace;font-size:11px;color:var(--red)">${esc((r.curr_hash || '').slice(0, 12))}…</td>
        <td style="color:var(--muted)">${timeAgo(r.created_at)}</td></tr>`).join('')}</tbody></table></div>
    </div>`;
  }
}

async function loadAdminUsers(role) {
  const box = document.getElementById('adminUsersBody');
  if (!box) return;
  box.innerHTML = '<div class="loading">Loading…</div>';
  try {
    const q = document.getElementById('u-' + role + '-q')?.value.trim() || '';
    const ver = document.getElementById('u-' + role + '-ver')?.value || '';
    const act = document.getElementById('u-' + role + '-act')?.value || '';
    let path = '/admin/users?role=' + role;
    if (q) path += '&q=' + encodeURIComponent(q);
    if (ver) path += '&verified=' + ver;
    if (act) path += '&active=' + act;
    const r = await api(path);
    if (!r.users.length) { box.innerHTML = '<div class="empty"><span class="e-ico">' + ico('users') + '</span>No users found.</div>'; return; }
    box.innerHTML = `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Email</th><th>Blood</th><th>City</th>${role === 'donor' ? '<th>Verified</th>' : ''}<th>Active</th><th>Actions</th></tr></thead>
    <tbody>${r.users.map(u => `<tr>
      <td style="font-family:ui-monospace,Menlo,monospace">${esc(u.user_code)}</td>
      <td><b>${esc(u.name)}</b></td>
      <td style="font-family:ui-monospace,Menlo,monospace">${esc(u.phone)}</td>
      <td>${esc(u.email || '—')}</td>
      <td><span class="blood-chip sm">${esc(u.blood_group || '—')}</span></td>
      <td>${esc(u.city)}</td>
      ${role === 'donor' ? `<td>${u.is_verified ? '<span class="tag ok">' + ico('check') + ' Verified</span>' : '<span class="tag amber">Pending</span>'}</td>` : ''}
      <td>${u.is_active ? '<span class="tag ok">Active</span>' : '<span class="tag red">Disabled</span>'}</td>
      <td><div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-xs" onclick="openAdminUser(${u.id})">View</button>
        ${role === 'donor' ? `<button class="btn btn-ghost btn-xs" onclick="adminPatchUser(${u.id},{is_verified:${u.is_verified ? 0 : 1}})">${u.is_verified ? 'Unverify' : 'Verify'}</button>` : ''}
        <button class="btn btn-ghost btn-xs" onclick="adminPatchUser(${u.id},{is_active:${u.is_active ? 0 : 1}})">${u.is_active ? 'Disable' : 'Enable'}</button>
      </div></td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { box.innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>'; }
}

async function openAdminUser(id) {
  openModal('Loading…', '<div class="loading">Loading…</div>');
  try {
    const d = await api('/admin/users/' + id);
    const u = d.user;
    document.getElementById('modalTitle').textContent = u.name + ' (' + u.user_code + ')';
    document.getElementById('modalBody').innerHTML = `
      <div class="m-sec"><h4>Profile</h4><dl class="kv">
        <dt>Name</dt><dd>${esc(u.name)}</dd><dt>Email</dt><dd>${esc(u.email || '—')}</dd>
        <dt>Phone</dt><dd>${esc(u.phone)}</dd><dt>Blood</dt><dd>${esc(u.blood_group || '—')}</dd>
        <dt>Location</dt><dd>${esc(u.city)}${u.area ? ', ' + esc(u.area) : ''}</dd>
        <dt>Role</dt><dd>${esc(u.role)}</dd>
        <dt>Status</dt><dd>${u.is_active ? 'Active' : 'Disabled'}</dd>
      </dl></div>
      <div class="m-sec"><h4>Recent Requests</h4>
        ${d.requests.length ? d.requests.map(r => `<div class="rq-card"><div class="rq-info"><div class="blood-chip sm">${esc(r.blood_group)}</div>
          <div><b>${esc(r.request_code)} · ${esc(r.donor_name)} → ${esc(r.recipient_name)}</b><small>${r.units} units</small></div></div>${stTag(r.status)}</div>`).join('') : '<div class="empty">No requests</div>'}</div>`;
  } catch (e) { document.getElementById('modalBody').innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>'; }
}

async function adminPatchUser(id, body) {
  try { await api('/admin/users/' + id, { method: 'PATCH', body: JSON.stringify(body) }); toast('✓ Updated', 'success'); await renderTab('admin'); }
  catch (e) { toast('✗ ' + e.message, 'error'); }
}
async function verifyDonor(id, action) {
  try { await api('/admin/verify/' + id, { method: 'POST', body: JSON.stringify({ action }) }); toast(action === 'approve' ? '✓ Approved' : 'Rejected', action === 'approve' ? 'success' : 'error'); await renderTab('admin'); }
  catch (e) { toast('✗ ' + e.message, 'error'); }
}

async function loadAdminRequests() {
  const box = document.getElementById('adminReqBody');
  if (!box) return;
  box.innerHTML = '<div class="loading">Loading…</div>';
  try {
    const p = [];
    const st = document.getElementById('r-status')?.value, bg = document.getElementById('r-group')?.value;
    const from = document.getElementById('r-from')?.value, to = document.getElementById('r-to')?.value, q = document.getElementById('r-q')?.value.trim();
    if (st) p.push('status=' + st);
    if (bg) p.push('blood_group=' + encodeURIComponent(bg));
    if (from) p.push('from=' + from);
    if (to) p.push('to=' + to);
    if (q) p.push('q=' + encodeURIComponent(q));
    const r = await api('/admin/requests?' + p.join('&'));
    if (!r.requests.length) { box.innerHTML = '<div class="empty"><span class="e-ico">' + ico('siren') + '</span>No requests found.</div>'; return; }
    box.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Req</th><th>Recipient</th><th>Donor</th><th>Blood</th><th>Units</th><th>Hospital</th><th>Status</th><th>Created</th></tr></thead>
    <tbody>${r.requests.map(x => `<tr class="clickable" onclick="openAdminRequest(${x.id})">
      <td><b>${esc(x.request_code)}</b></td>
      <td>${esc(x.recipient_name)}<br><small style="color:var(--muted)">${esc(x.recipient_code)}</small></td>
      <td>${esc(x.donor_name)}<br><small style="color:var(--muted)">${esc(x.donor_code)}</small></td>
      <td><span class="blood-chip sm">${esc(x.blood_group)}</span></td>
      <td><b>${x.units}</b></td>
      <td>${esc(x.hospital || '—')}</td>
      <td>${stTag(x.status)}</td>
      <td style="color:var(--muted)">${timeAgo(x.created_at)}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { box.innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>'; }
}

async function openAdminRequest(id) { await openRequestModal(id); }

async function adminReqStatus(id, status) {
  try { await api('/admin/requests/' + id + '/status', { method: 'PATCH', body: JSON.stringify({ status }) }); toast('✓ ' + status, 'success'); closeModal(); await renderTab('admin'); }
  catch (e) { toast('✗ ' + e.message, 'error'); }
}

async function verifyChain() {
  const el = document.getElementById('chainResult');
  el.style.display = 'flex';
  el.className = 'banner warn'; el.innerHTML = ico('hourglass') + '<span>Verifying…</span>';
  try {
    const r = await api('/admin/audit/verify');
    if (r.chain_valid) {
      el.className = 'banner okb';
      el.innerHTML = ico('checkc') + '<span>Chain valid — ' + r.total_entries + ' entries verified</span>';
      toast('✓ Audit chain verified', 'success');
    } else {
      el.className = 'banner bad';
      el.innerHTML = ico('alert') + '<span>Tampering detected at entry #' + esc(r.broken.id) + '</span>';
    }
  } catch (e) { el.className = 'banner bad'; el.innerHTML = ico('alert') + '<span>' + esc(e.message) + '</span>'; }
}

async function runReports() {
  const area = document.getElementById('reportArea');
  area.innerHTML = '<div class="loading">Running…</div>';
  try {
    const p = [];
    const from = document.getElementById('rep-from').value, to = document.getElementById('rep-to').value, bg = document.getElementById('rep-group').value;
    if (from) p.push('from=' + from);
    if (to) p.push('to=' + to);
    if (bg) p.push('blood_group=' + encodeURIComponent(bg));
    const r = await api('/admin/reports?' + p.join('&'));
    const total = r.by_status.reduce((a, x) => a + Number(x.c), 0);
    area.innerHTML = `
      <div class="stats4">
        ${statTile('siren', total, 'Total Requests')}
        ${statTile('checkc', r.by_status.find(x => x.status === 'fulfilled')?.c || 0, 'Fulfilled', 'green')}
      </div>
      <h4 class="sub-h">By Status</h4>
      <div class="table-wrap"><table><thead><tr><th>Status</th><th>Count</th></tr></thead>
        <tbody>${r.by_status.map(x => `<tr><td>${stTag(x.status)}</td><td><b>${x.c}</b></td></tr>`).join('') || '<tr><td colspan="2" class="empty">No data</td></tr>'}</tbody></table></div>
      <h4 class="sub-h">Top Donors</h4>
      <div class="table-wrap"><table><thead><tr><th>Donor</th><th>Code</th><th>Donations</th></tr></thead>
        <tbody>${r.top_donors.map(x => `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.user_code)}</td><td><b>${x.donations}</b></td></tr>`).join('') || '<tr><td colspan="3" class="empty">None</td></tr>'}</tbody></table></div>
      <h4 class="sub-h">Fulfilled Donations</h4>
      <div class="table-wrap"><table><thead><tr><th>Request</th><th>Donor</th><th>Recipient</th><th>Date</th></tr></thead>
        <tbody>${r.fulfilled.map(x => `<tr><td>${esc(x.request_code)}</td><td>${esc(x.donor_name)}</td><td>${esc(x.recipient_name)}</td><td>${fmtD(x.actual_donation_date)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">None</td></tr>'}</tbody></table></div>`;
  } catch (e) { area.innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>'; }
}