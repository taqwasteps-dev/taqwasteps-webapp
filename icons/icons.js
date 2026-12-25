// The icons of the website and the web app: one set, line drawings on a 24 × 24 grid, no emoji.
// Mosque, beads, the five prayers and most others are the Android app's own drawings (ui/Icons.kt);
// lock, logout and key come from the admin panel (admin-panel/js/icons.js).
//
//   Load it first inside <body>, so the icons are there before anything is painted.
//   In a page:   <svg class="tqi" aria-hidden="true"><use href="#i-mosque"/></svg>
//   In a script: tqIcon('mosque')             the same markup, for innerHTML
//                tqText(el, 'Saved {heart}')  plain text with icons in it; the text is never read as HTML
// Size and place come from each site's own .tqi rule; the colour is the text's colour. Large icons can
// have a finer line: --tqi-line (1.7 when not set).
(function () {
  var F = ' fill="currentColor" stroke="none"';
  function face(rest) { return '<circle cx="12" cy="12" r="8.6"/>' + rest; }
  var P = {
    // ── The day: the sun's five prayers, as in the app ──
    fajr: '<path d="M3 17.5h18M7.4 17.5a4.6 4.6 0 0 1 9.2 0M6.91 12.41L5.49 10.99M12 10.3v-2M17.09 12.41l1.42-1.42"/><path d="M8 20.8h8" opacity=".55"/>',
    dhuhr: '<circle cx="12" cy="12" r="4"/><path d="M18.6 12h2.2M3.2 12h2.2M12 18.6v2.2M12 3.2v2.2M16.67 16.67l1.55 1.55M5.78 5.78l1.55 1.55M16.67 7.33l1.55-1.55M5.78 18.22l1.55-1.55"/>',
    asr: '<circle cx="16" cy="8.5" r="3"/><path d="M11 8.5H9.5M12.46 4.96L11.4 3.9M16 3.5V2M19.54 4.96l1.06-1.06M21 8.5h1.5M7 11.5v8h7.5"/><path d="M3.5 19.5h17" opacity=".4"/>',
    maghrib: '<path d="M3 17h18M7.42 17a5 5 0 0 1 9.16 0"/><path d="M7.47 12.47l-1.06-1.06M12 10.6V9.1M16.53 12.47l1.06-1.06" opacity=".8"/><path d="M7 20.2h10" opacity=".65"/><path d="M9.5 22.6h5" opacity=".4"/>',
    isha: '<path d="M10.78 6.41A6.6 6.6 0 1 0 16.53 15.69A5.48 5.48 0 1 1 10.78 6.41z"' + F + '/><path d="M18.4 4.1q.3 2.2 2.5 2.5-2.2.3-2.5 2.5-.3-2.2-2.5-2.5 2.2-.3 2.5-2.5z"' + F + '/>',
    sunrise: '<path d="M3 18.5h18M7.4 18.5a4.6 4.6 0 0 1 9.2 0M12 10.4V4M9.2 6.6L12 3.8l2.8 2.8M4.6 13.2l1.3.9M19.4 13.2l-1.3.9"/>',
    cloudsun: '<path d="M8.2 11.2a4 4 0 1 1 7.5-2.7M11 2.6v1.3M5.6 5l.9.9M16.4 5l-.9.9M3.6 10.4h1.3"/><path d="M9.2 19.6h7.6a3.4 3.4 0 0 0 .5-6.8 4.9 4.9 0 0 0-9.3 1.1 2.9 2.9 0 0 0 1.2 5.7z"/>',
    bolt: '<path d="M13.4 3.4L5.8 13.6h5.6l-.8 7 7.6-10.2h-5.6z"/>',
    moon: '<path d="M11.73 4.41A7.8 7.8 0 1 0 18.52 15.38A6.47 6.47 0 1 1 11.73 4.41z"' + F + '/>',
    // ── Worship ──
    mosque: '<path d="M5.5 13.5a5 5 0 0 1 10 0M10.5 8.5V6.6M4.5 13.5h12M6 13.5v6M15 13.5v6M3.5 19.5H21M9 19.5V17a1.5 1.5 0 0 1 3 0v2.5M19 19.5v-13M17.8 9h2.4"/><circle cx="10.5" cy="5.4" r=".95"' + F + '/>',
    beads: '<path d="M8.8 15.74h.01M6.46 13.4h.01M5.6 10.2h.01M6.46 7h.01M8.8 4.66h.01M12 3.8h.01M15.2 4.66h.01M17.54 7h.01M18.4 10.2h.01M17.54 13.4h.01M15.2 15.74h.01M12 17.4h.01" stroke-width="2.5"/><path d="M12 18.6v2M10.8 22.2l1.2-1.6 1.2 1.6"/>',
    book: '<path d="M12 7C10 5.4 6.5 5.2 4 6v12c2.5-.8 6-.6 8 1 2-1.6 5.5-1.8 8-1V6c-2.5-.8-6-.6-8 1zM12 7v12"/>',
    dua: '<path d="M12 19.6c-1.2-1.7-2.8-2.7-4.8-3.3-2.6-.8-4-2.7-4.3-5.9-.1-1.2 1.5-1.6 2-.5l1.3 2.7 3.4 1.7c1.5.8 2.4 2 2.4 3.7M12 19.6c1.2-1.7 2.8-2.7 4.8-3.3 2.6-.8 4-2.7 4.3-5.9.1-1.2-1.5-1.6-2-.5l-1.3 2.7-3.4 1.7c-1.5.8-2.4 2-2.4 3.7M12 19.6v1.2"/><path d="M12 4.2v3M8.3 5.4l1.2 2.3M15.7 5.4l-1.2 2.3" opacity=".6"/>',
    basin: '<path d="M11 9.6V6q0-1.6 1.6-1.6h3.2M3.6 10.4h16.8c-.2 5-3.8 7.4-8.4 7.4s-8.2-2.4-8.4-7.4zM12 17.8v2.6M9.4 20.4h5.2"/><circle cx="15.8" cy="7" r=".85"' + F + '/>',
    journey: '<circle cx="6" cy="18" r="1.8"' + F + '/><path d="M7.6 16.8c4.9-1.3 1.4-7.3 8.2-9.2"/><circle cx="18" cy="6.6" r="2.2"/>',
    meal: '<circle cx="12" cy="12.4" r="4.6"/><path d="M4 4.5v3.2a1.6 1.6 0 0 0 3.2 0V4.5M5.6 4.5v15.8M19.6 20.3V4.5c-1.6.9-2.4 3-2.4 5.6 0 1.5.8 2.5 2.4 2.7"/>',
    // ── Marks and feelings ──
    heart: '<path d="M12 19.6C6.4 15.6 3.6 12.4 3.6 9.2c0-2.6 2-4.6 4.5-4.6 1.6 0 3 .8 3.9 2.2.9-1.4 2.3-2.2 3.9-2.2 2.5 0 4.5 2 4.5 4.6 0 3.2-2.8 6.4-8.4 10.4z"/>',
    spark: '<path d="M12 3.4q1.03 7.57 8.6 8.6-7.57 1.03-8.6 8.6-1.03-7.57-8.6-8.6 7.57-1.03 8.6-8.6z"' + F + '/>',
    star: '<path d="M12 3.7L14.22 9.64L20.56 9.92L15.59 13.87L17.29 19.98L12 16.48L6.71 19.98L8.41 13.87L3.44 9.92L9.78 9.64z"/>',
    flame: '<path d="M12 3.5c.6 3.5 5 5.7 5 10.7 0 3.4-2.2 6.1-5 6.1s-5-2.7-5-6.1c0-2 1-3.8 2.3-5 .3 1.8 1.1 2.7 2 2.9-.7-3.1-.4-6.3.7-8.6z"/>',
    leaf: '<path d="M5 19c-1.2-8.4 4-14 14.6-14.4C20 14.8 14.2 20.4 6.8 18.2M4.4 20.6C6.6 15.6 10 12 14.6 9.6"/>',
    river: '<path d="M3 7.5c1.5-1.6 3-1.6 4.5 0s3 1.6 4.5 0 3-1.6 4.5 0 3 1.6 4.5 0M3 12.5c1.5-1.6 3-1.6 4.5 0s3 1.6 4.5 0 3-1.6 4.5 0 3 1.6 4.5 0M3 17.5c1.5-1.6 3-1.6 4.5 0s3 1.6 4.5 0 3-1.6 4.5 0 3 1.6 4.5 0"/>',
    calm: face('<path d="M7.6 10.4c.6.9 2 .9 2.6 0M13.8 10.4c.6.9 2 .9 2.6 0M8.6 14.4c1.8 2 5 2 6.8 0"/>'),
    tear: face('<path d="M8.9 10h.01M15.1 10h.01" stroke-width="2.4"/><path d="M9.4 16.2c1.4-1.3 3.8-1.3 5.2 0M16.4 12.4c-.9 1.2-1.1 1.7-1.1 2.1a1.1 1.1 0 0 0 2.2 0c0-.4-.2-.9-1.1-2.1z"/>'),
    aside: face('<path d="M11.2 10h.01M16.4 10h.01" stroke-width="2.4"/><path d="M9.6 15.4h5.6M9.4 7.4l2.4-.5M14.8 6.9l2.2.5"/>'),
    sleepy: face('<path d="M7.6 10.6h2.8M13.6 10.6h2.8"/><circle cx="12" cy="15.4" r="1.5"/>'),
    sad: face('<path d="M7.6 11c.6-.9 2-.9 2.6 0M13.8 11c.6-.9 2-.9 2.6 0M8.8 16.2c1.7-1.7 4.7-1.7 6.4 0"/>'),
    blank: face('<path d="M8.9 10.8h.01M15.1 10.8h.01" stroke-width="2.4"/>'),
    // ── Everyday ──
    home: '<path d="M4 11.5l8-7 8 7M6.2 10v9.5h11.6V10M10 19.5v-4a2 2 0 0 1 4 0v4"/>',
    user: '<circle cx="12" cy="8.3" r="3.6"/><path d="M5 20c0-4.2 3.2-5.8 7-5.8s7 1.6 7 5.8"/>',
    bell: '<path d="M7.3 16.8v-5.3a4.7 4.7 0 0 1 9.4 0v5.3M5.2 16.8h13.6M13.7 18.4a1.7 1.7 0 0 1-3.4 0M12 4.9v1.7"/>',
    alarm: '<circle cx="12" cy="13" r="6.8"/><path d="M12 9.4V13l2.6 1.6M4.4 6.6l2.8-2.4M19.6 6.6l-2.8-2.4M7.4 18.6L6 20.6M16.6 18.6l1.4 2"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.2 2"/>',
    hourglass: '<path d="M6.5 3.8h11M6.5 20.2h11M8 3.8v3.4c0 2.2 4 3 4 4.8s-4 2.6-4 4.8v3.4M16 3.8v3.4c0 2.2-4 3-4 4.8s4 2.6 4 4.8v3.4M10.4 17.6h3.2"/>',
    calendar: '<rect x="4.5" y="6" width="15" height="14" rx="2"/><path d="M4.5 10.2h15M8.5 4v3.5M15.5 4v3.5"/>',
    shield: '<path d="M12 3.6l6.8 2.6v5.4c0 4.4-2.9 7.4-6.8 9-3.9-1.6-6.8-4.6-6.8-9V6.2zM9 12.2l2.3 2.3 3.9-4.3"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    logout: '<path d="M14 5H6v14h8M11 12h9M17 9l3 3-3 3"/>',
    pin: '<path d="M12 21c-3.8-4.2-6-7.2-6-10.8a6 6 0 0 1 12 0c0 3.6-2.2 6.6-6 10.8z"/><circle cx="12" cy="10.2" r="2.3"/>',
    doc: '<path d="M7 3.8h7l4 4v12.4H7zM9.6 11.6h5.8M9.6 15.2h5.8"/>',
    done: '<circle cx="12" cy="12" r="8.6"/><path d="M8 12.3l3 2.9 5.2-5.8"/>',
    warning: '<path d="M12 4l9 15.5H3zM12 10v4.4"/><circle cx="12" cy="17" r="1.05"' + F + '/>',
    ban: '<circle cx="12" cy="12" r="8.6"/><path d="M6 6l12 12"/>',
    mail: '<rect x="3.8" y="6.2" width="16.4" height="11.6" rx="2"/><path d="M4.6 7.4L12 13l7.4-5.6"/>',
    compass: '<circle cx="12" cy="12" r="8.6"/><path d="M15.9 8.1l-2.6 5.2-2.6-2.6z"' + F + '/><path d="M8.1 15.9l2.6-5.2 2.6 2.6z"/>',
    apps: '<rect x="4.5" y="4.5" width="6.2" height="6.2" rx="1.6"/><rect x="13.3" y="4.5" width="6.2" height="6.2" rx="1.6"/><rect x="4.5" y="13.3" width="6.2" height="6.2" rx="1.6"/><rect x="13.3" y="13.3" width="6.2" height="6.2" rx="1.6"/>',
    // ── We Build (the website) ──
    site: '<rect x="3" y="5" width="18" height="15.5" rx="1.8"/><path d="M3 9.2h18M5.6 7.1h.01M7.8 7.1h.01M6.4 12.6h5V17h-5zM14.2 12.6h3.4M14.2 14.8h3.4M14.2 17h2"/>',
    laptop: '<path d="M5 16.9V8.1a1.4 1.4 0 0 1 1.4-1.4h11.2A1.4 1.4 0 0 1 19 8.1v8.8M2.8 20.5L5 16.9h14l2.2 3.6zM9 13.5l1.9-2.2 1.7 1.5 2.4-2.9"/>',
    mobile: '<rect x="6.8" y="2.5" width="10.4" height="18" rx="2.2"/><path d="M10.8 17.7h2.4M10 6.3h1.6v1.6H10zM12.8 6.3h1.4M12.8 7.9h1.4M10 10.9h4.2M10 13.1h4.2"/>',
    boxes: '<path d="M3 12.9h8.4v7.6H3zM12.6 12.9H21v7.6h-8.4zM7.8 4.5h8.4v7.2H7.8zM7.2 12.9v2.3M16.8 12.9v2.3M12 4.5v2.3"/>',
    panel: '<rect x="3" y="5" width="18" height="15.5" rx="1.8"/><path d="M6.4 10.2h5.8M16 10.2h1.6M6.4 15.4H8M11.8 15.4h5.8"/><circle cx="14.1" cy="10.2" r="1.9"/><circle cx="9.9" cy="15.4" r="1.9"/>',
    globe: '<circle cx="12" cy="10" r="7.3"/><path d="M4.7 10h14.6M12 2.7c2.2 2 3.3 4.5 3.3 7.3s-1.1 5.3-3.3 7.3c-2.2-2-3.3-4.5-3.3-7.3S9.8 4.7 12 2.7zM12 17.3v3.2M8.4 20.5h7.2"/>',
    chat: '<path d="M12 4.2c-4.9 0-8.7 3.1-8.7 7.1 0 2.2 1.1 4.1 2.9 5.4l-.8 3.7 4-2.1c.8.2 1.7.2 2.6.2 4.9 0 8.7-3.2 8.7-7.2S16.9 4.2 12 4.2z"/><path d="M8.4 11.4h.01M12 11.4h.01M15.6 11.4h.01" stroke-width="2.2"/>',
    half: '<circle cx="12" cy="12" r="8.6"/><path d="M12 3.4a8.6 8.6 0 0 1 0 17.2z"' + F + '/>',
    bricks: '<path d="M3.4 14.8h17.2v5H3.4zM3.4 14.8v-5h12v5M3.4 9.8v-5h6.4v5M12 14.8v5M8.2 9.8v5"/>',
    key: '<circle cx="8" cy="15.4" r="4"/><path d="M10.9 12.5L19.4 4M15.8 7.6l2.3 2.3M13.2 10.2l1.7 1.7"/>'
  };

  var sheet = '';
  for (var name in P) {
    sheet += '<symbol id="i-' + name + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="stroke-width:var(--tqi-line,1.7)" stroke-linecap="round" stroke-linejoin="round">' + P[name] + '</symbol>';
  }
  document.body.insertAdjacentHTML('afterbegin', '<svg style="display:none" aria-hidden="true">' + sheet + '</svg>');

  // label: only for an icon that stands alone and says something the words beside it do not.
  window.tqIcon = function (name, label) {
    return '<svg class="tqi" ' + (label ? 'role="img" aria-label="' + label + '"' : 'aria-hidden="true"') + '><use href="#i-' + name + '"/></svg>';
  };
  window.tqText = function (el, text) {
    var parts = String(text).split(/\{([a-z]+)\}/);
    var alone = parts.length === 3 && !parts[0] && !parts[2]; // no words beside it: read aloud by its name
    el.textContent = '';
    parts.forEach(function (part, i) {
      if (i % 2 && P.hasOwnProperty(part)) el.insertAdjacentHTML('beforeend', window.tqIcon(part, alone && part));
      else el.appendChild(document.createTextNode(i % 2 ? '{' + part + '}' : part));
    });
  };
})();
