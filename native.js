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
  var LONG = 15, SHORT = 3, LONGDAYS = 2, DAYS = 7, MAXN = 450, BASE = 10000, SNOOZE = 9900;
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var timer = null, busy = false, again = false;

  function readData() { try { var j = JSON.parse(localStorage.getItem(KEY)); if (j && j.v === 1) return j; } catch (x) {} return { reminders: [], logs: [] }; }
  function hasPin() { try { return !!localStorage.getItem(PINKEY); } catch (x) { return false; } }

  async function setup() {
    try { await LN.requestPermissions(); } catch (x) {}
    try { var x = await LN.checkExactNotificationSetting(); if (x && x.exact_alarm && x.exact_alarm !== 'granted') await LN.changeExactNotificationSetting(); } catch (e) {}
  }

  async function ensureChannel(p) {
    try { await LN.createChannel({ id: p.ch, name: 'CareRhythm alarm (' + p.s + (p.v ? ', vibrate' : ', no vibration') + ')', description: 'Medicine and care reminder alarm', importance: 5, visibility: 1, sound: p.file, vibration: p.v, lights: true }); } catch (e) {}
  }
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
        return { id: x.id, title: priv ? 'CareRhythm: reminder due' : (x.r.title + ' is due now'),
          body: priv ? 'Open the app to see it.' : ((x.r.type || 'Reminder') + (x.r.dose ? ' - ' + x.r.dose : '') + '. Tap to open, then press Stop alarm to turn it off.'),
          schedule: { at: x.at, allowWhileIdle: true }, channelId: P.ch, sound: P.file, autoCancel: true, extra: { rid: x.r.id } };
      });
      if (items.length) await LN.schedule({ notifications: items });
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
    ensureChannel(P).then(function () { return LN.schedule({ notifications: [{ id: r.id * BASE + SNOOZE, title: hide ? 'CareRhythm: reminder due' : (r.title + ' (snoozed)'), body: hide ? 'Open the app to see it.' : 'Tap to open, then press Stop alarm.',
      schedule: { at: new Date(Date.now() + 600000), allowWhileIdle: true }, channelId: P.ch, sound: P.file, extra: { rid: r.id } }] }); }).catch(function () {});
  };
  window.crNativeEnable = async function () { try { var p = await LN.requestPermissions(); syncSoon(); return p.display === 'granted'; } catch (x) { return false; } };
  window.crNativeExport = async function (json, name) {
    var FS = C.Plugins.Filesystem, SH = C.Plugins.Share;
    var w = await FS.writeFile({ path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
    await SH.share({ title: 'CareRhythm backup', url: w.uri, dialogTitle: 'Save your backup file' });
  };

  LN.addListener('localNotificationActionPerformed', function (ev) {
    var x = ev && ev.notification && ev.notification.extra; if (x && window.crRing) window.crRing(x.rid);
  });
  setup().then(sync);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) syncSoon(); });
})();
