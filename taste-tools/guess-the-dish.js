/**
 * public/taste-tools/guess-the-dish.js
 *
 * PURPOSE
 *   Guess the Dish (Taste Tools, 9 December 2026). A round is ten painted
 *   dishes picked at random from the 100 of the Mood Food Roulette. For each,
 *   the visitor picks its name from four; the answer shows at once, with the
 *   dish's kitchen and what it tastes like. After ten, the result shows how
 *   many were named, a level from "Curious taster" to "Food detective", the
 *   ten dishes with named / missed, a share button and "Play again".
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Page one for "guess the food" (9 December 2026) is games and quizzes
 *     (FoodGuessr, DishGuessr, wikiHow, emoji videos); none names the dish from
 *     a picture AND says what it tastes like. The taste line after each answer
 *     is what this page adds.
 *   - The three wrong names are not all random, or most rounds would be too
 *     easy (sushi among lasagne and burgers): a dish's look-alike comes first
 *     (data-twin, the pairs in the table below the tool), then one from the
 *     same kitchen (data-cuisine), then any others.
 *   - Every word a visitor can see is already in the HTML: the dishes in
 *     <template id="dishes">, the levels in <template id="levels"> (data-max =
 *     the highest score of that level), the sentences in <template
 *     id="phrases">. So check_content.mjs checks all of it, and the German
 *     and Polish pages use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     Sharing hands a sentence to the phone's own share menu, or copies it.
 *   - "Play again" prefers dishes not yet seen on this visit, so a second
 *     round does not repeat the first.
 *
 * ASSUMES
 *   #steps with .tool-progress li (10), #round, #points, #pic, #options
 *   (4 .guess-option buttons), #feedback, #verdict, #fb-cuisine, #fb-name,
 *   #fb-taste, #next (data-last); #result with #result-title, #level, #score,
 *   #level-text, #list, #share (data-copied), #again; <template id="dishes">
 *   of li[data-id][data-cuisine][data-twin?] holding img, .dish-cuisine,
 *   .dish-name, .dish-taste; <template id="levels">, <template id="phrases">.
 */
(function () {
  'use strict';

  var ROUNDS = 10;
  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var dishList = document.getElementById('dishes');
  var levelList = document.getElementById('levels');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !dishList || !levelList || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var dishes = all(dishList, 'li[data-id]').map(function (li) {
    return {
      id: li.getAttribute('data-id'),
      cuisine: li.getAttribute('data-cuisine'),
      twin: li.getAttribute('data-twin'),
      img: li.querySelector('img').getAttribute('src'),
      kitchen: li.querySelector('.dish-cuisine').textContent,
      name: li.querySelector('.dish-name').textContent,
      taste: li.querySelector('.dish-taste').textContent
    };
  });
  var byId = {};
  dishes.forEach(function (d) { byId[d.id] = d; });

  var phrases = {};
  all(phraseList, '[data-phrase]').forEach(function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });
  var levels = all(levelList, '[data-max]').map(function (el) {
    return { max: Number(el.getAttribute('data-max')), name: el.getAttribute('data-name'), html: el.innerHTML };
  });

  var bars = Array.prototype.slice.call(steps.querySelectorAll('.tool-progress li'));
  var roundEl = document.getElementById('round');
  var pointsEl = document.getElementById('points');
  var pic = document.getElementById('pic');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('#options .guess-option'));
  var feedback = document.getElementById('feedback');
  var next = document.getElementById('next');
  var nextLabel = next.textContent;
  var title = document.getElementById('result-title');
  var share = document.getElementById('share');
  var shareLabel = share.textContent;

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

  // The three wrong names: the look-alike, then one from the same kitchen,
  // then random ones, never the dish itself and never twice the same.
  function wrongNames(dish) {
    var picked = [];
    function take(d) { if (d && d.id !== dish.id && picked.indexOf(d) < 0 && picked.length < 3) picked.push(d); }
    if (dish.twin) take(byId[dish.twin]);
    take(shuffled(dishes.filter(function (d) { return d.cuisine === dish.cuisine; }))[0]);
    shuffled(dishes).forEach(take);
    return picked;
  }

  var seen = {};
  var round = [];   // the ten dishes of this round
  var answers = []; // true / false per dish
  var at = 0;

  function newRound() {
    var fresh = dishes.filter(function (d) { return !seen[d.id]; });
    if (fresh.length < ROUNDS) { seen = {}; fresh = dishes; }
    round = shuffled(fresh).slice(0, ROUNDS);
    round.forEach(function (d) { seen[d.id] = true; });
    answers = [];
    at = 0;
    showDish();
  }

  function showDish() {
    var dish = round[at];
    pic.src = dish.img;
    roundEl.textContent = String(at + 1);
    pointsEl.textContent = String(answers.filter(Boolean).length);
    bars.forEach(function (li, i) { li.classList.toggle('on', i <= at); });
    var names = shuffled([dish].concat(wrongNames(dish)));
    buttons.forEach(function (b, i) {
      b.textContent = names[i].name;
      b.setAttribute('data-id', names[i].id);
      b.disabled = false;
      b.className = 'guess-option';
    });
    feedback.hidden = true;
    next.textContent = at === ROUNDS - 1 ? next.getAttribute('data-last') : nextLabel;
    // Load the next picture early, so it is there when the visitor taps on.
    if (round[at + 1]) new Image().src = round[at + 1].img;
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var dish = round[at];
      var right = b.getAttribute('data-id') === dish.id;
      answers.push(right);
      buttons.forEach(function (x) {
        x.disabled = true;
        if (x.getAttribute('data-id') === dish.id) x.classList.add('right');
      });
      if (!right) b.classList.add('wrong');
      document.getElementById('verdict').textContent = right ? phrases.right : fill(phrases.wrong, { name: dish.name });
      document.getElementById('verdict').className = 'guess-verdict ' + (right ? 'is-right' : 'is-wrong');
      document.getElementById('fb-cuisine').textContent = dish.kitchen;
      document.getElementById('fb-name').textContent = dish.name;
      document.getElementById('fb-taste').textContent = dish.taste;
      pointsEl.textContent = String(answers.filter(Boolean).length);
      feedback.hidden = false;
      next.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: 'nearest' });
    });
  });

  function levelFor(n) {
    for (var i = 0; i < levels.length; i += 1) if (n <= levels[i].max) return levels[i];
    return levels[levels.length - 1];
  }

  var current = null;

  function showResult() {
    var n = answers.filter(Boolean).length;
    var level = levelFor(n);
    current = { n: n, level: level.name };
    document.getElementById('level').textContent = level.name;
    document.getElementById('score').textContent =
      n === 0 ? phrases['score-none'] : n === 1 ? phrases['score-one']
        : n === ROUNDS ? phrases['score-all'] : fill(phrases.score, { n: n });
    document.getElementById('level-text').innerHTML = level.html;

    var list = document.getElementById('list');
    list.textContent = '';
    round.forEach(function (dish, i) {
      var li = document.createElement('li');
      li.className = answers[i] ? 'got' : 'missed';
      var img = document.createElement('img');
      img.src = dish.img; img.alt = ''; img.width = 28; img.height = 28;
      li.appendChild(img);
      var span = document.createElement('span');
      span.textContent = dish.name;
      li.appendChild(span);
      var mark = document.createElement('span');
      mark.className = 'guess-mark';
      mark.textContent = answers[i] ? phrases.got : phrases.missed;
      li.appendChild(mark);
      list.appendChild(li);
    });

    share.textContent = shareLabel;
    steps.hidden = true;
    result.hidden = false;
    result.scrollIntoView({ block: 'start' });
    title.focus({ preventScroll: true });
  }

  next.addEventListener('click', function () {
    if (at === ROUNDS - 1) { showResult(); return; }
    at += 1;
    showDish();
    buttons[0].focus({ preventScroll: true });
  });

  document.getElementById('again').addEventListener('click', function () {
    result.hidden = true;
    steps.hidden = false;
    newRound();
    steps.scrollIntoView({ block: 'start' });
    buttons[0].focus({ preventScroll: true });
  });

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

  newRound();
})();
