/* TAQWASTEPS · TaqwaScore on the web app.
 *
 * The same rules as the Android app (app/.../data/Taqwa.kt); scripts/test_web_scores.js holds the
 * app's own test cases. Each score walks back from now through the parts that were due, newest
 * first. A part that is done adds to the score. A part not done stops the walk once its time has
 * run out; while it can still be done, it is passed over. On a paused day it is passed over too.
 *
 *  · Salah: each prayer is a fifth of a day. A prayer's time runs out at the next Adhan, but a
 *    prayer marked later (as Qaza), however late, counts again: the run it broke comes back.
 *  · Dhikr: seven parts a day, a seventh each: the dhikr after each of the five prayers (until the
 *    next Adhan) and the morning and evening adhkar (until the next Fajr). They cannot be made up.
 *  · Quran: one for each day the page goal was met, until the next Fajr.
 *  · Tahajjud: one for each night marked "yes". A night can be marked until Isha of the day after it.
 *  · TaqwaScore: the average of the four.
 *
 * The day runs from Fajr to Fajr: reading at 1 am still counts for the evening before.
 * Uses load() and save() from index.html, its prayer times (H_raw) and the masjid times.
 */
(function () {
  var DEFAULT_MINS = { fajr: 300, dhuhr: 750, asr: 960, maghrib: 1110, isha: 1200 };
  var ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var MAX_DAYS = 3650;

  function shift(d, days) { var x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() + days); return x; }
  function iso(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function calendarKey(d) { return d.toDateString().replace(/ /g, '_'); }

  /** The Adhan of the five prayers of the date [d], in milliseconds: the masjid's where entered. */
  // shortcut: other dates use today's calculated times (a minute or two off), fetch each day's times if that matters.
  function adhans(d) {
    var masjid = {};
    try { masjid = JSON.parse(localStorage.getItem('tq_masjid_times')) || {}; } catch (e) {}
    var calc = ORDER.map(function (p) {
      var m = typeof H_raw === 'function' ? H_raw(p.charAt(0).toUpperCase() + p.slice(1)) : -1;
      return m >= 0 ? m : DEFAULT_MINS[p];
    });
    if (calc[4] < calc[3]) calc[4] += 1440; // far north: Isha after midnight
    return ORDER.map(function (p, i) {
      var typed = (p === 'dhuhr' && d.getDay() === 5 && masjid.jumuah && masjid.jumuah.azan) || (masjid[p] && masjid[p].azan);
      var m = /^\d\d?:\d\d/.test(typed || '') ? typed.split(':')[0] * 60 + parseInt(typed.split(':')[1], 10) : calc[i];
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m).getTime();
    });
  }

  /** The prayer whose time we are in: the latest Adhan that has passed. */
  function slot(now) {
    now = now || new Date();
    var best = null;
    for (var i = -2; i <= 1; i++) {
      var d = shift(now, i);
      adhans(d).forEach(function (at, j) {
        if (at <= now.getTime() && (!best || at > best.at)) best = { at: at, prayer: ORDER[j], date: d, id: iso(d) + '_' + ORDER[j] };
      });
    }
    return best;
  }

  /** The day that is running, as a date at noon: before Fajr, the day before. */
  function day(now) { return slot(now).date; }

  /** The night Tahajjud is marked for: the date of the Fajr that ends it (from Isha on, tonight's). */
  function tahajjudNight(now) {
    var cur = slot(now);
    return cur.prayer === 'isha' ? shift(cur.date, 1) : cur.date;
  }

  // ── What is kept ──

  function prayed(d, p, now) {
    var isToday = d.toDateString() === (now || new Date()).toDateString();
    var done = load(isToday ? 'prayers' : 'prayers_' + calendarKey(d), {}) || {};
    return !!done[p];
  }

  // { "2026-10-27": { fajr: 1, dhuhr: 1, …, morning: 1, evening: 1 } }. Days from before the seven
  // parts hold a, m and n: they stay saved, and count for nothing.
  function dhikrMarks() { return load('taqwa_dhikr', {}) || {}; }
  function dhikrDone(part, now) { return !!(dhikrMarks()[iso(day(now))] || {})[part]; }
  /** Notes a part of the day [k] as done or not: a prayer's name, 'morning' or 'evening'. */
  function setDhikr(k, part, done) {
    var all = dhikrMarks();
    all[k] = all[k] || {};
    if (done) all[k][part] = 1; else delete all[k][part];
    save('taqwa_dhikr', all);
    render();
  }
  function markDhikr(part, now) { setDhikr(iso(day(now)), part, true); }

  // Pages read per day. Before, only "goal met" was kept (taqwa_quran): those days still count.
  function pageDays() {
    var all = load('taqwa_pages', null);
    if (!all) { all = {}; if (load('quran_pages', 0)) all[iso(day())] = load('quran_pages', 0); save('taqwa_pages', all); }
    return all;
  }
  function pages(now) { return pageDays()[iso(day(now))] || 0; }
  function setPages(n, now) {
    var all = pageDays();
    all[iso(day(now))] = Math.max(0, n);
    save('taqwa_pages', all);
    render();
  }

  function tahajjudOn(d) {
    return load('last_tahajjud', '') === d.toDateString() || load('tahajjud_' + calendarKey(d), false) === true;
  }
  /** Marks the night [d] as prayed or not. */
  function setTahajjud(d, yes) {
    if (!yes && load('last_tahajjud', '') === d.toDateString()) save('last_tahajjud', '');
    save('tahajjud_' + calendarKey(d), !!yes);
    render();
  }

  // Pauses: [{ from, to, reason }], "to" empty while it runs.
  function pauses() { return load('pauses', []) || []; }
  function pausedOn(k) { return pauses().some(function (p) { return k >= p.from && (!p.to || k <= p.to); }); }
  function pausing() { return pauses().filter(function (p) { return !p.to; })[0] || null; }
  function pause(reason, now) {
    if (pausing()) return;
    save('pauses', pauses().concat({ from: iso(now || new Date()), to: '', reason: reason }));
    render();
  }
  /** The last paused day is yesterday; a pause that began today leaves nothing behind. */
  function resume(now) {
    var last = iso(shift(now || new Date(), -1));
    save('pauses', pauses().filter(function (p) { return p.to || last >= p.from; }).map(function (p) {
      return p.to ? p : { from: p.from, to: last, reason: p.reason };
    }));
    render();
  }

  /** Starts the Quran or Dhikr score afresh from today. */
  function reset(name, now) {
    var k = iso(day(now));
    save('taqwa_' + name + '_reset', k);
    if (name === 'quran') {
      ['taqwa_quran', 'taqwa_pages'].forEach(function (key) { var m = load(key, {}) || {}; delete m[k]; save(key, m); });
    } else { // as in the app: the dhikr after today's prayers goes, the adhkar said today stay
      var all = dhikrMarks(); ORDER.forEach(function (p) { if (all[k]) delete all[k][p]; }); save('taqwa_dhikr', all);
    }
    render();
  }

  // ── The scores ──

  /** Today's parts end at the next Adhan; the last ones, at the next Fajr. */
  function ends(now) {
    var d = day(now), a = adhans(d);
    return a.slice(1).concat(adhans(shift(d, 1))[0]);
  }

  /** Prayers in a row, in fifths of a day. */
  function salahParts(now) {
    now = now || new Date();
    var first = day(now), end = ends(now), n = 0;
    for (var i = 0; i < MAX_DAYS; i++) {
      var d = shift(first, -i), rest = pausedOn(iso(d));
      for (var j = 4; j >= 0; j--) {
        if (prayed(d, ORDER[j], now)) { n++; continue; }
        if (rest || (i === 0 && now.getTime() < end[j])) continue;
        return n;
      }
    }
    return n;
  }

  /** Dhikr parts in a row, in sevenths of a day. */
  function dhikrParts(now) {
    now = now || new Date();
    var all = dhikrMarks(), first = day(now), end = ends(now), from = load('taqwa_dhikr_reset', ''), n = 0;
    // Newest deadline first: the evening and morning adhkar and Isha's dhikr end at the next Fajr.
    var parts = [['evening', end[4]], ['morning', end[4]]];
    for (var p = 4; p >= 0; p--) parts.push([ORDER[p], end[p]]);
    for (var i = 0; i < MAX_DAYS; i++) {
      var k = iso(shift(first, -i)), m = all[k] || {}, rest = pausedOn(k);
      if (from && k < from) return n;
      for (var j = 0; j < 7; j++) {
        if (m[parts[j][0]]) { n++; continue; }
        if (rest || (i === 0 && now.getTime() < parts[j][1])) continue;
        return n;
      }
    }
    return n;
  }

  /** Days in a row that pass [ok], from [first] back. [first] can still be done, so it never stops the walk. */
  function walk(first, ok) {
    var n = 0;
    for (var i = 0; i < MAX_DAYS; i++) {
      var d = shift(first, -i), k = iso(d);
      if (ok(d, k)) n++; else if (i > 0 && !pausedOn(k)) return n;
    }
    return n;
  }

  function quran(now) {
    var goal = load('quran_goal', 0), read = pageDays(), met = load('taqwa_quran', {}) || {}, from = load('taqwa_quran_reset', '');
    if (!(goal > 0)) return 0;
    // The day the goal was last met, as the web app saved it before TaqwaScore.
    var last = load('last_quran_full', '');
    if (last && !met[iso(new Date(last))]) { met[iso(new Date(last))] = 1; save('taqwa_quran', met); }
    return walk(day(now), function (d, k) { return (!from || k >= from) && ((read[k] || 0) >= goal || !!met[k]); });
  }

  function salah(now) { return salahParts(now) / 5; }
  function dhikr(now) { return dhikrParts(now) / 7; }
  function tahajjud(now) { return walk(tahajjudNight(now), tahajjudOn); }
  function score(now) { return (salah(now) + dhikr(now) + quran(now) + tahajjud(now)) / 4; }

  /** One decimal: 1.6, 2.0, 0.3. */
  function fmt(v) { return (Math.round(v * 10 + 1e-9) / 10).toFixed(1); }

  /** Puts the numbers wherever the page shows them. */
  function render() {
    if (typeof document === 'undefined') return;
    var s = { salah: salah(), dhikr: dhikr(), quran: quran(), tahajjud: tahajjud() };
    var all = (s.salah + s.dhikr + s.quran + s.tahajjud) / 4;
    function put(id, v) { var el = document.getElementById(id); if (el) el.textContent = fmt(v); }
    put('taqwaScore', all);
    put('streak-salah', s.salah); put('streak-dhikr', s.dhikr); put('streak-quran', s.quran); put('streak-tahajjud', s.tahajjud);
    put('pSalah', s.salah); put('pDhikr', s.dhikr); put('pQuran', s.quran); put('pTahajjud', s.tahajjud);
    put('pTaqwa', all);
    put('qStreakNum', s.quran); put('dStreakNum', s.dhikr);
    ['salah', 'dhikr', 'quran', 'tahajjud'].forEach(function (k) {
      var pill = document.getElementById('sp-' + k);
      if (pill) pill.classList.toggle('active', s[k] > 0);
    });
  }

  window.tqTaqwa = {
    day: day, iso: iso, slot: slot, shift: shift, reset: reset, render: render, fmt: fmt,
    markDhikr: markDhikr, setDhikr: setDhikr, dhikrMarks: dhikrMarks, dhikrDone: dhikrDone, pages: pages, setPages: setPages,
    tahajjudNight: tahajjudNight, tahajjudOn: tahajjudOn, setTahajjud: setTahajjud,
    pauses: pauses, pausing: pausing, pause: pause, resume: resume,
    salah: salah, dhikr: dhikr, quran: quran, tahajjud: tahajjud, score: score
  };
})();
