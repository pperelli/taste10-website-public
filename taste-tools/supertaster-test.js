/**
 * public/taste-tools/supertaster-test.js
 *
 * PURPOSE
 *   Supertaster Test (Taste Tools, 12 December 2026). Eight everyday foods,
 *   one at a time: the visitor taps how strongly each tastes to them (strong,
 *   medium, mild) or "I've never tried it". Then an optional tongue check: the
 *   classic blue food colouring count of the pink bumps inside a paper ring.
 *   The result: a likely taster type (non-taster, medium taster, supertaster)
 *   from the answers, a meter, the type's line, the tongue count beside it with
 *   whether the two agree, the answers as a small list, share and start again.
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - The questions ask how STRONG a food tastes, never whether it is liked:
 *     research classes tasters by perceived intensity (PROP bitterness), and
 *     intensity does not decide liking (Hayes and Keast 2011). Bitter foods
 *     carry most of the weight, as in the research; chilli (burn) and honey
 *     (sweetness) follow Bartoshuk et al. 1994.
 *   - The result comes from the answers alone; the tongue count is shown
 *     beside it, not mixed in: a study of 394 people found papillae density
 *     did not predict PROP bitterness (Garneau et al. 2014), so the page says
 *     so when the two disagree.
 *   - Score: strong = 2, medium = 1, mild = 0 per food answered; the share of
 *     the possible points picks the level (data-max in <template id="levels">:
 *     up to 0.25 non-taster, up to 0.74 medium, above that supertaster). Fewer
 *     than 3 foods answered gives the level with data-max="-1" ("Hard to
 *     tell"). Tongue bands follow the usual home rule: under 15, 15 to 30, over 30.
 *   - Every word a visitor can see is already in the HTML: the foods in
 *     <template id="foods">, levels and sentences in <template id="levels">
 *     and <template id="phrases">. So check_content.mjs checks all of it,
 *     and the German and Polish pages use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     Sharing hands a sentence to the phone's own share menu, or copies it.
 *
 * ASSUMES
 *   #steps with .tool-progress li (one per food), #round, #q, #pic, #options
 *   (three .guess-option buttons with data-score 2/1/0), #back, #skip;
 *   #tongue with #tongue-title, #dots, #minus, #plus, #with-dots, #no-dots;
 *   #result with #result-title, #level, #score, #mark, .super-meter,
 *   .heat-scale, #level-text, #dots-line, #agree, #list, #share (data-copied),
 *   #restart; <template id="foods"> of li[data-id][data-img] holding
 *   .super-food, .super-q and three .super-a (strongest first).
 */
(function () {
  'use strict';

  var MIN_ANSWERED = 3;
  var steps = document.getElementById('steps');
  var tongue = document.getElementById('tongue');
  var result = document.getElementById('result');
  var foodList = document.getElementById('foods');
  var levelList = document.getElementById('levels');
  var phraseList = document.getElementById('phrases');
  if (!steps || !tongue || !result || !foodList || !levelList || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var foods = all(foodList, 'li[data-id]').map(function (li) {
    return {
      id: li.getAttribute('data-id'),
      img: li.getAttribute('data-img'),
      name: li.querySelector('.super-food').textContent,
      q: li.querySelector('.super-q').textContent,
      answers: all(li, '.super-a').map(function (a) { return a.textContent; })
    };
  });
  var phrases = {};
  all(phraseList, '[data-phrase]').forEach(function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });
  var levels = all(levelList, '[data-max]').map(function (el, i) {
    return { max: Number(el.getAttribute('data-max')), name: el.getAttribute('data-name'), html: el.innerHTML, rank: i };
  });

  var bars = Array.prototype.slice.call(steps.querySelectorAll('.tool-progress li'));
  var roundEl = document.getElementById('round');
  var qEl = document.getElementById('q');
  var pic = document.getElementById('pic');
  var buttons = Array.prototype.slice.call(document.querySelectorAll('#options .guess-option'));
  var back = document.getElementById('back');
  var dotsInput = document.getElementById('dots');
  var share = document.getElementById('share');
  var shareLabel = share.textContent;

  function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, function (m, key) { return values[key] !== undefined ? values[key] : m; });
  }

  var answers = []; // per food: 2, 1, 0, or null (never tried)
  var at = 0;
  var current = null;

  function showFood() {
    var food = foods[at];
    pic.src = food.img;
    qEl.textContent = food.q;
    roundEl.textContent = String(at + 1);
    bars.forEach(function (li, i) { li.classList.toggle('on', i <= at); });
    buttons.forEach(function (b, i) { b.textContent = food.answers[i]; });
    back.hidden = at === 0;
    if (foods[at + 1]) new Image().src = foods[at + 1].img;
  }

  function answer(score) {
    answers[at] = score;
    if (at === foods.length - 1) {
      steps.hidden = true;
      tongue.hidden = false;
      tongue.scrollIntoView({ block: 'start' });
      document.getElementById('tongue-title').focus({ preventScroll: true });
      return;
    }
    at += 1;
    showFood();
    buttons[0].focus({ preventScroll: true });
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { answer(Number(b.getAttribute('data-score'))); });
  });
  document.getElementById('skip').addEventListener('click', function () { answer(null); });
  back.addEventListener('click', function () {
    if (at === 0) return;
    at -= 1;
    showFood();
    buttons[0].focus({ preventScroll: true });
  });

  // The tongue count: a number field with - and + beside it.
  function dotsValue() {
    var n = parseInt(dotsInput.value, 10);
    return isNaN(n) || n < 0 ? null : Math.min(n, 99);
  }
  document.getElementById('minus').addEventListener('click', function () {
    dotsInput.value = String(Math.max((dotsValue() || 0) - 1, 0));
  });
  document.getElementById('plus').addEventListener('click', function () {
    dotsInput.value = String(Math.min((dotsValue() || 0) + 1, 99));
  });
  document.getElementById('with-dots').addEventListener('click', function () {
    var n = dotsValue();
    if (n === null) { dotsInput.focus(); return; }
    showResult(n);
  });
  document.getElementById('no-dots').addEventListener('click', function () { showResult(null); });

  function levelFor(answered, ratio) {
    if (answered < MIN_ANSWERED) return levels.filter(function (l) { return l.max < 0; })[0];
    var ordered = levels.filter(function (l) { return l.max >= 0; });
    for (var i = 0; i < ordered.length; i += 1) if (ratio <= ordered[i].max) return ordered[i];
    return ordered[ordered.length - 1];
  }

  function bandFor(n) {
    return n < 15 ? 0 : n <= 30 ? 1 : 2; // the usual home rule
  }

  function showResult(dots) {
    var given = answers.filter(function (a) { return a !== null && a !== undefined; });
    var answered = given.length;
    var sum = given.reduce(function (s, a) { return s + a; }, 0);
    var strong = given.filter(function (a) { return a === 2; }).length;
    var ratio = answered ? sum / (2 * answered) : 0;
    var level = levelFor(answered, ratio);
    var hard = level.max < 0;
    current = { level: level.name };

    document.getElementById('level').textContent = level.name;
    document.getElementById('score').textContent = hard
      ? fill(phrases['score-few'], { m: answered })
      : strong === 0 ? fill(phrases['score-none'], { m: answered })
      : fill(phrases.score, { n: strong, m: answered });
    document.getElementById('level-text').innerHTML = level.html;

    var meter = result.querySelector('.super-meter');
    var scale = result.querySelector('.heat-scale');
    meter.hidden = hard;
    scale.hidden = hard;
    if (!hard) {
      // The mark starts at the left and slides to the score.
      var mark = document.getElementById('mark');
      mark.style.left = '0%';
      void mark.offsetWidth;
      mark.style.left = (ratio * 100) + '%';
    }

    var dotsLine = document.getElementById('dots-line');
    var agree = document.getElementById('agree');
    dotsLine.hidden = dots === null;
    agree.hidden = dots === null || hard;
    if (dots !== null) {
      var band = bandFor(dots);
      dotsLine.textContent = fill(phrases.dots, { n: dots, band: phrases[['band-low', 'band-mid', 'band-high'][band]] });
      // levels[0..2] are non-taster, medium, supertaster in the template's order.
      agree.textContent = band === level.rank ? phrases.agree : phrases.disagree;
    }

    var list = document.getElementById('list');
    list.textContent = '';
    foods.forEach(function (food, i) {
      var li = document.createElement('li');
      var img = document.createElement('img');
      img.src = food.img; img.alt = ''; img.width = 28; img.height = 28;
      li.appendChild(img);
      var name = document.createElement('span');
      name.textContent = food.name;
      li.appendChild(name);
      var said = document.createElement('span');
      said.className = 'guess-mark';
      var a = answers[i];
      said.textContent = a === null || a === undefined ? phrases.skipped : food.answers[2 - a];
      li.appendChild(said);
      list.appendChild(li);
    });

    share.textContent = shareLabel;
    steps.hidden = true;
    tongue.hidden = true;
    result.hidden = false;
    result.scrollIntoView({ block: 'start' });
    document.getElementById('result-title').focus({ preventScroll: true });
  }

  document.getElementById('restart').addEventListener('click', function () {
    answers = [];
    at = 0;
    dotsInput.value = '';
    result.hidden = true;
    tongue.hidden = true;
    steps.hidden = false;
    showFood();
    steps.scrollIntoView({ block: 'start' });
    buttons[0].focus({ preventScroll: true });
  });

  share.addEventListener('click', function () {
    if (!current) return;
    var text = fill(phrases.share, { level: current.level });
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

  showFood();
})();
