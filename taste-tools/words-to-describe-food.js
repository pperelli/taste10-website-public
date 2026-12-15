/**
 * public/taste-tools/words-to-describe-food.js
 *
 * PURPOSE
 *   Words to Describe Food (Taste Tools, 15 December 2026). The visitor taps
 *   what they notice in a dish -- how it tastes (sweet, sour, spicy ...), how
 *   it feels (crunchy, creamy, tender ...) and how it was (loved it, fine,
 *   not for me) -- and gets the matching words from the list below the tool,
 *   each with what it means, plus a short ready-made description ("Tangy,
 *   velvety and moreish.") they can copy or mix again.
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Page one for "words to describe food" is long word lists; nobody picks
 *     the words for the dish in front of you. The picking is what this page
 *     adds, and the full list with meanings is what searchers came for.
 *   - ONE copy of every word: the 75 words are the visible lists below the
 *     tool (ul.word-list[data-group] > li with .word and .word-means, and an
 *     h3#w-<group> naming the group), which the script reads; the only other
 *     word, "and", sits in <template id="phrases">. So check_content.mjs
 *     checks every word, search engines read the lists, and the German and
 *     Polish pages use this file unchanged.
 *   - Taps are toggles (aria-pressed): a dish can be sweet AND spicy. The
 *     "How was it?" row (data-single) allows one answer, as a verdict is one.
 *   - The description takes at most two taste words, then texture words, then
 *     the verdict, four words in all, so it stays a sentence and not a list.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     "Copy" puts the description on the visitor's own clipboard.
 *
 * ASSUMES
 *   .words-tool with .words-tiles groups (the last with data-single) of
 *   button.tile[data-group]; #hint, #result, #sentence, #copy (data-copied),
 *   #mix, #clear, #picked; ul.word-list[data-group] and h3#w-<group> below
 *   (an li with data-sentence="no" is listed but kept out of the description);
 *   <template id="phrases"> with [data-phrase="and"].
 */
(function () {
  'use strict';

  var tool = document.querySelector('.words-tool');
  var result = document.getElementById('result');
  var phraseList = document.getElementById('phrases');
  if (!tool || !result || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var AND = phraseList.content.querySelector('[data-phrase="and"]').textContent;
  var rows = all(tool, '.words-tiles');
  var tiles = all(tool, 'button.tile[data-group]');
  var hint = document.getElementById('hint');
  var sentence = document.getElementById('sentence');
  var picked = document.getElementById('picked');
  var copy = document.getElementById('copy');
  var copyLabel = copy.textContent;

  // The groups as they stand in the lists below: name, words, and the list
  // items themselves (cloned into the result, links included).
  var groups = {};
  all(document, 'ul.word-list[data-group]').forEach(function (ul) {
    var id = ul.getAttribute('data-group');
    var heading = document.getElementById('w-' + id);
    var items = all(ul, 'li');
    // A word marked data-sentence="no" (a phrase with a verb, such as the
    // German "fällt vom Knochen") stays in the lists but is not picked for
    // the description, where it would break the sentence.
    var fit = items.filter(function (li) { return li.getAttribute('data-sentence') !== 'no'; });
    groups[id] = {
      name: heading ? heading.textContent : id,
      items: items,
      words: (fit.length ? fit : items).map(function (li) { return li.querySelector('.word').textContent; })
    };
  });

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function shuffled(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // The chosen groups per row, in the order the tiles stand.
  function chosen() {
    return rows.map(function (row) {
      return all(row, 'button.tile[aria-pressed="true"]').map(function (b) { return b.getAttribute('data-group'); });
    });
  }

  // Up to two groups from a row, picked at random but kept in tile order,
  // so "Other words" can also bring a different pair of tastes.
  function some(ids, n) {
    var keep = shuffled(ids).slice(0, n);
    return ids.filter(function (id) { return keep.indexOf(id) >= 0; });
  }

  function joined(words) {
    if (words.length === 1) return words[0];
    return words.slice(0, -1).join(', ') + ' ' + AND + ' ' + words[words.length - 1];
  }

  function describe() {
    var c = chosen();
    var tastes = some(c[0], 2);
    var verdict = c[2].slice(0, 1);
    var ids = tastes.concat(some(c[1], 4 - tastes.length - verdict.length), verdict);
    if (!ids.length) return '';
    var words = ids.map(function (id) { return pick(groups[id].words); });
    var text = joined(words);
    return text.charAt(0).toUpperCase() + text.slice(1) + '.';
  }

  function update() {
    var c = chosen();
    var ids = c[0].concat(c[1], c[2]);
    hint.hidden = ids.length > 0;
    result.hidden = ids.length === 0;
    copy.textContent = copyLabel;
    if (!ids.length) return;
    sentence.textContent = describe();
    picked.textContent = '';
    ids.forEach(function (id) {
      var g = groups[id];
      if (!g) return;
      var box = document.createElement('div');
      box.className = 'words-group';
      var name = document.createElement('p');
      name.className = 'words-group-name';
      name.textContent = g.name;
      box.appendChild(name);
      var ul = document.createElement('ul');
      ul.className = 'word-list';
      g.items.forEach(function (li) { ul.appendChild(li.cloneNode(true)); });
      box.appendChild(ul);
      picked.appendChild(box);
    });
  }

  rows.forEach(function (row) {
    var single = row.getAttribute('data-single') === 'true';
    all(row, 'button.tile').forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        if (single) {
          all(row, 'button.tile').forEach(function (x) {
            x.setAttribute('aria-pressed', 'false');
            x.classList.remove('chosen');
          });
        }
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.classList.toggle('chosen', on);
        update();
        // The verdict is the last row: after it, show the words.
        if (single && on) result.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  });

  document.getElementById('mix').addEventListener('click', function () {
    sentence.textContent = describe();
    copy.textContent = copyLabel;
  });

  document.getElementById('clear').addEventListener('click', function () {
    tiles.forEach(function (b) {
      b.setAttribute('aria-pressed', 'false');
      b.classList.remove('chosen');
    });
    update();
    tool.scrollIntoView({ block: 'start' });
    tiles[0].focus({ preventScroll: true });
  });

  copy.addEventListener('click', function () {
    var text = sentence.textContent;
    if (!text || !navigator.clipboard || !navigator.clipboard.writeText) return;
    navigator.clipboard.writeText(text).then(function () {
      copy.textContent = copy.getAttribute('data-copied');
    }, function () { /* copying refused: the button stays as it was */ });
  });

  update();
})();
