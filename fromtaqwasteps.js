/*
 * TAQWASTEPS web app: what TAQWASTEPS itself tells everyone, set in the admin panel, the same as
 * the Android app (sync/AppConfig.kt):
 *  - a maintenance message and up to three announcements at the top of Home (an announcement can
 *    be closed, and stays closed on this browser);
 *  - features switched off for everyone for a while (on the web: Ayah of the Day);
 *  - "opened today", told to the account once a day (the admins' count of active users, nothing more).
 * Read from supabase/admin.sql's tq_app_config(), tq_announcements() and tq_seen(), at most every 30 minutes.
 */
(function (root) {
  function sb() { return root.sb; }
  function g(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function get(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  var EVERY = 30 * 60 * 1000;
  var config = null;
  var announcements = [];
  var readAt = 0;

  function closed() { return get('tq_ann_closed', '').split(',').filter(Boolean); }

  function show() {
    var box = g('tqFrom');
    if (!box) return;
    var html = '';
    if (config && config.maintenance_on && String(config.maintenance_text || '').trim()) {
      html += '<div role="status" style="display:flex;gap:12px;align-items:flex-start;padding:14px;margin-bottom:14px;border-radius:16px;' +
        'border:1px solid rgba(201,169,90,.4);background:linear-gradient(135deg,rgba(201,169,90,.1),rgba(201,169,90,.03))">' +
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e8b86b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:1px">' +
        '<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4.5M12 17.2v.1"/></svg>' +
        '<div><div style="font-family:Cinzel,serif;font-size:10.5px;letter-spacing:.12em;color:#e8b86b;margin-bottom:4px">TAQWASTEPS</div>' +
        '<div style="font-size:13px;line-height:1.5;color:rgba(236,228,204,.75)">' + esc(config.maintenance_text) + '</div></div></div>';
    }
    var shut = closed();
    var day = today();
    announcements.filter(function (a) { return shut.indexOf(a.id) < 0 && (!a.ends_on || a.ends_on >= day); }).forEach(function (a) {
      var link = /^https:\/\/[^ ]+$/.test(a.link || '') ? a.link : '';
      html += '<div data-ann="' + esc(a.id) + '" style="padding:16px;margin-bottom:14px;border-radius:18px;border:1px solid rgba(201,169,90,.18);background:rgba(255,255,255,.035)">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
        '<div style="font-family:Cinzel,serif;font-size:9px;letter-spacing:.16em;color:#C9A95A">FROM TAQWASTEPS</div>' +
        '<button data-close="' + esc(a.id) + '" aria-label="Close this announcement" style="width:30px;height:30px;border-radius:50%;border:none;background:none;color:var(--cream-muted);cursor:pointer;font-size:16px;line-height:1">&times;</button></div>' +
        '<div style="font-weight:700;font-size:15px;color:#ECE4CC;margin-top:4px">' + esc(a.title) + '</div>' +
        (a.body ? '<div style="font-size:13.5px;line-height:1.55;color:rgba(236,228,204,.72);margin-top:2px">' + esc(a.body) + '</div>' : '') +
        (link && a.button_text ? '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;margin-top:12px;padding:10px;border-radius:50px;' +
          'border:1px solid rgba(201,169,90,.3);color:#E3C272;font-family:Cinzel,serif;font-size:11px;letter-spacing:.1em;text-decoration:none">' + esc(String(a.button_text).toUpperCase()) + '</a>' : '') +
        '</div>';
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('button[data-close]'), function (b) {
      b.onclick = function () {
        put('tq_ann_closed', closed().concat([b.getAttribute('data-close')]).slice(-50).join(','));
        show();
      };
    });
    // A feature switched off for everyone in the admin panel (missing from the answer: on).
    var ayah = g('ayahSection');
    if (ayah) ayah.style.display = on('ayah_of_the_day') ? '' : 'none';
    if (root.tqPages) root.tqPages.renderAyah(); // show_translation can hide its English
  }

  function on(key) {
    var f = config && config.features;
    return !f || f[key] !== false;
  }

  /** Reads what the admins set (at most every 30 minutes, or now with fresh) and tells the account "today" once. */
  function load(fresh) {
    if (!sb()) return;
    try { config = JSON.parse(get('tq_cfg_app', 'null')); announcements = JSON.parse(get('tq_cfg_ann', '[]')) || []; } catch (e) { }
    show();
    if (!fresh && Date.now() - readAt < EVERY) return;
    readAt = Date.now();
    sb().rpc('tq_app_config').then(function (res) {
      if (res.error || !res.data || typeof res.data !== 'object') return;
      config = res.data;
      put('tq_cfg_app', JSON.stringify(config));
      show();
    });
    sb().rpc('tq_announcements').then(function (res) {
      if (res.error || !Array.isArray(res.data)) return;
      announcements = res.data;
      put('tq_cfg_ann', JSON.stringify(announcements));
      show();
    });
    var u = root.currentUser;
    if (u && get('tq_seen_' + u.id, '') !== today()) {
      sb().rpc('tq_seen').then(function (res) { if (!res.error) put('tq_seen_' + u.id, today()); });
    }
  }

  root.tqFrom = { load: load, on: on };
})(typeof window !== 'undefined' ? window : globalThis);
