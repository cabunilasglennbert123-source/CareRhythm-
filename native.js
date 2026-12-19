/* CareRhythm native bridge (Android app only). Schedules real phone alarms so reminders ring
   even when the app is closed or the screen is locked. In a normal browser this file does nothing. */
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  document.documentElement.classList.add('native');
  var LN = C.Plugins.LocalNotifications, KEY = 'cr-data-v1', PINKEY = 'cr-pin';
  var FILES = { classic: 'alarm_classic.wav', bell: 'alarm_bell.wav', siren: 'alarm_siren.wav', chime: 'alarm_chime.wav', digital: 'alarm_digital.wav' };
  /* the person's choice in Settings > Alarm. Android fixes sound and vibration per channel, so each combination has its own channel */
  function prefs() { var s = 'classic', v = true; try { var x = localStorage.getItem('cr-alarm-sound'); if (FILES[x]) s = x; v = localStorage.getItem('cr-alarm-vib') !== '0'; } catch (e) {} return { s: s, v: v, ch: 'cr-' + s + (v ? '-vib' : '-novib'), file: FILES[s] }; }
  /* Each ring is a 60-second alarm sound. A new ring starts every minute, so it keeps ringing until the person
     opens the app and presses Stop alarm (or Done). Today and tomorrow get 15 rings, later days get 3. */
  var LONG = 15, SHORT = 3, LONGDAYS = 2, DAYS = 7, MAXN = 450, BASE = 10000, SNOOZE = 9900, VBASE = 1500000000;
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var timer = null, busy = false, again = false;
  /* wording for an alarm: Medicine shows how many pills; other types show the type */
  function pills(r) { var k = Math.max(1, +r.per || 1); return k + ' pill' + (k > 1 ? 's' : ''); }
  function dueTitle(r) { return r.type === 'Medicine' ? ('Take ' + pills(r) + ': ' + r.title) : (r.title + ' is due now'); }
  function dueBody(r) { return (r.type || 'Reminder') + (r.dose ? ' - ' + r.dose : '') + '. Tap to open, then press Stop alarm.'; }

  function readData() { try { var j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) return j; } catch (x) {} return { reminders: [], logs: [] }; }
  function hasPin() { try { return !!localStorage.getItem(PINKEY); } catch (x) { return false; } }

  async function setup() {
    try { await LN.requestPermissions(); } catch (x) {}
    try { var x = await LN.checkExactNotificationSetting(); if (x && x.exact_alarm && x.exact_alarm !== 'granted') await LN.changeExactNotificationSetting(); } catch (e) {}
  }

  async function ensureChannel(p) {
    try { await LN.createChannel({ id: p.ch, name: 'CareRhythm alarm (' + p.s + (p.v ? ', vibrate' : ', no vibration') + ')', description: 'Medicine and care reminder alarm', importance: 5, visibility: 1, sound: p.file, vibration: p.v, lights: true }); } catch (e) {}
  }
  /* check-up reminders use a normal notification channel: the phone's own notification sound, no repeating alarm */
  async function ensureVisitChannel() {
    try { await LN.createChannel({ id: 'cr-visit', name: 'CareRhythm check-up reminders', description: 'Check-up and appointment reminders', importance: 4, visibility: 1, vibration: true, lights: true }); } catch (e) {}
  }
  function time12(d) { var h = d.getHours(); return (h % 12 || 12) + ':' + pad(d.getMinutes()) + ' ' + (h < 12 ? 'AM' : 'PM'); }
  async function sync() {
    if (busy) { again = true; return; } busy = true;
    try {
      var P = prefs(); await ensureChannel(P);
      var D = readData(), now = Date.now(), list = [], priv = hasPin();
      var pend = (await LN.getPending()).notifications || [];
      var old = pend.filter(function (n) { return n.id % BASE !== SNOOZE; }).map(function (n) { return { id: n.id }; });   /* keep snoozes */
      if (old.length) await LN.cancel({ notifications: old });
      var t0 = new Date();
      for (var off = 0; off < DAYS; off++) {
        var d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + off), iso = String(d.getDay() || 7), ds = ymd(d);
        D.reminders.filter(function (r) { return r.active && String(r.days).split(',').indexOf(iso) >= 0; }).forEach(function (r) {
          if (off === 0 && D.logs.some(function (l) { return l.rid === r.id && l.date === ds; })) return;
          var hm = String(r.time || '').split(':'), h = +hm[0], m = +hm[1]; if (isNaN(h) || isNaN(m)) return;
          var cnt = off < LONGDAYS ? LONG : SHORT;
          for (var i = 0; i < cnt; i++) {
            var at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m + i, 0);
            if (at.getTime() <= now + 2000) continue;
            list.push({ id: r.id * BASE + off * 100 + i, at: at, r: r, i: i });
          }
        });
      }
      list.sort(function (a, b) { return a.at - b. at; });
      var items = list.slice(0, MAXN).map(function (x) {
        return { id: x.id, title: priv ? 'CareRhythm: reminder due' : dueTitle(x.r),
          body: priv ? 'Open the app to see it.' : dueBody(x.r),
          schedule: { at: x.at, allowWhileIdle: true }, channelId: P.ch, sound: P.file, autoCancel: true, extra: { rid: x.r.id } };
      });
      if (items.length) await LN.schedule({ notifications: items });
      /* check-ups: a notification one day before and one hour before */
      try {
        var vis = [], appts = (D.appts || []).filter(function (x) { var w = new Date(x.at).getTime(); return !isNaN(w) && w > now; })
          .sort(function (x, y) { return new Date(x.at) - new Date(y.at); }).slice(0, 20);
        appts.forEach(function (ap) {
          var when = new Date(ap.at);
          [[86400000, 'tomorrow'], [3600000, 'in 1 hour']].forEach(function (k, j) {
            var at = when.getTime() - k[0]; if (at <= now + 2000) return;
            vis.push({ id: VBASE + ap.id * 100 + (j + 1) * 10,
              title: priv ? 'CareRhythm: check-up reminder' : ('Check-up ' + k[1] + ': ' + ap.title),
              body: priv ? 'Open the app to see it.' : (time12(when) + (ap.doctor ? ' with ' + ap.doctor : '') + (ap.place ? ' at ' + ap.place : '')),
              schedule: { at: new Date(at), allowWhileIdle: true }, channelId: 'cr-visit', autoCancel: true, extra: { appt: ap.id } });
          });
        });
        if (vis.length) { await ensureVisitChannel(); await LN.schedule({ notifications: vis }); }
      } catch (e) { /* ignore */ }
    } catch (x) { /* ignore */ }
    busy = false; if (again) { again = false; sync(); }
  }
  function syncSoon() { clearTimeout(timer); timer = setTimeout(sync, 800); }

  /* today's remaining rings (and any snooze) for one reminder */
  function cancelToday(rid, fromIdx) {
    var ns = []; for (var i = fromIdx || 0; i < LONG; i++) ns.push({ id: rid * BASE + i });
    if (!fromIdx) ns.push({ id: rid * BASE + SNOOZE });
    return LN.cancel({ notifications: ns }).catch(function () {});
  }
  window.crSync = syncSoon;
  window.crCancelToday = function (rid) { return cancelToday(rid, 0); };
  window.crCancelFollow = function (rid) { return cancelToday(rid, 1); };
  window.crSnooze = function (r) {
    var hide = hasPin(), P = prefs();
    ensureChannel(P).then(function () { return LN.schedule({ notifications: [{ id: r.id * BASE + SNOOZE, title: hide ? 'CareRhythm: reminder due' : (dueTitle(r) + ' (snoozed)'), body: hide ? 'Open the app to see it.' : dueBody(r),
      schedule: { at: new Date(Date.now() + 600000), allowWhileIdle: true }, channelId: P.ch, sound: P.file, extra: { rid: r.id } }] }); }).catch(function () {});
  };
  window.crNativeEnable = async function () { try { var p = await LN.requestPermissions(); syncSoon(); return p.display === 'granted'; } catch (x) { return false; } };
  window.crNativeExport = async function (json, name) {
    var FS = C.Plugins.Filesystem, SH = C.Plugins.Share;
    var w = await FS.writeFile({ path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
    await SH.share({ title: 'CareRhythm backup', url: w.uri, dialogTitle: 'Save your backup file' });
  };

  /* Settings > Alarm: a real phone notification in 15 seconds, to test permission, sound and vibration */
  async function testNative(btn, label) {
    var P = prefs();
    try {
      var perm = await LN.checkPermissions();
      if (perm.display !== 'granted') perm = await LN.requestPermissions();
      if (perm.display !== 'granted') { btn.textContent = 'Blocked. Phone Settings > Apps > CareRhythm > Notifications > Allow.'; return; }
      try { var ex = await LN.checkExactNotificationSetting(); if (ex && ex.exact_alarm && ex.exact_alarm !== 'granted') await LN.changeExactNotificationSetting(); } catch (e) {}
      await ensureChannel(P);
      await LN.schedule({ notifications: [{ id: 1999999900, title: 'Take 2 pills: Test medicine', body: 'Medicine - 5 mg. This is only a test.',
        schedule: { at: new Date(Date.now() + 15000), allowWhileIdle: true }, channelId: P.ch, sound: P.file, autoCancel: true, extra: { test: 1 } }] });
      btn.textContent = 'Sent. Lock the phone and wait 15 seconds.';
    } catch (e) { btn.textContent = 'Could not schedule: ' + (e && e.message ? e.message : e); }
    setTimeout(function () { btn.textContent = label; }, 20000);
  }
  function addTestButton() {
    var t = document.querySelector('[data-test-alarm]');
    if (!t || document.querySelector('[data-test-native]')) return;
    var label = 'Test phone notification (15 sec)', b = document.createElement('button');
    b.type = 'button'; b.className = 'ghost'; b.setAttribute('data-test-native', '1'); b.textContent = label;
    b.addEventListener('click', function () { testNative(b, label); });
    t.parentNode.appendChild(b);
  }
  try { new MutationObserver(addTestButton).observe(document.documentElement, { childList: true, subtree: true }); addTestButton(); } catch (e) {}

  LN.addListener('localNotificationActionPerformed', function (ev) {
    var x = ev && ev.notification && ev.notification.extra; if (x && x.rid != null && window.crRing) window.crRing(x.rid);
  });
  setup().then(sync);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) syncSoon(); });
})();
