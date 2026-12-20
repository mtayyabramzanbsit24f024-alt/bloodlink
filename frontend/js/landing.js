/* ============ LANDING VIEW (ZTA BloodLink) ============ */

function renderLanding() {
  const loggedIn = !!S.user;
  const groupChips = BLOOD_GROUPS.map(g => `<div class="group-chip${g === 'O-' ? ' universal' : ''}">${ico('droplet')}<b>${g}</b></div>`).join('');

  document.getElementById('view-landing').innerHTML = `
  <section class="hero-banner">
    <div class="hb-frame">
      <img src="img/hero.webp" width="1767" height="890" alt="ZTA BloodLink — Every drop can save a life. Connect with verified, nearby blood donors in minutes." fetchpriority="high" decoding="async">
      <button type="button" class="hb-hit hb-primary" onclick="${loggedIn ? `enterRole('${S.user.role}')` : `navRole('donor')`}" aria-label="${loggedIn ? 'Go to Dashboard' : 'Become a donor'}"></button>
      <button type="button" class="hb-hit hb-secondary" onclick="scrollToSec('how')" aria-label="How it works"></button>
    </div>
  </section>

  <section class="story" id="story" data-frames="144">
    <div class="story-pin">
      <canvas id="storyCanvas" aria-label="Animation: a blood drop travelling through a vein to a heart" role="img"></canvas>
      <div class="story-shade"></div>
      <div class="story-loader" id="storyLoader"><span></span></div>
      <div class="story-rail" id="storyRail" aria-hidden="true">
        <span class="sr-count"><b id="storyNum">01</b><i>/ 04</i></span>
        <div class="sr-dots"><i class="on"></i><i></i><i></i><i></i></div>
      </div>
      <div class="story-steps">
        <div class="story-step" data-from="0" data-to=".27"><div class="story-card"><span class="kick"><em>01</em> The journey</span><h2>It starts with <span class="hl">one drop.</span></h2><p>A single donation, given freely by someone like you.</p></div></div>
        <div class="story-step" data-from=".30" data-to=".57"><div class="story-card"><span class="kick"><em>02</em> The journey</span><h2>It travels <span class="hl">farther</span> than you think.</h2><p>Through every vein, it carries oxygen and a second chance.</p></div></div>
        <div class="story-step" data-from=".60" data-to=".86"><div class="story-card"><span class="kick"><em>03</em> The journey</span><h2>And reaches a <span class="hl">heart in need.</span></h2><p>Someone's mother, father, child or friend is waiting for it.</p></div></div>
        <div class="story-step final" data-from=".88" data-to="1.01"><div class="story-card"><span class="kick"><em>04</em> Be the reason</span><h2>Give blood.<br><span class="hl">Save lives.</span></h2><p>Join verified donors near you — it takes less than a minute to start.</p>
          <div class="story-cta">${loggedIn ? `<button class="btn btn-light btn-lg" onclick="enterRole('${S.user.role}')">${ico('dash')} Open dashboard</button>` : `<button class="btn btn-red btn-lg" onclick="navRole('donor')">${ico('droplet')} Become a Donor</button><button class="btn btn-outline-w btn-lg" onclick="navRole('recipient')">I need blood</button>`}</div></div></div>
      </div>
      <div class="story-bar"><i id="storyBar"></i></div>
      <div class="story-hint" id="storyHint">${ico('arrow')} Scroll to explore</div>
    </div>
  </section>

  <div class="section" id="groups" style="padding-top:58px">
    <div class="s-head"><span class="kick">Blood groups</span><h2>Every group. Every community.</h2><p>Search by blood group and area. Compatible matches can be filtered automatically.</p></div>
    <div class="groups">${groupChips}</div>
    <p class="groups-note">O− is the universal donor group — always in demand in emergencies.</p>
  </div>

  <div class="section" id="how">
    <div class="s-head"><span class="kick">How it works</span><h2>Help arrives in three simple steps</h2><p>No complicated forms. No waiting on phone calls.</p></div>
    <div class="steps">
      <div class="step"><span class="num">01</span><div class="sic">${ico('userplus')}</div><h3>Create your account</h3><p>Register as a donor or a recipient. Donors are quickly verified by our admin team before they appear in search.</p></div>
      <div class="step"><span class="num">02</span><div class="sic">${ico('search')}</div><h3>Find or send a request</h3><p>Recipients search verified donors by group and area and send a request in one click. Donors accept or decline.</p></div>
      <div class="step"><span class="num">03</span><div class="sic">${ico('handshake')}</div><h3>Connect and donate</h3><p>After acceptance, contacts unlock and a private chat opens. Both sides confirm and the donation is recorded.</p></div>
    </div>
  </div>

  <div class="section" id="features">
    <div class="s-head"><span class="kick">Features</span><h2>Built for real emergencies</h2><p>Everything you need to give or receive blood safely.</p></div>
    <div class="feat-grid">
      <div class="feat"><div class="fic">${ico('shield')}</div><h3>Verified donors only</h3><p>Admin reviews every donor before they appear in search results.</p></div>
      <div class="feat"><div class="fic">${ico('lock')}</div><h3>Privacy-first</h3><p>Donor contact details stay masked until the donor accepts your request.</p></div>
      <div class="feat"><div class="fic">${ico('zap')}</div><h3>Instant requests</h3><p>Send a request directly to a donor in one click and get notified at once.</p></div>
      <div class="feat"><div class="fic">${ico('message')}</div><h3>Private chat</h3><p>A secure conversation opens after acceptance, with quick “on my way” replies.</p></div>
      <div class="feat"><div class="fic">${ico('link')}</div><h3>Tamper-proof audit</h3><p>Every action is stored in a SHA-256 hash-chained log that can be verified.</p></div>
      <div class="feat"><div class="fic">${ico('chart')}</div><h3>Reports &amp; analytics</h3><p>Admins get reports by date, blood group, donor and recipient.</p></div>
    </div>
  </div>

  <div class="impact">
    <div><h2>Together, we are a lifeline for the community.</h2><p>Every registered donor and every fulfilled request makes the next emergency easier to handle.</p></div>
    <div class="impact-stats">
      <div class="imp"><b id="imDonors">—</b><small>Verified donors</small></div>
      <div class="imp"><b id="imRequests">—</b><small>Requests made</small></div>
      <div class="imp"><b id="imFulfilled">—</b><small>Lives saved</small></div>
    </div>
  </div>

  <div class="section" id="faq">
    <div class="s-head"><span class="kick">FAQs</span><h2>Questions? Answered.</h2></div>
    <div class="faq">
      <details open><summary>Who can see my phone number?</summary><p>Donors' numbers stay masked publicly. Recipients see a donor's real contact only after the donor accepts. Admin can see everything for oversight.</p></details>
      <details><summary>Why is my donor account pending?</summary><p>New donors are verified by admin before appearing in search. You will get a notification as soon as you are approved.</p></details>
      <details><summary>When is a donation counted as successful?</summary><p>After the donor and the recipient both confirm, and the admin finalizes the donation.</p></details>
      <details><summary>Can I turn myself off when I am unavailable?</summary><p>Yes. Donors have an availability switch on their dashboard. When it is off, nobody can send you a new request.</p></details>
    </div>
  </div>

  <div class="cta-band">
    <div><h2>${loggedIn ? 'Welcome back — someone may need you today.' : 'Ready to make a difference?'}</h2><p>${loggedIn ? 'Check your dashboard for new requests and messages.' : 'Join ZTA BloodLink today. It takes less than a minute.'}</p></div>
    <div class="cta-act">
      ${loggedIn
        ? `<button class="btn btn-light btn-lg" onclick="enterRole('${S.user.role}')">${ico('dash')} Open dashboard</button>`
        : `<button class="btn btn-light btn-lg" onclick="navRole('donor')">${ico('droplet')} Register as Donor</button>
           <button class="btn btn-outline-w btn-lg" onclick="navRole('recipient')">I need blood</button>`}
    </div>
  </div>

  <footer class="footer">
    <div class="footer-in">
      <div><div class="f-brand"><img src="img/logo.png" alt="ZTA BloodLink logo">ZTA BloodLink</div><p style="max-width:340px">Together for a healthier tomorrow. A modern platform to donate blood, request blood and connect with verified donors and recipients.</p></div>
      <div><h5>Explore</h5><a onclick="scrollToSec('how')">How it works</a><a onclick="scrollToSec('features')">Features</a><a onclick="scrollToSec('faq')">FAQs</a></div>
      <div><h5>Contact</h5><span class="fl">${ico('pin')} Lahore, Pakistan</span><span class="fl">${ico('mail')} support@bloodlink.pk</span></div>
    </div>
    <div class="copy"><span>© ${new Date().getFullYear()} ZTA BloodLink. All rights reserved.</span><span>Donate blood · Save lives</span></div>
  </footer>`;
  initStory();
  initReveal();
}

/* ============ SCROLL-DRIVEN 3D STORY (frame sequence on canvas) ============ */
const STORY = { imgs: [], loaded: 0, total: 0, cur: -1, raf: 0, ready: false, bound: false };
function initStory() {
  const sec = document.getElementById('story'); if (!sec) return;
  const canvas = document.getElementById('storyCanvas');
  STORY.total = Number(sec.dataset.frames); STORY.cur = -1; STORY.loaded = 0; STORY.ready = false;
  if (!STORY.imgs.length) {
    // load first frame immediately, then the rest in order
    for (let i = 1; i <= STORY.total; i++) {
      const im = new Image(); im.decoding = 'async';
      im.src = 'img/story/f' + String(i).padStart(3, '0') + '.webp';
      im.onload = () => { STORY.loaded++; if (i === 1) { sizeStory(); drawStory(0); } if (STORY.loaded === STORY.total) { STORY.ready = true; const l = document.getElementById('storyLoader'); if (l) l.classList.add('done'); } else { const b = document.querySelector('#storyLoader span'); if (b) b.style.width = (STORY.loaded / STORY.total * 100) + '%'; } };
      STORY.imgs.push(im);
    }
  } else { sizeStory(); drawStory(0); const l = document.getElementById('storyLoader'); if (l) l.classList.add('done'); }
  if (!STORY.bound) { STORY.bound = true; window.addEventListener('scroll', onStoryScroll, { passive: true }); window.addEventListener('resize', () => { sizeStory(); STORY.cur = -1; onStoryScroll(); }); }
  onStoryScroll();
}
function sizeStory() {
  const c = document.getElementById('storyCanvas'); if (!c) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr;
}
function drawStory(idx) {
  const c = document.getElementById('storyCanvas'); if (!c) return;
  let im = STORY.imgs[idx];
  if (!im || !im.complete || !im.naturalWidth) { for (let k = idx; k >= 0; k--) { if (STORY.imgs[k] && STORY.imgs[k].complete && STORY.imgs[k].naturalWidth) { im = STORY.imgs[k]; break; } } }
  if (!im || !im.naturalWidth) return;
  const ctx = c.getContext('2d'); const cw = c.width, ch = c.height;
  const iw = im.naturalWidth, ih = im.naturalHeight;
  if (cw / ch < 0.9) {
    // PHONE (portrait): a plain "cover" would blow the picture up 3x. Instead: soft blurred backdrop + the full picture
    // in the upper part of the screen (feathered edges), leaving the lower part for the text card.
    const tc = STORY.tiny || (STORY.tiny = document.createElement('canvas'));
    tc.width = 48; tc.height = Math.max(24, Math.round(48 * ch / cw));
    const t = tc.getContext('2d'); const tr = Math.max(tc.width / iw, tc.height / ih);
    t.drawImage(im, (tc.width - iw * tr) / 2, (tc.height - ih * tr) / 2, iw * tr, ih * tr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tc, 0, 0, cw, ch);
    const w = cw * 1.45, h = w * ih / iw, fc = STORY.fg || (STORY.fg = document.createElement('canvas'));
    fc.width = Math.ceil(w); fc.height = Math.ceil(h);
    const f = fc.getContext('2d'); f.globalCompositeOperation = 'source-over'; f.drawImage(im, 0, 0, w, h);
    f.globalCompositeOperation = 'destination-in';
    const g = f.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.22, '#000'); g.addColorStop(.78, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = g; f.fillRect(0, 0, w, h);
    const g2 = f.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(.14, '#000'); g2.addColorStop(.86, '#000'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = g2; f.fillRect(0, 0, w, h);
    ctx.drawImage(fc, (cw - w) / 2, ch * 0.30 - h / 2);
    return;
  }
  // DESKTOP: "cover", zoomed a little and nudged right so the drop / heart sits beside the text card, not behind it
  const wide = cw / ch > 1.15;
  const r = Math.max(cw / iw, ch / ih) * (wide ? 1.22 : 1.0);
  const w = iw * r, h = ih * r;
  const shift = wide ? Math.min((w - cw) / 2, cw * 0.11) : 0;
  ctx.drawImage(im, (cw - w) / 2 + shift, (ch - h) / 2, w, h);
}
function onStoryScroll() {
  if (STORY.raf) return;
  STORY.raf = requestAnimationFrame(() => {
    STORY.raf = 0;
    const sec = document.getElementById('story'); if (!sec || !sec.offsetParent) return;
    const rect = sec.getBoundingClientRect();
    const total = sec.offsetHeight - window.innerHeight;
    const p = Math.min(1, Math.max(0, -rect.top / total));
    const idx = Math.min(STORY.total - 1, Math.round(p * (STORY.total - 1)));
    if (idx !== STORY.cur) { STORY.cur = idx; drawStory(idx); }
    sec.classList.toggle('dark', p > 0.5);
    sec.querySelectorAll('.story-step').forEach(st => st.classList.toggle('on', p >= Number(st.dataset.from) && p < Number(st.dataset.to)));
    let cur = -1; sec.querySelectorAll('.story-step').forEach((st, k) => { if (st.classList.contains('on')) cur = k; });
    if (cur >= 0) { const n = document.getElementById('storyNum'); if (n) n.textContent = '0' + (cur + 1); document.querySelectorAll('#storyRail .sr-dots i').forEach((d, k) => d.classList.toggle('on', k === cur)); }
    const bar = document.getElementById('storyBar'); if (bar) bar.style.transform = 'scaleX(' + p + ')';
    const hint = document.getElementById('storyHint'); if (hint) hint.classList.toggle('hide', p > 0.04);
  });
}

/* ============ SCROLL REVEAL + PARALLAX ============ */
let REVEAL_IO;
function initReveal() {
  if (REVEAL_IO) REVEAL_IO.disconnect();
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const groups = ['.s-head', '.group-chip', '.step', '.feat', '.impact', '.imp', '.faq details', '.cta-band', '.footer-in > div'];
  const els = [];
  groups.forEach(sel => document.querySelectorAll('#view-landing ' + sel).forEach((el, k) => { el.classList.add('reveal'); el.style.setProperty('--d', (Math.min(k, 7) * 70) + 'ms'); els.push(el); }));
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  REVEAL_IO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); REVEAL_IO.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  els.forEach(e => REVEAL_IO.observe(e));
}
(function pageScroll() {
  let tick = 0;
  const run = () => {
    tick = 0;
    const y = window.scrollY;
    const bar = document.getElementById('pageProgress');
    if (bar) { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')'; }
    const nav = document.querySelector('.nav'); if (nav) nav.classList.toggle('scrolled', y > 24);
      };
  window.addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(run); }, { passive: true });
})();
