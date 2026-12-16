/*
  public/share.js

  PURPOSE
    Two small things on pages that show the live store links (scripts/
    build_site.py, LAUNCHED; Patrick, 16 December 2026):
    1. The link "Let them know about Taste10.": on a phone it opens the
       phone's own share menu (WhatsApp, Messages ...) with a short text and
       taste10.com/get. On a computer it stays what it is in the page, an
       email ready to send in the page's language (Patrick, 16 December 2026:
       people on a computer send an email, not a copied link).
    2. The header's "Get the app": on a phone it goes to /get?s=web, which
       opens the phone's own store. On a computer, where no app can be
       installed, it opens a small panel under the button with the two
       badges and the QR code; a click elsewhere or Escape closes it.

  PRIVACY
    Nothing is sent to us or stored. The link shared is taste10.com/get,
    which the stores count as "share" (public/get.html).

  WITHOUT JAVASCRIPT
    The share link opens the email and "Get the app" goes to /get, which
    opens the App Store page. Nothing breaks.
*/
(function () {
  var SHARE_URL = 'https://taste10.com/get';

  // A computer: a mouse or trackpad that can hover. A phone or tablet cannot.
  var computer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var links = document.querySelectorAll('.share-link');
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener('click', function (event) {
      // A computer (or a phone without a share menu) follows the email link.
      if (computer || !navigator.share) return;
      event.preventDefault();
      var text = event.currentTarget.getAttribute('data-text') || '';
      // A cancelled share menu rejects; that is not an error.
      navigator.share({ title: 'Taste10', text: text, url: SHARE_URL }).catch(function () {});
    });
  }
  var button = document.querySelector('.get-app-btn');
  var panel = document.getElementById('get-app-panel');
  if (!computer || !button || !panel) return;

  function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  button.addEventListener('click', function (event) {
    event.preventDefault();
    setOpen(panel.hidden);
  });
  document.addEventListener('click', function (event) {
    if (!panel.hidden && !panel.contains(event.target) && event.target !== button) setOpen(false);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !panel.hidden) { setOpen(false); button.focus(); }
  });
})();
