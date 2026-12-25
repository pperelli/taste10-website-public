/**
 * public/taste-tools/compare-coffee-drinks.js
 *
 * PURPOSE
 *   The comparison on "Coffee Face-Off: latte or cappuccino?" (Taste Tools,
 *   25 December 2026). The visitor taps two coffee drinks; the result puts
 *   them side by side with four pairs of bars (coffee taste, milk, foam,
 *   sweetness) and says what to choose each one for.
 *
 * WHY A COMPARISON AND NOT A FINDER (Patrick, 25 December 2026)
 *   People search for pairs ("cappuccino vs latte" 74,000 a month) and hardly
 *   ever for a finder ("what coffee should i order" 40).
 *
 * CHOICES (docs/CONTENT.md "Taste Tools", rules)
 *   - Every word a visitor can see is already in the HTML. For the popular
 *     pairs the advice is the .pair-pick sentence of that pair's own section
 *     below the tool, so tool and text can never disagree. For every other
 *     pair it is put together from <template id="phrases">, so a German or
 *     Polish page can use this file unchanged.
 *   - Nothing is sent or stored, and there is no random part.
 *
 * HOW THE ADVICE IS PUT TOGETHER (pairs without a section of their own)
 *   Each tile carries 0 to 10 for data-coffee, data-milk, data-foam,
 *   data-sweet and data-long (cup size), plus data-cold. A drink gets a reason
 *   for everything it has clearly more of than the other (MIN below, so a
 *   difference nobody would taste is not named). "Cold" / "hot" and "without
 *   milk" count as fixed, large differences. A drink with a taste of its own
 *   (data-own: the mocha's chocolate, the caramel) is always recommended for
 *   that, in place of "more sweetness". The two largest are named, in the order
 *   of SPOKEN, which reads naturally ("a stronger coffee taste and no milk").
 *
 * ASSUMES
 *   #steps with two .step (data-step "first" and "second"; the second has an
 *   empty .step-clone), .tile buttons with the data above, data-id and
 *   data-say ("the latte"), #side-a / #side-b, .face-row[data-axis] with
 *   .face-bar.a / .b, #verdict, #again, #restart, <template id="phrases">, and
 *   .pair[data-pair="id id"] sections containing .pair-pick.
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !phraseList) return;

  var firstStep = steps.querySelector('.step[data-step="first"]');
  var secondStep = steps.querySelector('.step[data-step="second"]');
  var clone = secondStep.querySelector('.step-clone');
  var dots = steps.querySelectorAll('.tool-progress li');
  var back = document.getElementById('back');
  var title = document.getElementById('result-title');
  var verdict = document.getElementById('verdict');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var AXES = ['coffee', 'milk', 'foam', 'sweet', 'long'];
  // How much more of something a drink needs before it is a reason to choose it.
  var MIN = { coffee: 1, milk: 1, foam: 2, sweet: 2, long: 3 };
  var FIXED = 6; // the weight of "cold" / "hot" and "without milk"
  var OWN = 20; // a taste of its own always comes first
  var SPOKEN = ['cold', 'hot', 'own', 'coffee', 'sweet', 'foam', 'milk', 'long', 'nomilk'];

  var phrases = {};
  Array.prototype.forEach.call((phraseList.content || phraseList).querySelectorAll('[data-phrase]'), function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });

  // The second question: a copy of the first question's tiles.
  Array.prototype.forEach.call(firstStep.children, function (child) {
    if (!child.classList.contains('step-q')) clone.appendChild(child.cloneNode(true));
  });

  var first = null;

  function data(tile) {
    var d = {
      id: tile.getAttribute('data-id'),
      say: tile.getAttribute('data-say'),
      cup: tile.getAttribute('data-cup'),
      cold: tile.hasAttribute('data-cold'),
      own: tile.getAttribute('data-own'),
      name: tile.querySelector('span').textContent,
      img: tile.querySelector('img').getAttribute('src')
    };
    AXES.forEach(function (axis) { d[axis] = Number(tile.getAttribute('data-' + axis)); });
    return d;
  }

  function reasons(own, other) {
    var found = [];
    if (own.cold !== other.cold) found.push({ key: own.cold ? 'cold' : 'hot', size: FIXED });
    if (own.milk === 0 && other.milk > 0) found.push({ key: 'nomilk', size: FIXED });
    if (own.own) found.push({ key: 'own', size: OWN });
    AXES.forEach(function (axis) {
      if (axis === 'sweet' && own.own) return;
      var more = own[axis] - other[axis];
      if (more >= MIN[axis]) found.push({ key: axis, size: more });
    });
    found.sort(function (a, b) { return b.size - a.size; });
    return found.slice(0, 2)
      .sort(function (a, b) { return SPOKEN.indexOf(a.key) - SPOKEN.indexOf(b.key); })
      .map(function (r) { return r.key === 'own' ? own.own : phrases[r.key]; });
  }

  function sentence(own, other) {
    var list = reasons(own, other);
    if (!list.length) return '';
    var why = list.length === 2 ? phrases.and.replace('{x}', list[0]).replace('{y}', list[1]) : list[0];
    return phrases.choose.replace('{a}', own.say).replace('{r}', why);
  }

  function advice(a, b) {
    var pair = document.querySelector('.pair[data-pair="' + a.id + ' ' + b.id + '"], .pair[data-pair="' + b.id + ' ' + a.id + '"]');
    if (pair) return pair.querySelector('.pair-pick').textContent;
    return [sentence(a, b), sentence(b, a)].filter(Boolean).join(' ');
  }

  function showStep(index) {
    firstStep.hidden = index !== 0;
    secondStep.hidden = index !== 1;
    Array.prototype.forEach.call(dots, function (dot, i) { dot.className = i <= index ? 'on' : ''; });
    back.hidden = index === 0;
    if (index === 1) {
      Array.prototype.forEach.call(clone.querySelectorAll('.tile'), function (t) {
        t.hidden = t.getAttribute('data-id') === first.id;
        t.classList.remove('chosen');
      });
    }
    var target = (index === 0 ? firstStep : secondStep).querySelector('.tile:not([hidden])');
    if (target && document.activeElement && steps.contains(document.activeElement)) target.focus();
  }

  function side(el, item) {
    el.querySelector('img').setAttribute('src', item.img);
    el.querySelector('.heat-name').textContent = item.name;
    el.querySelector('.heat-range').textContent = item.cup;
    el.classList.remove('land');
    void el.offsetWidth; // restart the landing animation
    el.classList.add('land');
  }

  function bar(el, value) {
    el.style.width = '0%';
    var go = function () { el.style.width = value * 10 + '%'; };
    if (reduceMotion) go(); else setTimeout(go, 250);
  }

  function finish(second) {
    if (!first) return; // "Start again" was tapped during the short pause after a tap
    steps.hidden = true;
    result.hidden = false;
    side(document.getElementById('side-a'), first);
    side(document.getElementById('side-b'), second);
    Array.prototype.forEach.call(result.querySelectorAll('.face-row'), function (row) {
      var axis = row.getAttribute('data-axis');
      bar(row.querySelector('.face-bar.a'), first[axis]);
      bar(row.querySelector('.face-bar.b'), second[axis]);
    });
    verdict.textContent = advice(first, second);
    title.focus();
  }

  steps.addEventListener('click', function (event) {
    var tile = event.target.closest ? event.target.closest('.tile') : null;
    if (!tile) return;
    var step = tile.closest('.step');
    Array.prototype.forEach.call(step.querySelectorAll('.tile'), function (t) {
      t.classList.toggle('chosen', t === tile);
    });
    var picked = data(tile);
    // A moment for the tap to show before the next question.
    setTimeout(function () {
      if (step === firstStep) { first = picked; showStep(1); }
      else finish(picked);
    }, reduceMotion ? 0 : 180);
  });

  back.addEventListener('click', function () { showStep(0); });

  document.getElementById('again').addEventListener('click', function () {
    result.hidden = true;
    steps.hidden = false;
    showStep(1);
    var t = secondStep.querySelector('.tile:not([hidden])');
    if (t) t.focus();
  });

  document.getElementById('restart').addEventListener('click', function () {
    first = null;
    Array.prototype.forEach.call(steps.querySelectorAll('.tile.chosen'), function (t) { t.classList.remove('chosen'); });
    result.hidden = true;
    steps.hidden = false;
    showStep(0);
    var t = firstStep.querySelector('.tile');
    if (t) t.focus();
  });
})();
