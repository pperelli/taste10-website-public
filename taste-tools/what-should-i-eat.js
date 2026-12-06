/**
 * public/taste-tools/what-should-i-eat.js
 *
 * PURPOSE
 *   The picker on "What should I eat?" (Taste Tools, 6 December 2026). Three
 *   questions, one at a time, answered by tapping a picture: what you crave,
 *   how hungry you are, how you will eat. Then three dishes as picture cards,
 *   after a short shuffle; "Three more" and "Start again". For "Cook at home"
 *   each card also shows its "Find a recipe" link.
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Every word a visitor can see is already in the HTML: the questions and
 *     answers are buttons on the page, the dishes (with their recipe links)
 *     are the <template id="dishes"> this script reads, and the tips are
 *     hidden elements it only reveals. So check_content.mjs checks every
 *     sentence, and the German and Polish pages use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage,
 *     and the page address does not change. (Version 2 put the answers into
 *     the address with a "Copy link" button; Patrick, 6 December 2026: a copied
 *     link opened on three DIFFERENT dishes, since the choice is partly random,
 *     and a tool this quick needs no sharing button. Both were removed.)
 *   - Buttons, not radio buttons: a tap moves on to the next question, and a
 *     keyboard user moves with Tab and presses Enter, without arrow keys
 *     jumping to the next question by accident.
 *   - The dish list is a <template>, not shown on the page (Patrick, 6 December
 *     2026: the full list took the surprise out of the picker).
 *
 * HOW IT CHOOSES
 *   The craving filters: a dish must carry it in data-craving ("any", the
 *   "Surprise me" tile, lets every dish through). Hunger is a preference: a
 *   dish of the chosen size gets 2 points. Every dish gets a random amount
 *   below 1 on top, so equal dishes come in a new order each time while a
 *   better match always stays ahead. Each set of three then takes at most one
 *   dish per cuisine (data-cuisine) where it can, so a result is not three
 *   Japanese dishes. "Three more" continues down the same list and starts
 *   again from the top when it runs out.
 *
 * ASSUMES
 *   The page has #steps with .step[data-step] groups of .tile[data-q][data-value]
 *   buttons, #back, .tool-progress li, #result with #result-title, #cards,
 *   #again, #restart and .result-tip[data-how], and the <template id="dishes">
 *   of li.dish with data-craving, data-hunger, data-cuisine. The recipe links
 *   (.dish-recipe) are shown by CSS when #cards carries data-how="home".
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var list = document.getElementById('dishes');
  if (!steps || !result || !list) return;

  var ORDER = ['craving', 'hunger', 'how'];
  var stepEls = {};
  ORDER.forEach(function (key) { stepEls[key] = steps.querySelector('.step[data-step="' + key + '"]'); });
  var dots = steps.querySelectorAll('.tool-progress li');
  var back = document.getElementById('back');
  var cards = document.getElementById('cards');
  var title = document.getElementById('result-title');
  var source = list.content || list;
  var dishes = Array.prototype.slice.call(source.querySelectorAll('li.dish'));
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var answers = {};
  var current = 0;
  var ranked = [];
  var used = [];

  function showStep(index) {
    current = index;
    ORDER.forEach(function (key, i) { stepEls[key].hidden = i !== index; });
    Array.prototype.forEach.call(dots, function (dot, i) { dot.className = i <= index ? 'on' : ''; });
    back.hidden = index === 0;
    var first = stepEls[ORDER[index]].querySelector('.tile');
    if (first && document.activeElement && steps.contains(document.activeElement)) first.focus();
  }

  // The ranked list for the current answers (see HOW IT CHOOSES).
  function rank() {
    return dishes
      .filter(function (d) {
        return answers.craving === 'any' || d.getAttribute('data-craving').split(' ').indexOf(answers.craving) !== -1;
      })
      .map(function (d) {
        var score = Math.random();
        if (d.getAttribute('data-hunger') === answers.hunger) score += 2;
        return { el: d, score: score };
      })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (item) { return item.el; });
  }

  // The next three from the ranked list, one per cuisine where possible.
  function nextThree() {
    var left = ranked.filter(function (d) { return used.indexOf(d) === -1; });
    if (left.length < 3) { used = []; left = ranked.slice(); }
    var pick = [];
    var cuisines = [];
    left.forEach(function (d) {
      var c = d.getAttribute('data-cuisine');
      if (pick.length < 3 && cuisines.indexOf(c) === -1) { pick.push(d); cuisines.push(c); }
    });
    left.forEach(function (d) { if (pick.length < 3 && pick.indexOf(d) === -1) pick.push(d); });
    used = used.concat(pick);
    return pick;
  }

  // A card is a copy of the dish's list item, its picture loaded at once.
  function card(dish, position) {
    var li = dish.cloneNode(true);
    li.className = 'result-card';
    li.style.animationDelay = (position * 90) + 'ms';
    var img = li.querySelector('img');
    if (img) img.removeAttribute('loading');
    return li;
  }

  function render(pick) {
    cards.innerHTML = '';
    pick.forEach(function (d, i) { cards.appendChild(card(d, i)); });
  }

  // A short shuffle before the dishes land: the three pictures flick through
  // other dishes for under a second. Skipped for people who ask for less motion.
  function reveal(pick) {
    render(pick);
    if (reduceMotion) return;
    var imgs = cards.querySelectorAll('img');
    var pool = ranked.length > 3 ? ranked : dishes;
    cards.classList.add('shuffling');
    var ticks = 0;
    var timer = setInterval(function () {
      ticks += 1;
      Array.prototype.forEach.call(imgs, function (img) {
        var other = pool[Math.floor(Math.random() * pool.length)].querySelector('img');
        img.setAttribute('src', other.getAttribute('src'));
      });
      if (ticks >= 9) {
        clearInterval(timer);
        cards.classList.remove('shuffling');
        render(pick); // fresh copies with their own pictures, so the landing animation plays
      }
    }, 85);
  }

  function finish() {
    ranked = rank();
    used = [];
    steps.hidden = true;
    result.hidden = false;
    cards.setAttribute('data-how', answers.how);
    Array.prototype.forEach.call(result.querySelectorAll('.result-tip'), function (tip) {
      tip.hidden = tip.getAttribute('data-how') !== answers.how;
    });
    reveal(nextThree());
    title.focus();
  }

  steps.addEventListener('click', function (event) {
    var tile = event.target.closest ? event.target.closest('.tile') : null;
    if (!tile) return;
    answers[tile.getAttribute('data-q')] = tile.getAttribute('data-value');
    Array.prototype.forEach.call(tile.parentNode.querySelectorAll('.tile'), function (t) {
      t.classList.toggle('chosen', t === tile);
    });
    // A moment for the tap to show before the next question.
    setTimeout(function () {
      if (current < ORDER.length - 1) showStep(current + 1);
      else finish();
    }, reduceMotion ? 0 : 180);
  });

  back.addEventListener('click', function () { if (current > 0) showStep(current - 1); });

  document.getElementById('again').addEventListener('click', function () { reveal(nextThree()); });

  document.getElementById('restart').addEventListener('click', function () {
    answers = {};
    Array.prototype.forEach.call(steps.querySelectorAll('.tile.chosen'), function (t) { t.classList.remove('chosen'); });
    result.hidden = true;
    steps.hidden = false;
    showStep(0);
    var first = stepEls.craving.querySelector('.tile');
    if (first) first.focus();
  });
})();
