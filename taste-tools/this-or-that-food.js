/**
 * public/taste-tools/this-or-that-food.js
 *
 * PURPOSE
 *   This or That: food edition (Taste Tools, 10 December 2026). Six moments of
 *   a day (breakfast, lunch, snack, dinner, dessert, drink). For each moment
 *   the script draws three foods from that moment's list: the visitor taps one
 *   of the first two, and the pick then meets the third ("winner stays on").
 *   Twelve taps in all; the six winners are shown as "Your perfect food day",
 *   with a share button and "Play again".
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Page one for "this or that food" (10 December 2026) is lists of pairs,
 *     kids' question lists, a BuzzFeed poll and videos; none ends in anything
 *     of the player's own. The food day is that ending: a summary of what was
 *     picked, never a reading of anyone's taste (the agreed rule for this tool:
 *     "a fun summary, never a taste profile").
 *   - Winner stays on, not twelve unrelated pairs: every pick means something
 *     for the result, and two taps per moment keep the game short.
 *   - Every word a visitor can see is already in the HTML: foods in <template
 *     id="foods"> (data-moment says which list), the moments and their two
 *     questions in <template id="moments">, the share sentence in <template
 *     id="phrases">. So check_content.mjs checks all of it, and the German and
 *     Polish pages use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     Sharing hands a sentence to the phone's own share menu, or copies it.
 *   - "Play again" prefers foods not yet shown on this visit, so a second
 *     round brings new pairs.
 *
 * ASSUMES
 *   #steps with .tool-progress li (one per moment), #at, #q, #a and #b
 *   (buttons holding an img and .pick-name), #hint; #result with
 *   #result-title, #day, #share (data-copied), #again;
 *   <template id="foods"> of li[data-id][data-moment] holding img,
 *   .pick-name and .pick-say; <template id="moments"> of
 *   span[data-moment][data-ask][data-ask-again]; <template id="phrases">.
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var foodList = document.getElementById('foods');
  var momentList = document.getElementById('moments');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !foodList || !momentList || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var foods = all(foodList, 'li[data-id]').map(function (li) {
    return {
      id: li.getAttribute('data-id'),
      moment: li.getAttribute('data-moment'),
      img: li.querySelector('img').getAttribute('src'),
      name: li.querySelector('.pick-name').textContent,
      say: li.querySelector('.pick-say').textContent
    };
  });
  var moments = all(momentList, '[data-moment]').map(function (el) {
    return {
      id: el.getAttribute('data-moment'),
      label: el.textContent,
      ask: el.getAttribute('data-ask'),
      askAgain: el.getAttribute('data-ask-again')
    };
  });
  var phrases = {};
  all(phraseList, '[data-phrase]').forEach(function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });

  // Six moments, two taps each: the "of 12" in the page's counter.
  var bars = Array.prototype.slice.call(steps.querySelectorAll('.tool-progress li'));
  var atEl = document.getElementById('at');
  var q = document.getElementById('q');
  var cards = [document.getElementById('a'), document.getElementById('b')];
  var title = document.getElementById('result-title');
  var share = document.getElementById('share');
  var shareLabel = share.textContent;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, function (m, key) { return values[key] !== undefined ? values[key] : m; });
  }

  function shuffled(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var seen = {};
  var draws = [];   // per moment: the three foods of this round
  var winners = []; // per moment: the food that won
  var m = 0;        // which moment
  var second = false; // false = first pair of the moment, true = pick vs challenger
  var shown = [];   // the two foods on the cards now
  var busy = false; // true during the short pause after a tap

  // Three foods per moment, preferring ones not yet shown on this visit.
  function draw(moment) {
    var pool = foods.filter(function (f) { return f.moment === moment; });
    var fresh = shuffled(pool.filter(function (f) { return !seen[f.id]; }));
    var used = shuffled(pool.filter(function (f) { return seen[f.id]; }));
    var three = fresh.concat(used).slice(0, 3);
    three.forEach(function (f) { seen[f.id] = true; });
    return three;
  }

  function newRound() {
    draws = moments.map(function (mo) { return draw(mo.id); });
    winners = [];
    m = 0;
    second = false;
    showPair();
  }

  // A card whose food changes slides in (.enter); the pick that stays keeps its
  // place and settles back softly through the CSS transition, with no jump.
  // WHY (Patrick, 10 December 2026): re-showing both cards made a quick
  // grow-and-snap that felt "sterile, metallic".
  function setCard(card, food) {
    var changed = card.getAttribute('data-id') !== food.id;
    card.setAttribute('data-id', food.id);
    card.querySelector('img').src = food.img;
    card.querySelector('.pick-name').textContent = food.name;
    card.className = 'pick-card';
    if (changed) {
      void card.offsetWidth; // restart the animation
      card.classList.add('enter');
    }
    card.disabled = false;
  }

  function showPair() {
    var three = draws[m];
    // The pick keeps its side, so the eye stays on it and the new food comes in beside it.
    if (second) shown = shown[0] === winners[m] ? [winners[m], three[2]] : [three[2], winners[m]];
    else shown = [three[0], three[1]];
    setCard(cards[0], shown[0]);
    setCard(cards[1], shown[1]);
    q.textContent = second ? moments[m].askAgain : moments[m].ask;
    atEl.textContent = String(m * 2 + (second ? 2 : 1));
    bars.forEach(function (li, i) { li.classList.toggle('on', i <= m); });
    // Load the next pictures early, so they are there when the visitor taps on.
    if (!second) new Image().src = three[2].img;
    else if (draws[m + 1]) draws[m + 1].slice(0, 2).forEach(function (f) { new Image().src = f.img; });
    busy = false;
  }

  // A small celebration where the visitor tapped: a warm ripple across the card
  // and a burst of confetti in the site's colours flying out of it.
  // WHY (Patrick, 10 December 2026, second review): the softer tap was better,
  // but a pick should feel like a little moment of its own. Decorative only
  // (aria-hidden), removed after it has played; none for reduced motion.
  var COLOURS = ['#e8542f', '#f2c14e', '#8fbf5a', '#f28a6b', '#ffd9a8'];
  function celebrate(card, e) {
    if (calm) return;
    var box = card.getBoundingClientRect();
    // A keyboard tap has no position: start from the middle of the picture.
    var x = e && e.clientX ? e.clientX - box.left : box.width / 2;
    var y = e && e.clientY ? e.clientY - box.top : box.width / 2;

    var layer = document.createElement('span');
    layer.className = 'pick-fx';
    layer.setAttribute('aria-hidden', 'true');
    var ripple = document.createElement('span');
    ripple.className = 'pick-ripple';
    ripple.style.left = x + 'px';
    ripple.style.top = y + 'px';
    layer.appendChild(ripple);
    card.appendChild(layer);

    var burst = document.createElement('span');
    burst.className = 'pick-burst';
    burst.setAttribute('aria-hidden', 'true');
    burst.style.left = x + 'px';
    burst.style.top = y + 'px';
    for (var k = 0; k < 18; k += 1) {
      var dot = document.createElement('span');
      var angle = (k / 18) * Math.PI * 2 + Math.random() * 0.35;
      var reach = 70 + Math.random() * 55;
      dot.style.setProperty('--dx', Math.round(Math.cos(angle) * reach) + 'px');
      dot.style.setProperty('--dy', Math.round(Math.sin(angle) * reach - 25) + 'px');
      dot.style.setProperty('--spin', Math.round(Math.random() * 360) + 'deg');
      dot.style.background = COLOURS[k % COLOURS.length];
      if (k % 3 === 0) dot.className = 'long';
      burst.appendChild(dot);
    }
    card.appendChild(burst);
    setTimeout(function () {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      if (burst.parentNode) burst.parentNode.removeChild(burst);
    }, 950);
  }

  cards.forEach(function (card, i) {
    // Once the slide-in has played, take it off, so the tap's grow and fade
    // run as smooth transitions (with it still attached they jumped).
    card.addEventListener('animationend', function (e) {
      if (e.animationName === 'pick-enter') card.classList.remove('enter');
    });
    card.addEventListener('click', function (e) {
      if (busy) return;
      busy = true;
      var pick = shown[i];
      celebrate(card, e);
      // The slide-in animation holds its end state; drop it, or it keeps the
      // other card visible instead of letting it fade away.
      cards.forEach(function (c) { c.classList.remove('enter'); });
      card.classList.add('picked');
      cards[1 - i].classList.add('not-picked');
      cards.forEach(function (c) { c.disabled = true; });
      winners[m] = pick;
      setTimeout(function () {
        if (!second) { second = true; showPair(); }
        else if (m < moments.length - 1) { m += 1; second = false; showPair(); }
        else { showResult(); return; }
        // The disabled button lost focus; give it back for keyboard players.
        cards[0].focus({ preventScroll: true });
      }, calm ? 150 : 650);
    });
  });

  function showResult() {
    var day = document.getElementById('day');
    day.textContent = '';
    moments.forEach(function (mo, i) {
      var food = winners[i];
      var li = document.createElement('li');
      var img = document.createElement('img');
      img.src = food.img; img.alt = ''; img.width = 96; img.height = 96;
      li.appendChild(img);
      var label = document.createElement('span');
      label.className = 'pick-moment';
      label.textContent = mo.label;
      li.appendChild(label);
      var name = document.createElement('strong');
      name.textContent = food.name;
      li.appendChild(name);
      day.appendChild(li);
    });
    share.textContent = shareLabel;
    steps.hidden = true;
    result.hidden = false;
    result.scrollIntoView({ block: 'start' });
    title.focus({ preventScroll: true });
    busy = false;
  }

  document.getElementById('again').addEventListener('click', function () {
    result.hidden = true;
    steps.hidden = false;
    newRound();
    steps.scrollIntoView({ block: 'start' });
    cards[0].focus({ preventScroll: true });
  });

  share.addEventListener('click', function () {
    if (winners.length < moments.length) return;
    var values = {};
    moments.forEach(function (mo, i) { values[mo.id] = winners[i].say; });
    var text = fill(phrases.share, values);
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

  newRound();
})();
