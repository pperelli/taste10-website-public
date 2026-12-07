/**
 * public/taste-tools/how-hot-is-it.js
 *
 * PURPOSE
 *   The comparison on "How hot is it?" (Taste Tools, 7 December 2026). Two
 *   taps: a pepper or hot sauce the visitor knows, then one to compare it
 *   with. The result shows both pictures with their Scoville range, one
 *   sentence ("A habanero is about 45 times hotter than a jalapeño."), and
 *   both placed on a heat meter from no heat to extreme.
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Every word a visitor can see is already in the HTML: the names, ranges
 *     and sentence forms are attributes of the tiles, and the four sentence
 *     patterns sit in <template id="phrases"> (plus an optional "times-frac"
 *     for languages whose word for "times" changes after a decimal, Polish). So check_content.mjs checks all
 *     of it, and the German and Polish pages can use this file unchanged
 *     (numbers are written with the page's own separators, see fmt()).
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *   - The second question shows the same tiles as the first (copied from it),
 *     minus the one already chosen, so the list exists only once in the HTML.
 *
 * HOW IT COMPARES
 *   Each tile carries data-shu, a typical value: the middle of its range, the
 *   average for the record chillies, the lower figure for "over 7,000". The
 *   ratio of the two decides the sentence: below 1.25 "about as hot", below
 *   1.75 "a little hotter", below 2.5 "about twice as hot", otherwise "about
 *   N times hotter", N rounded to a
 *   number people can hold (see round()). The hotter one always comes first.
 *   A value of 0 (bell pepper) has its own sentence: no ratio exists.
 *   The meter is logarithmic (a habanero is 45 jalapeños; on a straight line
 *   every everyday chilli would sit at the far left).
 *
 * ASSUMES
 *   #steps with .step[data-step="known"|"other"], .step-clone inside the
 *   second, .tile buttons with data-id, data-kind, data-shu, data-say,
 *   data-mid, data-range; #back, .tool-progress li; #result with
 *   #result-title, #side-a, #side-b (img, .heat-name, .heat-range),
 *   #verdict, #mark-a, #mark-b, #note-sauce, #again, #restart, and
 *   <template id="phrases"> of span[data-phrase].
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var phraseList = document.getElementById('phrases');
  if (!steps || !result || !phraseList) return;

  var known = steps.querySelector('.step[data-step="known"]');
  var other = steps.querySelector('.step[data-step="other"]');
  var clone = other.querySelector('.step-clone');
  var dots = steps.querySelectorAll('.tool-progress li');
  var back = document.getElementById('back');
  var title = document.getElementById('result-title');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lang = document.documentElement.lang || 'en';
  var MAX = 3000000; // the meter's right end, just above Pepper X

  var phrases = {};
  Array.prototype.forEach.call((phraseList.content || phraseList).querySelectorAll('[data-phrase]'), function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });

  // The second question: a copy of the first question's tiles.
  Array.prototype.forEach.call(known.children, function (child) {
    if (!child.classList.contains('step-q')) clone.appendChild(child.cloneNode(true));
  });

  var first = null;

  function data(tile) {
    return {
      id: tile.getAttribute('data-id'),
      kind: tile.getAttribute('data-kind'),
      shu: Number(tile.getAttribute('data-shu')),
      say: tile.getAttribute('data-say'),
      mid: tile.getAttribute('data-mid'),
      range: tile.getAttribute('data-range'),
      name: tile.querySelector('span').textContent,
      img: tile.querySelector('img').getAttribute('src')
    };
  }

  function showStep(index) {
    known.hidden = index !== 0;
    other.hidden = index !== 1;
    Array.prototype.forEach.call(dots, function (dot, i) { dot.className = i <= index ? 'on' : ''; });
    back.hidden = index === 0;
    if (index === 1) {
      Array.prototype.forEach.call(clone.querySelectorAll('.tile'), function (t) {
        t.hidden = t.getAttribute('data-id') === first.id;
        t.classList.remove('chosen');
      });
    }
    var target = (index === 0 ? known : other).querySelector('.tile:not([hidden])');
    if (target && document.activeElement && steps.contains(document.activeElement)) target.focus();
  }

  // A number people can hold: 3.5 / 45 / 330 / 540, not 44.9 or 328.
  // Half steps below 10, so the sentence matches the chart below the tool.
  function round(n) {
    if (n < 10) return Math.round(n * 2) / 2;
    if (n < 100) return Math.round(n / 5) * 5;
    if (n < 1000) return Math.round(n / 10) * 10;
    return Math.round(n / 100) * 100;
  }

  function fmt(n) {
    try { return n.toLocaleString(lang); } catch (e) { return String(n); }
  }

  function fill(text, values) {
    return text.replace(/\{(\w)\}/g, function (m, key) { return values[key] !== undefined ? values[key] : m; });
  }

  function verdict(a, b) {
    if (a.shu === 0 || b.shu === 0) {
      var zero = a.shu === 0 ? a : b;
      var hot = a.shu === 0 ? b : a;
      return fill(phrases.zero, { z: zero.say, b: hot.mid, r: hot.range });
    }
    var hi = a.shu >= b.shu ? a : b;
    var lo = hi === a ? b : a;
    var ratio = hi.shu / lo.shu;
    if (ratio < 1.25) return fill(phrases.same, { a: a.say, b: b.mid });
    if (ratio < 1.75) return fill(phrases.little, { a: hi.say, b: lo.mid });
    if (ratio < 2.5) return fill(phrases.twice, { a: hi.say, b: lo.mid });
    // Polish says "45 razy" but "4,5 raza": a page may give a second form for
    // a number with a decimal (data-phrase="times-frac"); others use "times".
    var n = round(ratio);
    var form = n % 1 !== 0 && phrases['times-frac'] ? phrases['times-frac'] : phrases.times;
    return fill(form, { a: hi.say, b: lo.mid, n: fmt(n) });
  }

  function position(shu) {
    return Math.min(100, Math.log(shu + 1) / Math.log(MAX + 1) * 100);
  }

  function side(el, item) {
    var img = el.querySelector('img');
    img.setAttribute('src', item.img);
    el.querySelector('.heat-name').textContent = item.name;
    el.querySelector('.heat-range').textContent = item.range;
    el.classList.remove('land');
    void el.offsetWidth; // restart the landing animation
    el.classList.add('land');
  }

  function mark(el, item) {
    el.style.left = '0%';
    el.setAttribute('data-label', item.name);
    // A name at either end of the meter is aligned inwards, not centred,
    // so "Bell pepper" or "Pepper X" does not run off the card.
    var at = position(item.shu);
    el.classList.toggle('edge-left', at < 15);
    el.classList.toggle('edge-right', at > 85);
    var go = function () { el.style.left = at + '%'; };
    if (reduceMotion) go(); else setTimeout(go, 60);
  }

  function finish(second) {
    if (!first) return; // "Start again" was tapped during the short pause after a tap
    steps.hidden = true;
    result.hidden = false;
    side(document.getElementById('side-a'), first);
    side(document.getElementById('side-b'), second);
    document.getElementById('verdict').textContent = verdict(first, second);
    mark(document.getElementById('mark-a'), first);
    mark(document.getElementById('mark-b'), second);
    document.getElementById('note-sauce').hidden = first.kind !== 'sauce' && second.kind !== 'sauce';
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
    setTimeout(function () {
      if (step === known) { first = picked; showStep(1); }
      else finish(picked);
    }, reduceMotion ? 0 : 180);
  });

  back.addEventListener('click', function () { showStep(0); });

  document.getElementById('again').addEventListener('click', function () {
    result.hidden = true;
    steps.hidden = false;
    showStep(1);
    var t = other.querySelector('.tile:not([hidden])');
    if (t) t.focus();
  });

  document.getElementById('restart').addEventListener('click', function () {
    first = null;
    Array.prototype.forEach.call(steps.querySelectorAll('.tile.chosen'), function (t) { t.classList.remove('chosen'); });
    result.hidden = true;
    steps.hidden = false;
    showStep(0);
    var t = known.querySelector('.tile');
    if (t) t.focus();
  });
})();
