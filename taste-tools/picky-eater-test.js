/**
 * public/taste-tools/picky-eater-test.js
 *
 * PURPOSE
 *   The Picky Eater Test (Taste Tools, 8 December 2026). The visitor taps
 *   every food of 60 they won't eat; "See my result" shows a level from
 *   "Fearless eater" to "Very picky eater", the count, a meter, the level's
 *   line, the foods they tapped as a small picture list, and a button to
 *   share the result as a sentence.
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - The format follows what people mean by "picky eater test" on Google's
 *     first page (8 December 2026): a list of foods, one point for every food
 *     you refuse. Every food counts the same, so the score is easy to explain
 *     and to check by hand (the table below the tool, and the <noscript> line).
 *   - Every word a visitor can see is already in the HTML: the food names on
 *     the tiles, the five levels in <template id="levels"> (data-max = the
 *     highest count of that level), the sentences in <template id="phrases">.
 *     So check_content.mjs checks all of it, and the German and Polish pages
 *     can use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     Sharing hands a sentence to the phone's own share menu, or copies it.
 *   - No breakdown by reason (texture, smell...): that would be a small taste
 *     profile, and the tool pages must not imitate the app's portrait.
 *
 * ASSUMES
 *   #steps with .tile buttons (data-id, aria-pressed, img, span) and #count,
 *   #done; #result with #result-title, #level, #score, #mark, #level-text,
 *   #list-title, #list, #share (data-copied), #change, #restart;
 *   <template id="levels"> of div[data-max][data-name] and
 *   <template id="phrases"> of span[data-phrase].
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var levelList = document.getElementById('levels');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !levelList || !phraseList) return;

  var tiles = Array.prototype.slice.call(steps.querySelectorAll('.tile'));
  var countEl = document.getElementById('count');
  var title = document.getElementById('result-title');
  var mark = document.getElementById('mark');
  var share = document.getElementById('share');
  var shareLabel = share.textContent;
  var total = tiles.length;

  var phrases = {};
  Array.prototype.forEach.call((phraseList.content || phraseList).querySelectorAll('[data-phrase]'), function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });
  var levels = Array.prototype.map.call((levelList.content || levelList).querySelectorAll('[data-max]'), function (el) {
    return { max: Number(el.getAttribute('data-max')), name: el.getAttribute('data-name'), html: el.innerHTML };
  });

  function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, function (m, key) { return values[key] !== undefined ? values[key] : m; });
  }

  function tapped() {
    return tiles.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; });
  }

  function levelFor(n) {
    for (var i = 0; i < levels.length; i += 1) if (n <= levels[i].max) return levels[i];
    return levels[levels.length - 1];
  }

  tiles.forEach(function (tile) {
    tile.addEventListener('click', function () {
      var on = tile.getAttribute('aria-pressed') !== 'true';
      tile.setAttribute('aria-pressed', on ? 'true' : 'false');
      tile.classList.toggle('refused', on);
      countEl.textContent = String(tapped().length);
    });
  });

  var current = null;

  function showResult() {
    var no = tapped();
    var n = no.length;
    var level = levelFor(n);
    current = { n: n, level: level.name };

    document.getElementById('level').textContent = level.name;
    document.getElementById('score').textContent =
      n === 0 ? phrases['score-none'] : n === 1 ? phrases['score-one'] : fill(phrases.score, { n: n });
    document.getElementById('level-text').innerHTML = level.html;

    var list = document.getElementById('list');
    list.textContent = '';
    no.forEach(function (tile) {
      var li = document.createElement('li');
      var img = tile.querySelector('img').cloneNode();
      img.removeAttribute('loading');
      li.appendChild(img);
      var span = document.createElement('span');
      span.textContent = tile.querySelector('span').textContent;
      li.appendChild(span);
      list.appendChild(li);
    });
    list.hidden = n === 0;
    document.getElementById('list-title').hidden = n === 0;

    share.textContent = shareLabel;
    steps.hidden = true;
    result.hidden = false;
    // The mark starts at the left and slides to the score (the transition
    // in taste10.css; none for people who ask for reduced motion).
    mark.style.left = '0%';
    void mark.offsetWidth;
    mark.style.left = (n / total * 100) + '%';
    result.scrollIntoView({ block: 'start' });
    title.focus({ preventScroll: true });
  }

  function backToList(clear) {
    if (clear) {
      tiles.forEach(function (t) { t.setAttribute('aria-pressed', 'false'); t.classList.remove('refused'); });
      countEl.textContent = '0';
    }
    result.hidden = true;
    steps.hidden = false;
    steps.scrollIntoView({ block: 'start' });
    tiles[0].focus({ preventScroll: true });
  }

  document.getElementById('done').addEventListener('click', showResult);
  document.getElementById('change').addEventListener('click', function () { backToList(false); });
  document.getElementById('restart').addEventListener('click', function () { backToList(true); });

  share.addEventListener('click', function () {
    if (!current) return;
    var text = fill(phrases.share, { n: current.n, level: current.level });
    var url = location.href.split('#')[0].split('?')[0];
    if (navigator.share) {
      navigator.share({ text: text, url: url }).catch(function () { /* closed by the visitor */ });
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text + ' ' + url).then(function () {
        share.textContent = share.getAttribute('data-copied');
      }, function () { /* copying refused: the button stays as it was */ });
    }
  });
})();
