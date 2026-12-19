/* CareRhythm: stricter checks so a reminder cannot be saved with empty or random text. */
(function () {
  var MASH = ['asdf','sdfg','dfgh','fghj','ghjk','hjkl','qwer','wert','erty','rtyu','tyui','yuio','uiop','zxcv','xcvb','cvbn','vbnm','qaz','abcd'];

  function junk(text, strict) {
    var t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return '';
    var lf = t.replace(/[^a-z]/g, '');
    if (/([a-z])\1{3,}/.test(lf)) return 'That looks like random typing. Please write a real word.';
    for (var i = 0; i < MASH.length; i++) {
      if (lf.indexOf(MASH[i]) !== -1) return 'That looks like random typing. Please write a real word.';
    }
    if (strict) {
      var letters = t.replace(/[^a-z\u00c0-\u024f]/g, '');
      if (letters.length < 3) return 'Please type at least 3 letters, like "Blood thinner".';
      if (!/[aeiou\u00e0-\u00ff]/.test(letters)) return 'That does not look like a real word. Please check it.';
      var seen = {}, n = 0;
      letters.split('').forEach(function (c) { if (!seen[c]) { seen[c] = 1; n++; } });
      if (n < 3) return 'That looks like random typing. Please write a real word.';
    }
    return '';
  }

  function isMedicine(f) {
    var r = f.querySelector('input[name=type]:checked');
    return !!r && r.value === 'Medicine';
  }

  /* runs before the app's own submit handler; if something is wrong, the form is not saved */
  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (!f || !f.dataset || f.dataset.form !== 'reminder') return;
    var title = f.elements.title, dose = f.elements.dose, details = f.elements.details;
    var bad = null, msg = '';

    msg = junk(title && title.value, true);
    if (msg) { bad = title; }
    else if (isMedicine(f) && dose) {
      var d = (dose.value || '').trim();
      if (!d) msg = 'Enter the dose, like 5 mg or 1 tablet.';
      else if (/\d/.test(d)) { if (!/[1-9]/.test(d)) msg = 'The dose cannot be zero.'; }
      else msg = junk(d, true);
      if (msg) bad = dose;
    }
    if (!bad && details && details.value.trim()) {
      msg = junk(details.value, false);
      if (msg) bad = details;
    }
    if (bad) {
      ev.preventDefault();
      ev.stopPropagation();
      bad.setCustomValidity(msg);
      bad.reportValidity();
    }
  }, true);

  /* clear the error as soon as the person edits the field again */
  document.addEventListener('input', function (ev) {
    var x = ev.target;
    if (x && x.setCustomValidity) x.setCustomValidity('');
  }, true);

  /* the example text in "Task title" follows the chosen type */
  var EXAMPLES = {
    Medicine: 'e.g. Blood thinner, 1 tablet',
    Exercise: 'e.g. Morning walk, 15 minutes',
    Care: 'e.g. Check blood pressure'
  };
  document.addEventListener('change', function (ev) {
    var r = ev.target;
    if (!r || r.name !== 'type' || !EXAMPLES[r.value]) return;
    var ti = document.getElementById('title');
    if (ti) ti.placeholder = EXAMPLES[r.value];
  });
})();
