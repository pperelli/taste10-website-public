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

  // On a phone the bar waits for a calm moment. On a first visit pictures are
  // still loading and Safari's own bar shrinks with the first scroll; coming in
  // on top of that it blinked or stuttered (Patrick's iPhone, 25 December 2026).
  var CALM_MS = 250; // no scrolling for this long counts as calm
  var LATEST_MS = 2000; // from the first scroll: then it comes in anyway
  var firstScroll = 0;
  var lastScroll = 0;

  function onScroll() {
    if (window.scrollY <= 0 && !firstScroll) return;
    lastScroll = performance.now();
    if (firstScroll) return;
    firstScroll = lastScroll;
    if (computer) setTimeout(slideIn, 50);
    else waitForCalm();
  }

  function waitForCalm() {
    var now = performance.now();
    var calm = document.readyState === 'complete' && now - lastScroll >= CALM_MS;
    if (calm || now - firstScroll >= LATEST_MS) slideIn();
    else setTimeout(waitForCalm, 50);
  }

  function slideIn() {
    window.removeEventListener('scroll', onScroll);
    if (!bar.isConnected) return;
    bar.inert = false;
    bar.classList.add('is-shown');
    // A tool's own bar moves up (taste10.css).
    document.body.classList.add('has-app-bar');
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
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
