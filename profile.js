/*
 * TAQWASTEPS web app: the profile (Brother or Sister, mobile number, picture), the golden ring
 * that fills as it is completed, and the picture on Cloudinary. The same rules as the Android app:
 *  - the ring counts name, gender, mobile number and picture; "No picture" completes the picture
 *    step just as a picture does, and nothing is ever blocked while the profile is incomplete;
 *  - gender is set once (the database refuses any change but the admin's);
 *  - the mobile number is checked only for its shape, and only the person and the admin can read it;
 *  - a picture is cut square, made 256 × 256 and compressed to WebP (at most 40 KB) in the browser,
 *    then uploaded to Cloudinary with a signature from the "avatar" Edge Function, which alone
 *    holds Cloudinary's secret. Its address, with the version, is kept in users.avatar_url.
 *
 * Pure parts (no page, no network) are on TQProfile and are tested with Deno:
 *   deno test supabase/functions/tests
 */
(function (root) {
  'use strict';

  var STEPS = [
    { key: 'name', label: 'Your name' },
    { key: 'gender', label: 'Brother or Sister' },
    { key: 'mobile', label: 'Mobile number, for emergencies' },
    { key: 'picture', label: 'Picture, or choose "No picture"' }
  ];

  /** The same basic check as the database: digits, spaces, dashes, brackets, an optional +; 7 to 15 digits. */
  function validMobile(text) {
    var t = String(text || '').trim();
    if (!/^\+?[0-9 ()-]+$/.test(t)) return false;
    var digits = t.replace(/[^0-9]/g, '').length;
    return digits >= 7 && digits <= 15;
  }

  /** What is done and what is missing. p: { name, gender, mobile, avatar_url, avatar_none }. */
  function ring(p) {
    p = p || {};
    var missing = [];
    if (!String(p.name || '').trim()) missing.push(STEPS[0]);
    if (p.gender !== 'brother' && p.gender !== 'sister') missing.push(STEPS[1]);
    if (!validMobile(p.mobile)) missing.push(STEPS[2]);
    if (!p.avatar_url && !p.avatar_none) missing.push(STEPS[3]);
    return { total: 4, done: 4 - missing.length, fraction: (4 - missing.length) / 4, complete: missing.length === 0, missing: missing };
  }

  /** The same picture, made small by Cloudinary itself (w_96 in lists). Anything not on Cloudinary is left alone. */
  function sized(url, px) {
    var marker = '/image/upload/';
    var at = String(url || '').indexOf(marker);
    if (at < 0 || url.indexOf('https://res.cloudinary.com/') !== 0) return url || '';
    return url.slice(0, at + marker.length) + 'w_' + px + ',h_' + px + ',c_fill,q_auto/' + url.slice(at + marker.length);
  }

  /** True for Arabic letters, which need right-to-left order. */
  function hasArabic(text) {
    return /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(String(text || ''));
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /**
   * The picture in its golden ring, as HTML: a faint full circle, the gold part as long as the
   * profile is complete, and inside it the picture or a neutral figure.
   */
  function ringHtml(size, fraction, pictureUrl) {
    var stroke = Math.max(2.5, Math.min(5, size / 22));
    var r = (size - stroke) / 2;
    var c = 2 * Math.PI * r;
    var on = Math.max(0, Math.min(1, fraction)) * c;
    var inner = size - 2 * (stroke + 3);
    var pic = pictureUrl
      ? '<img src="' + esc(sized(pictureUrl, Math.min(256, Math.round(inner * 2)))) + '" alt="Your picture" style="width:' + inner + 'px;height:' + inner + 'px;border-radius:50%;object-fit:cover;display:block">'
      : '<svg width="' + inner + '" height="' + inner + '" viewBox="0 0 24 24" aria-hidden="true" style="display:block;border-radius:50%;background:#11302A">' +
        '<circle cx="12" cy="9.2" r="3.6" fill="none" stroke="rgba(236,228,204,.65)" stroke-width="1.4"/>' +
        '<path d="M5.5 19.5c.9-3.4 3.5-5.2 6.5-5.2s5.6 1.8 6.5 5.2" fill="none" stroke="rgba(236,228,204,.65)" stroke-width="1.4" stroke-linecap="round"/></svg>';
    return '<div style="position:relative;width:' + size + 'px;height:' + size + 'px;flex:none">' +
      '<svg width="' + size + '" height="' + size + '" style="position:absolute;inset:0;transform:rotate(-90deg)" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="rgba(201,169,90,.2)" stroke-width="' + stroke + '"/>' +
      (on > 0 ? '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="#E3C272" stroke-width="' + stroke +
        '" stroke-linecap="' + (fraction >= 1 ? 'butt' : 'round') + '" stroke-dasharray="' + on + ' ' + c + '"/>' : '') +
      '</svg><div style="position:absolute;inset:' + (stroke + 3) + 'px">' + pic + '</div></div>';
  }

  var HIJRI_MONTHS = ['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah',
    'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'];

  /** "4 Jumada al-Ula 1448 AH" (Umm al-Qura), the day after when [afterMaghrib], as in the Android app. */
  function hijri(date, afterMaghrib) {
    try {
      var d = new Date(date.getTime() + (afterMaghrib ? 86400000 : 0));
      var parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
      var get = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p ? parseInt(p.value, 10) : NaN; };
      var m = get('month');
      if (isNaN(m) || m < 1 || m > 12) return '';
      return get('day') + ' ' + HIJRI_MONTHS[m - 1] + ' ' + get('year') + ' AH';
    } catch (e) {
      return '';
    }
  }

  var TQProfile = { validMobile: validMobile, ring: ring, sized: sized, hasArabic: hasArabic, ringHtml: ringHtml, hijri: hijri, esc: esc, STEPS: STEPS };
  root.TQProfile = TQProfile;

  // ── Everything below needs the page (and runs only in a browser) ──────────

  if (typeof document === 'undefined') return;

  var state = { gender: '', mobile: '', avatar_url: '', avatar_none: false, loaded: false, localPicture: '' };

  function g(id) { return document.getElementById(id); }
  function user() { return root.currentUser; }
  function sb() { return root.sb; }
  function toast(m) { if (typeof root.showToast === 'function') root.showToast(m); }
  function me() { var u = user() || {}; return { name: u.name, gender: state.gender, mobile: state.mobile, avatar_url: state.localPicture || state.avatar_url, avatar_none: state.avatar_none }; }

  /** A small window with a title, some words, and buttons ([label, action, kind]). */
  function modal(title, html, buttons) {
    var box = g('tqModal');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tqModal';
      box.setAttribute('role', 'dialog');
      box.style.cssText = 'display:none;position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.82);backdrop-filter:blur(8px);align-items:center;justify-content:center;padding:20px';
      document.body.appendChild(box);
    }
    var bs = (buttons || []).map(function (b, i) {
      var gold = b[2] === 'gold';
      // A "step" is a full-width line with a gold dot, as in the Android app's list of what is missing.
      if (b[2] === 'step') {
        return '<button data-i="' + i + '" style="flex:1 1 100%;display:flex;align-items:center;gap:12px;text-align:left;padding:12px 14px;border-radius:12px;' +
          'background:rgba(255,255,255,.04);border:1px solid rgba(201,169,90,.18);color:#ECE4CC;font-family:Lato,sans-serif;font-size:14px;cursor:pointer">' +
          '<span style="width:8px;height:8px;border-radius:50%;background:#C9A95A;flex:none"></span><span style="flex:1">' + esc(b[0]) + '</span>' +
          '<span style="color:#C9A95A" aria-hidden="true">›</span></button>';
      }
      return '<button data-i="' + i + '" style="flex:1;min-width:120px;padding:12px 14px;border-radius:50px;font-family:Cinzel,serif;font-size:11px;letter-spacing:.1em;cursor:pointer;' +
        (gold ? 'background:var(--gold-light);color:var(--on-gold);border:none;font-weight:700'
              : 'background:rgba(255,255,255,.04);color:' + (b[2] === 'danger' ? '#FF9090' : '#ECE4CC') + ';border:1px solid rgba(201,169,90,.25)') + '">' + esc(b[0]) + '</button>';
    }).join('');
    box.innerHTML = '<div style="max-width:380px;width:100%;background:#11302A;border:1px solid rgba(201,169,90,.3);border-radius:20px;padding:22px">' +
      '<div style="font-family:Cinzel,serif;color:#E3C272;font-size:13px;letter-spacing:.12em;margin-bottom:10px">' + esc(title) + '</div>' +
      '<div style="color:rgba(236,228,204,.8);font-size:14px;line-height:1.55">' + html + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:18px">' + bs + '</div></div>';
    box.style.display = 'flex';
    Array.prototype.forEach.call(box.querySelectorAll('button[data-i]'), function (btn) {
      btn.onclick = function () { var b = buttons[+btn.getAttribute('data-i')]; close(); if (b[1]) b[1](); };
    });
    box.onclick = function (e) { if (e.target === box) close(); };
    function close() { box.style.display = 'none'; }
    return box;
  }

  /** Reads gender, mobile and picture from the person's own row. Quietly does nothing on a backend without them yet. */
  function load() {
    // Someone else may have been signed in on this page before: start from nothing.
    state.gender = ''; state.mobile = ''; state.avatar_url = ''; state.avatar_none = false; state.loaded = false; state.localPicture = '';
    render();
    if (!user() || !sb()) return;
    sb().from('users').select('gender,mobile,avatar_url,avatar_none').eq('id', user().id).single().then(function (res) {
      if (res.error || !res.data) return;
      state.gender = res.data.gender || '';
      state.mobile = res.data.mobile || '';
      state.avatar_url = res.data.avatar_url || '';
      state.avatar_none = !!res.data.avatar_none;
      state.loaded = true;
      render();
      if (!state.avatar_url && !state.avatar_none) googlePhoto();
    });
  }

  /**
   * Signed in with Google and no picture yet (nor "no picture" chosen): the Google photo becomes the
   * picture, uploaded to TAQWASTEPS's Cloudinary like a chosen one. Quietly skipped if it cannot be had.
   */
  function googlePhoto() {
    sb().auth.getUser().then(function (res) {
      var meta = (res && res.data && res.data.user && res.data.user.user_metadata) || {};
      var url = String(meta.avatar_url || meta.picture || '');
      var host = '';
      try { host = new URL(url).hostname; } catch (e) { return; }
      if (url.indexOf('https://') !== 0 || !/\.googleusercontent\.com$/.test(host)) return;
      return fetch(url.replace(/=s\d+(-c)?$/, '=s256-c')).then(function (r) {
        if (!r.ok) throw new Error('google');
        return r.blob();
      }).then(function (blob) {
        if (!state.avatar_url && !state.avatar_none && !state.localPicture) upload(blob, 'Your Google photo is now your TAQWASTEPS picture. ' + (state.gender === 'sister' ? 'Only sisters can see it.' : state.gender === 'brother' ? 'Only brothers can see it.' : 'Only people of your own gender can see it.') + ' Change or remove it in Profile.');
      });
    }).catch(function () {});
  }

  function save(fields, done) {
    if (!user() || !sb()) return;
    sb().from('users').update(fields).eq('id', user().id).then(function (res) {
      if (res.error) {
        var locked = (res.error.hint || '') === 'gender_locked' || /support/i.test(res.error.message || '');
        toast(locked ? 'Only TAQWASTEPS support can change that.' : 'Could not save. Please check your internet and try again.');
        load();
        return;
      }
      for (var k in fields) if (Object.prototype.hasOwnProperty.call(fields, k)) state[k] = fields[k] == null ? '' : fields[k];
      render();
      if (done) done();
    });
  }

  /** The header (picture with ring, greeting, name, date and Hijri date) and, when open, the profile. */
  function render() {
    var u = user();
    if (!u) return;
    var r = ring(me());
    var name = u.name || 'Welcome';
    ['', '2', '3'].forEach(function (s) {
      if (g('headRing' + s)) g('headRing' + s).innerHTML = ringHtml(46, r.fraction, me().avatar_url);
      var n = g('headName' + s);
      if (n) { n.textContent = name; n.dir = hasArabic(name) ? 'rtl' : 'auto'; n.style.fontFamily = hasArabic(name) ? "'Amiri','Noto Naskh Arabic',serif" : ''; }
      var now = new Date();
      if (g('headDate' + s)) g('headDate' + s).textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      if (g('headHijri' + s)) g('headHijri' + s).textContent = hijri(now, root.tqAfterMaghrib ? root.tqAfterMaghrib() : false);
    });
    if (g('profileRing')) {
      g('profileRing').innerHTML = ringHtml(112, r.fraction, me().avatar_url);
      g('profRingStatus').innerHTML = r.complete
        ? '<span style="color:#90FFB0">✓ YOUR PROFILE IS COMPLETE</span>'
        : 'PROFILE ' + r.done + ' OF 4 · TAP THE RING';
      g('profName').textContent = name;
      g('profName').dir = hasArabic(name) ? 'rtl' : 'auto';
      g('profGender').textContent = state.gender ? (state.gender === 'sister' ? 'Sister' : 'Brother') : 'Not chosen yet';
      g('profGenderNote').textContent = state.gender ? (changeAsked() ? 'Change requested · TAQWASTEPS will look at it.' : 'Chosen by mistake? Ask TAQWASTEPS to change it.') : 'For the scoreboard, where your name, country and scores appear only to your own side.';
      g('profGenderAct').textContent = state.gender ? 'REQUEST' : 'CHOOSE';
      g('profMobile').textContent = state.mobile || 'Not added';
      g('profMobileAct').textContent = state.mobile ? 'CHANGE' : 'ADD';
      g('profEmail').textContent = u.email || '';
      g('profPicture').textContent = me().avatar_url ? 'Your picture' : (state.avatar_none ? 'No picture (your choice)' : 'Not chosen yet');
    }
  }

  function missing() {
    var r = ring(me());
    if (r.complete) return modal('YOUR PROFILE IS COMPLETE', 'JazakAllah khair. Your ring is a full golden circle.', [['CLOSE']]);
    var open = { name: editName, gender: chooseGender, mobile: editMobile, picture: pictureMenu };
    modal('TO COMPLETE YOUR PROFILE', 'Each step is optional. Nothing in the app waits for it.',
      r.missing.map(function (s) { return [s.label, open[s.key], 'step']; }).concat([['CLOSE']]));
  }

  function editName() {
    var box = modal('YOUR NAME', '<input id="tqNameIn" maxlength="40" dir="auto" style="width:100%;padding:12px;border-radius:12px;border:1px solid rgba(201,169,90,.3);background:rgba(255,255,255,.05);color:#ECE4CC;font-size:15px">', [
      ['SAVE', function () {
        var v = String((g('tqNameIn') || {}).value || '').trim().slice(0, 40);
        if (!v) return;
        save({ name: v }, function () { user().name = v; if (typeof root.renderHome === 'function') root.renderHome(); render(); });
      }, 'gold'], ['CANCEL']]);
    var input = box.querySelector('#tqNameIn');
    input.value = (user() || {}).name || '';
    input.focus();
  }

  function chooseGender() {
    if (state.gender) return requestGenderChange();
    var pick = function (g2) {
      return function () {
        modal('YOU CHOSE ' + (g2 === 'sister' ? 'SISTER' : 'BROTHER'), "Is that right? It can't be changed later in the app; only TAQWASTEPS support can change it.",
          [['CONFIRM', function () { save({ gender: g2 }); }, 'gold'], ['BACK', chooseGender]]);
      };
    };
    modal('BROTHER OR SISTER?', 'For haya, the scoreboard is kept apart: your name, country and scores appear only to other brothers, or only to other sisters. Pictures are shown only to the same gender.',
      [['BROTHER', pick('brother'), 'gold'], ['SISTER', pick('sister'), 'gold'], ['NOT NOW']]);
  }

  /**
   * Brother or Sister cannot be changed once chosen (it keeps the scoreboard apart). Chosen by
   * mistake, the person asks here; the TAQWASTEPS admin who looks after their side decides
   * (supabase/admin.sql, tq_request_gender_change). Same as Profile in the Android app.
   */
  function requestGenderChange() {
    var box = modal('CHANGE BROTHER OR SISTER',
      'You chose ' + (state.gender === 'sister' ? 'Sister' : 'Brother') + '. Chose the wrong one? Send a request and TAQWASTEPS will change it for you.' +
      '<input id="tqGcIn" maxlength="300" placeholder="Why (optional)" dir="auto" style="margin-top:12px;width:100%;padding:12px;border-radius:12px;border:1px solid rgba(201,169,90,.3);background:rgba(255,255,255,.05);color:#ECE4CC;font-size:15px">',
      [['SEND REQUEST', function () {
        var why = String((g('tqGcIn') || {}).value || '').trim().slice(0, 300);
        sb().rpc('tq_request_gender_change', { p_reason: why }).then(function (res) {
          if (res.error) return toast('Could not send it. Check your internet and try again.');
          if (res.data === 'sent' || res.data === 'already') {
            try { localStorage.setItem('tq_gender_change_' + user().id, state.gender); } catch (e) { }
            render();
          }
          modal('CHANGE BROTHER OR SISTER', res.data === 'already'
            ? 'Your request is already with TAQWASTEPS. Please wait for it to be looked at.'
            : 'Request sent. TAQWASTEPS will look at it and change it if it was chosen by mistake.', [['OK', null, 'gold']]);
        });
      }, 'gold'], ['CANCEL']]);
    box.querySelector('#tqGcIn').focus();
  }

  /** True when this person asked to change the Brother or Sister they have now (the note goes once it is changed). */
  function changeAsked() {
    try { return !!state.gender && localStorage.getItem('tq_gender_change_' + user().id) === state.gender; } catch (e) { return false; }
  }

  function editMobile() {
    var box = modal('MOBILE NUMBER',
      'Optional, for emergency contact only. Only you and the TAQWASTEPS admin can see it: never your friends, never the scoreboard. No SMS is sent.' +
      '<input id="tqMobIn" type="tel" maxlength="24" placeholder="+91 98765 43210" style="margin-top:12px;width:100%;padding:12px;border-radius:12px;border:1px solid rgba(201,169,90,.3);background:rgba(255,255,255,.05);color:#ECE4CC;font-size:15px">' +
      '<div id="tqMobErr" style="display:none;color:#FF9090;font-size:12px;margin-top:6px">That doesn\'t look like a phone number. Use digits, with the country code if you like.</div>',
      [['SAVE', function () {
        var v = String((g('tqMobIn') || {}).value || '').trim();
        if (v && !validMobile(v)) { editMobile(); var e = g('tqMobErr'); if (e) e.style.display = 'block'; g('tqMobIn').value = v; return; }
        save({ mobile: v || null });
      }, 'gold']].concat(state.mobile ? [['REMOVE', function () { save({ mobile: null }); }, 'danger']] : [['CANCEL']]));
    box.querySelector('#tqMobIn').value = state.mobile;
  }

  function pictureMenu() {
    var has = !!me().avatar_url;
    modal('YOUR PICTURE', 'A picture is entirely your choice. It shows to you here and in the Android app, and on the scoreboard only to friends of your own gender. "No picture" completes this step just the same.',
      [[has ? 'CHOOSE ANOTHER' : 'CHOOSE A PHOTO', function () { g('tqPicInput').click(); }, 'gold'],
       [has ? 'REMOVE · NO PICTURE' : 'NO PICTURE', removePicture], ['CANCEL']]);
  }

  /** Cut to the middle square, 256 × 256, WebP at the best quality within 40 KB (JPEG where WebP cannot be made). */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight);
        var canvas = document.createElement('canvas');
        canvas.width = 256; canvas.height = 256;
        canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
        var q = 0.9;
        (function attempt() {
          canvas.toBlob(function (blob) {
            if (!blob) return reject(new Error('no picture'));
            if (blob.size <= 40 * 1024 || q <= 0.3) return resolve(blob);
            q -= 0.1; attempt();
          }, 'image/webp', q);
        })();
      };
      img.onerror = function () { reject(new Error('not a picture')); };
      img.src = URL.createObjectURL(file);
    });
  }

  /** [quietly]: the words to show once saved; nothing is said if it fails (used for the Google photo). */
  function upload(file, quietly) {
    shrink(file).then(function (blob) {
      // Shown at once; the upload carries on behind.
      state.localPicture = URL.createObjectURL(blob);
      state.avatar_none = false;
      render();
      return sb().functions.invoke('avatar', { body: { action: 'sign' } }).then(function (res) {
        if (res.error || !res.data || !res.data.upload_url) throw new Error('sign');
        var form = new FormData();
        Object.keys(res.data.fields).forEach(function (k) { form.append(k, res.data.fields[k]); });
        form.append('file', blob, blob.type === 'image/webp' ? 'avatar.webp' : 'avatar.jpg');
        return fetch(res.data.upload_url, { method: 'POST', body: form });
      }).then(function (r) { return r.json(); }).then(function (out) {
        var url = out && out.secure_url;
        if (!url || url.indexOf('/taqwasteps/avatars/' + user().id) < 0) throw new Error('upload');
        save({ avatar_url: url, avatar_none: false }, function () { state.localPicture = ''; render(); toast(quietly || 'Picture saved.'); });
      });
    }).catch(function () {
      state.localPicture = '';
      render();
      if (!quietly) toast('The picture could not be uploaded. Please try again.');
    });
  }

  function removePicture() {
    var finish = function () { save({ avatar_none: true }, function () { state.avatar_url = ''; state.localPicture = ''; render(); }); };
    if (!state.avatar_url) return finish();
    sb().functions.invoke('avatar', { body: { action: 'delete' } }).then(function (res) {
      if (res.error) return toast('The picture could not be removed right now. Please try again.');
      finish();
    });
  }

  /**
   * Before an account is deleted: the picture on Cloudinary goes first. If that fails the account
   * is still deleted, and delete_my_account() lists the picture for the admin to remove.
   */
  function deletePictureFirst() {
    if (!sb()) return Promise.resolve();
    return sb().functions.invoke('avatar', { body: { action: 'delete' } }).catch(function () {}).then(function () {});
  }

  function wire() {
    if (!g('tqPicInput')) {
      var input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.id = 'tqPicInput'; input.style.display = 'none';
      input.onchange = function () { if (input.files && input.files[0]) upload(input.files[0]); input.value = ''; };
      document.body.appendChild(input);
    }
  }

  root.tqProfile = { load: load, render: render, missing: missing, editName: editName, chooseGender: chooseGender, editMobile: editMobile, pictureMenu: pictureMenu, deletePictureFirst: deletePictureFirst, state: state };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})(typeof window !== 'undefined' ? window : globalThis);
