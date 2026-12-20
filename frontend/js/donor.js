function donorReqCard(r) {
  const canAccept = r.status === 'pending';
  const canProgress = r.status === 'accepted';
  const canConfirm = ['accepted', 'in_progress'].includes(r.status) && !r.donor_confirmed;
  return `<div class="rq-card">
    <div class="rq-info" onclick="openRequestModal(${r.id})" style="cursor:pointer">
      <div class="blood-chip">${esc(r.blood_group)}</div>
      <div><b>${esc(r.recipient_name)} <span style="color:var(--muted);font-weight:600">(${esc(r.recipient_code)})</span></b>
      <small>${r.units} unit${r.units > 1 ? 's' : ''} · ${esc(r.hospital || 'Hospital n/a')} · ${timeAgo(r.created_at)}</small></div>
    </div>
    <div class="rq-acts">
      <span class="tag ${r.urgency === 'critical' ? 'red' : 'ok'}">${r.urgency}</span>${stTag(r.status)}
      ${canAccept ? `<button class="btn btn-green btn-xs" onclick="acceptReq(${r.id})">${ico('check')} Accept</button>
        <button class="btn btn-ghost btn-xs" onclick="declineReq(${r.id})">Decline</button>` : ''}
      ${canProgress ? `<button class="btn btn-dark btn-xs" onclick="progressReq(${r.id})">${ico('nav')} On the way</button>` : ''}
      ${canConfirm ? `<button class="btn btn-red btn-xs" onclick="openRequestModal(${r.id})">Confirm</button>` : ''}
      ${r.conversation_id ? `<button class="btn btn-ghost btn-xs" onclick="openChat(${r.conversation_id})">${ico('message')} Message</button>` : ''}
    </div></div>`;
}

async function renderDonorTab() {
  const tab = S.tab.donor;
  const body = document.getElementById('donorBody');
  if (tab === 'overview') {
    const reqs = await api('/requests/mine');
    const pending = reqs.filter(r => r.status === 'pending').length;
    const active = reqs.filter(r => ['accepted', 'in_progress', 'fulfillment_pending'].includes(r.status)).length;
    const done = reqs.filter(r => r.status === 'fulfilled').length;
    const first = (S.me.name || '').split(' ')[0];
    body.innerHTML = `
      ${helloBanner('Hello, ' + esc(first) + '!', pending ? 'You have <b>' + pending + '</b> pending request' + (pending > 1 ? 's' : '') + ' waiting for your response.' : 'Thank you for being a lifeline for your community.',
        pending ? `<button class="btn btn-light btn-sm" onclick="goTab('donor','requests')">${ico('inbox')} View requests</button>` : '')}
      ${!S.me.is_verified ? `<div class="banner warn">${ico('hourglass')}<span>Your account is pending admin verification. You will appear in search once approved.</span></div>` : ''}
      <div class="avail-card ${S.me.is_available ? 'on' : ''}">
        <div class="av-l"><span class="av-dot">${ico(S.me.is_available ? 'checkc' : 'xc')}</span>
        <div><h3>${S.me.is_available ? 'You are available to donate' : 'You are currently unavailable'}</h3>
        <p>${S.me.is_available ? 'Recipients can send you requests.' : 'Turn availability on to receive requests.'}</p></div></div>
        <button class="switch ${S.me.is_available ? 'on' : ''}" onclick="toggleAvail()" aria-label="Toggle availability"></button>
      </div>
      <div class="stats4">
        ${statTile('droplet', esc(S.me.blood_group || '—'), 'Blood Group')}
        ${statTile('inbox', pending, 'Pending', 'amber')}
        ${statTile('handshake', active, 'Active', 'blue')}
        ${statTile('checkc', done, 'Successful', 'green')}
      </div>
      <div class="panel">
        <div class="p-head"><div><h3>Recent Requests</h3><small>Requests sent to you</small></div>
        <button class="btn btn-ghost btn-sm" onclick="goTab('donor','requests')">View all ${ico('arrow')}</button></div>
        ${reqs.length ? reqs.slice(0, 4).map(r => donorReqCard(r)).join('') : '<div class="empty"><span class="e-ico">' + ico('inbox') + '</span>No requests yet.</div>'}
      </div>`;
  } else if (tab === 'requests') {
    const reqs = await api('/requests/mine');
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>Incoming Requests</h3><small>${reqs.length} total</small></div>
      <button class="btn btn-ghost btn-sm" onclick="renderTab('donor')">${ico('refresh')} Refresh</button></div>
      ${reqs.length ? reqs.map(r => donorReqCard(r)).join('') : '<div class="empty"><span class="e-ico">' + ico('inbox') + '</span>No requests yet.</div>'}
    </div>`;
  } else if (tab === 'messages') { await renderMessagesTab('donor'); }
  else if (tab === 'notifications') { await renderNotificationsTab('donor'); }
  else if (tab === 'profile') { body.innerHTML = renderProfileTab(); }
}

async function toggleAvail() {
  try {
    const r = await api('/donors/availability', { method: 'PATCH', body: JSON.stringify({ is_available: !S.me.is_available }) });
    S.me.is_available = r.is_available;
    toast(r.is_available ? '✓ Available' : 'Availability off', 'success');
    renderTab('donor');
  } catch (e) { toast('✗ ' + e.message, 'error'); }
}

let acceptInFlight = false;
async function acceptReq(id) {
  if (acceptInFlight) return;
  acceptInFlight = true;
  try {
    await api('/requests/' + id + '/accept', { method: 'POST' });
    toast('✓ Accepted — contacts revealed, chat opened', 'success');
    closeModal();
    await renderTab(S.user.role);
    refreshNavBadges();
  } catch (e) { toast('✗ ' + e.message, 'error'); }
  finally { acceptInFlight = false; }
}

let declineInFlight = false;
async function declineReq(id) {
  if (declineInFlight) return;
  declineInFlight = true;
  try {
    await api('/requests/' + id + '/decline', { method: 'POST' });
    toast('Declined', 'info');
    closeModal();
    await renderTab(S.user.role);
  } catch (e) { toast('✗ ' + e.message, 'error'); }
  finally { declineInFlight = false; }
}

/* ========== FIXED: progressReq with debounce ========== */
let progressInFlight = false;
async function progressReq(id) {
  if (progressInFlight) return;
  progressInFlight = true;
  try {
    await api('/requests/' + id + '/progress', { method: 'POST' });
    toast('✓ Marked as in progress', 'success');
    await renderTab(S.user.role);
  } catch (e) { toast('✗ ' + e.message, 'error'); }
  finally { progressInFlight = false; }
}

let confirmInFlight = false;
async function confirmReq(id) {
  if (confirmInFlight) return;
  confirmInFlight = true;
  try {
    const actual_date = document.getElementById('confDate')?.value || null;
    const units = document.getElementById('confUnits')?.value || null;
    const r = await api('/requests/' + id + '/confirm', { method: 'POST', body: JSON.stringify({ actual_date, units }) });
    toast(r.status === 'fulfillment_pending' ? '✓ Both confirmed — awaiting admin' : '✓ Donation confirmed', 'success');
    closeModal();
    await renderTab(S.user.role);
    refreshNavBadges();
  } catch (e) { toast('✗ ' + e.message, 'error'); }
  finally { confirmInFlight = false; }
}