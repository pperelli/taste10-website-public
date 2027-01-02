/**
 * public/taste-tools/spice-substitutes.js
 *
 * PURPOSE
 *   The finder on "Your Spice and Herb Swap Finder: what can I use instead?" (Taste
 *   Tools, 2 January 2027). The visitor taps the spice or herb that is missing
 *   and sees every swap for it, closest first: how much to use and how the
 *   taste changes.
 *
 * WHY ONE TAP AND THE FULL LIST
 *   Somebody mid-recipe wants an answer, not a questionnaire; and a finder
 *   shows everything that fits (Patrick, 21 December 2026, about the Apple
 *   Finder), so there is no "more" button and no random part.
 *
 * CHOICES (docs/CONTENT.md "Taste Tools", rules)
 *   - Every word a visitor can see is already in the HTML: each spice has a
 *     finished .swap-set in <template id="swaps">, and this script only copies
 *     the right one into the result. A German or Polish page can therefore use
 *     this file unchanged, with other spices if it likes.
 *   - The order of the swaps is the order in the HTML; nothing is worked out here.
 *   - Nothing is sent or stored, and the page address does not change.
 *
 * ASSUMES
 *   #steps with .tile[data-spice] buttons, #result with an empty #swap-place,
 *   #restart, and <template id="swaps"> with one .swap-set[data-spice] per
 *   tile, whose h2 has tabindex="-1" so it can take the focus.
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var template = document.getElementById('swaps');
  var place = document.getElementById('swap-place');
  if (!steps || !result || !template || !place) return;

  var source = template.content || template;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lastTile = null;

  // Puts the top of the tool just below the page's header, which stays fixed at
  // the top and would otherwise cover the answer's heading (seen on a 375 px
  // phone screen, 2 January 2027).
  function toTop() {
    var header = document.querySelector('header');
    var tool = document.getElementById('tool').getBoundingClientRect();
    var space = (header ? header.getBoundingClientRect().height : 0) + 12;
    window.scrollTo(0, Math.max(0, window.pageYOffset + tool.top - space));
  }

  function show(tile) {
    var set = source.querySelector('.swap-set[data-spice="' + tile.getAttribute('data-spice') + '"]');
    if (!set) return;
    var copy = set.cloneNode(true);
    Array.prototype.forEach.call(copy.querySelectorAll('.apple'), function (row, i) {
      if (!reduceMotion) row.style.animationDelay = (i * 80) + 'ms';
      var img = row.querySelector('img');
      if (img) img.removeAttribute('loading');
    });
    place.innerHTML = '';
    place.appendChild(copy);
    steps.hidden = true;
    result.hidden = false;
    // The tiles are taller than the result: without this, a tap on a lower tile
    // would leave the visitor looking at the text below the tool.
    copy.querySelector('h2').focus({ preventScroll: true });
    toTop();
  }

  steps.addEventListener('click', function (event) {
    var tile = event.target.closest ? event.target.closest('.tile') : null;
    if (!tile) return;
    lastTile = tile;
    tile.classList.add('chosen');
    // A moment for the tap to show before the answer.
    setTimeout(function () {
      tile.classList.remove('chosen');
      show(tile);
    }, reduceMotion ? 0 : 180);
  });

  document.getElementById('restart').addEventListener('click', function () {
    result.hidden = true;
    steps.hidden = false;
    toTop();
    if (lastTile) lastTile.focus({ preventScroll: true });
  });
})();
