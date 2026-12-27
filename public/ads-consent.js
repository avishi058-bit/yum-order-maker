/* Google Ads loads only after the visitor presses "אישור". One file for the site and the groups pages. */
(function () {
  var KEY = 'habikta_ads_consent', ID = 'AW-17739623593', loaded = false;
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function load() {
    if (loaded) return; loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', ID);
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function clear() {
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim(); if (n.indexOf('_gcl') !== 0) return;
      var h = location.hostname.replace(/^www\./, '');
      ['', ';domain=' + h, ';domain=.' + h].forEach(function (d) { document.cookie = n + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d; });
    });
  }
  window.hbAds = {
    choice: get,
    set: function (ok) {
      try { localStorage.setItem(KEY, ok ? 'accepted' : 'declined'); } catch (e) { /* private mode: asked again next time */ }
      if (ok) load(); else { clear(); if (loaded) location.reload(); }
    }
  };
  if (get() === 'accepted') load();

  /* The groups pages are plain HTML, so the question is drawn here. The site itself uses CookieBanner. */
  var me = document.currentScript;
  if (!me || !me.hasAttribute('data-ask') || get()) return;
  function ask() {
    var he = document.documentElement.lang !== 'en', b = document.createElement('div');
    b.setAttribute('role', 'region'); b.setAttribute('aria-label', he ? 'עוגיות' : 'Cookies'); b.dir = he ? 'rtl' : 'ltr';
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:165;max-width:520px;margin:auto;padding:16px;border-radius:18px;background:#fffaf0;color:#1d1210;box-shadow:0 8px 30px rgba(0,0,0,.3);font-size:16px;line-height:1.45;text-align:start';
    var btn = 'min-height:44px;padding:0 22px;border-radius:999px;border:2px solid #1d1210;font:inherit;font-weight:700;cursor:pointer;background:#fffaf0;color:#1d1210;margin-inline-end:8px';
    b.innerHTML = '<p style="margin:0 0 12px">' + (he
      ? 'אנחנו משתמשים בעוגיות הכרחיות להפעלת האתר. באישור שלך נפעיל גם עוגיות של Google למדידת הפרסום שלנו.'
      : 'We use cookies that the site needs to work. With your OK we also turn on Google cookies that measure our ads.') +
      ' <a href="/cookie-policy" style="color:inherit;text-decoration:underline">' + (he ? 'מדיניות עוגיות' : 'Cookie policy') + '</a></p>' +
      '<button type="button" style="' + btn + '">' + (he ? 'אישור' : 'Accept') + '</button><button type="button" style="' + btn + '">' + (he ? 'דחייה' : 'Decline') + '</button>';
    var bs = b.querySelectorAll('button');
    bs[0].onclick = function () { b.remove(); window.hbAds.set(true); };
    bs[1].onclick = function () { b.remove(); window.hbAds.set(false); };
    document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ask); else ask();
})();
