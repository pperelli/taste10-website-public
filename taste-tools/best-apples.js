/**
 * public/taste-tools/best-apples.js
 *
 * PURPOSE
 *   The finder on "Your Apple Finder: which apple should I buy?" (Taste Tools,
 *   21 December 2026). Up to three questions, one at a time, answered by
 *   tapping a picture: what the apple is for (eating fresh, apple pie, apple
 *   sauce), how sweet you like it, and, for eating fresh only, the bite you
 *   want. Then EVERY apple that fits, in two lists: "Best matches" (exactly
 *   what was asked) and "Also worth a try" (one step away). When nothing fits
 *   exactly, the second list is headed "Closest matches" instead.
 *
 * WHY A FULL LIST AND NOT THREE AT A TIME (Patrick, 21 December 2026)
 *   The first draft copied the Mood Food Roulette: three cards after a shuffle
 *   and "Three more". Patrick: someone who has made their choices wants to see
 *   all the apples that fit them, and a roulette is the wrong feel for a
 *   finder. So no shuffle, no "Three more", no random part: the same answers
 *   always give the same lists.
 *
 * OTHER CHOICES (docs/CONTENT.md "Taste Tools", rules)
 *   - Every word a visitor can see is already in the HTML: the questions and
 *     answers are buttons on the page, the apples (with their pie and sauce
 *     notes) are the <template id="apples"> this script copies from, and the
 *     headings and tips are hidden elements it only reveals. So
 *     check_content.mjs checks every sentence, and a German or Polish page can
 *     use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage,
 *     and the page address does not change.
 *   - The bite question is skipped for pie and sauce: the apple is cooked, so
 *     its crunch no longer matters; what matters is that the variety is known
 *     to bake or cook well, which data-uses records.
 *
 * HOW IT CHOOSES
 *   An apple must carry the chosen use in data-uses. Each apple has a
 *   sweetness from 1 (very sweet) to 5 (very tart) in data-sweet and a bite
 *   from 1 (tender) to 3 (big crunch) in data-crunch, both taken from the
 *   bands of the apple guide's sweetness chart. The answers give a target for
 *   each ("Tart" is 4.5, so both McIntosh and Granny Smith fit it); the
 *   distance from the target costs points:
 *     sweetness: 2 x distance squared (one band off costs 2, two bands 8);
 *     bite:      2 x distance (0 when the visitor taps "Any bite").
 *   Best matches cost at most 0.5 (exact, or the half step of "Tart"); "Also
 *   worth a try" at most 2.5 (one band OR one bite step away, not both); the
 *   rest is not shown. Within a list: lowest cost first, then the better bite
 *   match, then the order of the template (the most widely sold first).
 *   Checked in the browser on 21 December 2026, all 24 combinations of
 *   answers: e.g. sweet + crisp gives Gala, Fuji, Red Delicious, Ambrosia,
 *   then Golden Delicious, Jonagold, Cox's Orange Pippin; sweet + big crunch
 *   fits nothing exactly and lists Honeycrisp, Envy, Gala, Fuji, Red
 *   Delicious, Ambrosia as closest; pie + tart gives Granny Smith, McIntosh.
 *
 * ASSUMES
 *   The page has #steps with .step[data-step] groups of .tile[data-q][data-value]
 *   buttons, #back, .tool-progress li, #result with #result-title,
 *   #group-best / #list-best, #group-close / #list-close (with h3[data-when]
 *   "after-best" and "alone"), #restart and .result-tip[data-use], and the
 *   <template id="apples"> of li.apple with data-sweet, data-crunch, data-uses.
 *   Notes for one use (.apple-note[data-use]) are shown by CSS through
 *   #result's data-use.
 */
(function () {
  'use strict';

  var steps = document.getElementById('steps');
  var result = document.getElementById('result');
  var list = document.getElementById('apples');
  if (!steps || !result || !list) return;

  var ORDER = ['use', 'sweet', 'bite'];
  // What each answer means on the apples' scales (see HOW IT CHOOSES).
  var SWEET_TARGET = { sweet: 1, tang: 2, balanced: 3, tart: 4.5 };
  var BITE_TARGET = { crunch: 3, crisp: 2, soft: 1, any: null };
  var BEST_MAX = 0.5;
  var CLOSE_MAX = 2.5;

  var stepEls = {};
  ORDER.forEach(function (key) { stepEls[key] = steps.querySelector('.step[data-step="' + key + '"]'); });
  var dots = steps.querySelectorAll('.tool-progress li');
  var back = document.getElementById('back');
  var title = document.getElementById('result-title');
  var groupBest = document.getElementById('group-best');
  var groupClose = document.getElementById('group-close');
  var listBest = document.getElementById('list-best');
  var listClose = document.getElementById('list-close');
  var source = list.content || list;
  var apples = Array.prototype.slice.call(source.querySelectorAll('li.apple'));
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var answers = {};
  var current = 0;

  // Pie and sauce end after the sweetness question; eating fresh asks for the bite too.
  function lastStep() {
    return answers.use === 'fresh' ? ORDER.length - 1 : 1;
  }

  function showStep(index) {
    current = index;
    ORDER.forEach(function (key, i) { stepEls[key].hidden = i !== index; });
    var total = answers.use && answers.use !== 'fresh' ? 2 : 3;
    Array.prototype.forEach.call(dots, function (dot, i) {
      dot.className = i <= index ? 'on' : '';
      dot.hidden = i >= total;
    });
    back.hidden = index === 0;
    var first = stepEls[ORDER[index]].querySelector('.tile');
    if (first && document.activeElement && steps.contains(document.activeElement)) first.focus();
  }

  // Every apple for the chosen use with its cost, cheapest first (see HOW IT CHOOSES).
  function rank() {
    var sweetTarget = SWEET_TARGET[answers.sweet];
    var biteTarget = answers.use === 'fresh' ? BITE_TARGET[answers.bite] : null;
    return apples
      .map(function (a, position) { return { el: a, position: position }; })
      .filter(function (item) {
        return item.el.getAttribute('data-uses').split(' ').indexOf(answers.use) !== -1;
      })
      .map(function (item) {
        var sweet = parseFloat(item.el.getAttribute('data-sweet'));
        var crunch = parseFloat(item.el.getAttribute('data-crunch'));
        var d = Math.abs(sweet - sweetTarget);
        item.bite = biteTarget === null ? 0 : 2 * Math.abs(crunch - biteTarget);
        item.cost = 2 * d * d + item.bite;
        return item;
      })
      .sort(function (a, b) {
        return (a.cost - b.cost) || (a.bite - b.bite) || (a.position - b.position);
      });
  }

  // Copies of the apples' list items, landing one after another.
  function fill(ul, items) {
    ul.innerHTML = '';
    items.forEach(function (item, i) {
      var li = item.el.cloneNode(true);
      if (!reduceMotion) li.style.animationDelay = (i * 50) + 'ms';
      var img = li.querySelector('img');
      if (img) img.removeAttribute('loading');
      ul.appendChild(li);
    });
  }

  function finish() {
    var ranked = rank();
    var best = ranked.filter(function (item) { return item.cost <= BEST_MAX; });
    var close = ranked.filter(function (item) { return item.cost > BEST_MAX && item.cost <= CLOSE_MAX; });
    fill(listBest, best);
    fill(listClose, close);
    groupBest.hidden = best.length === 0;
    groupClose.hidden = close.length === 0;
    Array.prototype.forEach.call(groupClose.querySelectorAll('h3[data-when]'), function (h) {
      h.hidden = h.getAttribute('data-when') !== (best.length ? 'after-best' : 'alone');
    });
    steps.hidden = true;
    result.hidden = false;
    result.setAttribute('data-use', answers.use);
    Array.prototype.forEach.call(result.querySelectorAll('.result-tip'), function (tip) {
      var use = tip.getAttribute('data-use');
      tip.hidden = use !== 'all' && use !== answers.use;
    });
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
      if (current < lastStep()) showStep(current + 1);
      else finish();
    }, reduceMotion ? 0 : 180);
  });

  back.addEventListener('click', function () { if (current > 0) showStep(current - 1); });

  document.getElementById('restart').addEventListener('click', function () {
    answers = {};
    Array.prototype.forEach.call(steps.querySelectorAll('.tile.chosen'), function (t) { t.classList.remove('chosen'); });
    result.hidden = true;
    steps.hidden = false;
    showStep(0);
    var first = stepEls.use.querySelector('.tile');
    if (first) first.focus();
  });
})();
