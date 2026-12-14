/**
 * public/taste-tools/weird-food-combos.js
 *
 * PURPOSE
 *   Weird Food Combos (Taste Tools, 14 December 2026). A round is twelve odd
 *   food pairings picked at random from the list on the page (fries dipped in
 *   a milkshake, apple pie with cheddar ...). For each, the visitor answers
 *   "Love it already", "I'd try it" or "No way", and sees at once why the
 *   pairing works (or why most people say no). After twelve, the result shows
 *   how many they would eat, a level from "Classic keeper" to "Combo
 *   daredevil", the twelve combos with their answers (each a link to its
 *   explanation in the list), a share button and "Play again".
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Page one for "weird food combos" (14 December 2026) is lists (BuzzFeed,
 *     Delish, Spoon University, Live Eat Learn), Reddit threads and videos; the
 *     AI Overview explains the pairings by their contrasts. Nobody lets the
 *     visitor answer for themselves: the game is what this page adds, and the
 *     list with the reasons is what searchers came for.
 *   - ONE copy of every word: the combos are the visible list below the tool
 *     (ol.combo-list > li, with .combo-name and .combo-why), which the script
 *     reads; the levels and sentences sit in <template> elements. So
 *     check_content.mjs checks all of it, search engines read the list, and
 *     the German and Polish pages use this file unchanged.
 *   - The result is a count and a fun level, never a reading of anyone's
 *     taste (the rule for every tool: nothing that imitates the app's taste
 *     profile or portrait).
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     Sharing hands a sentence to the phone's own share menu, or copies it.
 *   - "Play again" prefers combos not yet shown on this visit.
 *
 * ASSUMES
 *   #steps with .tool-progress li (12), #round, #yes, #pic, #name, #options
 *   (3 .guess-option buttons with data-answer love | try | no), #feedback,
 *   #verdict, #why, #next (data-last); #result with #result-title, #level,
 *   #score, #loved, #level-text, #list, #share (data-copied), #again;
 *   ol.combo-list > li[id] holding img, .combo-name, .combo-why;
 *   <template id="levels"> of [data-max][data-name], <template id="phrases">.
 */
(function () {
  'use strict';

  var ROUNDS = 12;
  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var levelList = document.getElementById('levels');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !levelList || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var combos = all(document, 'ol.combo-list > li[id]').map(function (li) {
    return {
      id: li.id,
      img: li.querySelector('img').getAttribute('src'),
      name: li.querySelector('.combo-name').textContent,
      why: li.querySelector('.combo-why').textContent
    };
  });
  if (combos.length < ROUNDS) return;

  var phrases = {};
  all(phraseList, '[data-phrase]').forEach(function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });
  var levels = all(levelList, '[data-max]').map(function (el) {
    return { max: Number(el.getAttribute('data-max')), name: el.getAttribute('data-name'), html: el.innerHTML };
  });

  var bars = Array.prototype.slice.call(steps.querySelectorAll('.tool-progress li'));
  var roundEl = document.getElementById('round');
  var yesEl = document.getElementById('yes');
  var pic = document.getElementById('pic');
  var nameEl = document.getElementById('name');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('#options .guess-option'));
  var feedback = document.getElementById('feedback');
  var verdict = document.getElementById('verdict');
  var why = document.getElementById('why');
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

  // "love" and "try" both count as a yes: the score is how many the visitor
  // would eat, whether they already do or not.
  function yesCount() {
    return answers.filter(function (a) { return a !== 'no'; }).length;
  }

  var seen = {};
  var round = [];   // the twelve combos of this round
  var answers = []; // 'love' | 'try' | 'no' per combo
  var at = 0;

  function newRound() {
    var fresh = combos.filter(function (c) { return !seen[c.id]; });
    // Not enough unseen ones left: take all of them first, then fill up from
    // the ones already shown, so a round never repeats a combo within itself.
    var pick = shuffled(fresh).slice(0, ROUNDS);
    if (pick.length < ROUNDS) {
      seen = {};
      pick = pick.concat(shuffled(combos.filter(function (c) { return pick.indexOf(c) < 0; })).slice(0, ROUNDS - pick.length));
    }
    round = pick;
    round.forEach(function (c) { seen[c.id] = true; });
    answers = [];
    at = 0;
    showCombo();
  }

  function showCombo() {
    var combo = round[at];
    pic.src = combo.img;
    nameEl.textContent = combo.name;
    roundEl.textContent = String(at + 1);
    yesEl.textContent = String(yesCount());
    bars.forEach(function (li, i) { li.classList.toggle('on', i <= at); });
    buttons.forEach(function (b) {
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
      var combo = round[at];
      var answer = b.getAttribute('data-answer');
      answers.push(answer);
      buttons.forEach(function (x) { x.disabled = true; });
      b.classList.add('chosen', 'chosen-' + answer);
      verdict.textContent = phrases['verdict-' + answer];
      verdict.className = 'guess-verdict combo-verdict-' + answer;
      why.textContent = combo.why;
      yesEl.textContent = String(yesCount());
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
    var n = yesCount();
    var loved = answers.filter(function (a) { return a === 'love'; }).length;
    var level = levelFor(n);
    current = { n: n, level: level.name };
    document.getElementById('level').textContent = level.name;
    document.getElementById('score').textContent =
      n === 0 ? phrases['score-none'] : n === ROUNDS ? phrases['score-all'] : fill(phrases.score, { n: n });
    var lovedEl = document.getElementById('loved');
    lovedEl.textContent = loved === 0 ? '' : loved === 1 ? phrases['loved-one'] : fill(phrases.loved, { n: loved });
    lovedEl.hidden = loved === 0;
    document.getElementById('level-text').innerHTML = level.html;

    var list = document.getElementById('list');
    list.textContent = '';
    round.forEach(function (combo, i) {
      var li = document.createElement('li');
      li.className = 'combo-' + answers[i];
      var img = document.createElement('img');
      img.src = combo.img; img.alt = ''; img.width = 28; img.height = 28;
      li.appendChild(img);
      var a = document.createElement('a');
      a.href = '#' + combo.id;
      a.textContent = combo.name;
      li.appendChild(a);
      var mark = document.createElement('span');
      mark.className = 'guess-mark';
      mark.textContent = phrases['mark-' + answers[i]];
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
    showCombo();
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
