let regRole = 'donor';

function renderAuthView() {
  document.getElementById('view-auth').innerHTML = `
  <div class="auth-bg" aria-hidden="true"><i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i><i class="orb o4"></i><div class="auth-grid"></div><div class="auth-scrim"></div></div>
  <div class="auth-wrap">
    <div class="auth-card glass">
      <div class="auth-left">
        <div>
          <div class="auth-logo"><img src="img/logo.png" alt="ZTA BloodLink"></div>
          <h2>Save lives,<br>be a hero.</h2>
          <p>Together for a healthier community. Join thousands of people who give and receive blood on ZTA BloodLink.</p>
        </div>
        <div class="auth-points">
          <span>${ico('shield')} Every donor is verified</span>
          <span>${ico('lock')} Your contact stays private</span>
          <span>${ico('zap')} Requests reach donors instantly</span>
        </div>
      </div>
      <div class="auth-right">
        <div class="auth-tabs">
          <button class="auth-tab active" id="tabLogin" type="button" onclick="setAuthTab('login')">Sign In</button>
          <button class="auth-tab" id="tabRegister" type="button" onclick="setAuthTab('register')">Register</button>
        </div>
        <form id="loginForm" onsubmit="handleLogin(event)">
          <div class="auth-title">Welcome back</div>
          <div class="auth-sub">Sign in to your ZTA BloodLink account</div>
          <div class="form-grid">
            <div class="fg wide"><label for="loginIdentifier">Email or mobile number</label><input id="loginIdentifier" placeholder="you@example.com or 03xx-xxxxxxx" autocomplete="username" required></div>
            <div class="fg wide"><label for="loginPassword">Password</label>
              <div class="pw-wrap"><input id="loginPassword" type="password" placeholder="••••••••" autocomplete="current-password" required>
              <button type="button" class="pw-eye" onclick="togglePw('loginPassword',this)" aria-label="Show password">${ico('eye')}</button></div></div>
            <div class="fg wide"><button class="btn btn-red btn-lg btn-block" id="loginBtn" type="submit">Sign in ${ico('arrow')}</button></div>
          </div>
          <p class="auth-switch">New here? <a onclick="setAuthTab('register')">Create an account</a></p>
        </form>
        <form id="registerForm" style="display:none" onsubmit="handleRegister(event)">
          <div class="auth-title">Create your account</div>
          <div class="auth-sub">Join our life-saving community</div>
          <div class="role-toggle">
            <button type="button" class="role-opt active" id="roleDonor" onclick="pickRole('donor')"><span class="ri">${ico('droplet')}</span><span>Donor<small>I want to donate</small></span></button>
            <button type="button" class="role-opt" id="roleRecipient" onclick="pickRole('recipient')"><span class="ri">${ico('search')}</span><span>Recipient<small>I need blood</small></span></button>
          </div>
          <div class="form-grid">
            <div class="fg"><label for="regName">Full name</label><input id="regName" autocomplete="name" required maxlength="100"></div>
            <div class="fg"><label for="regEmail">Email</label><input id="regEmail" type="email" autocomplete="email" required></div>
            <div class="fg"><label for="regPhone">Phone</label><input id="regPhone" type="tel" autocomplete="tel" required maxlength="20" pattern="\\+?[0-9][0-9 \\-]{6,18}[0-9]" title="Enter a valid phone number"></div>
            <div class="fg"><label for="regBlood">Blood group</label><select id="regBlood" required><option value="">Select</option>${BLOOD_GROUPS.map(g => '<option>' + g + '</option>').join('')}</select></div>
            <div class="fg"><label for="regCity">City</label><input id="regCity" value="Lahore" required></div>
            <div class="fg"><label for="regArea">Area</label><input id="regArea" required></div>
            <div class="fg"><label for="regPassword">Password</label><div class="pw-wrap"><input id="regPassword" type="password" autocomplete="new-password" required minlength="8" maxlength="72" pattern="(?=.*[A-Za-z])(?=.*\\d).{8,72}" title="At least 8 characters with a letter and a number"><button type="button" class="pw-eye" onclick="togglePw('regPassword',this)" aria-label="Show password">${ico('eye')}</button></div></div>
            <div class="fg"><label for="regPassword2">Confirm password</label><input id="regPassword2" type="password" autocomplete="new-password" required minlength="8" maxlength="72"></div>
            <div class="fg wide pw-hint">Use at least 8 characters, with a letter and a number.</div>
            <div class="fg wide"><button class="btn btn-red btn-lg btn-block" id="regBtn" type="submit">Create account ${ico('arrow')}</button></div>
          </div>
          <p class="auth-switch">Already registered? <a onclick="setAuthTab('login')">Sign in</a></p>
        </form>
      </div>
    </div>
  </div>`;
}

function togglePw(id, btn) {
  const i = document.getElementById(id);
  const show = i.type === 'password';
  i.type = show ? 'text' : 'password';
  btn.innerHTML = ico(show ? 'eyeoff' : 'eye');
}

function setAuthTab(tab) {
  document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
  document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
}
function pickRole(role) {
  regRole = role;
  document.getElementById('roleDonor').classList.toggle('active', role === 'donor');
  document.getElementById('roleRecipient').classList.toggle('active', role === 'recipient');
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const label = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Signing in…';
  try {
    const identifier = document.getElementById('loginIdentifier').value.trim();
    const password = document.getElementById('loginPassword').value;
    const d = await api('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) });
    S.token = d.token; S.user = d.user;
    localStorage.setItem('bl_token', d.token);
    localStorage.setItem('bl_user', JSON.stringify(d.user));
    S.me = await api('/auth/me');
    document.getElementById('loginForm').reset();
    toast('Welcome back, ' + d.user.name, 'success');
    S.tab[d.user.role] = 'overview';
    // replace the login screen in history so "Back" from the dashboard never returns to the login form
    enterRole(d.user.role, { replace: true });
  } catch (err) { toast('✗ ' + err.message, 'error'); }
  finally { btn.disabled = false; btn.innerHTML = label; }
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = document.getElementById('regBtn');
  const label = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Creating account…';
  try {
    const p1 = document.getElementById('regPassword').value;
    const p2 = document.getElementById('regPassword2').value;
    if (p1 !== p2) throw new Error('Passwords do not match');
    const body = {
      role: regRole,
      name: document.getElementById('regName').value.trim(),
      email: document.getElementById('regEmail').value.trim(),
      phone: document.getElementById('regPhone').value.trim(),
      blood_group: document.getElementById('regBlood').value,
      city: document.getElementById('regCity').value.trim(),
      area: document.getElementById('regArea').value.trim(),
      password: p1
    };
    const d = await api('/auth/register', { method: 'POST', body: JSON.stringify(body) });
    toast('✓ ' + d.message + ' (' + d.user_code + ')', 'success');
    document.getElementById('registerForm').reset();
    document.getElementById('regCity').value = 'Lahore';
    setTimeout(() => setAuthTab('login'), 1400);
  } catch (err) { toast('✗ ' + err.message, 'error'); }
  finally { btn.disabled = false; btn.innerHTML = label; }
}
