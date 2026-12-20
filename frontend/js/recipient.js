function recipientReqCard(r) {
  const canConfirm = ['accepted', 'in_progress'].includes(r.status) && !r.recipient_confirmed;
  return `<div class="rq-card">
    <div class="rq-info" onclick="openRequestModal(${r.id})" style="cursor:pointer">
      <div class="blood-chip">${esc(r.blood_group)}</div>
      <div><b>${esc(r.donor_name)} <span style="color:var(--muted);font-weight:600">(${esc(r.donor_code)})</span></b>
      <small>${r.units} unit${r.units > 1 ? 's' : ''} · ${esc(r.hospital || 'Hospital n/a')} · ${timeAgo(r.created_at)}</small></div>
    </div>
    <div class="rq-acts">
      <span class="tag ${r.urgency === 'critical' ? 'red' : 'ok'}">${r.urgency}</span>${stTag(r.status)}
      ${canConfirm ? `<button class="btn btn-red btn-xs" onclick="openRequestModal(${r.id})">Confirm</button>` : ''}
      ${r.conversation_id ? `<button class="btn btn-ghost btn-xs" onclick="openChat(${r.conversation_id})">${ico('message')} Message</button>` : ''}
    </div></div>`;
}

async function renderRecipientTab() {
  const tab = S.tab.recipient;
  const body = document.getElementById('recipientBody');
  if (tab === 'overview') {
    const reqs = await api('/requests/mine');
    const pending = reqs.filter(r => r.status === 'pending').length;
    const active = reqs.filter(r => ['accepted', 'in_progress', 'fulfillment_pending'].includes(r.status)).length;
    const done = reqs.filter(r => r.status === 'fulfilled').length;
    const first = (S.me.name || '').split(' ')[0];
    body.innerHTML = `
      ${helloBanner('Hello, ' + esc(first) + '!', 'Need blood? Search verified donors near you and send a request in one click.',
        `<button class="btn btn-light btn-sm" onclick="goTab('recipient','donors')">${ico('search')} Find donors</button>`)}
      <div class="stats4">
        ${statTile('list', reqs.length, 'Total Requests')}
        ${statTile('hourglass', pending, 'Pending', 'amber')}
        ${statTile('handshake', active, 'Active', 'blue')}
        ${statTile('checkc', done, 'Fulfilled', 'green')}
      </div>
      <div class="panel">
        <div class="p-head"><div><h3>Recent Requests</h3><small>Your latest blood requests</small></div>
        <button class="btn btn-ghost btn-sm" onclick="goTab('recipient','requests')">View all ${ico('arrow')}</button></div>
        ${reqs.length ? reqs.slice(0, 4).map(r => recipientReqCard(r)).join('') : '<div class="empty"><span class="e-ico">' + ico('list') + '</span>No requests yet. Find a donor to send your first request.</div>'}
      </div>`;
  } else if (tab === 'donors') {
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>Find Verified Donors</h3><small>Contacts unlock after acceptance</small></div></div>
      <form class="filters" onsubmit="event.preventDefault();loadDonorDirectory()">
        <select id="fBlood" aria-label="Blood group"><option value="">All groups</option>${BLOOD_GROUPS.map(g => '<option>' + g + '</option>').join('')}</select>
        <input id="fArea" placeholder="Area" aria-label="Area">
        <input id="fQ" placeholder="Name or ID" aria-label="Name or ID">
        <label class="chk"><input type="checkbox" id="fCompat"> Compatible</label>
        <label class="chk"><input type="checkbox" id="fAvail" checked> Available</label>
        <button class="btn btn-red btn-sm" type="submit">${ico('search')} Search</button>
      </form>
      <div id="donorGrid" class="donor-grid"><div class="loading">Loading…</div></div>
    </div>`;
    await loadDonorDirectory();
  } else if (tab === 'requests') {
    const reqs = await api('/requests/mine');
    body.innerHTML = `<div class="panel">
      <div class="p-head"><div><h3>My Requests</h3><small>${reqs.length} total</small></div>
      <button class="btn btn-ghost btn-sm" onclick="renderTab('recipient')">${ico('refresh')} Refresh</button></div>
      ${reqs.length ? reqs.map(r => recipientReqCard(r)).join('') : '<div class="empty"><span class="e-ico">' + ico('list') + '</span>No requests yet.</div>'}
    </div>`;
  } else if (tab === 'messages') { await renderMessagesTab('recipient'); }
  else if (tab === 'notifications') { await renderNotificationsTab('recipient'); }
  else if (tab === 'profile') { body.innerHTML = renderProfileTab(); }
}

async function loadDonorDirectory() {
  const grid = document.getElementById('donorGrid');
  if (!grid) return;
  grid.innerHTML = '<div class="loading">Searching…</div>';
  try {
    const bg = document.getElementById('fBlood').value;
    const area = document.getElementById('fArea').value.trim();
    const q = document.getElementById('fQ').value.trim();
    const compat = document.getElementById('fCompat').checked;
    const avail = document.getElementById('fAvail').checked;
    const params = [];
    if (bg) params.push('blood_group=' + encodeURIComponent(bg));
    if (area) params.push('area=' + encodeURIComponent(area));
    if (q) params.push('q=' + encodeURIComponent(q));
    if (compat) params.push('compatible=1');
    if (avail) params.push('available=1');
    const r = await api('/donors/search?' + params.join('&'));
    S.donors = r.donors;
    if (!r.donors.length) { grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><span class="e-ico">' + ico('search') + '</span>No donors found. Try changing the filters.</div>'; return; }
    grid.innerHTML = r.donors.map(d => `
      <div class="donor-card">
        <div class="dc-top"><span class="avatar">${initials(d.name)}</span>
          <div style="flex:1"><b>${esc(d.name)}</b><small>${esc(d.donor_code)}</small></div>
          <span class="blood-chip sm">${esc(d.blood_group)}</span></div>
        <div class="dc-meta">
          <span>${ico('pin')} ${esc(d.city)}${d.area ? ', ' + esc(d.area) : ''}</span>
          <span>${ico('phone')} ${d.phone ? '<b style="color:var(--ok)">' + esc(d.phone) + '</b>' : esc(d.masked_phone || 'Hidden')}</span>
        </div>
        <div class="dc-tags">
          <span class="tag ${d.is_available ? 'ok' : 'gray'}">${d.is_available ? 'Available' : 'Busy'}</span>
          <span class="tag blue">${ico('shield')} Verified</span>
          ${d.has_accepted_request ? '<span class="tag ok">' + ico('phone') + ' Contact Revealed</span>' : ''}
        </div>
        <div class="dc-acts">
          <button class="btn btn-ghost btn-sm" onclick="openDonorProfile(${d.id})">${ico('user')} Profile</button>
          <button class="btn btn-red btn-sm" ${!d.is_available ? 'disabled' : ''} onclick="openSendRequest(${d.id})">${ico('send')} Request</button>
        </div>
      </div>`).join('');
  } catch (e) { grid.innerHTML = '<div class="empty" style="color:var(--red);grid-column:1/-1">' + esc(e.message) + '</div>'; }
}

/* ========== NEW: Donor Profile Modal ========== */
async function openDonorProfile(id) {
  openModal('Loading…', '<div class="loading">Loading profile…</div>');
  try {
    const d = await api('/donors/' + id);
    const phoneHtml = d.phone
      ? `<a href="tel:${esc(d.phone)}" style="color:var(--ok);font-weight:700">${ico('phone')} ${esc(d.phone)}</a>`
      : `<span style="color:var(--muted)">${esc(d.masked_phone || 'Hidden')}</span>`;
    const emailHtml = d.email
      ? `<a href="mailto:${esc(d.email)}" style="color:var(--red);font-weight:600">${esc(d.email)}</a>`
      : `<span style="color:var(--muted)">Hidden until accepted</span>`;

    const html = `
      <div class="m-sec" style="display:flex;gap:14px;align-items:center;padding-bottom:18px;border-bottom:1px solid var(--line2)">
        <div class="avatar" style="width:56px;height:56px;border-radius:16px;font-size:18px">${initials(d.name)}</div>
        <div style="flex:1">
          <div style="font-size:18px;font-weight:800">${esc(d.name)}</div>
          <div style="color:var(--muted);font-size:13px;font-family:monospace">${esc(d.donor_code)}</div>
        </div>
        <div class="blood-chip" style="width:56px;height:56px;font-size:16px">${esc(d.blood_group)}</div>
      </div>

      <div class="m-sec"><h4>Details</h4><dl class="kv">
        <dt>Blood Group</dt><dd>${esc(d.blood_group)}</dd>
        <dt>City</dt><dd>${esc(d.city || '—')}</dd>
        <dt>Area</dt><dd>${esc(d.area || '—')}</dd>
        <dt>Availability</dt><dd><span class="tag ${d.is_available ? 'ok' : 'gray'}">${d.is_available ? 'Available' : 'Busy'}</span></dd>
        <dt>Last Donation</dt><dd>${d.last_donation ? fmtD(d.last_donation) : '—'}</dd>
        <dt>Verification</dt><dd><span class="tag ok">${ico('check')} Verified</span></dd>
      </dl></div>

      <div class="m-sec"><h4>Contact Information</h4><dl class="kv">
        <dt>Phone</dt><dd>${phoneHtml}</dd>
        <dt>Email</dt><dd>${emailHtml}</dd>
      </dl></div>

      ${d.can_see_contact
        ? '<div class="banner okb">' + ico('checkc') + '<span>This donor accepted your request. Full contact details are now visible.</span></div>'
        : '<div class="banner warn">' + ico('lock') + '<span>Full contact details are revealed after the donor accepts your blood request.</span></div>'}

      <div class="m-sec" style="display:flex;gap:8px;flex-wrap:wrap">
        ${d.is_available ? `<button class="btn btn-red btn-sm" onclick="closeModal();openSendRequest(${d.id})">${ico('siren')} Send Blood Request</button>` : ''}
        ${d.phone ? `<a class="btn btn-green btn-sm" href="tel:${esc(d.phone)}">${ico('phone')} Call Now</a>` : ''}
        ${d.can_see_contact ? `<button class="btn btn-ghost btn-sm" onclick="closeModal();goTab('recipient','messages')">${ico('message')} Messages</button>` : ''}
      </div>`;

    document.getElementById('modalTitle').textContent = d.name + ' — Donor Profile';
    document.getElementById('modalBody').innerHTML = html;
  } catch (e) {
    document.getElementById('modalBody').innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>';
  }
}

/* ========== Send Blood Request form (shows phone if available) ========== */
function openSendRequest(donorId) {
  const d = S.donors.find(x => x.id === donorId);
  if (!d) return;
  const m = S.me;
  const phoneRow = d.phone
    ? `<dt>Phone</dt><dd><a href="tel:${esc(d.phone)}" style="color:var(--ok);font-weight:700">${ico('phone')} ${esc(d.phone)}</a></dd>`
    : `<dt>Phone</dt><dd><span style="color:var(--muted)">${esc(d.masked_phone || 'Hidden')}</span></dd>`;

  openModal('Send Blood Request → ' + d.name, `
    <div class="m-sec"><h4>Donor</h4>
      <div class="rq-info" style="margin-bottom:10px"><div class="blood-chip">${esc(d.blood_group)}</div>
      <div><b>${esc(d.name)}</b><small>${esc(d.donor_code)} · ${esc(d.city)}${d.area ? ', ' + esc(d.area) : ''}</small></div></div>
      <dl class="kv">${phoneRow}</dl>
    </div>
    <form onsubmit="sendRequest(event,${donorId})" class="form-grid">
      <div class="fg"><label>Blood Group</label>
        <select id="srGroup">${BLOOD_GROUPS.map(g => '<option' + ((m.blood_group || 'A+') === g ? ' selected' : '') + '>' + g + '</option>').join('')}</select></div>
      <div class="fg"><label>Units</label><input id="srUnits" type="number" min="1" value="${esc(m.required_units || 1)}" required></div>
      <div class="fg"><label>Hospital</label><input id="srHospital" value="${esc(m.hospital || '')}" required></div>
      <div class="fg"><label>Hospital Address</label><input id="srHospAddr" value="${esc(m.hospital_address || '')}"></div>
      <div class="fg"><label>City</label><input id="srCity" value="${esc(m.city || 'Lahore')}"></div>
      <div class="fg"><label>Area</label><input id="srArea" value="${esc(m.area || '')}"></div>
      <div class="fg"><label>Required Date</label><input id="srDate" type="date" value="${esc(m.required_date || todayStr())}"></div>
      <div class="fg"><label>Urgency</label><select id="srUrgency"><option value="normal">Normal</option><option value="critical">Critical</option></select></div>
      <div class="fg wide"><label>Notes</label><textarea id="srNotes" rows="2">${esc(m.notes || '')}</textarea></div>
      <div class="fg wide"><button class="btn btn-red btn-lg btn-block" type="submit">${ico('siren')} Send Request</button></div>
    </form>`);
}

async function sendRequest(e, donorId) {
  e.preventDefault();
  const body = {
    donor_id: donorId,
    blood_group: document.getElementById('srGroup').value,
    units: document.getElementById('srUnits').value,
    hospital: document.getElementById('srHospital').value.trim(),
    hospital_address: document.getElementById('srHospAddr').value.trim(),
    city: document.getElementById('srCity').value.trim(),
    area: document.getElementById('srArea').value.trim(),
    required_date: document.getElementById('srDate').value,
    urgency: document.getElementById('srUrgency').value,
    notes: document.getElementById('srNotes').value.trim()
  };
  try {
    const r = await api('/requests', { method: 'POST', body: JSON.stringify(body) });
    toast('✓ Request ' + r.request_code + ' sent', 'success');
    closeModal();
    await goTab('recipient', 'requests');
  } catch (err) { toast('✗ ' + err.message, 'error'); }
}

/* ========== openRequestModal — fixed visibility ========== */
async function openRequestModal(id) {
  openModal('Loading…', '<div class="loading">Loading…</div>');
  try {
    const isAdmin = S.user.role === 'admin';
    const data = await api(isAdmin ? '/admin/requests/' + id : '/requests/' + id);
    let r, rc, dn;
    if (isAdmin) {
      r = data.request;
      rc = { name: r.recipient_name, code: r.recipient_code, phone: r.recipient_phone, email: r.recipient_email, city: r.recipient_city, area: r.recipient_area };
      dn = { name: r.donor_name, code: r.donor_code, phone: r.donor_phone, email: r.donor_email, blood: r.donor_blood, city: r.donor_city, area: r.donor_area };
    } else {
      r = data.request;
      rc = { name: data.recipient.name, code: data.recipient.user_code, phone: data.recipient.phone, email: data.recipient.email, city: data.recipient.city, area: data.recipient.area };
      dn = { name: data.donor.name, code: data.donor.user_code, phone: data.donor.phone, email: data.donor.email, blood: data.donor.blood_group, city: data.donor.city, area: data.donor.area };
    }
    const role = S.user.role;
    const convId = data.conversation_id;

    const canDonorAct = role === 'donor' && r.status === 'pending';
    const canConfirm = (role === 'donor' && !r.donor_confirmed || role === 'recipient' && !r.recipient_confirmed) && ['accepted', 'in_progress'].includes(r.status);
    const canAdminFulfill = role === 'admin' && ['accepted', 'in_progress', 'fulfillment_pending'].includes(r.status);
    const canAdminProgress = role === 'admin' && r.status === 'accepted';
    const canAdminCancel = role === 'admin' && !['cancelled', 'expired', 'fulfilled'].includes(r.status);
    const isAdminWaiting = role === 'admin' && r.status === 'fulfillment_pending';
    const isWaitingForAdmin = role !== 'admin' && r.status === 'fulfillment_pending';

    let banner = '';
    if (isAdminWaiting) {
      banner = '<div class="banner warn">' + ico('hourglass') + '<span>Both parties have confirmed. Click <b>Mark Fulfilled</b> to finalize this donation.</span></div>';
    } else if (isWaitingForAdmin) {
      banner = '<div class="banner warn">' + ico('hourglass') + '<span>Waiting for admin verification. You will be notified once finalized.</span></div>';
    } else if (r.status === 'fulfilled') {
      banner = '<div class="banner okb">' + ico('checkc') + '<span>This donation is fulfilled and finalized.</span></div>';
    }

    const html = `
      ${banner}
      <div class="m-sec" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b style="font-family:var(--display);font-size:18px">${esc(r.request_code || ('#' + r.id))}</b> ${stTag(r.status)}</div>
      <div class="m-sec"><h4>Details</h4><dl class="kv">
        <dt>Blood Group</dt><dd>${esc(r.blood_group)} × ${r.units}</dd>
        <dt>Hospital</dt><dd>${esc(r.hospital || '—')}${r.hospital_address ? ', ' + esc(r.hospital_address) : ''}</dd>
        <dt>Location</dt><dd>${esc(r.area || '—')}, ${esc(r.city || '—')}</dd>
        <dt>Required Date</dt><dd>${fmtD(r.required_date)}</dd>
        <dt>Urgency</dt><dd><span class="tag ${r.urgency === 'critical' ? 'red' : 'ok'}">${esc(r.urgency)}</span></dd>
        ${r.notes ? '<dt>Instructions</dt><dd>' + esc(r.notes) + '</dd>' : ''}
        <dt>Confirmations</dt><dd>${[['Donor', r.donor_confirmed], ['Recipient', r.recipient_confirmed], ['Admin', r.admin_confirmed]].map(([n, v]) => '<span class="tag ' + (v ? 'ok' : 'gray') + '" style="margin-right:4px">' + ico(v ? 'check' : 'clock') + n + '</span>').join('')}</dd>
      </dl></div>
      <div class="m-sec"><h4>Recipient</h4><dl class="kv">
        <dt>Name</dt><dd>${esc(rc.name)} (${esc(rc.code)})</dd>
        <dt>Phone</dt><dd>${rc.phone ? '<a href="tel:' + esc(rc.phone) + '" style="color:var(--ok);font-weight:700">' + ico('phone') + ' ' + esc(rc.phone) + '</a>' : '<span style="color:var(--muted)">Hidden</span>'}</dd>
        <dt>Email</dt><dd>${rc.email ? esc(rc.email) : '<span style="color:var(--muted)">Hidden</span>'}</dd>
      </dl></div>
      <div class="m-sec"><h4>Donor</h4><dl class="kv">
        <dt>Name</dt><dd>${esc(dn.name)} (${esc(dn.code)})</dd>
        <dt>Blood</dt><dd>${esc(dn.blood || '—')}</dd>
        <dt>Phone</dt><dd>${dn.phone ? '<a href="tel:' + esc(dn.phone) + '" style="color:var(--ok);font-weight:700">' + ico('phone') + ' ' + esc(dn.phone) + '</a>' : '<span style="color:var(--muted)">Hidden until accepted</span>'}</dd>
        <dt>Email</dt><dd>${dn.email ? esc(dn.email) : '<span style="color:var(--muted)">Hidden until accepted</span>'}</dd>
      </dl></div>
      <div class="m-sec"><h4>History</h4><div class="hist">
        ${(data.history || []).map(h => `<div class="hist-item"><span class="dot"></span><div><b>${esc(h.status)}</b><small>${fmtDT(h.created_at)}${h.changed_by_name ? ' · ' + esc(h.changed_by_name) : ''}</small></div></div>`).join('') || '<small>No history</small>'}
      </div></div>
      ${canConfirm ? `<div class="confirm-box">
        <label>Date<input type="date" id="confDate" value="${todayStr()}"></label>
        <label>Units<input type="number" id="confUnits" min="1" value="${r.units}"></label>
        <button class="btn btn-red btn-sm" onclick="confirmReq(${r.id})">${ico('check')} Confirm Donation</button>
      </div>` : ''}
      <div class="m-sec" style="display:flex;gap:8px;flex-wrap:wrap">
        ${canDonorAct ? `<button class="btn btn-green btn-sm" onclick="acceptReq(${r.id})">${ico('check')} Accept</button>
          <button class="btn btn-ghost btn-sm" onclick="declineReq(${r.id})">${ico('x')} Decline</button>` : ''}
        ${role === 'donor' && r.status === 'accepted' ? `<button class="btn btn-dark btn-sm" onclick="progressReq(${r.id})">${ico('nav')} On the way</button>` : ''}
        ${canAdminFulfill ? `<button class="btn btn-green btn-sm" onclick="adminReqStatus(${r.id},'fulfilled')">${ico('check')} Mark Fulfilled</button>` : ''}
        ${canAdminProgress ? `<button class="btn btn-dark btn-sm" onclick="adminReqStatus(${r.id},'in_progress')">${ico('nav')} In Progress</button>` : ''}
        ${canAdminCancel ? `<button class="btn btn-ghost btn-sm btn-danger" onclick="if(confirm('Cancel this request?'))adminReqStatus(${r.id},'cancelled')">${ico('x')} Cancel</button>` : ''}
        ${convId ? `<button class="btn btn-ghost btn-sm" onclick="closeModal();openChat(${convId})">${ico('message')} Chat</button>` : ''}
      </div>`;
    document.getElementById('modalTitle').textContent = 'Request ' + (r.request_code || ('#' + r.id));
    document.getElementById('modalBody').innerHTML = html;
  } catch (e) { document.getElementById('modalBody').innerHTML = '<div class="empty" style="color:var(--red)">' + esc(e.message) + '</div>'; }
}