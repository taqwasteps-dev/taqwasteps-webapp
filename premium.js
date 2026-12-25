/*
 * TAQWASTEPS web app: Premium (Profile → Settings → Premium).
 *
 * Shows this account's premium ("Premium until …", "Lifetime premium" or "Free") and redeems a
 * code, with the same backend functions and the same words as the Android app
 * (supabase/premium_codes.sql: my_premium() and redeem_code()). The backend's own time decides,
 * never the computer's clock. Premium is the same account on the phone and on the web.
 */
(function (root) {
  function sb() { return root.sb; }
  function g(id) { return document.getElementById(id); }

  // What a code opens (the app's ui/PremiumParts.kt). They work on the phone.
  var OPENS = ['Tahajjud alarm', 'App blocker (Iqamah)', 'Arabic clock', 'Premium wallpapers', 'Premium sounds', 'Night and Parchment themes'];

  var LIFETIME_FROM = Date.UTC(3000, 0, 1);

  function dateOf(ms) {
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /** The line under PREMIUM, from the backend's answer {premium_until, now}. */
  function show(answer) {
    var line = g('premStatus');
    if (!line || !answer) return;
    var until = answer.premium_until ? Date.parse(answer.premium_until) : 0;
    var now = answer.now ? Date.parse(answer.now) : Date.now();
    if (until > now && until >= LIFETIME_FROM) line.textContent = 'Lifetime premium';
    else if (until > now) line.textContent = 'Premium until ' + dateOf(until);
    else line.textContent = 'Free';
    var box = g('premOpens');
    if (box) box.innerHTML = '<div class="pg-body">' + (until > now ? 'These are open for you in the Android app:' : 'A code from TAQWASTEPS opens these in the Android app:') + '</div>' +
      OPENS.map(function (x) { return '<div class="pg-item">' + root.tqIcon('star') + '<span>' + x + '</span></div>'; }).join('');
  }

  function say(text, good) {
    var m = g('premMsg');
    if (!m) return;
    m.textContent = text;
    m.style.display = text ? 'block' : 'none';
    m.style.color = good ? '#90FFB0' : '#FFC890';
  }

  /** Reads this account's premium. */
  function load() {
    if (g('premOpens') && !g('premOpens').innerHTML) show({});
    if (!sb() || !root.currentUser) return;
    sb().rpc('my_premium').then(function (res) {
      if (!res.error) show(res.data);
    });
  }

  /** Redeems the code in the box. */
  function redeem() {
    var box = g('premCode');
    var code = box ? box.value.trim() : '';
    if (!code) { say('Type the code first.', false); return; }
    if (!navigator.onLine) { say('No internet connection', false); return; }
    var button = g('premRedeem');
    if (button) { button.disabled = true; button.textContent = 'CHECKING…'; }
    sb().rpc('redeem_code', { p_code: code }).then(function (res) {
      if (button) { button.disabled = false; button.textContent = 'REDEEM'; }
      if (res.error) {
        var missing = res.error.code === 'PGRST202' || /Could not find the function/.test(res.error.message || '');
        say(missing ? 'Redeeming codes is not switched on yet. Please try again later.'
          : (/fetch|network/i.test(res.error.message || '') ? 'No internet connection' : 'The code could not be checked. Please try again.'), false);
        return;
      }
      var a = res.data || {};
      show(a);
      var until = a.premium_until ? Date.parse(a.premium_until) : 0;
      var words = {
        ok: until >= LIFETIME_FROM ? 'Lifetime premium unlocked' : 'Premium unlocked until ' + dateOf(until),
        expired: 'This code has expired',
        used_up: 'This code has already been used',
        already: "You've already used this code",
        too_many: 'Too many tries, try again later'
      }[a.status] || "This code isn't valid";
      say(words, a.status === 'ok');
      if (a.status === 'ok' && box) box.value = '';
    }, function () {
      if (button) { button.disabled = false; button.textContent = 'REDEEM'; }
      say('No internet connection', false);
    });
  }

  root.tqPremium = { load: load, redeem: redeem };
})(window);
