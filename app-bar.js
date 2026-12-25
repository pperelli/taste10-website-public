/*
  public/app-bar.js

  PURPOSE
    The small app bar at the bottom of articles and Taste Tools (on trial,
    Patrick, 25 December 2026). The bar itself is in the page (.app-bar,
    hidden); this file shows it with the first scroll and leaves it there,
    also back at the top and beside the page's own app box (his choice: a
    first draft came later and hid itself there). Only the x closes it, for
    this page.

  ON A PHONE the button opens the phone's own store.
  ON A COMPUTER there is a QR code instead of the button (taste10.css shows
    one or the other): nobody can install the app there, and the header, the
    app box and the footer link to both stores (Patrick, 25 December 2026).

  PRIVACY
    Nothing is sent or stored, the tap on the x included.

  WITHOUT JAVASCRIPT
    The bar stays hidden.
*/
(function () {
  var bar = document.querySelector('.app-bar');
  var headerPanel = document.getElementById('get-app-panel');
  if (!bar || !headerPanel) return;

  var button = bar.querySelector('.app-bar-get');
  var computer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function show() {
    if (window.scrollY <= 0) return;
    window.removeEventListener('scroll', show);
    // On a phone a moment later: with the first scroll Safari's own bar
    // shrinks, and two bars moving at once hid ours and made it blink. Waiting
    // until the page had loaded and scrolling rested (up to 2 s) was tried on
    // 25 December 2026 and came too late for Patrick: keep it right after the
    // first movement.
    setTimeout(function () {
      if (!bar.isConnected) return;
      bar.inert = false;
      bar.classList.add('is-shown');
      // A tool's own bar moves up (taste10.css).
      document.body.classList.add('has-app-bar');
    }, computer ? 50 : 350);
  }

  if (!computer) {
    // The header's panel holds both badges, already tagged: take the phone's own.
    var badges = headerPanel.querySelectorAll('a.badge');
    var store = badges[/Android/.test(navigator.userAgent) ? 1 : 0];
    if (store) button.href = store.href;
  }

  bar.querySelector('.app-bar-close').addEventListener('click', function () {
    bar.remove();
    document.body.classList.remove('has-app-bar', 'app-bar-room');
  });

  // Out of sight also means out of reach for the keyboard and screen readers.
  bar.inert = true;
  bar.hidden = false;
  // Room under the page's end, from the start: adding it as the bar comes in
  // would lay out the whole page again in the middle of the movement.
  document.body.classList.add('app-bar-room');
  window.addEventListener('scroll', show, { passive: true });
  show();
})();
