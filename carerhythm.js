/* CareRhythm (offline version)
   One page app. No server, no database, no internet needed.
   All data is saved on this device in localStorage. The only change from the online version:
   the email + password login is replaced by an optional 4-digit PIN lock (Settings). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CHECK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 6"/></svg>';

  /* =====================================================================
     Storage
     ===================================================================== */
  const KEY = 'cr-data-v1', PINKEY = 'cr-pin', FAILKEY = 'cr-fail';
  const blank = () => ({ v: 1, nid: 1, profile: {}, reminders: [], logs: [], health: [], appts: [], exercise: [] });
  let D = load();
  function load() { try { const j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) return Object.assign(blank(), j); } catch (e) {} return blank(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); if (window.crSync) window.crSync(); return true; } catch (e) { toast('Could not save. The phone storage may be full.'); return false; } }
  const nextId = () => D.nid++;
  const getPin = () => { try { return JSON.parse(localStorage.getItem(PINKEY)); } catch (e) { return null; } };
  const hasPin = () => !!getPin();
  const LASTB = 'cr-lastbackup', EMKEY = 'cr-emnum';
  /* Local emergency number (default 911). Kept outside the locked data so the Emergency button works on the lock screen. */
  const emNum = () => { try { const v = localStorage.getItem(EMKEY); if (v && /^[0-9+*#() \-]{2,20}$/.test(v)) return v; } catch (x) {} return '911'; };
  const emDial = () => emNum().replace(/[^0-9+*#]/g, '');
  function lastBackupLabel(long) {
    let d = null; try { d = localStorage.getItem(LASTB); } catch (x) {}
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) return (long ? 'Last backup made on this phone: ' : 'Last backup: ') + fMDY(parseYmd(d)) + '.';
    return long ? 'No backup has been made on this phone yet, so there may be nothing to restore.' : 'No backup made yet. Export one now.';
  }

  /* =====================================================================
     Helpers: text, dates, icons
     ===================================================================== */
  const e = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today0 = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const isoDay = d => d.getDay() || 7;
  const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const time12 = t => { const [h, m] = t.split(':').map(Number); return ((h % 12) || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const fMD = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const fMDY = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const fDMD = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const wk = d => d.toLocaleDateString('en-US', { weekday: 'short' });
  const mon = d => d.toLocaleDateString('en-US', { month: 'short' });
  const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
  const periodOf = t => { const h = +t.slice(0, 2); return h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : 'Evening'; };
  const runsOn = (days, iso) => String(days).split(',').includes(String(iso));
  const daysLabel = days => { const n = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], d = String(days).split(',').filter(Boolean); return d.length >= 7 ? 'Every day' : d.map(x => n[+x] || '').join(', '); };
  const daysSince = d => { if (!d) return null; const n = Math.round((today0() - parseYmd(d)) / 86400000); return n >= 0 ? n : null; };
  const untilLabel = ms => { const s = (ms - Date.now()) / 1000; if (s < 0) return 'Passed'; const d = Math.floor(s / 86400); if (d >= 1) return d === 1 ? 'Tomorrow' : 'In ' + d + ' days'; const h = Math.floor(s / 3600); return h >= 1 ? 'In ' + h + ' hr' : 'Soon'; };
  const byTime = (a, b) => a.time.localeCompare(b.time) || a.id - b.id;

  const ICONS = {
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>',
    bell: '<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 21a2 2 0 004 0"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
    pill: '<rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M9.5 8.5l6 6"/>',
    run: '<circle cx="14" cy="4" r="2"/><path d="M5 22l4-7 3 2v5M9 15l2-6 5 3 3-2M11 9L8 11"/>',
    heart: '<path d="M12 21s-8-5.3-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.7-8 11-8 11z"/>',
    sos: '<path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>',
    moon: '<path d="M21 13A9 9 0 1111 3a7 7 0 0010 10z"/>',
    check: '<path d="M5 12l5 5L20 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>',
    undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/>',
    print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 01-1-1v-6a2 2 0 012-2h14a2 2 0 012 2v6a1 1 0 01-1 1h-2M7 14h10v7H7z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>',
    flame: '<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-3 2-4 4-4 6-1-1-2-2-2-4-3 3-4 6-4 8 0 4 3 7 7 7z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    gear: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    back: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    up: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>'
  };
  const icon = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  const TYPE_ICON = { Medicine: 'pill', Exercise: 'run', Care: 'heart' };

  /* =====================================================================
     Data logic (was SQL in the PHP version)
     ===================================================================== */
  const activeRems = () => D.reminders.filter(r => r.active).sort(byTime);
  const isDone = (rid, date) => D.logs.some(l => l.rid === rid && l.date === date);
  const profile = () => D.profile || {};
  const cgName = () => (profile().caregiver || '').trim();

  function schedByWeekday() { const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 }; activeRems().forEach(r => String(r.days).split(',').forEach(d => { if (c[d] !== undefined) c[d]++; })); return c; }
  function doneByDate(from) { const o = {}; D.logs.forEach(l => { if (l.date >= from) o[l.date] = (o[l.date] || 0) + 1; }); return o; }
  function streaks() {
    const by = schedByWeekday(), done = doneByDate(ymd(addDays(today0(), -400)));
    const ok = d => { const n = by[isoDay(d)]; if (n === 0) return null; return (done[ymd(d)] || 0) >= n; };
    let cur = 0, t = today0(); if (ok(t) === false) t = addDays(t, -1);
    for (let i = 0; i < 400; i++) { const r = ok(t); if (r === true) cur++; else if (r === false) break; t = addDays(t, -1); }
    let best = 0, run = 0;
    for (let i = 399; i >= 0; i--) { const r = ok(addDays(today0(), -i)); if (r === true) { run++; best = Math.max(best, run); } else if (r === false) run = 0; }
    return [cur, best];
  }
  function bpInfo(s, d) {
    if (!s || !d) return null;
    if (s >= 180 || d >= 120) return ['crisis', 'Very high. Contact the care team or emergency services now.'];
    if (s >= 140 || d >= 90) return ['high', 'High. Tell the care team.'];
    if (s >= 130 || d >= 80) return ['elev', 'Above ideal. Mention it at the next check-up.'];
    if (s < 90 || d < 60) return ['low', 'Low. Tell the care team, especially if there is dizziness.'];
    return ['ok', 'In a typical range.'];
  }
  function todayItems() { const iso = isoDay(today0()); return activeRems().filter(r => runsOn(r.days, iso)); }
  function todayStats() { const t = ymd(today0()), items = todayItems(), done = items.filter(r => isDone(r.id, t)).length; return { total: items.length, done }; }
  function setDone(id, done) {
    const r = D.reminders.find(x => x.id === id && x.active); if (!r) return { pills: null, per: 1 };
    const t = ymd(today0()), has = isDone(id, t); let changed = false, delta = 0;
    if (done && !has) { D.logs.push({ rid: id, date: t, at: Date.now() }); changed = true; delta = -1; }
    if (!done && has) { D.logs = D.logs.filter(l => !(l.rid === id && l.date === t)); changed = true; delta = 1; }
    if (changed && r.pills_left !== null && r.pills_left !== undefined) r.pills_left = Math.max(0, r.pills_left + delta * (r.per || 1));
    save();
    return { pills: r.pills_left === undefined ? null : r.pills_left, per: r.per || 1 };
  }

  /* =====================================================================
     UI utilities: toast, sound, confetti, count-up
     ===================================================================== */
  window.toast = function (msg, action) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = CHECK + '<span></span>'; t.querySelector('span').textContent = msg;
    if (action) { const b = document.createElement('button'); b.className = 'sn sm'; b.type = 'button'; b.textContent = action.label; b.onclick = () => { action.fn(); t.remove(); }; t.appendChild(b); }
    $('#toasts').appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, action ? 12000 : 5200);
  };
  const toast = window.toast;
  function tone(freqs, gap = .22, dur = .2, vol = .22) {
    try { const a = new (window.AudioContext || window.webkitAudioContext)(); freqs.forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(a.destination); const t = a.currentTime + i * gap;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.start(t); o.stop(t + dur + .02); }); } catch (err) {}
  }
  const beep = () => tone([660, 880, 660]);
  function confetti() {
    if (reduce) return; const c = $('#confetti'), x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
    const cols = ['#5fe3c8', '#7cb6ff', '#ffcf7a', '#ff9aa8', '#b79cff'];
    const ps = Array.from({ length: 150 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .55, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 6, s: Math.random() * 8 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.random() * cols.length | 0] }));
    let f = 0; (function tick() { x.clearRect(0, 0, c.width, c.height);
      ps.forEach(p => { p.vy += .42; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - f / 130); x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (++f < 130) requestAnimationFrame(tick); else x.clearRect(0, 0, c.width, c.height); })();
  }
  function countUp(el, to) { if (!el) return; const from = parseInt(el.textContent, 10) || 0; if (reduce || from === to) { el.textContent = to; return; }
    const t0 = performance.now(); (function s(t) { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(s); })(t0); }
  function setRing(p) { const b = $('.ringbox .bar'); if (b) b.style.strokeDasharray = (p / 100 * 326.7) + ' 400'; }
  function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) { navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: 'assets/icons/icon-192.png' })).catch(() => { try { new Notification(title, { body }); } catch (x) {} }); return; }
      new Notification(title, { body });
    } catch (x) {}
  }

  /* Stars + theme (once) */
  (function () {
    const st = $('#stars'); if (st) for (let i = 0; i < 70; i++) { const s = document.createElement('i'); s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 3}s;opacity:${.4 + Math.random() * .6}`; st.appendChild(s); }
  })();

  /* =====================================================================
     Modals + confirm
     ===================================================================== */
  const openM = m => { m.hidden = false; }, closeM = m => { m.hidden = true; };
  let pendingFn = null;
  function ask(text, fn, yes) { pendingFn = fn; $('#confirmText').textContent = text; $('#confirmYes').textContent = yes || 'Yes, continue'; openM($('#confirmModal')); }
  document.addEventListener('click', ev => {
    const t = ev.target;
    const cl = t.closest('[data-close]');
    if (cl) closeM(cl.closest('.modal'));
    else if (t.classList.contains('modal') && t.id !== 'sess' && t.id !== 'alarmModal') closeM(t);
    if (t.closest('#sosBtn,[data-sos]')) openM($('#sosModal'));
    if (t.closest('#moreBtn')) openM($('#moreSheet'));
    if (t.closest('#confirmYes')) { const f = pendingFn; pendingFn = null; closeM($('#confirmModal')); if (f) f(); }
    const lk = t.closest('[data-lock]'); if (lk) { if (hasPin()) lockNow(); else { location.hash = '#/settings'; toast('Set a PIN here to lock the app.'); } }
    if (t.closest('.themeBtn')) { const n = document.documentElement.dataset.theme === 'soft' ? 'dusk' : 'soft'; document.documentElement.dataset.theme = n; try { localStorage.setItem('cr-theme', n); } catch (x) {} }
    const eb = t.closest('#enableNotifications'); if (eb) enableNotifications();
    const ex = t.closest('[data-export]'); if (ex) exportData();
    const pr = t.closest('[data-print-report]'); if (pr) printReport();
    const er = t.closest('[data-erase]'); if (er) ask('This erases ALL CareRhythm data on this device: reminders, history, health log, visits and profile. This cannot be undone. Export a backup first if you might need it.', () => { eraseAll(); }, 'Yes, erase everything');
    if (t.closest('#forgotPin')) { const i = $('#recoverInfo'); if (i) i.textContent = lastBackupLabel(true); openM($('#recoverModal')); }
    if (t.closest('#recoverErase')) { closeM($('#recoverModal')); ask('This erases ALL CareRhythm data on this device (reminders, history, health log, visits, profile) and removes the PIN. It cannot be undone. Continue?', () => { eraseAll(); }, 'Yes, erase and reset'); }
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') $$('.modal').forEach(m => { if (m.id !== 'sess') closeM(m); }); });

  /* =====================================================================
     PIN lock
     ===================================================================== */
  async function hashPin(pin, salt) {
    const s = salt + ':' + pin;
    try { if (window.crypto && crypto.subtle) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); } } catch (x) {}
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'f' + h.toString(16);
  }
  const randSalt = () => { const a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256); return [...a].map(b => b.toString(16).padStart(2, '0')).join(''); };
  async function checkPin(pin) { const p = getPin(); if (!p) return true; return (await hashPin(pin, p.salt)) === p.hash; }
  async function setPin(pin) { const salt = randSalt(); localStorage.setItem(PINKEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) })); }
  const unlocked = () => !hasPin() || sessionStorage.getItem('cr-ok') === '1';
  function lockNow() { sessionStorage.removeItem('cr-ok'); render(); }
  const failInfo = () => { try { return JSON.parse(localStorage.getItem(FAILKEY)) || { n: 0, until: 0 }; } catch (x) { return { n: 0, until: 0 }; } };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hasPin() && hiddenAt && Date.now() - hiddenAt > 120000 && sessionStorage.getItem('cr-ok') === '1') lockNow();
  });

  function authSide() {
    return `<section class="authside"><span class="brand"><span class="logo">${icon('heart')}</span>CareRhythm</span>
<h1>A calm routine for every recovery day.</h1>
<p>Medicine, exercise and care reminders for the people looking after a stroke survivor, all in one gentle place.</p>
<div class="breath" aria-hidden="true"><i></i><i></i><i></i><span class="in">Breathe in</span><span class="out">Breathe out</span></div>
<ul><li>${icon('pill')}Medicine times with pill stock and refill warnings</li><li>${icon('run')}Guided exercise sessions with a timer</li><li>${icon('calendar')}Doctor visits and therapy appointments</li></ul>
<details class="warncard"><summary><span class="wico">${icon('sos')}</span><span>Stroke warning signs one tap away<small>Tap to see the FAST signs</small></span></summary>
<ul class="fastmini"><li><b>F</b>Face drooping on one side</li><li><b>A</b>Arm weak or numb</li><li><b>S</b>Speech slurred or confused</li><li><b>T</b>Time to call emergency services now</li></ul></details></section>`;
  }

  let pinBuf = '', lockTimer = 0, busy = false;
  function lockScreen() {
    document.body.className = 'guest'; document.body.removeAttribute('data-notifications');
    document.title = 'Enter PIN | CareRhythm';
    $('#app').innerHTML = `<main class="wrap guestwrap"><div class="authwrap pinwrap">${authSide()}
<section class="authform"><div class="card"><h2>Welcome back</h2><p class="muted">Enter your PIN to open today's care plan.</p>
<div class="pindots" id="pinDots" role="img" aria-label="PIN digits entered"><i></i><i></i><i></i><i></i></div>
<p class="pinmsg" id="pinMsg" role="alert"></p>
<div class="pad" id="pinPad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}" aria-label="${n}">${n}</button>`).join('')}<button type="button" class="blank" tabindex="-1" aria-hidden="true"></button><button type="button" data-k="0" aria-label="0">0</button><button type="button" data-k="del" aria-label="Delete last digit">${icon('undo')}</button></div>
<div class="pinhelp"><button type="button" class="btn danger sm" data-sos>${icon('sos')}Emergency</button></div>
<div class="altrow"><span>Forgot your PIN?</span><button class="btn-outline" type="button" id="forgotPin">Recover access</button></div>
<p class="trust small">Your details stay on this phone. No internet or account is needed.</p></div></section></div></main>`;
    renderSOS(false); pinBuf = ''; busy = false; paintDots(); lockTick();
    clearInterval(lockTimer); lockTimer = setInterval(lockTick, 500);
  }
  function paintDots() { $$('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < pinBuf.length)); }
  function lockTick() {
    const m = $('#pinMsg'); if (!m) { clearInterval(lockTimer); return; }
    const f = failInfo(), left = Math.ceil((f.until - Date.now()) / 1000);
    $$('#pinPad button[data-k]').forEach(b => b.disabled = left > 0);
    if (left > 0) m.textContent = 'Too many attempts. Wait ' + left + ' seconds.'; else if (m.dataset.sticky !== '1') m.textContent = '';
  }
  async function pinKey(k) {
    if (busy || !$('#pinPad')) return; const f = failInfo(); if (f.until > Date.now()) return;
    if (k === 'del') { pinBuf = pinBuf.slice(0, -1); paintDots(); const m = $('#pinMsg'); m.dataset.sticky = ''; if (!(failInfo().until > Date.now())) m.textContent = ''; return; }
    if (pinBuf.length >= 4) return; pinBuf += k; paintDots(); if (pinBuf.length < 4) return;
    busy = true; const ok = await checkPin(pinBuf);
    if (ok) { try { localStorage.removeItem(FAILKEY); } catch (x) {} sessionStorage.setItem('cr-ok', '1'); clearInterval(lockTimer); render(); return; }
    const nf = failInfo(); nf.n = (nf.n || 0) + 1; if (nf.n >= 5) { nf.until = Date.now() + 30000; nf.n = 0; } try { localStorage.setItem(FAILKEY, JSON.stringify(nf)); } catch (x) {}
    const d = $('#pinDots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
    const m = $('#pinMsg'); m.dataset.sticky = '1'; m.textContent = 'Incorrect PIN. Try again.'; setTimeout(() => { if (m) m.dataset.sticky = ''; }, 1800);
    pinBuf = ''; setTimeout(() => { paintDots(); busy = false; lockTick(); }, 350);
  }
  document.addEventListener('click', ev => { const b = ev.target.closest('#pinPad button[data-k]'); if (b) pinKey(b.dataset.k); });
  document.addEventListener('keydown', ev => {
    if (!$('#pinPad') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (/^[0-9]$/.test(ev.key)) pinKey(ev.key); else if (ev.key === 'Backspace') pinKey('del');
  });

  function eraseAll() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(PINKEY); localStorage.removeItem(FAILKEY); sessionStorage.clear(); } catch (x) {}
    D = blank(); location.hash = '#/dashboard'; render(); toast('All data erased. You can start fresh.');
  }

  /* =====================================================================
     SOS modal
     ===================================================================== */
  function renderSOS(full) {
    const pf = full ? profile() : {}, tel = s => String(s).replace(/[^0-9+]/g, '');
    $('#sosHost').innerHTML = `<div class="modal" id="sosModal" hidden><div class="modal-card sosCard" role="dialog" aria-modal="true" aria-label="Emergency help">
 <h2>Possible stroke? Act FAST</h2>
 <ul class="fast"><li><b>F</b>Face drooping on one side</li><li><b>A</b>Arm weak or numb</li><li><b>S</b>Speech slurred or confused</li><li><b>T</b>Time to call emergency services now</li></ul>
 <p class="muted">Note the time symptoms started and tell the responders. Do not give food, drink or extra medicine unless a professional says so.</p>
 <div class="callrow"><a class="btn danger" href="tel:${e(emDial())}">${icon('phone')}Call ${e(emNum())}</a>
 ${pf.emergency_phone ? `<a class="btn" href="tel:${e(tel(pf.emergency_phone))}">${icon('phone')}${e(pf.emergency_name || 'Emergency contact')}</a>` : ''}
 ${pf.doctor_phone ? `<a class="btn ghost" href="tel:${e(tel(pf.doctor_phone))}">${icon('phone')}${e(pf.doctor_name || 'Doctor')}</a>` : ''}</div>
 <button class="btn ghost" type="button" data-close>Close</button></div></div>`;
  }

  /* =====================================================================
     Layout (was header.php + footer.php)
     ===================================================================== */
  const NAV = [['dashboard', 'home', 'Today'], ['reminders', 'bell', 'Reminders'], ['exercise', 'run', 'Exercise'], ['appointments', 'calendar', 'Visits'], ['health', 'pulse', 'Health'], ['history', 'chart', 'Progress'], ['profile', 'user', 'Profile'], ['settings', 'gear', 'Settings']];
  const TABS = NAV.slice(0, 4), MORE = NAV.slice(4);
  let flashMsg = null;
  const flash = (m, t = 'ok') => { flashMsg = { m, t }; };
  function layout(cur, inner) {
    const pf = profile(), pname = pf.patient_name || '', nm = cgName(), rday = daysSince(pf.stroke_date);
    const fl = flashMsg; flashMsg = null;
    const lockTitle = hasPin() ? 'Lock app' : 'Set a PIN';
    return `<div class="mtop"><a class="brand" href="#/dashboard"><span class="logo">${icon('heart')}</span>CareRhythm</a><div class="tools"><button type="button" class="sosTop" data-sos aria-label="Emergency help">${icon('sos')}SOS</button><button type="button" class="chip-btn themeBtn" aria-label="Switch theme">${icon('moon')}</button><button type="button" class="chip-btn" data-lock aria-label="${lockTitle}">${icon('lock')}</button></div></div>
<nav class="tabbar" aria-label="Main">${TABS.map(([f, ic, lb]) => `<a class="tab${cur === f ? ' on' : ''}" href="#/${f}"${cur === f ? ' aria-current="page"' : ''}>${icon(ic)}<span>${lb}</span></a>`).join('')}
<button type="button" class="tab${MORE.some(m => m[0] === cur) ? ' on' : ''}" id="moreBtn" aria-haspopup="dialog"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg><span>More</span></button></nav>
<div class="modal sheetmodal" id="moreSheet" hidden><div class="modal-card sheet" role="dialog" aria-modal="true" aria-label="More pages"><div class="morelinks">${MORE.map(([f, ic, lb]) => `<a href="#/${f}" class="${cur === f ? 'on' : ''}" data-close>${icon(ic)}<span>${lb}</span></a>`).join('')}</div><button class="btn ghost" type="button" data-close>Close</button></div></div>
<div class="shell"><aside class="side"><a class="brand" href="#/dashboard"><span class="logo">${icon('heart')}</span>CareRhythm</a>
<div class="pchip"><div class="av">${e((pname || nm || 'C').charAt(0).toUpperCase())}</div><div><b>${e(pname || 'Your patient')}</b><small>${rday !== null ? 'Recovery day ' + rday : 'Add stroke date in Profile'}</small></div></div>
<nav>${NAV.map(([f, ic, lb]) => `<a href="#/${f}" class="${cur === f ? 'on' : ''}">${icon(ic)}<span>${lb}</span></a>`).join('')}</nav>
<div class="sidefoot"><span class="small muted">Caregiver<br><b style="color:var(--ink)">${e(nm || 'Add name in Profile')}</b></span><div class="tools"><button type="button" class="chip-btn themeBtn" title="Switch theme" aria-label="Switch theme">${icon('moon')}</button><button type="button" class="chip-btn" data-lock title="${lockTitle}" aria-label="${lockTitle}">${icon('lock')}</button></div></div></aside>
<div class="content"><main class="wrap">${fl ? `<div class="flash ${e(fl.t)}" role="status">${e(fl.m)}</div>` : ''}${inner}</main>
<footer>CareRhythm is a reminder tool, not medical advice. Follow the patient's healthcare team.</footer></div></div>
<button class="sos" id="sosBtn" type="button" aria-label="Emergency help">${icon('sos')}<span>Emergency</span></button>`;
  }

  /* =====================================================================
     Pages
     ===================================================================== */
  const PAGES = {};

  /* ---- Today ---- */
  PAGES.dashboard = () => {
    const t = ymd(today0()), items = todayItems(), total = items.length, done = items.filter(r => isDone(r.id, t)).length, pct = total ? Math.round(done / total * 100) : 0;
    const [streak, best] = streaks(), pf = profile(), patient = pf.patient_name || '';
    const groups = { Morning: [], Afternoon: [], Evening: [] }; items.forEach(r => groups[periodOf(r.time)].push(r));
    const by = schedByWeekday(), dn = doneByDate(ymd(addDays(today0(), -6))), week = [];
    for (let i = 6; i >= 0; i--) { const d = addDays(today0(), -i), n = by[isoDay(d)], c = Math.min(dn[ymd(d)] || 0, n || 999); week.push({ l: wk(d), p: n ? Math.round(c / n * 100) : 0, n, t: i === 0 }); }
    const low = activeRems().filter(r => r.type === 'Medicine' && r.pills_left != null && Math.floor(r.pills_left / Math.max(1, r.per)) <= 5);
    const appt = D.appts.filter(a => new Date(a.at).getTime() >= Date.now()).sort((a, b) => a.at.localeCompare(b.at))[0];
    const bp = D.health.filter(h => h.sys).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0], bi = bp ? bpInfo(bp.sys, bp.dia) : null;
    const exMin = Math.round(D.exercise.filter(x => x.date >= ymd(addDays(today0(), -6))).reduce((s, x) => s + x.seconds, 0) / 60);
    const first = cgName().split(' ')[0];
    const taskHTML = r => { const dn = isDone(r.id, t); return `<div class="task t-${e(r.type)}${dn ? ' done' : ''}" data-id="${r.id}" data-time="${e(r.time)}" data-title="${e(r.title)}" data-type="${e(r.type)}">
<div class="tb">${icon(TYPE_ICON[r.type])}</div><div class="tx"><h3>${e(r.title)}</h3><div class="meta"><span class="tm">${time12(r.time)}</span><span class="pill">${e(r.type)}</span>${r.dose ? `<span>${e(r.dose)}</span>` : ''}${r.pills_left != null ? `<span class="stk${r.pills_left <= r.per * 5 ? ' lowstk' : ''}">${icon('box')}<b>${r.pills_left}</b> left</span>` : ''}${r.details ? `<span>${e(r.details)}</span>` : ''}</div></div>
<form class="doneForm" data-form="done" data-id="${r.id}"><input type="hidden" name="action" value="${dn ? 'undo' : 'done'}"><button class="chk" aria-label="${dn ? 'Undo completion' : 'Mark done'}">${icon('check')}</button></form></div>`; };
    const html = `<section class="hero sky rv" style="--i:0">
<div class="skyart" aria-hidden="true"><svg class="arc" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 118Q200 -60 400 118"/></svg><div class="orb" id="orb"></div>${skyExtras()}</div>
<div class="herotxt"><div class="clock" id="clock"></div>
<h1>${greeting()}${first ? ', ' + e(first) : ''}</h1>
<p>${patient ? e(patient) + "'s day at a glance. " : 'Your day at a glance. '}${total ? (total - done ? (total - done) + ' task' + ((total - done) > 1 ? 's' : '') + ' still to go.' : 'Everything is done. Rest well.') : 'Add the first reminder to begin.'}</p>
<div class="herobtns"><a class="btn" href="#/reminders">${icon('plus')}New reminder</a><a class="btn ghost" href="#/exercise">${icon('run')}Start exercise</a><button class="btn ghost" id="enableNotifications" type="button">${icon('bell')}Enable alerts</button></div></div>
<div class="ringbox" data-pct="${pct}"><svg viewBox="0 0 120 120"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fe3c8"/><stop offset="1" stop-color="#ffcf7a"/></linearGradient></defs><circle class="trk" cx="60" cy="60" r="52"/><circle class="bar" cx="60" cy="60" r="52"/></svg>
<div class="ringmid"><b><span id="pctN" data-count="${pct}">0</span>%</b><span>of today done</span></div></div></section>

<div class="grid" style="margin-bottom:18px">
<div class="card stat tilt rv" style="--i:1"><div class="bub">${icon('check')}</div><div><div class="num"><span id="doneN" data-count="${done}">0</span> / ${total}</div><div class="lbl">Tasks done today</div></div></div>
<div class="card stat flame tilt rv" style="--i:2"><div class="bub">${icon('flame')}</div><div><div class="num"><span id="streakN" data-count="${streak}">0</span> <small class="muted" style="font:600 14px 'Figtree'">days</small></div><div class="lbl">Care streak (best ${best})</div></div></div>
<div class="card stat gold tilt rv" style="--i:3"><div class="bub">${icon('timer')}</div><div><div class="num" data-count="${exMin}">0</div><div class="lbl">Exercise this week</div></div></div>
<div class="card stat tilt rv" style="--i:4"><div class="bub">${icon('bell')}</div><div><div class="num" id="leftN" data-count="${total - done}">0</div><div class="lbl">Still to do</div></div></div></div>

<div class="split"><div>
<div class="card rv" style="--i:5"><h2>Today's timeline</h2>
${!items.length ? `<div class="empty">${icon('bell')}<br>No reminders for today yet.<br><br><a class="btn sm" href="#/reminders">Add a reminder</a></div>` : Object.keys(groups).map(g => groups[g].length ? `<div class="period">${g}</div>` + groups[g].map(taskHTML).join('') : '').join('')}</div></div>

<div>
<div class="card rv" style="--i:6" id="nextBox"><h3>Up next</h3><div id="nextTitle" style="font-weight:700">${total ? '' : 'No tasks today'}</div><div class="cd" id="nextCd"></div></div>
<div class="card rv" style="--i:7"><h3>Next visit</h3>${appt ? (() => { const d = new Date(appt.at); return `<div class="visit"><div class="cal"><small>${mon(d)}</small><b>${d.getDate()}</b></div><div><b>${e(appt.title)}</b><div class="small muted">${time12(hm(d))}${appt.doctor ? ' with ' + e(appt.doctor) : ''}</div><span class="tag nx">${untilLabel(d.getTime())}</span></div></div>`; })() : `<p class="muted">No visit scheduled. <a href="#/appointments">Add one</a>.</p>`}</div>
${low.length ? `<div class="card rv" style="--i:8"><h3>Refill soon</h3>${low.map(r => { const d = Math.floor(r.pills_left / Math.max(1, r.per)); return `<div class="refill"><span>${icon('box')}${e(r.title)}</span><b>${d} dose${d === 1 ? '' : 's'} left</b></div>`; }).join('')}</div>` : ''}
<div class="card rv" style="--i:9"><h3>Last 7 days</h3><div class="week">${week.map(w => `<div class="col${w.p < 60 && w.n ? ' low' : ''}${w.t ? ' today' : ''}"><span class="pc">${w.n ? w.p + '%' : ''}</span><div class="bar" data-h="${w.n ? Math.max(w.p, 3) : 3}"></div><small>${w.l}</small></div>`).join('')}</div></div>
<div class="card rv" style="--i:10"><h3>Latest blood pressure</h3>${bp ? `<div class="bpv">${bp.sys}/${bp.dia} <small class="muted" style="font:600 13px 'Figtree'">mmHg</small></div><span class="st ${bi[0]}">${e(bi[1])}</span><p class="small muted" style="margin:10px 0 0">Logged ${fMD(parseYmd(bp.date))}. <a href="#/health">View trend</a></p>` : `<p class="muted">No readings yet. <a href="#/health">Add one</a>.</p>`}</div></div></div>`;
    return { title: 'Today', attr: true, html };
  };

  /* ---- Reminders ---- */
  PAGES.reminders = q => {
    const editId = +q.get('edit') || 0, edit = editId ? D.reminders.find(r => r.id === editId) : null;
    const rows = [...D.reminders].sort((a, b) => (b.active - a.active) || byTime(a, b));
    const sel = edit ? String(edit.days).split(',') : ['1', '2', '3', '4', '5', '6', '7'], dl = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun' };
    const html = `<div class="split"><div class="card rv" style="--i:0"><h2>${edit ? 'Edit reminder' : 'Add reminder'}</h2>
<form data-form="reminder">${edit ? `<input type="hidden" name="id" value="${edit.id}">` : ''}
<div class="form-row"><label>Type</label><div class="seg">${['Medicine', 'Exercise', 'Care'].map(t => `<label class="t-${t}"><input type="radio" name="type" value="${t}" ${(edit ? edit.type : 'Medicine') === t ? 'checked' : ''}><span>${icon(TYPE_ICON[t])}${t}</span></label>`).join('')}</div></div>
<div class="form-row"><label for="title">Task title</label><input id="title" name="title" value="${e(edit ? edit.title : '')}" placeholder="e.g. Blood thinner, 1 tablet" required></div>
<div class="row2"><div class="form-row"><label for="time">Time</label><input id="time" type="time" name="time" value="${e(edit ? edit.time : '08:00')}" required></div></div>
<div class="medbox" id="medbox"><div class="row2"><div class="form-row"><label for="dose">Dose</label><input id="dose" name="dose" value="${e(edit ? edit.dose || '' : '')}" placeholder="e.g. 5 mg"></div>
<div class="form-row"><label for="pills_per_dose">Pills per dose</label><input id="pills_per_dose" type="number" name="pills_per_dose" min="1" max="20" value="${edit ? edit.per || 1 : 1}"></div></div>
<div class="form-row"><label for="pills_left">Pills left in the box (optional)</label><input id="pills_left" type="number" name="pills_left" min="0" value="${edit && edit.pills_left != null ? edit.pills_left : ''}" placeholder="We will warn you before it runs out"></div></div>
<div class="form-row"><label>Repeat on</label><div class="days">${Object.keys(dl).map(k => `<label><input type="checkbox" name="days" value="${k}" ${sel.includes(k) ? 'checked' : ''}><span>${dl[k]}</span></label>`).join('')}</div></div>
<div class="form-row"><label for="details">Details (optional)</label><textarea id="details" name="details" placeholder="Instructions from the care team">${e(edit ? edit.details || '' : '')}</textarea></div>
<div class="callrow" style="margin:0"><button type="submit">${icon('check')}${edit ? 'Save changes' : 'Add reminder'}</button>${edit ? `<a class="btn ghost" href="#/reminders">Cancel</a>` : ''}</div></form></div>

<div class="card rv" style="--i:1"><h2>Saved reminders</h2>
${!rows.length ? `<div class="empty">${icon('bell')}<br>No reminders yet. Add the first one on the left.</div>` : `
<div class="filters" id="filters"><button type="button" class="on" data-f="all">All</button>${['Medicine', 'Exercise', 'Care'].map(t => `<button type="button" data-f="${t}">${t}</button>`).join('')}</div>
<div class="form-row" style="margin-top:4px"><input id="q" type="search" placeholder="Search reminders"></div>
${rows.map(r => `<div class="task rem t-${e(r.type)}${r.active ? '' : ' done'}" data-type="${e(r.type)}" data-search="${e((r.title + ' ' + (r.details || '')).toLowerCase())}">
<div class="tb">${icon(TYPE_ICON[r.type])}</div><div class="tx"><h3>${e(r.title)}</h3><div class="meta"><span class="tm">${time12(r.time)}</span><span>${e(daysLabel(r.days))}</span>${r.dose ? `<span>${e(r.dose)}</span>` : ''}${r.pills_left != null ? `<span class="stk${r.pills_left <= r.per * 5 ? ' lowstk' : ''}">${icon('box')}<b>${r.pills_left}</b> left</span>` : ''}${r.active ? '' : '<span class="tag">Paused</span>'}</div></div>
<div class="acts"><form class="inline" data-form="toggle" data-id="${r.id}"><button class="icon-act" title="${r.active ? 'Pause' : 'Resume'}">${icon(r.active ? 'undo' : 'bell')}</button></form>
<a class="btn icon-act" href="#/reminders?edit=${r.id}" title="Edit">${icon('edit')}</a>
<form data-form="delete-reminder" data-id="${r.id}" data-confirm="Delete &quot;${e(r.title)}&quot; and its history? This cannot be undone."><button class="icon-act del" title="Delete">${icon('trash')}</button></form></div></div>`).join('')}`}</div></div>`;
    return { title: 'Reminders', html };
  };

  /* ---- Exercise ---- */
  const ROUTINES = [
    { n: 'Deep breathing', i: 'heart', d: 'Slow belly breaths to relax before other exercises.', a: 'Breathe in', as: 4, b: 'Breathe out', bs: 6, reps: 8, sets: 1, rest: 10 },
    { n: 'Seated arm raise', i: 'run', d: 'Lift the arm slowly to shoulder height, hold, and lower. Use the stronger arm to help.', a: 'Raise and hold', as: 5, b: 'Lower slowly', bs: 5, reps: 8, sets: 2, rest: 30 },
    { n: 'Hand squeeze', i: 'pill', d: 'Squeeze a soft ball or rolled towel to train grip.', a: 'Squeeze', as: 4, b: 'Release', bs: 3, reps: 10, sets: 2, rest: 30 },
    { n: 'Ankle pumps', i: 'run', d: 'Move the feet up and down while seated or lying down.', a: 'Toes up', as: 3, b: 'Toes down', bs: 3, reps: 12, sets: 2, rest: 20 },
    { n: 'Seated marching', i: 'run', d: 'Lift one knee at a time while sitting tall in a sturdy chair.', a: 'Lift the knee', as: 3, b: 'Lower', bs: 3, reps: 10, sets: 2, rest: 30 },
    { n: 'Shoulder rolls', i: 'heart', d: 'Gentle circles to loosen the neck and shoulders.', a: 'Roll back', as: 4, b: 'Relax', bs: 3, reps: 8, sets: 1, rest: 15 }];
  PAGES.exercise = () => {
    const by = {}; D.exercise.forEach(x => { if (x.date >= ymd(addDays(today0(), -6))) by[x.date] = (by[x.date] || 0) + x.seconds; });
    const mx = Math.max(60, ...Object.values(by)), week = [];
    for (let i = 6; i >= 0; i--) { const d = addDays(today0(), -i), s = by[ymd(d)] || 0; week.push({ l: wk(d), m: Math.round(s / 60), h: Math.max(3, Math.round(s / mx * 100)), t: i === 0 }); }
    const html = `<div class="hero rv" style="--i:0;grid-template-columns:1fr"><div class="herotxt"><h1>Guided exercise</h1><p>Pick a gentle routine and follow the breathing circle. Only do exercises the therapist or doctor has approved, and stop if there is pain, dizziness or shortness of breath.</p></div></div>
<div class="split"><div class="grid" id="exApp">${ROUTINES.map((r, i) => `<div class="card rt tilt rv t-Exercise" style="--i:${i + 1}"><div class="tb">${icon(r.i)}</div><h3>${e(r.n)}</h3><p class="muted small">${e(r.d)}</p>
<div class="row2"><div><label>Sets</label><input type="number" min="1" max="6" value="${r.sets}" data-sets></div><div><label>Reps</label><input type="number" min="1" max="30" value="${r.reps}" data-reps></div></div>
<button type="button" class="startEx" data-i="${i}" style="margin-top:14px;width:100%">${icon('timer')}Start</button></div>`).join('')}</div>
<div class="card rv" style="--i:8"><h3>Minutes per day</h3><div class="week">${week.map(w => `<div class="col${w.t ? ' today' : ''}"><span class="pc">${w.m || ''}</span><div class="bar" data-h="${w.h}"></div><small>${w.l}</small></div>`).join('')}</div></div></div>`;
    return { title: 'Exercise', html };
  };

  /* ---- Doctor visits ---- */
  PAGES.appointments = () => {
    const now = Date.now(), all = [...D.appts].sort((a, b) => a.at.localeCompare(b.at));
    const upc = all.filter(a => new Date(a.at).getTime() >= now), past = all.filter(a => new Date(a.at).getTime() < now).reverse().slice(0, 8);
    const html = `<div class="split"><div>
<div class="card rv" style="--i:0"><h2>Upcoming visits</h2>
${!upc.length ? `<div class="empty">${icon('calendar')}<br>No upcoming visits. Add check-ups, therapy and lab tests here.</div>` : ''}
${upc.map(a => { const d = new Date(a.at); return `<div class="task t-Care"><div class="cal"><small>${mon(d)}</small><b>${d.getDate()}</b></div>
<div class="tx"><h3>${e(a.title)}</h3><div class="meta"><span class="tm">${wk(d)}, ${time12(hm(d))}</span>${a.doctor ? `<span>${e(a.doctor)}</span>` : ''}${a.place ? `<span>${e(a.place)}</span>` : ''}<span class="tag nx cdv" data-ts="${Math.floor(d.getTime() / 1000)}">${untilLabel(d.getTime())}</span></div>${a.notes ? `<div class="small muted">${e(a.notes)}</div>` : ''}</div>
<form data-form="delete-visit" data-id="${a.id}" data-confirm="Delete &quot;${e(a.title)}&quot;?"><button class="icon-act del" title="Delete">${icon('trash')}</button></form></div>`; }).join('')}</div>
${past.length ? `<div class="card rv" style="--i:1"><h3>Earlier visits</h3>${past.map(a => `<div class="refill"><span>${icon('calendar')}${e(a.title)}</span><b class="muted">${fMDY(new Date(a.at))}</b></div>`).join('')}</div>` : ''}</div>
<div class="card rv" style="--i:2"><h2>Add a visit</h2><form data-form="visit">
<div class="form-row"><label for="title">What is it for?</label><input id="title" name="title" placeholder="Neurologist check-up" required></div>
<div class="row2"><div class="form-row"><label for="date">Date</label><input id="date" type="date" name="date" min="${ymd(today0())}" required></div><div class="form-row"><label for="time">Time</label><input id="time" type="time" name="time" required></div></div>
<div class="row2"><div class="form-row"><label for="doctor">Doctor or therapist</label><input id="doctor" name="doctor"></div><div class="form-row"><label for="place">Place</label><input id="place" name="place"></div></div>
<div class="form-row"><label for="notes">Questions to ask</label><textarea id="notes" name="notes" placeholder="Write down questions or things to bring"></textarea></div>
<button type="submit">${icon('plus')}Add visit</button></form></div></div>`;
    return { title: 'Doctor visits', html };
  };

  /* ---- Health log ---- */
  const MOODS = { Great: '😄', Good: '🙂', Okay: '😐', Tired: '😴', Unwell: '🤒' };
  PAGES.health = () => {
    const logs = [...D.health].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const pts = logs.filter(l => l.sys && l.dia).slice(0, 14).reverse().map(l => ({ s: l.sys, d: l.dia, l: fMD(parseYmd(l.date)) }));
    const avg = pts.length ? { s: Math.round(pts.reduce((a, p) => a + p.s, 0) / pts.length), d: Math.round(pts.reduce((a, p) => a + p.d, 0) / pts.length) } : null;
    const html = `<div class="split"><div>
<div class="card rv" style="--i:0"><h2>Blood pressure trend</h2>
${pts.length >= 2 ? `<canvas class="chart" id="bpchart" data-pts="${e(JSON.stringify(pts))}"></canvas><p class="small muted" style="margin:8px 0 0"><span style="color:var(--a1)">●</span> Systolic &nbsp; <span style="color:var(--a2)">●</span> Diastolic &nbsp; Average of last ${pts.length}: <b>${avg.s}/${avg.d}</b></p>` : `<div class="empty">${icon('pulse')}<br>Add two or more readings to see the trend.</div>`}</div>
<div class="card rv" style="--i:1"><h2>Previous entries</h2>
${!logs.length ? '<div class="empty">No health notes saved yet.</div>' : `<div class="tablewrap"><table><thead><tr><th>Date</th><th>BP</th><th>Pulse</th><th>Mood</th><th>Notes</th><th></th></tr></thead><tbody>
${logs.map(l => { const bi = bpInfo(l.sys, l.dia); return `<tr><td data-label="Date">${fMDY(parseYmd(l.date))}</td>
<td data-label="Blood pressure">${l.sys ? `<b>${l.sys}/${l.dia}</b><br><span class="st ${bi[0]}">${e(bi[1])}</span>` : '—'}</td>
<td data-label="Pulse">${l.pulse ? l.pulse + ' bpm' : '—'}</td><td data-label="Mood">${l.mood ? (MOODS[l.mood] || '') + ' ' + e(l.mood) : '—'}</td><td data-label="Notes">${e(l.notes || '—')}</td>
<td class="act"><form data-form="delete-health" data-id="${l.id}" data-confirm="Delete this health entry?"><button class="icon-act del" title="Delete">${icon('trash')}</button></form></td></tr>`; }).join('')}</tbody></table></div>`}</div></div>

<div class="card rv" style="--i:2"><h2>New entry</h2><p class="muted small">Record only what the care team asked for. Reference labels are not a diagnosis.</p>
<form data-form="health"><div class="row2"><div class="form-row"><label for="sys">Systolic (top)</label><input id="sys" type="number" name="sys" min="60" max="260" placeholder="120"></div><div class="form-row"><label for="dia">Diastolic (bottom)</label><input id="dia" type="number" name="dia" min="30" max="160" placeholder="80"></div></div>
<div class="form-row"><label for="pulse">Pulse (bpm)</label><input id="pulse" type="number" name="pulse" min="20" max="220" placeholder="72"></div>
<div class="form-row"><label>Mood today</label><div class="seg mood">${Object.keys(MOODS).map(k => `<label title="${k}"><input type="radio" name="mood" value="${k}"><span>${MOODS[k]}</span></label>`).join('')}</div></div>
<div class="form-row"><label for="notes">Notes</label><textarea id="notes" name="notes" placeholder="Sleep, appetite, speech, walking, anything new"></textarea></div>
<button type="submit">${icon('check')}Save entry</button></form></div></div>`;
    return { title: 'Health log', html };
  };

  /* ---- Progress ---- */
  PAGES.history = () => {
    const by = schedByWeekday(), mondayOffset = (isoDay(today0()) - 1), start = addDays(today0(), -mondayOffset - 77), dn = doneByDate(ymd(start)), cells = [], tt = today0().getTime();
    for (let i = 0; i < 84; i++) { const d = addDays(start, i); if (d.getTime() > tt) { cells.push({ c: 'none', t: '' }); continue; }
      const n = by[isoDay(d)], dd = Math.min(dn[ymd(d)] || 0, n || 999), p = n ? dd / n : 0, l = !n || !dd ? 0 : (p < .34 ? 1 : p < .67 ? 2 : p < 1 ? 3 : 4);
      cells.push({ c: l ? 'l' + l : '', t: fDMD(d) + (n ? ': ' + dd + ' of ' + n + ' done' : ': nothing scheduled') }); }
    const sch = { Medicine: 0, Exercise: 0, Care: 0 };
    activeRems().forEach(x => { for (let i = 0; i < 30; i++) { const d = addDays(today0(), -i); if (ymd(d) >= (x.created || '0000') && runsOn(x.days, isoDay(d))) sch[x.type]++; } });
    const from30 = ymd(addDays(today0(), -29)), dn30 = { Medicine: 0, Exercise: 0, Care: 0 };
    D.logs.forEach(l => { if (l.date >= from30) { const r = D.reminders.find(x => x.id === l.rid); if (r) dn30[r.type]++; } });
    const S = Object.values(sch).reduce((a, b) => a + b, 0); let Dn = 0; Object.keys(sch).forEach(k => Dn += Math.min(dn30[k], sch[k])); const rate = S ? Math.round(Dn / S * 100) : 0;
    const allN = D.logs.length, [cur, best] = streaks(), pf = profile();
    const html = `<div class="hero rv" style="--i:0;grid-template-columns:1fr auto"><div><h1>Care history</h1><p>How consistently the routine has been followed${pf.patient_name ? ' for ' + e(pf.patient_name) : ''}.</p><button class="btn ghost" type="button" onclick="window.print()">${icon('print')}Print report for the doctor</button></div>
<div class="ringbox" data-pct="${rate}"><svg viewBox="0 0 120 120"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fe0b5"/><stop offset="1" stop-color="#5cc8ff"/></linearGradient></defs><circle class="trk" cx="60" cy="60" r="52"/><circle class="bar" cx="60" cy="60" r="52"/></svg><div class="ringmid"><b><span data-count="${rate}">0</span>%</b><span>last 30 days</span></div></div></div>
<div class="grid" style="margin-bottom:18px"><div class="card stat flame tilt rv" style="--i:1"><div class="bub">${icon('flame')}</div><div><div class="num" data-count="${cur}">0</div><div class="lbl">Current streak in days</div></div></div>
<div class="card stat tilt rv" style="--i:2"><div class="bub">${icon('heart')}</div><div><div class="num" data-count="${best}">0</div><div class="lbl">Best streak in days</div></div></div>
<div class="card stat tilt rv" style="--i:3"><div class="bub">${icon('check')}</div><div><div class="num" data-count="${allN}">0</div><div class="lbl">Tasks done in total</div></div></div></div>
<div class="split"><div class="card rv" style="--i:4"><h2>Last 12 weeks</h2><div class="heat">${cells.map(c => `<i class="${c.c}" title="${e(c.t)}"></i>`).join('')}</div>
<div class="legend">Less <i style="background:rgba(var(--a1rgb),.08)"></i><i class="l1" style="background:rgba(var(--a1rgb),.28)"></i><i style="background:rgba(var(--a1rgb),.5)"></i><i style="background:rgba(var(--a1rgb),.75)"></i><i style="background:var(--a1)"></i> More. Each column is a week, Monday at the top.</div></div>
<div class="card rv bars" style="--i:5"><h2>By task type</h2>${Object.keys(sch).map(k => { const v = sch[k], p = v ? Math.min(100, Math.round(dn30[k] / v * 100)) : 0; return `<div class="b t-${k}"><b>${k}</b> <span class="muted small">${Math.min(dn30[k], v)} of ${v} (${p}%)</span><div><i data-w="${p}"></i></div></div>`; }).join('')}
${!S ? '<p class="muted small">Add reminders to see statistics.</p>' : ''}</div></div>`;
    return { title: 'History', html };
  };

  /* ---- Profile ---- */
  PAGES.profile = () => {
    const p = profile(), v = k => e(p[k] || ''), age = p.birth_date ? Math.floor((today0() - parseYmd(p.birth_date)) / 31557600000) : null;
    const html = `<div class="hero rv" style="--i:0"><div><h1>${p.patient_name ? e(p.patient_name) : 'Patient profile'}</h1><p>${age !== null ? 'Age ' + age + '. ' : ''}${p.stroke_type ? e(p.stroke_type) + ' stroke type. ' : ''}These details power the Emergency button, so keep the phone numbers current.</p></div></div>
<form class="split" data-form="profile">
<div class="card rv" style="--i:1"><h2>Patient</h2>
<div class="form-row"><label for="patient_name">Patient's name</label><input id="patient_name" name="patient_name" value="${v('patient_name')}"></div>
<div class="row2"><div class="form-row"><label for="birth_date">Birth date</label><input id="birth_date" type="date" name="birth_date" value="${v('birth_date')}"></div>
<div class="form-row"><label for="stroke_date">Date of stroke</label><input id="stroke_date" type="date" name="stroke_date" value="${v('stroke_date')}"></div></div>
<div class="form-row"><label for="stroke_type">Stroke type</label><select id="stroke_type" name="stroke_type"><option value="">Not set</option>${['Ischemic', 'Hemorrhagic', 'TIA', 'Not sure'].map(o => `<option ${p.stroke_type === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
<div class="form-row"><label for="notes">Allergies and important notes</label><textarea id="notes" name="notes" placeholder="Allergies, mobility aids, diet instructions">${v('notes')}</textarea></div></div>
<div><div class="card rv" style="--i:2"><h2>Emergency contacts</h2>
<div class="form-row"><label for="emergency_name">Family contact</label><input id="emergency_name" name="emergency_name" value="${v('emergency_name')}"></div>
<div class="form-row"><label for="emergency_phone">Phone</label><input id="emergency_phone" type="tel" name="emergency_phone" value="${v('emergency_phone')}"></div>
<div class="form-row"><label for="doctor_name">Doctor or clinic</label><input id="doctor_name" name="doctor_name" value="${v('doctor_name')}"></div>
<div class="form-row"><label for="doctor_phone">Doctor phone</label><input id="doctor_phone" type="tel" name="doctor_phone" value="${v('doctor_phone')}"></div></div>
<div class="card rv" style="--i:3"><h2>Caregiver</h2><div class="form-row"><label for="caregiver">Your name</label><input id="caregiver" name="caregiver" value="${v('caregiver')}" placeholder="Your name" required></div>
<button type="submit">${icon('check')}Save profile</button></div></div></form>`;
    return { title: 'Profile', html };
  };

  /* ---- Settings (new: PIN lock + backup) ---- */
  PAGES.settings = () => {
    const on = hasPin();
    const pinInput = (id, label, name) => `<div class="form-row"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" required></div>`;
    const html = `<div class="hero rv" style="--i:0;grid-template-columns:1fr"><div class="herotxt"><h1>Settings</h1><p>CareRhythm works fully offline. Everything you enter stays on this device. There is no account and no login. You can lock the app with a PIN.</p></div></div>
<div class="setgrid"><div class="stack">
<div class="card rv" style="--i:1"><h2>PIN lock</h2>
<span class="pinstate${on ? '' : ' off'}">${icon('lock')}${on ? 'PIN lock is on' : 'PIN lock is off'}</span>
<p class="muted small">${on ? 'The app asks for the 4-digit PIN each time it is opened, and after it was away for 2 minutes. Reminder alerts still sound while the app is locked.' : 'Optional. Set a 4-digit PIN so other people who pick up the phone cannot read the health details. Without a PIN the app opens straight to Today.'}</p>
${on ? `<form data-form="pin-change"><h3>Change PIN</h3>${pinInput('pcur', 'Current PIN', 'cur')}<div class="row2">${pinInput('pnew', 'New PIN', 'pin')}${pinInput('pnew2', 'Repeat new PIN', 'pin2')}</div><button type="submit">${icon('check')}Change PIN</button></form>
<form data-form="pin-remove" style="margin-top:22px"><h3>Turn PIN lock off</h3>${pinInput('prem', 'Current PIN', 'cur')}<button type="submit" class="ghost">${icon('undo')}Remove PIN</button></form>`
        : `<form data-form="pin-set"><div class="row2">${pinInput('pset', 'New PIN (4 digits)', 'pin')}${pinInput('pset2', 'Repeat PIN', 'pin2')}</div><button type="submit">${icon('lock')}Turn on PIN lock</button></form>`}
<p class="small muted" style="margin:16px 0 0">Note: the PIN keeps casual viewers out. If you forget it, the lock screen lets you restore a backup file or erase the app. Export a backup after you set the PIN and keep the file safe.</p></div></div>
<div class="stack"><div class="card rv" style="--i:2"><h2>Emergency number</h2>
<p class="muted small">The red Emergency button calls this number. Set the one for your country or the local hospital. Current: <b>${e(emNum())}</b>${emNum() === '911' ? ' (default)' : ''}.</p>
<form data-form="emnum"><div class="form-row"><label for="emnum">Emergency phone number</label><input id="emnum" name="emnum" type="tel" inputmode="tel" maxlength="20" autocomplete="off" value="${e(emNum())}" placeholder="911" required></div>
<div class="callrow" style="margin:0"><button type="submit">${icon('check')}Save number</button><button type="submit" class="ghost" name="reset" value="1" formnovalidate>${icon('undo')}Use 911</button></div></form></div>
<div class="card rv" style="--i:3"><h2>Alarm</h2>
<p class="muted small">When a reminder is due, the phone rings and repeats until you press <b>Stop alarm</b>. In the Android app the alarm also rings when the app is closed or the phone is locked: each ring lasts 1 minute and a new one starts right after. Tap anywhere in the app once after opening it so the sound is allowed.</p>
<div class="form-row"><label for="alarmSound">Alarm sound</label><select id="alarmSound">${Object.keys(SOUNDS).map(k => `<option value="${k}"${k === alarmSound() ? ' selected' : ''}>${SOUNDS[k].label}</option>`).join('')}</select></div>
<label class="chkrow" for="alarmVib"><input type="checkbox" id="alarmVib"${alarmVib() ? ' checked' : ''}> Vibrate when the alarm rings</label>
<div class="callrow" style="margin:0"><button type="button" data-preview-alarm>${icon('bell')}Hear this sound</button><button type="button" class="ghost" data-test-alarm>${icon('bell')}Test alarm</button></div></div>
<div class="card rv" style="--i:3"><h2>Print report</h2>
<p class="muted small">Prints all saved care data on paper or saves it as a PDF: profile, medicines and doses taken, health log, visits and exercise. Useful for doctor visits and reports.</p>
<div class="form-row"><label for="rptRange">Period</label><select id="rptRange"><option value="0">All data</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div>
<div class="callrow" style="margin:0"><button type="button" data-print-report>${icon('print')}Print report</button></div>
<p class="small muted" style="margin:12px 0 0">In the print window choose your printer, or choose "Save as PDF".</p></div>
<div class="card rv" style="--i:4"><h2>Backup</h2>
<p class="muted small">All data lives only on this phone. If the browser data is cleared or the phone is replaced, it is gone. Export a backup file now and then, and import it on the new phone.</p>
<p class="small" style="font-weight:700;margin:0 0 12px">${e(lastBackupLabel(false))}</p>
<div class="callrow" style="margin:0"><button type="button" data-export>${icon('down')}Export backup</button><label class="btn ghost" style="cursor:pointer" for="importFile">${icon('up')}Import backup</label><input id="importFile" type="file" accept=".json,application/json" hidden></div></div>
<div class="card rv" style="--i:5"><h2>Erase everything</h2><p class="muted small">Deletes all reminders, history, health entries, visits, profile and the PIN from this device.</p><button type="button" class="btn danger" data-erase>${icon('trash')}Erase all data</button></div></div></div>`;
    return { title: 'Settings', html };
  };

  /* =====================================================================
     Router
     ===================================================================== */
  let timers = [], routeName = 'dashboard';
  const every = (fn, ms) => timers.push(setInterval(fn, ms));
  function parseHash() { const h = (location.hash || '#/dashboard').slice(2), [n, qs] = h.split('?'); return { name: PAGES[n] ? n : 'dashboard', q: new URLSearchParams(qs || '') }; }
  function render() {
    timers.forEach(clearInterval); timers = []; clearInterval(lockTimer);
    if (!unlocked()) { lockScreen(); return; }
    const { name, q } = parseHash(); routeName = name;
    const pg = PAGES[name](q);
    document.body.className = 'app'; if (pg.attr) document.body.setAttribute('data-notifications', 'on'); else document.body.removeAttribute('data-notifications');
    document.title = pg.title + ' | CareRhythm';
    $('#app').innerHTML = layout(name, pg.html); renderSOS(true);
    window.scrollTo(0, 0); setTimeout(after, 0);
  }
  addEventListener('hashchange', render);

  /* After each render: animations and live bits (was the "load" handler) */
  function after() {
    $$('[data-count]').forEach(el => { const v = +el.dataset.count; el.textContent = 0; countUp(el, v); });
    const rb = $('.ringbox'); if (rb) setTimeout(() => setRing(+rb.dataset.pct), 300);
    $$('.week .bar').forEach((b, i) => setTimeout(() => b.style.height = b.dataset.h + '%', 200 + i * 90));
    $$('.bars i').forEach((b, i) => setTimeout(() => b.style.width = b.dataset.w + '%', 250 + i * 120));
    sky(true); drawBP(); medToggle(); initClock(); initTasks(); initFilters(); initCountdowns(); initNotifLabel();
    $$('.tilt').forEach(c => { if (reduce || !matchMedia('(hover:hover)').matches) return;
      c.addEventListener('pointermove', ev => { const r = c.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width - .5, py = (ev.clientY - r.top) / r.height - .5; c.style.transform = `perspective(900px) rotateY(${px * 6}deg) rotateX(${-py * 6}deg) translateY(-3px)`; });
      c.addEventListener('pointerleave', () => c.style.transform = ''); });
  }
  document.addEventListener('pointerdown', ev => { const b = ev.target.closest('.btn,button'); if (!b || reduce) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) / 2, s = document.createElement('span'); s.className = 'rip';
    s.style.cssText = `width:${d}px;height:${d}px;left:${ev.clientX - r.left - d / 2}px;top:${ev.clientY - r.top - d / 2}px`; b.appendChild(s); setTimeout(() => s.remove(), 600); });

  /* ---- Living sky ---- */
  const PAL = [ // hour, top, bottom, cloud rgba
    [0, '#0a1236', '#1b2563', [130, 140, 200, .16]], [4.5, '#0d1540', '#2a2f78', [130, 140, 200, .16]], [5.6, '#27306e', '#6a5a9a', [200, 170, 210, .30]],
    [6.4, '#3b4a8f', '#f7b878', [255, 214, 170, .44]], [7.6, '#3d78b8', '#7fc0cf', [255, 248, 236, .48]], [9, '#2f80c2', '#6fbfe0', [255, 255, 255, .5]],
    [11, '#2a74c0', '#62b2e6', [255, 255, 255, .5]], [13, '#1d5aa8', '#4a98d6', [250, 252, 255, .46]], [15, '#264e98', '#5d93cf', [255, 246, 232, .44]],
    [16.5, '#34468a', '#d9a06a', [255, 214, 160, .48]], [17.6, '#46327a', '#ee7448', [255, 170, 130, .5]], [18.5, '#2e1f60', '#bf4a5c', [240, 140, 150, .4]],
    [19.4, '#151b4c', '#4a3d86', [200, 150, 190, .26]], [20.6, '#0a1236', '#1f2a6e', [130, 140, 200, .16]], [24, '#0a1236', '#1b2563', [130, 140, 200, .16]]];
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f)), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function paintSky(h) {
    const hero = $('.hero.sky'); if (!hero) return;
    let i = 0; while (i < PAL.length - 2 && h >= PAL[i + 1][0]) i++; const A = PAL[i], B = PAL[i + 1], f = (h - A[0]) / (B[0] - A[0]);
    const top = mix(hx(A[1]), hx(B[1]), f), bot = mix(hx(A[2]), hx(B[2]), f), cl = A[3].map((v, k) => k === 3 ? v + (B[3][3] - v) * f : Math.round(v + (B[3][k] - v) * f));
    hero.style.setProperty('--sk1', 'rgb(' + top + ')'); hero.style.setProperty('--sk2', 'rgb(' + bot + ')'); hero.style.setProperty('--cl', 'rgba(' + cl.slice(0, 3) + ',' + cl[3].toFixed(2) + ')');
    hero.style.setProperty('--night', (1 - ss(4.8, 6.6, h) + ss(18.6, 20.4, h) > 1 ? 1 : 1 - ss(4.8, 6.6, h) + ss(18.6, 20.4, h)).toFixed(2));
    hero.style.setProperty('--mist', (ss(5.2, 6.4, h) * (1 - ss(7.6, 10.2, h))).toFixed(2));
    hero.style.setProperty('--day', (ss(6.3, 7.5, h) * (1 - ss(16.8, 18.2, h))).toFixed(2));
  }
  function skyExtras() {
    const C = [['a', 150, 8, 150, -40, 1.6, .55], ['b', 120, 24, 180, -110, 1.6, .5], ['c', 180, 4, 210, -160, 2, .42], ['b', 230, 34, 120, -30, 1, .8], ['a', 270, 50, 100, -70, .8, .85], ['c', 340, 62, 80, -12, .6, .95], ['a', 300, 70, 66, -48, .6, .95]];
    const clouds = C.map(c => `<i class="cloud ${c[0]}" style="--w:${c[1]}px;--t:${c[2]}%;--d:${c[3]}s;--dl:${c[4]}s;--b:${c[5]}px;--o:${c[6]}"></i>`).join('');
    const birds = [[16, 34, -6, 1], [22, 34, -4.2, .8], [12, 40, -14, .7]].map(b => `<svg class="bird" viewBox="0 0 24 10" style="--t:${b[0]}%;--d:${b[1]}s;--dl:${b[2]}s;--s:${b[3]}"><path d="M1 8Q6 1 12 7Q18 1 23 8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`).join('');
    const R = Math.random, col = ['#ffffff', '#cfe0ff', '#bcd0ff', '#fff1d6', '#ffd9b0', '#ffc9a0'], pick = () => col[Math.floor(R() * col.length)];
    const star = (cls, x, y, z, lo, hi, d, c, extra) => `<i class="nstar ${cls}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--z:${z.toFixed(1)}px;--lo:${lo};--hi:${hi};--d:${d.toFixed(1)}s;--dl:${(-R() * d).toFixed(1)}s;--c:${c}${extra || ''}"></i>`;
    let dust = '', mid = '', big = '', mw = '';
    for (let k = 0; k < 90; k++) dust += star('dust', R() * 100, R() * 78, .7 + R() * .5, (.25 + R() * .2).toFixed(2), (.55 + R() * .3).toFixed(2), 3 + R() * 5, pick());
    for (let k = 0; k < 36; k++) mid += star('mid', R() * 100, R() * 72, 1.2 + R() * .8, (.3 + R() * .25).toFixed(2), (.8 + R() * .2).toFixed(2), 2.2 + R() * 3.6, pick());
    for (let k = 0; k < 6; k++) big += star('big', 6 + R() * 88, 4 + R() * 52, 2.3 + R() * .9, (.65).toFixed(2), 1, 3.5 + R() * 3, pick());
    for (let k = 0; k < 70; k++) { const y = 50 + (R() + R() + R() - 1.5) * 34; mw += star('dust', R() * 100, y, .6 + R() * .6, (.3 + R() * .25).toFixed(2), (.6 + R() * .3).toFixed(2), 3 + R() * 5, pick()); }
    const stars = `<div class="milky"></div><div class="mwstars">${mw}</div><div class="dustl">${dust}</div>${mid}${big}`;
    return `<div class="mist"></div>${clouds}<div class="birds">${birds}</div><div class="nightsky">${stars}</div>`;
  }
  /* Moon with the real phase for today (new moon 6 Jan 2000, cycle 29.53 days) */
  function moonSVG() {
    const age = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % 29.530588 + 29.530588) % 29.530588, p = age / 29.530588, q = p < .5 ? p : 1 - p, k = 48 * Math.cos(2 * Math.PI * q);
    const lit = `M50 2A48 48 0 0 1 50 98A${Math.abs(k).toFixed(2)} 48 0 0 ${k > 0 ? 0 : 1} 50 2Z`;
    return `<svg viewBox="0 0 100 100"><defs><radialGradient id="mg" cx="40%" cy="38%"><stop offset="0" stop-color="#fbfaff"/><stop offset="1" stop-color="#bfc3ee"/></radialGradient></defs><circle cx="50" cy="50" r="48" fill="#8c93d0" opacity=".18"/><g transform="${p < .5 ? '' : 'translate(100 0) scale(-1 1)'}"><path d="${lit}" fill="url(#mg)"/></g></svg>`;
  }
  function startMeteors() {
    const layer = $('.nightsky'); if (!layer || reduce) return;
    const go = () => {
      if ($('.nightsky') !== layer) return;
      const hero = $('.hero.sky'), night = hero ? parseFloat(hero.style.getPropertyValue('--night')) || 0 : 0;
      if (night > .7 && !document.hidden && layer.animate) {
        const m = document.createElement('i'), a = 18 + Math.random() * 20, dist = 130 + Math.random() * 120, rad = a * Math.PI / 180;
        m.className = 'meteor'; m.style.left = (35 + Math.random() * 60) + '%'; m.style.top = (4 + Math.random() * 34) + '%'; layer.appendChild(m);
        const an = m.animate([{ opacity: 0, transform: 'translate(0,0) rotate(' + (-a) + 'deg)' }, { opacity: 1, offset: .12 }, { opacity: .9, offset: .6 }, { opacity: 0, transform: 'translate(' + (-Math.cos(rad) * dist) + 'px,' + (Math.sin(rad) * dist) + 'px) rotate(' + (-a) + 'deg)' }], { duration: 650 + Math.random() * 500, easing: 'cubic-bezier(.3,.1,.6,1)' });
        an.onfinish = () => m.remove();
      }
      setTimeout(go, 5000 + Math.random() * 14000);
    };
    setTimeout(go, 2500 + Math.random() * 3000);
  }
  let skyRaf = 0;
  function sky(first) {
    const o = $('#orb'); if (!o) return; const d = new Date(), h = d.getHours() + d.getMinutes() / 60, day = h >= 6 && h < 18;
    const arc = t => ({ x: 4 + 92 * t, y: 8 + 80 * (118 * (Math.pow(1 - t, 2) + t * t) - 120 * t * (1 - t)) / 120 });
    const t = day ? (h - 6) / 12 : ((h + 6) % 24) / 12;
    paintSky(h); if (first) every(() => sky(false), 15000);
    const kind = day ? 'sun' : 'moon'; o.className = 'orb ' + kind;
    if (kind === 'moon') { if (o.dataset.kind !== 'moon') { o.innerHTML = moonSVG(); o.dataset.kind = 'moon'; } } else if (o.dataset.kind !== 'sun') { o.innerHTML = ''; o.dataset.kind = 'sun'; }
    /* the sun turns orange and bigger near the horizon, white-yellow high up */
    const tone = tt => {
      if (kind !== 'sun') return; const ht = Math.sin(Math.PI * tt), w = 1 - Math.pow(ht, .55), set = (k, a, b) => o.style.setProperty(k, 'rgb(' + mix(a, b, w) + ')');
      set('--s1', [255, 251, 224], [255, 240, 196]); set('--s2', [255, 228, 125], [255, 166, 80]); set('--s3', [255, 192, 74], [255, 98, 58]);
      o.style.setProperty('--g1', 'rgba(' + mix([255, 214, 120], [255, 120, 60], w) + ',.5)'); o.style.setProperty('--g2', 'rgba(' + mix([255, 190, 90], [255, 90, 50], w) + ',.22)'); o.style.setProperty('--g3', 'rgba(' + mix([255, 232, 170], [255, 150, 90], w) + ',.34)');
      o.style.scale = (1 + .32 * w).toFixed(2);
    };
    if (reduce) { const p = arc(t); o.style.left = p.x + '%'; o.style.top = p.y + '%'; o.style.opacity = (1 - ss(.78, .93, t)).toFixed(2); tone(t); return; }
    if (!first) return; startMeteors();
    /* The sun (or moon) runs back and forth along the dotted arc, about 9 seconds each way. */
    cancelAnimationFrame(skyRaf); o.style.transition = 'none'; const t0 = performance.now(), T = 9000;
    function ease(x) { return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
    const frame = now => {
      if ($('#orb') !== o) return;
      const k = (now - t0) / T, w = ((k % 2) + 2) % 2, tt = w < 1 ? ease(w) : 1 - ease(w - 1), p = arc(tt);
      o.style.left = p.x + '%'; o.style.top = p.y + '%'; o.style.opacity = (1 - ss(.78, .93, tt)).toFixed(2); if (o.dataset.kind === 'sun') { const hh = Math.sin(Math.PI * tt), ww = 1 - Math.pow(hh, .55), st = (k2, a, b) => o.style.setProperty(k2, 'rgb(' + mix(a, b, ww) + ')');
        st('--s1', [255, 251, 224], [255, 240, 196]); st('--s2', [255, 228, 125], [255, 166, 80]); st('--s3', [255, 192, 74], [255, 98, 58]);
        o.style.setProperty('--g1', 'rgba(' + mix([255, 214, 120], [255, 120, 60], ww) + ',.5)'); o.style.setProperty('--g2', 'rgba(' + mix([255, 190, 90], [255, 90, 50], ww) + ',.22)'); o.style.setProperty('--g3', 'rgba(' + mix([255, 232, 170], [255, 150, 90], ww) + ',.34)'); o.style.scale = (1 + .32 * ww).toFixed(2); }
      skyRaf = requestAnimationFrame(frame);
    };
    skyRaf = requestAnimationFrame(frame);
  }
  function medToggle() { const m = $('#medbox'); if (!m) return; const upd = () => m.classList.toggle('show', ($('input[name=type]:checked') || {}).value === 'Medicine'); $$('input[name=type]').forEach(r => r.addEventListener('change', upd)); upd(); }
  function initClock() { const c = $('#clock'); if (!c) return; const tick = () => { c.textContent = new Date().toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }); }; tick(); every(tick, 1000); }
  function initFilters() {
    const fl = $('#filters'); if (!fl) return; let type = 'all', q = '';
    const apply = () => $$('.rem').forEach(r => { r.style.display = (type === 'all' || r.dataset.type === type) && r.dataset.search.includes(q) ? '' : 'none'; });
    $$('button', fl).forEach(b => b.addEventListener('click', () => { type = b.dataset.f; $$('button', fl).forEach(x => x.classList.toggle('on', x === b)); apply(); }));
    $('#q').addEventListener('input', ev => { q = ev.target.value.toLowerCase(); apply(); });
  }
  function initCountdowns() { if (!$('.cdv')) return; every(() => $$('.cdv').forEach(el => { const s = +el.dataset.ts - Date.now() / 1000; if (s < 0) return el.textContent = 'Passed'; const d = s / 86400 | 0, h = s / 3600 | 0, m = (s % 3600) / 60 | 0;
    el.textContent = d >= 1 ? (d === 1 ? 'Tomorrow' : 'In ' + d + ' days') : (h ? 'In ' + h + 'h ' + m + 'm' : 'In ' + m + ' min'); }), 30000); }

  /* Today: up next + Due markers */
  const mins = t => { const [h, m] = t.split(':'); return +h * 60 + +m; };
  function initTasks() {
    const tasks = $$('.task[data-time]'); if (!tasks.length) return;
    const refresh = () => {
      const now = new Date(), nm = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60; let next = null;
      tasks.forEach(t => { t.classList.remove('next', 'late'); $$('.tag', t).forEach(x => x.remove()); if (t.classList.contains('done')) return;
        const tm = mins(t.dataset.time), meta = $('.meta', t); if (tm + 1 <= nm) { t.classList.add('late'); meta.insertAdjacentHTML('beforeend', '<span class="tag">Due</span>'); } else if (!next) next = t; });
      const box = $('#nextBox'); if (!box) return;
      if (next) { next.classList.add('next'); $('.meta', next).insertAdjacentHTML('beforeend', '<span class="tag nx">Up next</span>');
        const left = Math.max(0, Math.round((mins(next.dataset.time) - nm) * 60)), h = left / 3600 | 0, m = (left % 3600) / 60 | 0, s = left % 60;
        $('#nextTitle').textContent = next.dataset.title; $('#nextCd').textContent = (h ? h + 'h ' : '') + String(m).padStart(2, '0') + 'm ' + String(s).padStart(2, '0') + 's';
      } else { $('#nextTitle').textContent = tasks.every(t => t.classList.contains('done')) ? 'Everything is done for today' : 'Nothing left for the rest of today'; $('#nextCd').textContent = ''; }
    };
    window._refreshNext = refresh; refresh(); every(refresh, 1000);
  }

  /* Alerts (run on every page while the app is open) */
  const alerted = new Set(), snoozed = {}; let lastDay = ymd(today0());
  /* ---- ALARM: loud repeating sound + vibration until the person presses Stop ---- */
  const LASTTICK = 'cr-lasttick';
  let actx = null, alarmTimer = null, alarmNotifTimer = null, wakeLock = null; const ringing = new Map();
  function audioCtx() { try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (x) {} return actx; }
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, audioCtx, { passive: true })); /* the first tap unlocks sound */
  /* ---- Alarm sounds the person can choose (same names as the Android sound files) ---- */
  const SNDKEY = 'cr-alarm-sound', VIBKEY = 'cr-alarm-vib';
  const tn = (a, f, t, len, type, vol, decay) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; o.connect(g); g.connect(a.destination);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, len / 3));
    if (!decay) g.gain.setValueAtTime(vol, t + Math.max(.02, len - .03)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.start(t); o.stop(t + len + .02); };
  const SOUNDS = {
    classic: { label: 'Classic beep', period: 1.9, play: (a, t) => { for (let j = 0; j < 6; j++) tn(a, j % 2 ? 1175 : 880, t + j * .22, .19, 'square', .5); } },
    bell: { label: 'Ringing bell', period: 2.4, play: (a, t) => { [0, 1].forEach(g => { for (let j = 0; j < 14; j++) tn(a, 1250, t + g + j * .055, .035, 'square', .4); }); } },
    siren: { label: 'Siren', period: 1.7, play: (a, t) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o.connect(g); g.connect(a.destination);
      o.frequency.setValueAtTime(600, t); o.frequency.linearRampToValueAtTime(1200, t + .8); o.frequency.linearRampToValueAtTime(600, t + 1.6);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .03); g.gain.setValueAtTime(.35, t + 1.56); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6); o.start(t); o.stop(t + 1.65); } },
    chime: { label: 'Soft chime', period: 2.6, play: (a, t) => { [523, 659, 784, 1047, 784, 659].forEach((f, j) => tn(a, f, t + j * .3, .5, 'sine', .6, true)); } },
    digital: { label: 'Digital beeps', period: 1.3, play: (a, t) => { for (let j = 0; j < 5; j++) tn(a, 1500, t + j * .16, .09, 'square', .45); } }
  };
  const alarmSound = () => { try { const v = localStorage.getItem(SNDKEY); if (SOUNDS[v]) return v; } catch (x) {} return 'classic'; };
  const alarmVib = () => { try { return localStorage.getItem(VIBKEY) !== '0'; } catch (x) { return true; } };
  function alarmBurst(preview) {
    const a = audioCtx(); if (!a) return;
    try { SOUNDS[alarmSound()].play(a, a.currentTime + .03); } catch (x) {}
    try { if (navigator.vibrate && alarmVib()) navigator.vibrate(preview === true ? [300, 120, 300] : [400, 150, 400, 150, 400]); } catch (x) {}
  }
  function alarmNotify() {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !ringing.size) return;
    const list = [...ringing.values()], body = unlocked() ? list.map(r => r.title).join(', ') : 'A care reminder is due.';
    try { navigator.serviceWorker.ready.then(reg => reg.showNotification('CareRhythm ALARM', { body, tag: 'cr-alarm', renotify: true, requireInteraction: true, vibrate: [400, 150, 400, 150, 400], icon: 'assets/icons/icon-192.png' })).catch(() => {}); } catch (x) {}
  }
  function alarmRender() {
    const m = $('#alarmModal'), box = $('#alarmList'); if (!m || !box) return;
    const ok = unlocked();
    box.innerHTML = [...ringing.values()].map(r => ok
      ? `<div class="alrow"><div><b>${e(r.title)}</b><span class="muted small">${e(r.type || '')}${r.dose ? ' · ' + e(r.dose) : ''} · ${e(r.time)}</span></div><button type="button" class="btn sm" data-alarm-done="${r.id}">Done</button></div>`
      : `<div class="alrow"><div><b>A care reminder is due</b><span class="muted small">Unlock the app to see which one.</span></div></div>`).join('');
    m.hidden = !ringing.size;
  }
  async function keepAwake() { try { if (navigator.wakeLock && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (x) {} }
  function alarmStart(r) {
    ringing.set(r.id, r); alarmRender();
    if (!alarmTimer) { alarmBurst(); alarmTimer = setInterval(alarmBurst, SOUNDS[alarmSound()].period * 1000); alarmNotify(); alarmNotifTimer = setInterval(alarmNotify, 30000); keepAwake(); }
  }
  function alarmStop() {
    clearInterval(alarmTimer); alarmTimer = null; clearInterval(alarmNotifTimer); alarmNotifTimer = null;
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (x) {}
    try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch (x) {}
    try { navigator.serviceWorker.ready.then(reg => reg.getNotifications({ tag: 'cr-alarm' }).then(l => l.forEach(n => n.close()))).catch(() => {}); } catch (x) {}
    if (window.crCancelFollow) ringing.forEach(r => { if (r.id > 0) window.crCancelFollow(r.id); });
    ringing.clear(); alarmRender();
  }
  function alarmSnooze() { ringing.forEach(r => { snoozed[r.id] = Date.now() + 600000; if (window.crSnooze && r.id > 0) window.crSnooze(r); }); alarmStop(); toast('Snoozed for 10 minutes. The alarm will ring again.'); }
  function alarmDone(id) {
    setDone(id, true); ringing.delete(id); delete snoozed[id]; if (window.crCancelToday) window.crCancelToday(id);
    if (!ringing.size) alarmStop(); else alarmRender();
    if (window._refreshNext) window._refreshNext(); if (unlocked()) render(); toast('Marked done.');
  }
  window.previewAlarm = () => alarmBurst(true);
  window.testAlarm = () => alarmStart({ id: -1, title: 'Test alarm', type: 'test', time: hm(new Date()) });
  document.addEventListener('click', ev => {
    const t = ev.target;
    if (t.closest('#alarmStop')) alarmStop();
    else if (t.closest('#alarmSnooze')) alarmSnooze();
    else { const d = t.closest('[data-alarm-done]'); if (d) { const id = +d.dataset.alarmDone; if (id === -1) { ringing.delete(-1); if (!ringing.size) alarmStop(); else alarmRender(); } else alarmDone(id); } }
    if (t.closest('[data-test-alarm]')) window.testAlarm();
    if (t.closest('[data-preview-alarm]')) window.previewAlarm();
  });
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.id === 'alarmSound') { try { localStorage.setItem(SNDKEY, t.value); } catch (x) {} window.previewAlarm(); if (window.crSync) window.crSync(); toast('Alarm sound: ' + SOUNDS[alarmSound()].label); }
    if (t.id === 'alarmVib') { try { localStorage.setItem(VIBKEY, t.checked ? '1' : '0'); } catch (x) {} if (t.checked && navigator.vibrate) navigator.vibrate([300, 120, 300]); if (window.crSync) window.crSync(); toast(t.checked ? 'Vibration is on.' : 'Vibration is off.'); }
  });
  function fire(r) { if (window.crCancelFollow && !document.hidden) window.crCancelFollow(r.id); alarmStart(r); }
  /* opened from the phone alarm notification */
  window.crRing = rid => { const day = ymd(new Date()), r = todayItems().find(x => x.id === rid); if (r && !isDone(r.id, day)) { alerted.add(day + '|' + r.id); alarmStart(r); } };
  let lastTickAt = (() => { const st = +localStorage.getItem(LASTTICK) || Date.now(); return Math.max(st, Date.now() - 30 * 60000); })();
  function tickAlerts() {
    const d = new Date(), day = ymd(d), nowMs = d.getTime();
    if (day !== lastDay) { lastDay = day; if (unlocked() && $('.hero.sky, .ringbox')) render(); }
    todayItems().forEach(r => { if (isDone(r.id, day)) return; const k = day + '|' + r.id;
      const [hh, mm] = String(r.time || '').split(':').map(Number), due = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh || 0, mm || 0).getTime();
      /* rings at the exact time, and also for a time that passed while the phone was asleep (up to 30 min) */
      if (!isNaN(due) && due <= nowMs && due > lastTickAt - 1500 && !alerted.has(k)) { alerted.add(k); fire(r); }
      else if (snoozed[r.id] && nowMs >= snoozed[r.id]) { delete snoozed[r.id]; fire(r); } });
    lastTickAt = nowMs; try { localStorage.setItem(LASTTICK, String(nowMs)); } catch (x) {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tickAlerts(); if (ringing.size) keepAwake(); } });
  setInterval(tickAlerts, 1000);
  function initNotifLabel() {
    const nb = $('#enableNotifications'); if (!nb) return;
    if (window.crNativeEnable) { nb.lastChild.textContent = 'Alerts are on'; return; }
    if (!('Notification' in window)) nb.lastChild.textContent = 'Not supported'; else if (Notification.permission === 'granted') nb.lastChild.textContent = 'Alerts are on';
  }
  async function enableNotifications() {
    const nb = $('#enableNotifications');
    if (window.crNativeEnable) { window.crNativeEnable().then(ok => { if (nb) nb.lastChild.textContent = ok ? 'Alerts are on' : 'Allow notifications'; toast(ok ? 'Alarm alerts are on. They ring even when the app is closed.' : 'Notifications are blocked. Open phone Settings > Apps > CareRhythm > Notifications and allow them.'); }); return; }
    if (!('Notification' in window)) return toast('Notifications are not supported here. In-app alerts still work.');
    const p = await Notification.requestPermission(); if (nb && p === 'granted') nb.lastChild.textContent = 'Alerts are on';
    toast(p === 'granted' ? 'Alerts enabled. Keep the app open for reminders.' : 'Notifications blocked. In-app alerts and sound still work.'); beep();
  }

  /* =====================================================================
     Forms (was POST handlers in PHP)
     ===================================================================== */
  const nul = s => { s = (s || '').trim(); return s || null; };
  const goto = h => { if (location.hash === h) render(); else location.hash = h; };
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (!f.dataset || !f.dataset.form) return; ev.preventDefault();
    if (f.dataset.confirm && !f.dataset.ok) { ask(f.dataset.confirm, () => { f.dataset.ok = 1; f.requestSubmit(); }, 'Yes, delete'); return; }
    const fd = new FormData(f), id = +(f.dataset.id || fd.get('id') || 0), kind = f.dataset.form;

    if (kind === 'done') { markDone(f, id, fd.get('action') === 'done'); return; }

    if (kind === 'reminder') {
      const type = ['Medicine', 'Exercise', 'Care'].includes(fd.get('type')) ? fd.get('type') : 'Care', title = (fd.get('title') || '').trim(), details = (fd.get('details') || '').trim();
      let dose = nul(fd.get('dose')), left = (fd.get('pills_left') || '') !== '' ? Math.max(0, parseInt(fd.get('pills_left'), 10) || 0) : null; const per = Math.max(1, parseInt(fd.get('pills_per_dose'), 10) || 1);
      if (type !== 'Medicine') { dose = null; left = null; }
      const time = fd.get('time') || '', days = ['1', '2', '3', '4', '5', '6', '7'].filter(d => fd.getAll('days').includes(d));
      if (!title || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !days.length) { flash('Enter a title, a valid time and at least one day.', 'err'); render(); return; }
      if (id) { const r = D.reminders.find(x => x.id === id); if (r) Object.assign(r, { type, title, details, dose, pills_left: left, per, time, days: days.join(',') }); flash('Reminder updated.'); }
      else { D.reminders.push({ id: nextId(), type, title, details, dose, pills_left: left, per, time, days: days.join(','), active: 1, created: ymd(today0()) }); flash('Reminder added.'); }
      save(); goto('#/reminders'); return;
    }
    if (kind === 'toggle') { const r = D.reminders.find(x => x.id === id); if (r) r.active = r.active ? 0 : 1; save(); flash('Reminder updated.'); render(); return; }
    if (kind === 'delete-reminder') { D.reminders = D.reminders.filter(x => x.id !== id); D.logs = D.logs.filter(l => l.rid !== id); save(); flash('Reminder deleted.'); render(); return; }

    if (kind === 'visit') {
      const t = (fd.get('title') || '').trim(), d = fd.get('date') || '', tm = fd.get('time') || '';
      if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(tm)) { flash('Enter a title, date and time.', 'err'); render(); return; }
      D.appts.push({ id: nextId(), title: t, doctor: nul(fd.get('doctor')), place: nul(fd.get('place')), at: d + 'T' + tm, notes: nul(fd.get('notes')) }); save(); flash('Visit added.'); render(); return;
    }
    if (kind === 'delete-visit') { D.appts = D.appts.filter(a => a.id !== id); save(); flash('Visit deleted.'); render(); return; }

    if (kind === 'health') {
      const sy = parseInt(fd.get('sys'), 10) || 0, di = parseInt(fd.get('dia'), 10) || 0, pu = parseInt(fd.get('pulse'), 10) || 0, notes = (fd.get('notes') || '').trim(), mood = Object.keys(MOODS).includes(fd.get('mood')) ? fd.get('mood') : null;
      if ((sy && (sy < 60 || sy > 260)) || (di && (di < 30 || di > 160)) || (pu && (pu < 20 || pu > 220))) flash('One of the numbers looks out of range. Please check it.', 'err');
      else if (!!sy !== !!di) flash('Enter both the top and bottom blood pressure numbers.', 'err');
      else if (!sy && !di && !pu && !notes && !mood) flash('Add at least one measurement, mood or note.', 'err');
      else { D.health.push({ id: nextId(), date: ymd(today0()), sys: sy || null, dia: di || null, pulse: pu || null, mood, notes: notes || null }); save(); flash('Health entry saved.'); }
      render(); return;
    }
    if (kind === 'delete-health') { D.health = D.health.filter(h => h.id !== id); save(); flash('Entry deleted.'); render(); return; }

    if (kind === 'profile') {
      const d = k => /^\d{4}-\d{2}-\d{2}$/.test(fd.get(k) || '') ? fd.get(k) : null, st = ['Ischemic', 'Hemorrhagic', 'TIA', 'Not sure'].includes(fd.get('stroke_type')) ? fd.get('stroke_type') : null;
      D.profile = { caregiver: (fd.get('caregiver') || '').trim(), patient_name: nul(fd.get('patient_name')), birth_date: d('birth_date'), stroke_type: st, stroke_date: d('stroke_date'), doctor_name: nul(fd.get('doctor_name')), doctor_phone: nul(fd.get('doctor_phone')), emergency_name: nul(fd.get('emergency_name')), emergency_phone: nul(fd.get('emergency_phone')), notes: nul(fd.get('notes')) };
      save(); flash('Profile saved.'); render(); return;
    }

    /* PIN forms */
    const ok4 = s => /^\d{4}$/.test(s || '');
    if (kind === 'emnum') {
      if (ev.submitter && ev.submitter.name === 'reset') { try { localStorage.removeItem(EMKEY); } catch (x) {} flash('Emergency number set back to 911.'); render(); return; }
      const v = (fd.get('emnum') || '').trim();
      if (!/^[0-9+*#() \-]{2,20}$/.test(v) || v.replace(/\D/g, '').length < 2) { flash('Enter a valid phone number (digits, + and spaces only).', 'err'); render(); return; }
      try { localStorage.setItem(EMKEY, v); } catch (x) { flash('Could not save the number.', 'err'); render(); return; }
      flash('Emergency number saved: ' + v); render(); return;
    }
    if (kind === 'pin-set' || kind === 'pin-change') {
      const pin = fd.get('pin'), pin2 = fd.get('pin2');
      if (!ok4(pin)) { flash('The PIN must be exactly 4 digits.', 'err'); render(); return; }
      if (pin !== pin2) { flash('The two PINs do not match.', 'err'); render(); return; }
      if (kind === 'pin-change' && !(await checkPin(fd.get('cur') || ''))) { flash('The current PIN is not correct.', 'err'); render(); return; }
      await setPin(pin); sessionStorage.setItem('cr-ok', '1'); try { localStorage.removeItem(FAILKEY); } catch (x) {}
      flash(kind === 'pin-set' ? 'PIN lock is on. Now export a backup in case you forget the PIN.' : 'PIN changed.'); render(); return;
    }
    if (kind === 'pin-remove') {
      if (!(await checkPin(fd.get('cur') || ''))) { flash('The current PIN is not correct.', 'err'); render(); return; }
      localStorage.removeItem(PINKEY); try { localStorage.removeItem(FAILKEY); } catch (x) {} flash('PIN lock is off.'); render(); return;
    }
  });

  /* Mark done / undo without re-rendering */
  function markDone(f, id, isDoneNow) {
    const task = f.closest('.task'), res = setDone(id, isDoneNow), st = todayStats(), pct = st.total ? Math.round(st.done / st.total * 100) : 0, [streak] = streaks();
    task.classList.toggle('done', isDoneNow); task.classList.remove('pop'); void task.offsetWidth; task.classList.add('pop');
    f.querySelector('[name=action]').value = isDoneNow ? 'undo' : 'done'; f.querySelector('.chk').setAttribute('aria-label', isDoneNow ? 'Undo completion' : 'Mark done');
    countUp($('#doneN'), st.done); countUp($('#leftN'), st.total - st.done); countUp($('#pctN'), pct); setRing(pct); const rb = $('.ringbox'); if (rb) rb.dataset.pct = pct; countUp($('#streakN'), streak);
    const sk = $('.stk b', task); if (sk && res.pills !== null) { sk.textContent = res.pills; sk.parentNode.classList.toggle('lowstk', res.pills <= res.per * 5); if (isDoneNow && res.pills <= res.per * 5) toast(res.pills === 0 ? 'No pills left. Time to refill.' : 'Only ' + res.pills + ' pills left. Plan a refill.'); }
    if (window._refreshNext) window._refreshNext();
    if (isDoneNow) { toast('Done: ' + task.dataset.title); if (st.done === st.total) { confetti(); tone([523, 659, 784, 1046], .15, .3); toast('All tasks complete for today. Well done!'); } }
  }

  /* =====================================================================
     Guided exercise
     ===================================================================== */
  const S = $('#sess'), core = $('#sCore'), bar = $('#sBar'); let raf = 0, st = null;
  document.addEventListener('click', ev => {
    const b = ev.target.closest('.startEx'); if (!b) return; const card = b.closest('.card'), r = ROUTINES[+b.dataset.i];
    start(r, Math.max(1, +$('[data-sets]', card).value || 1), Math.max(1, +$('[data-reps]', card).value || 1));
  });
  function start(r, sets, reps) {
    const ph = [{ l: 'Get ready', s: 5, k: 'rest' }];
    for (let s = 1; s <= sets; s++) { for (let p = 1; p <= reps; p++) { ph.push({ l: r.a, s: r.as, k: 'a', set: s, rep: p }, { l: r.b, s: r.bs, k: 'b', set: s, rep: p }); } if (s < sets) ph.push({ l: 'Rest and breathe', s: r.rest, k: 'rest', set: s }); }
    st = { r, ph, i: -1, left: 0, total: ph.reduce((a, p) => a + p.s, 0), spent: 0, last: 0, paused: false, sets, reps }; $('#sTitle').textContent = r.n; S.hidden = false; $('#sPause').textContent = 'Pause'; next(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function next() { st.i++; if (st.i >= st.ph.length) return finish(true); const p = st.ph[st.i]; st.left = p.s; $('#sLabel').textContent = p.l;
    $('#sMeta').textContent = p.rep ? `Set ${p.set} of ${st.sets}, rep ${p.rep} of ${st.reps}` : (p.set ? `Finished set ${p.set} of ${st.sets}` : 'Sit comfortably and relax your shoulders');
    core.style.transitionDuration = p.s + 's'; core.style.transform = p.k === 'a' ? 'scale(1.18)' : p.k === 'b' ? 'scale(.82)' : 'scale(.95)'; if (st.i > 0) tone([p.k === 'a' ? 720 : 520], .1, .14, .12); }
  function loop(ts) { if (!st) return; if (!st.last) st.last = ts; const dt = Math.min(.25, (ts - st.last) / 1000); st.last = ts;
    if (!st.paused) { st.left -= dt; st.spent += dt; if (st.left <= 0) { next(); if (!st) return; } }
    $('#sCount').textContent = Math.max(0, Math.ceil(st.left)); bar.style.strokeDasharray = (Math.min(1, st.spent / st.total) * 339.3) + ' 400'; raf = requestAnimationFrame(loop); }
  function finish(ok) {
    cancelAnimationFrame(raf); const spent = Math.round(st.spent), name = st.r.n; st = null; S.hidden = true;
    if (ok) { confetti(); tone([523, 659, 784, 1046], .15, .3); toast('Session complete. Great work!'); D.exercise.push({ name, seconds: Math.max(10, Math.min(7200, spent)), date: ymd(today0()) }); save(); setTimeout(() => { if (routeName === 'exercise' || routeName === 'dashboard') render(); }, 2600); }
  }
  $('#sPause').addEventListener('click', ev => { if (!st) return; st.paused = !st.paused; ev.target.textContent = st.paused ? 'Resume' : 'Pause'; });
  $('#sStop').addEventListener('click', () => { if (st) finish(false); });

  /* =====================================================================
     Blood pressure chart
     ===================================================================== */
  function drawBP() {
    const c = $('#bpchart'); if (!c) return; let pts; try { pts = JSON.parse(c.dataset.pts); } catch (x) { return; } if (pts.length < 2) return;
    const dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr);
    const css = getComputedStyle(document.documentElement), a1 = css.getPropertyValue('--a1').trim(), a2 = css.getPropertyValue('--a2').trim(), mu = css.getPropertyValue('--muted').trim();
    const all = pts.flatMap(p => [p.s, p.d]), lo = Math.min(...all) - 10, hi = Math.max(...all) + 10, L = 38, B = 28, T = 12, R = 12;
    const px = i => L + i * (W - L - R) / (pts.length - 1), py = v => T + (hi - v) / (hi - lo) * (H - T - B); let prog = 0;
    (function frame() { x.clearRect(0, 0, W, H); x.font = '11px Figtree, sans-serif'; x.fillStyle = mu; x.strokeStyle = 'rgba(170,185,255,.16)'; x.lineWidth = 1;
      for (let g = 0; g <= 4; g++) { const v = lo + (hi - lo) * g / 4, y = py(v); x.beginPath(); x.moveTo(L, y); x.lineTo(W - R, y); x.stroke(); x.fillText(Math.round(v), 4, y + 4); }
      pts.forEach((p, i) => { if (i % Math.ceil(pts.length / 7) === 0) x.fillText(p.l, px(i) - 12, H - 8); });
      [['s', a1], ['d', a2]].forEach(([k, col]) => { const n = Math.max(1, prog * (pts.length - 1)); x.beginPath(); x.strokeStyle = col; x.lineWidth = 3; x.lineJoin = 'round'; x.shadowColor = col; x.shadowBlur = 10;
        pts.forEach((p, i) => { if (i > n) return; const f = i === 0 ? 1 : Math.min(1, n - (i - 1)), xx = i === 0 ? px(0) : px(i - 1) + (px(i) - px(i - 1)) * f, yy = i === 0 ? py(p[k]) : py(pts[i - 1][k]) + (py(p[k]) - py(pts[i - 1][k])) * f; i ? x.lineTo(xx, yy) : x.moveTo(xx, yy); });
        x.stroke(); x.shadowBlur = 0; x.fillStyle = col; pts.forEach((p, i) => { if (i <= n) { x.beginPath(); x.arc(px(i), py(p[k]), 4, 0, 7); x.fill(); } }); });
      if (prog < 1) { prog = Math.min(1, prog + (reduce ? 1 : .035)); requestAnimationFrame(frame); } })();
  }
  addEventListener('resize', () => { clearTimeout(window._rz); window._rz = setTimeout(drawBP, 200); });

  /* =====================================================================
     Print report: all data on paper or PDF
     ===================================================================== */
  function buildReport(days) {
    const end = today0(), start = days ? addDays(end, -(days - 1)) : null, sY = start ? ymd(start) : '';
    const inR = d => !start || (!!d && String(d).slice(0, 10) >= sY);
    const p = D.profile || {}, td = v => e(v == null || v === '' ? '—' : v);
    const sec = (title, body, empty) => `<section class="rpt-sec"><h2>${title}</h2>${body || `<p class="rpt-empty">${empty}</p>`}</section>`;
    const table = (head, rows) => rows.length ? `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>` : '';
    const age = p.birth_date ? Math.floor((end - parseYmd(p.birth_date)) / 31557600000) : null;
    const period = start ? fMDY(start) + ' to ' + fMDY(end) : 'All saved data';

    const prof = p.patient_name || p.caregiver || p.stroke_type ? `<table class="kv"><tbody>
<tr><th>Patient</th><td>${td(p.patient_name)}${age !== null ? ' (age ' + age + ')' : ''}</td><th>Caregiver</th><td>${td(p.caregiver)}</td></tr>
<tr><th>Stroke type</th><td>${td(p.stroke_type)}</td><th>Stroke date</th><td>${p.stroke_date ? e(fMDY(parseYmd(p.stroke_date))) : '—'}</td></tr>
<tr><th>Doctor</th><td>${td(p.doctor_name)}</td><th>Doctor phone</th><td>${td(p.doctor_phone)}</td></tr>
<tr><th>Emergency contact</th><td>${td(p.emergency_name)}</td><th>Emergency phone</th><td>${td(p.emergency_phone)}</td></tr>
<tr><th>Notes</th><td colspan="3">${td(p.notes)}</td></tr></tbody></table>` : '';

    const rems = D.reminders.slice().sort((a, b) => a.type.localeCompare(b.type) || byTime(a, b));
    const remRows = rems.map(r => {
      const from = start && parseYmd(r.created || sY) < start ? start : parseYmd(r.created || ymd(end)); let exp = 0;
      for (let d = from; d <= end; d = addDays(d, 1)) if (runsOn(r.days, isoDay(d))) exp++;
      const taken = D.logs.filter(l => l.rid === r.id && l.date >= ymd(from) && l.date <= ymd(end)).length;
      const pct = exp ? Math.min(100, Math.round(taken / exp * 100)) + '%' : '—';
      return `<tr><td>${e(r.type)}</td><td>${e(r.title)}${r.details ? '<br><small>' + e(r.details) + '</small>' : ''}</td><td>${e(time12(r.time))}</td><td>${e(daysLabel(r.days))}</td><td>${r.type === 'Medicine' ? e(r.dose || '—') + (r.pills_left != null ? '<br><small>' + r.pills_left + ' left</small>' : '') : '—'}</td><td>${taken} of ${exp} (${pct})</td><td>${r.active ? 'Active' : 'Paused'}</td></tr>`;
    });

    const hl = D.health.filter(h => inR(h.date)).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const hRows = hl.map(h => { const bi = bpInfo(h.sys, h.dia); return `<tr><td>${e(fMDY(parseYmd(h.date)))}</td><td>${h.sys ? h.sys + '/' + (h.dia || '?') : '—'}</td><td>${bi ? e(bi[1]) : '—'}</td><td>${h.pulse ? h.pulse + ' bpm' : '—'}</td><td>${e(h.mood || '—')}</td><td>${e(h.notes || '—')}</td></tr>`; });
    const bps = hl.filter(h => h.sys && h.dia), avg = k => Math.round(bps.reduce((t, h) => t + h[k], 0) / bps.length);
    const hSum = bps.length ? `<p class="rpt-sum">Blood pressure readings: ${bps.length}. Average ${avg('sys')}/${avg('dia')}. Highest ${Math.max(...bps.map(h => h.sys))}/${Math.max(...bps.map(h => h.dia))}.</p>` : '';

    const ap = D.appts.filter(a => inR(a.at) || new Date(a.at) >= new Date()).sort((a, b) => a.at.localeCompare(b.at));
    const aRows = ap.map(a => { const dt = new Date(a.at); return `<tr><td>${e(fMDY(dt))}<br><small>${e(time12(hm(dt)))}</small></td><td>${e(a.title)}</td><td>${td(a.doctor)}</td><td>${td(a.place)}</td><td>${td(a.notes)}</td></tr>`; });

    const ex = D.exercise.filter(x => inR(x.date)).sort((a, b) => b.date.localeCompare(a.date));
    const mins = s => s >= 60 ? Math.round(s / 60) + ' min' : s + ' sec';
    const exRows = ex.map(x => `<tr><td>${e(fMDY(parseYmd(x.date)))}</td><td>${e(x.name)}</td><td>${mins(x.seconds)}</td></tr>`);
    const exSum = ex.length ? `<p class="rpt-sum">Sessions: ${ex.length}. Total time: ${mins(ex.reduce((t, x) => t + x.seconds, 0))}.</p>` : '';

    return `<div class="rpt"><header><h1>CareRhythm care report</h1><p>Period: ${e(period)}<br>Printed: ${e(fMDY(end))} ${e(time12(hm(new Date())))}</p></header>
${sec('Patient profile', prof, 'No profile saved.')}
${sec('Medicines, exercise and care reminders', table(['Type', 'Item', 'Time', 'Days', 'Dose', 'Done in period', 'Status'], remRows), 'No reminders saved.')}
${sec('Health log', hSum + table(['Date', 'Blood pressure', 'Reading', 'Pulse', 'Mood', 'Notes'], hRows), 'No health entries in this period.')}
${sec('Doctor visits', table(['When', 'Visit', 'Doctor', 'Place', 'Notes'], aRows), 'No visits in this period.')}
${sec('Exercise sessions', exSum + table(['Date', 'Exercise', 'Time'], exRows), 'No exercise sessions in this period.')}
<footer>Educational project, not a medical device. Blood pressure labels are general reference only. Confirm all medicines and doses with the doctor.</footer></div>`;
  }
  function printReport() {
    if (window.crNativeExport) return toast('Printing is not available in the Android app. Use Export backup, or open the web version to print.');
    const sel = $('#rptRange'), days = sel ? parseInt(sel.value, 10) || 0 : 0;
    let host = $('#printReport'); if (!host) { host = document.createElement('div'); host.id = 'printReport'; document.body.appendChild(host); }
    host.innerHTML = buildReport(days); document.body.classList.add('printing-report');
    const done = () => { document.body.classList.remove('printing-report'); host.innerHTML = ''; removeEventListener('afterprint', done); };
    addEventListener('afterprint', done); setTimeout(() => window.print(), 60);
  }

  /* =====================================================================
     Backup: export / import
     ===================================================================== */
  function exportData() {
    const txt = JSON.stringify({ app: 'CareRhythm', exported: new Date().toISOString(), emergency_number: emNum(), data: D }, null, 1);
    if (window.crNativeExport) { window.crNativeExport(txt, 'CareRhythm-backup-' + ymd(today0()) + '.json').then(() => { try { localStorage.setItem(LASTB, ymd(today0())); } catch (x) {} toast('Choose where to save the backup file (Drive, Files, WhatsApp...).'); if (routeName === 'settings') render(); }).catch(() => toast('Backup was cancelled or could not be shared.')); return; }
    const blob = new Blob([txt], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'CareRhythm-backup-' + ymd(today0()) + '.json'; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); try { localStorage.setItem(LASTB, ymd(today0())); } catch (x) {} toast('Backup file created. Keep it somewhere safe.'); if (routeName === 'settings') render();
  }
  function restoreEm(j) { try { if (j && typeof j.emergency_number === 'string' && /^[0-9+*#() \-]{2,20}$/.test(j.emergency_number)) localStorage.setItem(EMKEY, j.emergency_number); } catch (x) {} }
  function parseBackup(txt) {
    const j = JSON.parse(txt), d = j && j.data; window._lastBk = j;
    if (!d || d.v !== 1 || !['reminders', 'logs', 'health', 'appts', 'exercise'].every(k => Array.isArray(d[k]))) throw new Error('bad');
    return d;
  }
  document.addEventListener('change', ev => {
    const li = ev.target.closest('#lockImport'); if (!li || !li.files[0]) return; const lf = li.files[0]; li.value = '';
    const r2 = new FileReader();
    r2.onload = () => {
      let d; try { d = parseBackup(r2.result); } catch (x) { toast('That file is not a CareRhythm backup.'); return; }
      closeM($('#recoverModal'));
      ask('Restore this backup? It replaces everything on this phone and turns the PIN lock off. You can set a new PIN in Settings.', () => {
        try { localStorage.removeItem(PINKEY); localStorage.removeItem(FAILKEY); } catch (x) {}
        D = Object.assign(blank(), d); restoreEm(window._lastBk); save(); sessionStorage.setItem('cr-ok', '1'); flash('Backup restored. PIN lock is off. Set a new PIN in Settings.'); location.hash = '#/settings'; render();
      }, 'Yes, restore');
    };
    r2.readAsText(lf);
  });
  document.addEventListener('change', ev => {
    const inp = ev.target.closest('#importFile'); if (!inp || !inp.files[0]) return; const file = inp.files[0]; inp.value = '';
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const d = parseBackup(rd.result), bk = window._lastBk;
        ask('Import this backup? It will replace everything now saved on this device.', () => { D = Object.assign(blank(), d); restoreEm(bk); save(); flash('Backup imported.'); render(); }, 'Yes, import');
      } catch (x) { toast('That file is not a CareRhythm backup.'); }
    };
    rd.readAsText(file);
  });

  /* =====================================================================
     Start
     ===================================================================== */
  if (!location.hash) history.replaceState(null, '', '#/dashboard');
  render();
})();
