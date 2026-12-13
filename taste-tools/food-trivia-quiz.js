/**
 * public/taste-tools/food-trivia-quiz.js
 *
 * PURPOSE
 *   Food Trivia Quiz (Taste Tools, 13 December 2026). A round is ten
 *   questions about taste, picked at random from the 40 in the list below the
 *   quiz. For each, the visitor picks one of four answers; the right answer
 *   shows at once, with the reason behind it. After ten, the result shows the
 *   score, a level from "Curious taster" to "Taste genius", the ten questions
 *   (each linking to its answer in the list), a share button and "Play again".
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Page one for "food trivia" (13 December 2026) is lists of 50 to 100
 *     questions with answers, for quiz nights. So the 40 questions stand on
 *     the page as a list (question, four choices, answer, reason, link to the
 *     guide it comes from), folded into one closed section per topic so the
 *     answers do not spoil the quiz, and this script READS that list: it is the
 *     quiz's only data. Nothing a visitor sees exists only in JavaScript, and
 *     check_content.mjs checks every word.
 *   - Every answer restates one of our own checked pages (Glossary, Taste
 *     Guides, How-To), so the quiz adds no fact without a source.
 *   - Levels and sentences sit in <template id="levels"> and <template
 *     id="phrases">, so the German and Polish pages use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     Sharing hands a sentence to the phone's own share menu, or copies it.
 *   - "Play again" prefers questions not yet asked on this visit, so four
 *     rounds go through all 40 without a repeat.
 *
 * ASSUMES
 *   #steps with .tool-progress li (10), #round, #points, #pic, #q, #options
 *   (4 .guess-option buttons), #feedback, #verdict, #fb-why, #next
 *   (data-last); #result with #result-title, #level, #score, #level-text,
 *   #list, #share (data-copied), #again; ol.trivia-list > li[id][data-pic]
 *   holding .trivia-q, .trivia-opts li (the right one with data-right) and
 *   .trivia-why; <template id="levels">, <template id="phrases">.
 */
(function () {
  'use strict';

  var ROUNDS = 10;
  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var levelList = document.getElementById('levels');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !levelList || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var questions = all(document, 'ol.trivia-list > li[data-pic]').map(function (li) {
    var right = li.querySelector('.trivia-opts li[data-right]');
    return {
      id: li.id,
      img: li.getAttribute('data-pic'),
      text: li.querySelector('.trivia-q').textContent,
      options: all(li, '.trivia-opts li').map(function (o) { return o.textContent; }),
      right: right ? right.textContent : '',
      why: li.querySelector('.trivia-why').textContent
    };
  }).filter(function (q) { return q.right && q.options.length === 4; });
  if (questions.length < ROUNDS) return;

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
  var qEl = document.getElementById('q');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('#options .guess-option'));
  var feedback = document.getElementById('feedback');
  var verdict = document.getElementById('verdict');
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

  var seen = {};
  var round = [];   // the ten questions of this round
  var answers = []; // true / false per question
  var at = 0;

  function newRound() {
    var fresh = questions.filter(function (q) { return !seen[q.id]; });
    if (fresh.length < ROUNDS) { seen = {}; fresh = questions; }
    round = shuffled(fresh).slice(0, ROUNDS);
    round.forEach(function (q) { seen[q.id] = true; });
    answers = [];
    at = 0;
    showQuestion();
  }

  function showQuestion() {
    var q = round[at];
    pic.src = q.img;
    qEl.textContent = q.text;
    roundEl.textContent = String(at + 1);
    pointsEl.textContent = String(answers.filter(Boolean).length);
    bars.forEach(function (li, i) { li.classList.toggle('on', i <= at); });
    var options = shuffled(q.options);
    buttons.forEach(function (b, i) {
      b.textContent = options[i];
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
      var q = round[at];
      var right = b.textContent === q.right;
      answers.push(right);
      buttons.forEach(function (x) {
        x.disabled = true;
        if (x.textContent === q.right) x.classList.add('right');
      });
      if (!right) b.classList.add('wrong');
      verdict.textContent = right ? phrases.right : fill(phrases.wrong, { answer: q.right });
      verdict.className = 'guess-verdict ' + (right ? 'is-right' : 'is-wrong');
      document.getElementById('fb-why').textContent = q.why;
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

  // The answers sit in closed <details> sections, one per topic (Patrick,
  // 13 December 2026: open answers tempted people to scroll down instead of
  // playing). A link to one answer, from the result or shared from outside,
  // opens its section first, so the browser has something to scroll to.
  function openAnswer(id) {
    var li = document.getElementById(id);
    var group = li && li.closest('details');
    if (group) group.open = true;
  }
  if (location.hash) openAnswer(location.hash.slice(1));
  window.addEventListener('hashchange', function () { openAnswer(location.hash.slice(1)); });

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

    // Each question links to its answer in the list below, which links on to
    // the guide it comes from: the visitor stays on the page and can read more.
    var list = document.getElementById('list');
    list.textContent = '';
    round.forEach(function (q, i) {
      var li = document.createElement('li');
      li.className = answers[i] ? 'got' : 'missed';
      var img = document.createElement('img');
      img.src = q.img; img.alt = ''; img.width = 28; img.height = 28;
      li.appendChild(img);
      var a = document.createElement('a');
      a.href = '#' + q.id;
      a.textContent = q.text;
      a.addEventListener('click', function () { openAnswer(q.id); });
      li.appendChild(a);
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
    showQuestion();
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
