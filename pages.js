/* TAQWASTEPS web app: the Dhikr tab and the pages opened from it, from Home and from Profile.
 *
 * The same screens, words and rules as the Android app (ui/DhikrScreen.kt, AdhkarScreen.kt,
 * TasbihFatimah.kt, Routines.kt, TextsScreen.kt, MoreScreens.kt, data/DailyAyah.kt). Every Arabic
 * text, meaning, hadith and source comes from texts.js and quran/, copied from the app by
 * scripts/make_web_texts.js; none is typed here. Scores: taqwa.js.
 */
(function (root) {
  var T = root.TQ_TEXTS;
  var DAY = 86400000;
  var PRAYER = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
  var REASONS = { menstruation: 'Menstruation', illness: 'Illness', travel: 'Travelling', other: 'Something else' };
  var REPLY = 'We reply within 24 hours, in sha Allah.';

  function g(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function icon(name) { return root.tqIcon(name); }
  function today() { return root.tqTaqwa.iso(new Date()); }
  function buzz(ms) { if (navigator.vibrate) navigator.vibrate(ms); }
  /** English of the Quran is hidden everywhere when the admin panel switches show_translation off. */
  function english(text) { return !root.tqFrom || root.tqFrom.on('show_translation') ? text : ''; }

  // ── Building blocks ──
  function head(text) { return '<div class="sec-hd">' + text + '</div>'; }
  function card(html, cls) { return '<div class="card ' + (cls || '') + '">' + html + '</div>'; }
  function title(text) { return '<div class="pg-title">' + text + '</div>'; }
  function lead(text) { return '<p class="pg-lead">' + text + '</p>'; }
  function body(text) { return '<p class="pg-body">' + text + '</p>'; }
  function muted(text) { return '<p class="pg-muted">' + text + '</p>'; }
  function arabic(text, cls) { return '<div class="pg-ar ' + (cls || '') + '" lang="ar" dir="rtl">' + esc(text) + '</div>'; }
  function source(text, open) {
    return open ? '<button class="pg-src" data-open="' + open + '">' + esc(text) + ' ›</button>' : '<div class="pg-src">' + esc(text) + '</div>';
  }
  /** A button: what it says, what it does (data-act or data-open), and how it looks. */
  function btn(text, attr, cls) { return '<button class="pg-btn ' + (cls || '') + '" ' + attr + '>' + text + '</button>'; }
  function row(name, label, sub, attr) {
    var inside = '<span class="profile-item-left"><span class="profile-item-icon">' + icon(name) + '</span><span><span class="profile-item-label">' + label + '</span>' +
      (sub ? '<span class="pg-sub">' + sub + '</span>' : '') + '</span></span><span class="profile-item-arrow">›</span>';
    return /^href/.test(attr) ? '<a class="profile-item" ' + attr + '>' + inside + '</a>' : '<button class="profile-item" ' + attr + '>' + inside + '</button>';
  }
  function hadithCard(h) { return card(body(esc(h.en)) + source(h.source.toUpperCase())); }

  /** The tasbih: a ring of beads that fill with gold, the number in the middle. A long target keeps 33 beads. */
  function beads(count, target, act) {
    var n = target <= 40 ? Math.max(1, target) : 33, full = target <= 40 ? Math.min(count, n) : Math.min(n, Math.floor(count * n / target)), out = '';
    for (var i = 0; i < n; i++) {
      var a = (-90 + i * 360 / n) * Math.PI / 180, last = i === full - 1;
      out += '<circle cx="' + (100 + 84 * Math.cos(a)).toFixed(1) + '" cy="' + (100 + 84 * Math.sin(a)).toFixed(1) + '" r="' + (last ? 7.4 : 5.6) + '" class="' + (i < full ? last ? 'b-last' : 'b-on' : 'b-off') + '"/>';
    }
    return '<button class="bead-ring" data-act="' + act + '" aria-label="Count one. ' + count + ' of ' + target + '"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="84" class="b-cord"/>' + out +
      '</svg><span class="bead-num">' + count + '</span><span class="bead-of">OF ' + target + '</span></button>';
  }

  // ── What is kept (load and save from index.html) ──
  function custom() { try { return JSON.parse(localStorage.getItem('tq_custom_dhikr')) || []; } catch (e) { return []; } }
  function dhikrList() { return T.afterSalah.concat(custom().map(function (d) { return { key: d.key, ar: d.arabic, en: d.trans, target: d.target, own: true }; })); }

  /** The counts of the dhikr after the prayer whose time it is: a new prayer time starts afresh. */
  function session() {
    var slot = root.tqTaqwa.slot(), s = load('dhikr_session', null);
    if (!s || s.id !== slot.id) s = { id: slot.id, c: {} };
    s.slot = slot;
    return s;
  }
  function keepSession(s) { save('dhikr_session', { id: s.id, c: s.c }); }

  function adhkar(kind) {
    var k = root.tqTaqwa.iso(root.tqTaqwa.day()), all = load('adhkar_counts', null);
    if (!all || all.day !== k) all = { day: k, morning: {}, evening: {} };
    return all;
  }
  function setAdhkar(kind, key, n) {
    var all = adhkar(kind);
    all[kind][key] = n;
    save('adhkar_counts', all);
    var done = T[kind].every(function (d) { return (all[kind][d.key] || 0) >= d.times; });
    root.tqTaqwa.setDhikr(all.day, kind, done);
    return done;
  }

  function routine() { var r = load('routine', null); return r && r.day === today() ? r : { day: today(), ticks: {} }; }
  function tick(key, on) { var r = routine(); if (on) r.ticks[key] = 1; else delete r.ticks[key]; save('routine', r); }

  // ── The Dhikr tab ──
  var picked = '', adding = false, openRoutines = {};

  function current(s, list) {
    return list.filter(function (d) { return d.key === picked; })[0] ||
      list.filter(function (d) { return (s.c[d.key] || 0) < d.target; })[0] || list[0];
  }
  function finish(s) {
    root.tqTaqwa.setDhikr(root.tqTaqwa.iso(s.slot.date), s.slot.prayer, true);
    var p = g('dhikrPrompt'); if (p) p.classList.remove('show');
    showToast('Dhikr complete — may Allah accept');
  }
  function countDhikr() {
    var s = session(), list = dhikrList(), d = current(s, list);
    s.c[d.key] = (s.c[d.key] || 0) + 1;
    keepSession(s);
    if (s.c[d.key] !== d.target) return;
    buzz(180);
    var next = list.filter(function (x) { return x.key !== d.key && (s.c[x.key] || 0) < x.target; })[0];
    picked = next ? next.key : d.key;
    // SubhanAllah, Alhamdulillah, Allahu Akbar and the line that completes the hundred: the session is done.
    var whole = T.afterSalah.every(function (x) { return x.key === 'istghfar' || (s.c[x.key] || 0) >= x.target; });
    if (whole && !root.tqTaqwa.dhikrDone(s.slot.prayer)) finish(s);
  }

  function friday() {
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), out = '';
    var maghrib = root.H_raw('Maghrib'), sunrise = root.H_raw('Sunrise');
    if (now.getDay() === 4 && mins >= (maghrib >= 0 ? maghrib : 1110)) {
      out += '<button class="card pg-note" data-open="reader:18"><span class="pg-title">' + icon('moon') + ' TOMORROW IS FRIDAY</span><span class="pg-body">Tonight after Maghrib: start reading Surah Al-Kahf.<br>Tomorrow Fajr: recite Surah As-Sajdah &amp; Surah Al-Insan.</span></button>';
    }
    if (now.getDay() !== 5) return out;
    var before = mins < (sunrise >= 0 ? sunrise : 390), durood = T.adhkar.filter(function (d) { return d.key === 'durood'; })[0];
    return out + card(
      title(icon('mosque') + " JUMU'AH MUBARAK") +
      lead('Send blessings on the Prophet ﷺ often today.') + source('SUNAN ABI DAWUD 1047', 'text:hadith:friday_durood') +
      arabic(durood.ar) + source('DUROOD IBRAHIM · ' + durood.source.toUpperCase(), 'text:durood') +
      body('Read Surah Al-Kahf today: it is a light from one Friday to the next.') + source('AL-HAKIM 3392 · SAHIH (AL-ALBANI)') +
      (before ? body("In Friday's Fajr the Prophet ﷺ used to recite As-Sajdah and Al-Insan.") + source('SAHIH AL-BUKHARI 891', 'text:hadith:friday_fajr') : '') +
      '<div class="pg-row">' + btn('AL-KAHF', 'data-open="reader:18"', 'on') + (before ? btn('AS-SAJDAH', 'data-open="reader:32"') + btn('AL-INSAN', 'data-open="reader:76"') : '') + '</div>', 'hero');
  }

  function routineBox(id, name, ico, when, items, note) {
    var r = routine(), done = !!r.ticks[id + '_done'], all = items.every(function (i) { return r.ticks[i.key]; }), short = name.replace(' ROUTINE', '');
    return '<div class="card pg-routine' + (done ? ' done-card' : '') + '"><button class="pg-routine-hd" data-act="fold:' + id + '" aria-expanded="' + !!openRoutines[id] + '"><span class="rt-icon">' + icon(ico) + '</span><span><span class="rt-title">' + name + '</span><span class="rt-status">' +
      (done ? 'Completed today' : when) + '</span></span><span class="rt-arrow' + (openRoutines[id] ? ' open' : '') + '">›</span></button>' +
      (!openRoutines[id] ? '' : '<div>' + items.map(function (i) {
        var on = !!r.ticks[i.key], open = i.key === 'quls' ? 'reader:112-114' : i.open;
        return '<div class="pg-item"><button class="ci-box' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + on + '" aria-label="Tick ' + esc(i.label) + '" data-act="tick:' + id + ':' + i.key + '">' + (on ? '✓' : '') + '</button>' +
          '<button class="pg-item-open" data-open="' + open + '"><span><span class="ci-label">' + esc(i.label) + '</span>' + (i.source ? '<span class="pg-sub gold">' + esc(i.source) + '</span>' : '') + '</span>' +
          (i.ar ? '<span class="ci-arabic" lang="ar" dir="rtl">' + esc(i.ar) + '</span>' : '') + '<span class="pg-chev">›</span></button></div>';
      }).join('') + (note ? muted(esc(note)) : '') +
      btn(done ? '✓ ' + short + ' COMPLETE' : 'MARK ' + short + ' COMPLETE', 'data-act="routine:' + id + '"' + (all && !done ? '' : ' disabled'), 'gold wide') + '</div>') + '</div>';
  }

  function renderDhikr() {
    var box = g('dhikrBody');
    if (!box) return;
    var s = session(), list = dhikrList(), d = current(s, list), n = s.c[d.key] || 0, taqwa = root.tqTaqwa, p = s.slot.prayer;
    var said = function (kind) { return icon(taqwa.dhikrDone(kind) ? 'done' : kind === 'morning' ? 'fajr' : 'moon'); };
    box.innerHTML =
      head('MORNING &amp; EVENING ADHKAR') + '<div class="pg-row">' + btn(said('morning') + ' MORNING', 'data-open="adhkar:morning"') + btn(said('evening') + ' EVENING', 'data-open="adhkar:evening"') + '</div>' +
      '<div class="pg-split"><span class="pg-title">DHIKR AFTER ' + p.toUpperCase() + '</span><span class="dc-streak">Score <span>' + taqwa.fmt(taqwa.dhikr()) + '</span></span></div>' +
      lead('Remember Allah between this Salah and the next') + source('33 · 33 · 33 · 1  —  ' + T.afterSalahSource.toUpperCase(), 'text:after_salah') +
      '<div class="pg-row pg-five">' + Object.keys(PRAYER).map(function (k) {
        var done = taqwa.dhikrDone(k);
        return '<div class="' + (k === p ? 'now' : '') + (done ? ' done' : '') + '">' + icon(done ? 'done' : k) + '<span>' + PRAYER[k].toUpperCase() + '</span></div>';
      }).join('') + '</div>' +
      card((d.ar ? arabic(d.ar, d.ar.length > 40 ? '' : 'big') : '') + '<p class="pg-lead mid">' + esc(d.en) + '</p>' + beads(n, d.target, 'count') + '<p class="pg-muted mid">Tap anywhere on this card to count</p>' +
        '<div class="pg-row">' + btn('RESET', 'data-act="reset"') + '</div>', 'hero count-card') +
      (taqwa.dhikrDone(p) ? '<p class="pg-done">' + icon('done') + ' DHIKR COMPLETE FOR THIS SALAH — ALHAMDULILLAH</p>' : '') +
      '<div class="dc-list">' + list.map(function (x) {
        var c = s.c[x.key] || 0, full = c >= x.target;
        return '<div class="dc-item' + (x.key === d.key ? ' dc-active' : '') + (full ? ' done-dhikr' : '') + '"><button class="dc-pick" data-act="pick:' + esc(x.key) + '"><span>' + (x.ar ? '<span class="pg-ar small" lang="ar" dir="rtl">' + esc(x.ar) + '</span>' : '') + '<span class="dc-item-name">' + esc(x.en) + '</span></span><span class="dc-item-prog">' + (full ? '✓ ' + c : c + ' / ' + x.target) + '</span></button>' +
          (x.own ? '<button class="pg-x" data-act="drop:' + esc(x.key) + '" aria-label="Remove this dhikr">✕</button>' : '') + '</div>';
      }).join('') + '</div>' +
      btn('✓ MARK ALL DHIKR COMPLETE', 'data-act="all" id="dcCompleteAll"', 'wide') +
      (adding ? card(title('ADD CUSTOM DHIKR') + '<input class="pg-in" id="customDhikrEn" maxlength="80" placeholder="Name in English (e.g. La ilaha illallah)"><input class="pg-in" id="customDhikrAr" maxlength="120" dir="rtl" placeholder="Arabic (optional)"><input class="pg-in" id="customDhikrCount" type="number" min="1" max="99999" placeholder="Count (e.g. 100)"><div class="pg-row">' + btn('ADD DHIKR', 'data-act="add" id="addCustomDhikrBtn"', 'gold') + btn('CANCEL', 'data-act="form"') + '</div>')
        : btn('+ ADD YOUR OWN DHIKR', 'data-act="form"', 'wide')) +
      friday() + head('ROUTINES') +
      routineBox('morning', 'MORNING ROUTINE', 'fajr', 'After Fajr', T.morningRoutine) + routineBox('night', 'NIGHT ROUTINE', 'moon', 'Before sleep', T.nightRoutine) +
      (new Date().getDay() === 5 ? routineBox('kahf', 'SURAH AL-KAHF', 'book', 'Friday special', T.kahfRoutine, T.kahfNote) : '');
  }

  function addOwn() {
    var en = g('customDhikrEn').value.trim(), ar = g('customDhikrAr').value.trim(), n = parseInt(g('customDhikrCount').value, 10);
    if (!en || !(n > 0)) { showToast('Give it a name and a count.'); return false; }
    localStorage.setItem('tq_custom_dhikr', JSON.stringify(custom().concat({ key: 'custom_' + Date.now(), arabic: ar, trans: en, target: Math.min(n, 99999) })));
    adding = false;
    return true;
  }

  // ── Morning and evening adhkar ──
  var chosen = -1, showHadith = false;
  function sourceOf(d) { return (d.source + (d.grade ? '  ·  ' + d.grade : '')).toUpperCase(); }
  function firstLeft(kind) { var c = adhkar(kind)[kind]; for (var i = 0; i < T[kind].length; i++) if ((c[T[kind][i].key] || 0) < T[kind][i].times) return i; return T[kind].length - 1; }
  function adhkarPage(kind) {
    var list = T[kind], c = adhkar(kind)[kind], name = kind === 'evening' ? 'EVENING ADHKAR' : 'MORNING ADHKAR';
    var said = list.map(function (d) { return (c[d.key] || 0) >= d.times; }), total = said.filter(Boolean).length;
    var at = chosen >= 0 ? chosen : firstLeft(kind), d = list[at], n = Math.min(c[d.key] || 0, d.times);
    return [name,
      '<div class="pg-split"><span class="pg-title">' + total + ' OF ' + list.length + ' SAID TODAY</span>' + (total === list.length ? '<span class="pg-done">' + icon('done') + ' COMPLETE</span>' : '') + '</div>' +
      '<div class="prog-bar-bg"><div class="prog-bar-fill" style="width:' + total / list.length * 100 + '%"></div></div>' +
      card('<div class="pg-step">' + (at + 1) + ' OF ' + list.length + '  ·  ' + (d.times === 1 ? 'ONCE' : d.times + ' TIMES') + '</div>' +
        arabic(d.ar || [112, 113, 114].map(function (i) { return T.surahs[i - 1].ar; }).join('  ·  '), d.ar.length > 170 ? 'long' : '') +
        '<p class="pg-lead mid">' + esc(d.en) + '</p>' + (d.note ? '<p class="pg-body mid gold">' + esc(d.note) + '</p>' : '') +
        (d.open ? btn(icon('book') + ' READ THEM IN THE QURAN', 'data-open="reader:112-114"', 'wide') : '') +
        (d.hadith ? '<button class="pg-src mid" data-act="hadith" aria-expanded="' + showHadith + '">' + esc(sourceOf(d)) + ' ›</button>' : '<div class="pg-src mid">' + esc(sourceOf(d)) + '</div>') +
        (showHadith && d.hadith ? body(esc(d.hadith)) + source(d.hadithSource) : '') +
        beads(n, d.times, 'say:' + kind + ':' + at) +
        '<p class="pg-lead mid">' + (n >= d.times ? 'Said. Tap for the next one.' : d.times === 1 ? 'Tap this card when you have said it' : 'Tap anywhere on this card to count') + '</p>' +
        '<div class="pg-row">' + btn('BACK', 'data-act="go:' + Math.max(0, at - 1) + '"') + btn('RESET', 'data-act="unsay:' + kind + ':' + at + '"') + btn('NEXT', 'data-act="go:' + Math.min(list.length - 1, at + 1) + '"') + '</div>', 'hero count-card') +
      head('ALL ' + name) +
      list.map(function (x, i) {
        return '<button class="pg-line' + (i === at ? ' on' : '') + '" data-act="go:' + i + '"><span class="pg-no">' + (i + 1) + '</span><span class="grow"><span class="pg-body">' + esc(x.en.length > 64 ? x.en.slice(0, 62).trim() + '…' : x.en) + '</span><span class="pg-sub gold">' + esc(sourceOf(x)) + '</span></span><span class="pg-no">' + (said[i] ? '✓' : (c[x.key] || 0) + ' / ' + x.times) + '</span></button>';
      }).join('') +
      muted('The Arabic and its meaning are from Hisn al-Muslim and the hadith collections named under each one.')];
  }
  function say(kind, at) {
    var d = T[kind][at], n = adhkar(kind)[kind][d.key] || 0;
    if (n >= d.times) { chosen = -1; return; }
    var done = setAdhkar(kind, d.key, n + 1);
    if (n + 1 < d.times) return;
    buzz(180); chosen = -1; showHadith = false;
    if (done) {
      showToast((kind === 'evening' ? 'Evening' : 'Morning') + ' adhkar complete — may Allah accept');
    }
  }

  // ── Tasbih Fatimah: 33, 33 and 34, kept for the night ──
  var STEPS = [['subhan', 33], ['alhamd', 33], ['akbar', 34]], beforeReset = 0;
  function tf() { var k = root.tqTaqwa.iso(root.tqTaqwa.day()), t = load('tasbih_fatimah', null); return t && t.night === k ? t : { night: k, n: 0 }; }
  function tfStep(n) { for (var i = 0; i < 2; i++) { if (n < STEPS[i][1]) return [i, n]; n -= STEPS[i][1]; } return [2, Math.min(n, 34)]; }
  function phrase(key) { return T.afterSalah.filter(function (d) { return d.key === key; })[0]; }
  function countFatimah() {
    var t = tf();
    if (t.n >= 100) return;
    beforeReset = 0;
    t.n++;
    if (t.n === 100) {
      var slot = root.tqTaqwa.slot();
      buzz(600);
      if (!routine().ticks['tasbih-f']) { tick('tasbih-f', true); t.tick = true; }
      if (!root.tqTaqwa.dhikrDone(slot.prayer)) { t.session = [root.tqTaqwa.iso(slot.date), slot.prayer]; root.tqTaqwa.setDhikr(t.session[0], t.session[1], true); }
    } else if (tfStep(t.n)[0] !== tfStep(t.n - 1)[0]) buzz(150);
    save('tasbih_fatimah', t);
  }
  function undoFatimah() {
    var t = tf();
    if (!t.n) { if (beforeReset) { t.n = beforeReset; beforeReset = 0; save('tasbih_fatimah', t); } return; }
    if (t.n === 100) { // taking back the hundredth also takes back what finishing marked
      if (t.tick) tick('tasbih-f', false);
      if (t.session) root.tqTaqwa.setDhikr(t.session[0], t.session[1], false);
      delete t.tick; delete t.session;
    }
    t.n--;
    save('tasbih_fatimah', t);
  }
  function counts(times) {
    return card(times.map(function (x) { var d = phrase(x[0]); return '<div class="pg-item"><span class="pg-times">' + x[1] + '×</span><span class="grow">' + arabic(d.ar, 'left') + '<span class="pg-sub">' + esc(d.en) + '</span></span></div>'; }).join(''));
  }

  function textPage(name) {
    var one = function (key) { return T.adhkar.filter(function (d) { return d.key === key; })[0]; };
    var said = function (d) { return card(arabic(d.ar) + '<p class="pg-lead mid">' + esc(d.en) + '</p>' + '<div class="pg-src mid">' + esc(d.source.toUpperCase()) + '</div>', 'hero') + (d.hadith ? hadithCard({ en: d.hadith, source: d.hadithSource }) : ''); };
    if (name === 'tasbih_fatimah') {
      var n = tf().n, s = tfStep(n), step = STEPS[s[0]], d = phrase(step[0]);
      return ['TASBIH FATIMAH', lead('What the Prophet ﷺ taught his daughter Fatimah and Ali to say on going to bed.') +
        card('<div class="pg-step">' + (s[0] + 1) + ' OF 3  ·  ' + step[1] + ' TIMES</div>' + arabic(d.ar, 'big') + '<p class="pg-lead mid">' + esc(d.en) + '</p>' + beads(s[1], step[1], 'fatimah') +
          '<div class="pg-step">TOTAL ' + n + '/100</div>' + (n >= 100 ? '<p class="pg-done">' + icon('done') + ' COMPLETED, MAY ALLAH ACCEPT</p>' : '<p class="pg-muted mid">Tap anywhere on this card to count</p>'), 'hero count-card') +
        '<div class="pg-row">' + btn('UNDO', 'data-act="tfundo"') + btn('RESET', 'data-act="tfreset"') + '</div>' + counts(STEPS) + T.hadith.tasbih_fatimah.map(hadithCard).join('')];
    }
    if (name === 'after_salah') return ['DHIKR AFTER SALAH', lead('Said after every Salah: thirty-three, thirty-three, thirty-three, and one line to complete the hundred.') + counts([['subhan', 33], ['alhamd', 33], ['akbar', 33], ['tahlil', 1]]) + '<div class="pg-src mid">' + T.afterSalahSource.toUpperCase() + '</div>' + T.hadith.after_salah.map(hadithCard).join('')];
    if (name === 'istighfar') return ['SAYYIDUL ISTIGHFAR', lead('The best way of asking Allah for forgiveness. Said in the morning and again at night.') + said(one('istighfar'))];
    if (name === 'durood') return ['DUROOD IBRAHIM', lead('The salutation on the Prophet ﷺ that he taught his Companions.') + said(one('durood')) + T.hadith.friday_durood.map(hadithCard).join('')];
    return ['HADITH', (T.hadith[name.replace('hadith:', '')] || []).map(hadithCard).join('')];
  }

  // ── The Quran's own words, from the files copied from the app ──
  var surahs = {};
  function surah(n) {
    var f = ('00' + n).slice(-3) + '.txt', get = function (lang) { return fetch('quran/' + lang + '/' + f).then(function (r) { if (!r.ok) throw new Error('quran ' + r.status); return r.text(); }).then(function (t) { return t.split(/\r?\n/).filter(function (l) { return l.trim(); }); }); };
    return surahs[n] || (surahs[n] = Promise.all([get('ar'), get('en')]).then(function (x) {
      return x[0].map(function (l, i) { return { ar: l.split('|').slice(3).join('|'), en: x[1][i] }; });
    }).catch(function (e) { delete surahs[n]; throw e; }));
  }
  /** "18" a whole surah, "2:255" one ayah, "2:285" the last two of Al-Baqarah, "112-114" three surahs. */
  function reader(where) {
    var m = where.match(/^(\d+)(?:-(\d+))?(?::(\d+))?$/), from = +m[1], to = +(m[2] || m[1]), a = +(m[3] || 0), list = [];
    for (var n = from; n <= to; n++) list.push(n);
    return Promise.all(list.map(surah)).then(function (all) {
      var credit = english('x') ? '<div class="pg-credit">' + T.credit + '</div>' : '';
      return [to > from ? 'THE THREE QULS' : 'SURAH ' + T.surahs[from - 1].name.toUpperCase(), all.map(function (ayahs, i) {
        var no = from + i, last = a === 285 ? 286 : a || ayahs.length;
        return card((to > from ? '<div class="pg-step">SURAH ' + T.surahs[no - 1].name.toUpperCase() + '</div>' : '') + (a || no === 1 || no === 9 ? '' : '<div class="pg-quran mid" lang="ar" dir="rtl">' + T.basmala + '</div>') +
          ayahs.slice(a ? a - 1 : 0, last).map(function (x, j) {
            var k = (a || 1) + j;
            return '<div class="pg-ayah"><div class="pg-quran" lang="ar" dir="rtl">' + esc(x.ar) + '</div>' + (english(x.en) ? '<div class="pg-en">' + esc(x.en) + '</div>' : '') + '<div class="pg-src">' + no + ':' + k + '</div></div>';
          }).join('') + credit);
      }).join('')];
    });
  }

  /** The place in the Quran of the ayah of a day, as the app deals them (data/DailyAyah.kt). */
  function dailyAyah(now) {
    var day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY), never = {}, keep = [], place = 0;
    T.neverOfTheDay.forEach(function (p) { never[p] = 1; });
    T.surahs.forEach(function (s, i) { for (var a = 1; a <= s.ayahs; a++, place++) if (!never[place]) keep.push([i + 1, a]); });
    var gcd = function (a, b) { return b ? gcd(b, a % b) : a; }, step = T.dayStep;
    while (gcd(step, keep.length) !== 1) step++;
    return keep[(day % keep.length) * step % keep.length];
  }
  function renderAyah() {
    var at = dailyAyah(new Date());
    surah(at[0]).then(function (ayahs) {
      var x = ayahs[at[1] - 1], en = english(x.en);
      g('ayahArabic').textContent = x.ar;
      g('ayahTrans').textContent = !en ? '' : (/^["“”]/.test(en) ? '' : '“') + en + (/["“”]$/.test(en) ? '' : '”');
      g('ayahCredit').textContent = en ? T.credit : '';
      g('ayahRef').textContent = 'SURAH ' + T.surahs[at[0] - 1].name.toUpperCase() + ' · ' + at[0] + ':' + at[1];
    }).catch(function () { g('ayahRef').textContent = 'The ayah of the day could not be loaded. Please check your internet.'; });
  }

  // ── TaqwaScore, pausing, help ──
  function scorePage() {
    var t = root.tqTaqwa;
    return ['TAQWASCORE', card('<div class="ts-num">' + t.fmt(t.score()) + '</div>' + '<p class="pg-muted mid">The average of your four scores</p>', 'hero') +
      card([['mosque', 'SALAH', t.salah()], ['beads', 'DHIKR', t.dhikr()], ['book', 'QURAN', t.quran()], ['moon', 'TAHAJJUD', t.tahajjud()]].map(function (s) {
        return '<div class="pg-item">' + icon(s[0]) + '<span class="pg-title grow">' + s[1] + '</span><span class="sp-num">' + t.fmt(s[2]) + '</span></div>';
      }).join('')) +
      head('HOW IT GROWS') + card(
        title('SALAH') + body('Each prayer adds 0.2, so a day of five is 1. A prayer whose time has passed unmarked sets the score back to 0. Mark it later as Qaza, at any time, and the score comes back.') +
        title('DHIKR') + body('Seven parts a day, each a seventh: the dhikr after each of the five prayers, and the morning and evening adhkar. A part not done in its time sets the score back to 0, and it cannot be made up.') +
        title('QURAN') + body('Each day you reach your page goal adds 1. A day without it sets the score back to 0.') +
        title('TAHAJJUD') + body('Each night you pray Tahajjud adds 1. A night can be marked until Isha the day after.')) +
      card(title('THE DAY ENDS AT FAJR') + body('Each day runs from Fajr to the next Fajr, so reading after midnight still counts for the day before. Once Fajr starts, the day before can no longer be marked.')) +
      card(title('ON YOUR PHONE AND HERE') + body('For now, only your prayer marks are shared between the Android app and this web app. Your dhikr, Quran pages, Tahajjud nights and pauses stay where you marked them, so the two scores can differ.')) +
      muted('Days you pause (illness, travel, menstruation) do not reset any score.') + btn('PAUSE SCORES', 'data-open="pause"', 'wide')];
  }

  var reason = 'menstruation';
  function nice(k, how) { var p = k.split('-'); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('en-GB', how || { day: 'numeric', month: 'long', year: 'numeric' }); }
  function pausePage() {
    var t = root.tqTaqwa, on = t.pausing(), past = t.pauses().filter(function (p) { return p.to; }).reverse().slice(0, 12);
    return ['PAUSE SCORES', lead('For the days you cannot keep up: menstruation, illness, travel. While your scores are paused, what you miss does not reset them, and what you complete still counts.') +
      (on ? card(title('PAUSED') + '<div class="pg-big">SINCE ' + nice(on.from).toUpperCase() + '</div>' + body(REASONS[on.reason] || '') + btn('RESUME MY SCORES', 'data-act="resume"', 'gold wide') + muted('From today your days count again.'), 'hero')
        : card(title('WHY ARE YOU PAUSING?') + '<div class="pg-grid" role="radiogroup" aria-label="Why are you pausing?">' + Object.keys(REASONS).map(function (k) { return btn(REASONS[k], 'role="radio" aria-checked="' + (k === reason) + '" data-act="reason:' + k + '"', k === reason ? 'on' : ''); }).join('') + '</div>' +
          btn('PAUSE MY SCORES', 'data-act="pause"', 'gold wide') + muted('It covers all four scores: Salah, Dhikr, Quran and Tahajjud. Only you see the reason; it stays in this browser. If you also use the Android app, pause there too.'))) +
      T.hadith.menses.slice(0, 1).map(function (h) { return card(title('PRAYERS ARE NOT MADE UP · FASTS ARE') + body(esc(h.en)) + source(h.source.toUpperCase())); }).join('') +
      (past.length ? head('EARLIER PAUSES') + card(past.map(function (p) { return '<div class="pg-split"><span class="pg-body">' + nice(p.from, { day: 'numeric', month: 'short' }) + ' – ' + nice(p.to, { day: 'numeric', month: 'short', year: 'numeric' }) + '</span><span class="pg-sub">' + (REASONS[p.reason] || '') + '</span></div>'; }).join('')) : '')];
  }

  function helpPage() {
    var out = ' target="_blank" rel="noopener"';
    return ['HELP', head('CONTACT US') + row('mail', 'EMAIL', 'taqwasteps@gmail.com', 'href="mailto:taqwasteps@gmail.com"') +
      row('mobile', 'CALL', '+91 6364618884 · official number', 'href="tel:+916364618884"') + row('chat', 'WHATSAPP', '+91 6364618884', 'href="https://wa.me/916364618884"' + out) + muted(REPLY) +
      head('THE SMALL PRINT') + row('doc', 'PRIVACY POLICY', '', 'href="https://taqwasteps.in/privacy"' + out) + row('doc', 'TERMS AND CONDITIONS', '', 'href="https://taqwasteps.in/terms"' + out) +
      row('doc', 'DELETING YOUR ACCOUNT', 'In the app, the web app or by email', 'href="https://taqwasteps.in/delete-account"' + out)];
  }

  // ── What only the Android app can do ──
  function androidCard() {
    var pill = '<span class="pg-pill">PREMIUM</span>';
    return card(title(icon('mobile') + ' IN THE ANDROID APP') + lead('A browser cannot do these. Your phone can.') + [
      ['shield', 'Salah protection ' + pill, 'From 5 minutes before Adhan until 10 minutes after Iqamah, social media and games are covered by a calm Salah screen.'],
      ['alarm', 'Tahajjud alarm ' + pill, 'Rings over the lock screen. It stops once you have done your task: a photo of your own sink, or writing why you want to wake up.'],
      ['apps', 'Home-screen widgets', 'The next prayer on your home screen. The Arabic clock is Premium.'],
      ['bell', 'Ringtones and wallpapers', 'Set them on your phone in one tap. Some are Premium.'],
      ['clock', 'Reminders when the app is closed', 'Here, reminders come only while this page is open.']
    ].map(function (x) { return '<div class="pg-item top">' + icon(x[0]) + '<span class="grow"><span class="pg-name">' + x[1] + '</span><span class="pg-sub">' + x[2] + '</span></span></div>'; }).join('') +
      '<div class="pg-soon">Google Play · Coming soon</div>');
  }

  // ── Opening and going back ──
  var stack = [];
  function draw(top) {
    var name = stack[stack.length - 1], box = g('s-page');
    if (!name) { box.style.display = 'none'; document.body.style.overflow = ''; renderDhikr(); root.tqTaqwa.render(); return; }
    box.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // the page under it stays where it was
    var kind = name.split(':')[0], rest = name.slice(kind.length + 1);
    Promise.resolve(kind === 'adhkar' ? adhkarPage(rest) : kind === 'text' ? textPage(rest) : kind === 'reader' ? reader(rest) : kind === 'score' ? scorePage() : kind === 'pause' ? pausePage() : helpPage())
      .catch(function () { return ['THE QURAN', lead('This page could not be loaded. Please check your internet and try again.')]; })
      .then(function (p) { if (stack[stack.length - 1] !== name) return; g('pageTitle').textContent = p[0]; g('pageBody').innerHTML = p[1]; if (top) g('pageBody').scrollTop = 0; });
  }
  function open(name) {
    if (name === 'tab:quran') { stack = []; draw(); g('bn-home').click(); g('quranCard').scrollIntoView({ block: 'center' }); return; }
    chosen = -1; showHadith = false;
    stack.push(name); draw(true);
    g('pageBack').focus({ preventScroll: true });
  }
  function back() { stack.pop(); chosen = -1; draw(true); }

  function act(what) {
    var a = what.split(':'), s, r;
    switch (a[0]) {
      case 'count': countDhikr(); break;
      case 'reset': s = session(); s.c[current(s, dhikrList()).key] = 0; keepSession(s); break;
      case 'pick': picked = a[1]; break;
      case 'drop': if (!confirm('Remove this dhikr?')) return; localStorage.setItem('tq_custom_dhikr', JSON.stringify(custom().filter(function (d) { return d.key !== a[1]; }))); break;
      case 'all': s = session(); dhikrList().forEach(function (d) { s.c[d.key] = Math.max(s.c[d.key] || 0, d.target); }); keepSession(s); if (!root.tqTaqwa.dhikrDone(s.slot.prayer)) finish(s); break;
      case 'form': adding = !adding; break;
      case 'add': if (!addOwn()) return; break;
      case 'fold': openRoutines[a[1]] = !openRoutines[a[1]]; break;
      case 'tick': r = !routine().ticks[a[2]]; tick(a[2], r); if (!r) tick(a[1] + '_done', false); break;
      case 'routine': tick(a[1] + '_done', true); break;
      case 'say': say(a[1], +a[2]); break;
      case 'unsay': setAdhkar(a[1], T[a[1]][+a[2]].key, 0); chosen = +a[2]; break;
      case 'go': chosen = +a[1]; showHadith = false; break;
      case 'hadith': showHadith = !showHadith; break;
      case 'fatimah': countFatimah(); break;
      case 'tfundo': undoFatimah(); break;
      case 'tfreset': beforeReset = tf().n; save('tasbih_fatimah', { night: tf().night, n: 0 }); break;
      case 'reason': reason = a[1]; break;
      case 'pause': root.tqTaqwa.pause(reason); renderPaused(); break;
      case 'resume': root.tqTaqwa.resume(); renderPaused(); break;
    }
    if (stack.length) draw(); else renderDhikr();
    // The page was drawn again: the keyboard stays on the button that was pressed.
    var again = document.querySelector('[data-act="' + (window.CSS && CSS.escape ? CSS.escape(what) : what) + '"]');
    if (again) again.focus({ preventScroll: true });
  }

  /** Home's line while the scores are paused. */
  function renderPaused() {
    var on = root.tqTaqwa.pausing(), box = g('pausedNote');
    if (!box) return;
    box.innerHTML = on ? '<button class="card pg-note" data-open="pause"><span class="pg-title">SCORES ARE PAUSED</span><span class="pg-body">Since ' + nice(on.from, { day: 'numeric', month: 'long' }) + '. What you miss while paused does not reset a score. Tap to resume.</span></button>' : '';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act],[data-open]'), whole = !b && e.target.closest('.count-card');
    if (whole) b = whole.querySelector('.bead-ring'); // anywhere on a counting card counts one; its buttons keep their own work
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-act')) act(b.getAttribute('data-act')); else open(b.getAttribute('data-open'));
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && stack.length) back(); });

  /** Every minute: a new prayer time starts a fresh session, unless the user is writing their own dhikr. */
  var drawnFor = '';
  function tickTime(force) {
    var id = root.tqTaqwa.slot().id;
    if ((id === drawnFor && !force) || adding) return;
    drawnFor = id; picked = '';
    if (g('s-dhikr').classList.contains('active')) renderDhikr();
  }

  root.tqPages = {
    tick: tickTime,
    open: open, back: back, renderDhikr: renderDhikr, renderAyah: renderAyah, renderPaused: renderPaused, dailyAyah: dailyAyah, english: english,
    close: function () { if (stack.length) { stack = []; draw(); } },
    renderAndroid: function () { document.querySelectorAll('.android-card').forEach(function (b) { b.innerHTML = androidCard(); }); }
  };
})(window);
