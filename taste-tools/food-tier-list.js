/**
 * public/taste-tools/food-tier-list.js
 *
 * PURPOSE
 *   Food Tier List Maker (Taste Tools, 11 December 2026). The visitor picks one
 *   of eight ready lists (fast food, snacks, fruit, desserts, drinks, world
 *   dishes, vegetables, love it or hate it), puts each food into a row from
 *   S to F, and saves the finished tier list as a picture (a PNG made in the
 *   browser) to send or keep. The list buttons and the empty rows are on the
 *   page from the start; choosing a list fills the tray below the rows.
 *
 * WHY IT IS BUILT THIS WAY (docs/CONTENT.md "Taste Tools", rules)
 *   - Page one for "food tier list" (11 December 2026) is tier list makers
 *     (TierMaker, tierlists.org, TierFlux), all ranking S to F with drag and
 *     drop. Ours keeps S to F, comes with the lists ready (painted pictures,
 *     no template hunting) and works with a thumb: TAP a food, then TAP a row.
 *     Dragging works too (mouse and pen at once; on a touch screen after a
 *     short hold, so a finger on the foods still scrolls the page).
 *   - Every word a visitor can see is already in the HTML: the list buttons,
 *     the foods in <template id="foods"> (data-list says which list; a food
 *     can sit in two lists), the rows and their letters, and the sentences in
 *     <template id="phrases">. So check_content.mjs checks all of it, and the
 *     German and Polish pages use this file unchanged.
 *   - Nothing is sent or stored: no network request, no cookie, no storage.
 *     The picture is drawn on a canvas on the visitor's own device and handed
 *     to the phone's share menu, or downloaded.
 *   - No reading of the result: the picture only repeats where the visitor
 *     put each food (the agreed rule for tools: never a taste profile).
 *
 * ASSUMES
 *   #choose with button.tier-list[data-list][aria-pressed]; #board with
 *   #board-title, .tier-row[data-tier] (each holding button.tier-label and
 *   .tier-drop), #tray (a .tier-drop) with button#tray-label and #empty,
 *   #hint, #status (aria-live), #done, #save (data-saving), #reset, #back; <template id="foods"> of
 *   li[data-id][data-list] holding img and .tier-name; <template id="phrases">
 *   of span[data-phrase] (placed, back, file, site) and span[data-title]
 *   per list.
 */
(function () {
  'use strict';

  var choose = document.getElementById('choose');
  var board = document.getElementById('board');
  var foodList = document.getElementById('foods');
  var phraseList = document.getElementById('phrases');
  if (!choose || !board || !foodList || !phraseList) return;

  function all(root, sel) {
    return Array.prototype.slice.call((root.content || root).querySelectorAll(sel));
  }

  var foods = all(foodList, 'li[data-id]').map(function (li) {
    return {
      id: li.getAttribute('data-id'),
      list: li.getAttribute('data-list'),
      img: li.querySelector('img').getAttribute('src'),
      name: li.querySelector('.tier-name').textContent
    };
  });
  var phrases = {};
  var titles = {};
  all(phraseList, '[data-phrase]').forEach(function (el) {
    phrases[el.getAttribute('data-phrase')] = el.textContent;
  });
  all(phraseList, '[data-title]').forEach(function (el) {
    titles[el.getAttribute('data-title')] = el.textContent;
  });

  var title = document.getElementById('board-title');
  var tray = document.getElementById('tray');
  var status = document.getElementById('status');
  var done = document.getElementById('done');
  var save = document.getElementById('save');
  var saveLabel = save.textContent;
  var empty = document.getElementById('empty');
  var hint = document.getElementById('hint');
  var reset = document.getElementById('reset');
  var back = document.getElementById('back');
  var rows = all(board, '.tier-row');
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var current = null;   // the list being ranked
  var selected = null;  // the chip chosen by a tap, waiting for a row

  function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, function (m, key) { return values[key] !== undefined ? values[key] : m; });
  }

  // A name without its soft hyphens (they only help a long word break on a
  // small card), for the screen-reader texts and the saved picture.
  var SOFT_HYPHEN = new RegExp(String.fromCharCode(173), 'g');
  function plain(text) {
    return text.replace(SOFT_HYPHEN, '');
  }

  function say(text) {
    status.textContent = '';
    // A new text in a fresh frame, so screen readers announce a repeat too.
    setTimeout(function () { status.textContent = text; }, 30);
  }

  // One food as a button: picture and name. The soft hyphens in a long name
  // come from the HTML (textContent keeps them).
  function chip(food) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tier-chip';
    b.setAttribute('data-id', food.id);
    // On a phone a placed food shows only its picture (CSS), so the button
    // carries the name for screen readers.
    b.setAttribute('aria-label', plain(food.name));
    var img = document.createElement('img');
    img.src = food.img; img.alt = ''; img.width = 120; img.height = 120;
    img.draggable = false;
    b.appendChild(img);
    var name = document.createElement('span');
    name.className = 'tier-name';
    name.textContent = food.name;
    b.appendChild(name);
    return b;
  }

  function start(listId) {
    current = listId;
    selected = null;
    title.textContent = titles[listId] || '';
    rows.forEach(function (row) { row.querySelector('.tier-drop').textContent = ''; });
    tray.textContent = '';
    foods.filter(function (f) { return f.list === listId; }).forEach(function (f) {
      tray.appendChild(chip(f));
    });
    save.textContent = saveLabel;
    all(choose, 'button.tier-list').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-list') === listId));
    });
    update();
    // The list buttons stay above the board; bring the board into view.
    board.scrollIntoView({ block: 'start' });
    title.focus({ preventScroll: true });
  }

  function food(id) {
    for (var i = 0; i < foods.length; i += 1) if (foods[i].id === id && foods[i].list === current) return foods[i];
    return null;
  }

  function select(c) {
    if (selected) selected.classList.remove('sel');
    selected = c === selected ? null : c;
    if (selected) selected.classList.add('sel');
    board.classList.toggle('placing', !!selected);
  }

  // Put a chip into a row (or back into the tray) with a small landing bounce.
  function place(c, drop) {
    drop.appendChild(c);
    c.classList.remove('sel');
    selected = null;
    board.classList.remove('placing');
    if (!calm) {
      c.classList.remove('landed');
      void c.offsetWidth; // restart the animation
      c.classList.add('landed');
    }
    var row = drop.closest('.tier-row');
    var f = food(c.getAttribute('data-id'));
    if (f) say(row ? fill(phrases.placed, { food: plain(f.name), tier: row.querySelector('.tier-label').textContent })
                   : fill(phrases.back, { food: plain(f.name) }));
    update();
  }

  // Before a list is chosen the empty rows and the tray (with its "choose a
  // list above" line) are already there, so a visitor sees at once what a
  // tier list is (Patrick, 11 December 2026: the rows appeared only after the
  // first tap, and the list buttons looked like foods to rank).
  function update() {
    var left = tray.querySelectorAll('.tier-chip').length;
    var ranked = rows.some(function (row) { return row.querySelector('.tier-chip'); });
    done.hidden = !current || left > 0;
    tray.closest('.tier-tray').hidden = !!current && left === 0;
    empty.hidden = !!current;
    hint.hidden = !current;
    reset.hidden = !current;
    back.hidden = !current;
    save.disabled = !ranked;
  }

  all(choose, 'button.tier-list').forEach(function (b) {
    b.addEventListener('click', function () { start(b.getAttribute('data-list')); });
  });

  // Taps: a chip chooses, a row or the tray receives the chosen chip.
  board.addEventListener('click', function (e) {
    if (dragJustEnded) return;
    var c = e.target.closest('.tier-chip');
    // A tap on another food that sits in a different row, while one is
    // chosen, means "put it here": the row is full of foods on a phone, and
    // that tap is the natural one. Otherwise a tap on a food chooses it (or
    // un-chooses it).
    if (c && !(selected && selected !== c && c.parentNode !== selected.parentNode)) {
      select(c);
      return;
    }
    if (!selected) return;
    var row = e.target.closest('.tier-row');
    if (row) { place(selected, row.querySelector('.tier-drop')); return; }
    if (e.target.closest('.tier-tray')) place(selected, tray);
  });

  // Dragging. Mouse and pen start at once; a finger after a short hold, so a
  // swipe across the foods still scrolls the page.
  var drag = null;
  var dragJustEnded = false;
  var holdTimer = null;

  function dropTarget(x, y) {
    var el = document.elementFromPoint(x, y);
    if (!el) return null;
    var row = el.closest('.tier-row');
    if (row) return row.querySelector('.tier-drop');
    if (el.closest('.tier-tray')) return tray;
    return null;
  }

  function hover(target) {
    all(board, '.tier-row.over, .tier-tray.over').forEach(function (el) { el.classList.remove('over'); });
    if (target) (target.closest('.tier-row') || target.closest('.tier-tray')).classList.add('over');
  }

  function beginDrag(c, x, y) {
    var box = c.getBoundingClientRect();
    var ghost = c.cloneNode(true);
    ghost.className = 'tier-chip tier-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.width = box.width + 'px';
    document.body.appendChild(ghost);
    drag = { chip: c, ghost: ghost, dx: x - box.left, dy: y - box.top };
    c.classList.add('lifted');
    moveDrag(x, y);
  }

  function moveDrag(x, y) {
    drag.ghost.style.transform = 'translate(' + (x - drag.dx) + 'px,' + (y - drag.dy) + 'px) rotate(-3deg)';
    hover(dropTarget(x, y));
  }

  function endDrag(x, y) {
    var target = x === null ? null : dropTarget(x, y);
    hover(null);
    drag.chip.classList.remove('lifted');
    if (drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (target) place(drag.chip, target);
    drag = null;
    // The click that follows a drag must not also count as a tap.
    dragJustEnded = true;
    setTimeout(function () { dragJustEnded = false; }, 50);
  }

  board.addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.tier-chip');
    if (!c || e.button > 0) return;
    var sx = e.clientX, sy = e.clientY;
    if (e.pointerType === 'touch') {
      holdTimer = setTimeout(function () { holdTimer = null; select(null); beginDrag(c, sx, sy); }, 280);
      return;
    }
    var moved = function (ev) {
      if (!drag && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 6) beginDrag(c, sx, sy);
    };
    document.addEventListener('pointermove', moved);
    document.addEventListener('pointerup', function up() {
      document.removeEventListener('pointermove', moved);
      document.removeEventListener('pointerup', up);
    });
  });
  document.addEventListener('pointermove', function (e) {
    if (holdTimer && e.pointerType === 'touch') { clearTimeout(holdTimer); holdTimer = null; }
    if (drag) moveDrag(e.clientX, e.clientY);
  });
  document.addEventListener('pointerup', function (e) {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (drag) endDrag(e.clientX, e.clientY);
  });
  document.addEventListener('pointercancel', function () {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (drag) endDrag(null, null);
  });
  // While a finger drags, the page must not scroll under it.
  document.addEventListener('touchmove', function (e) { if (drag) e.preventDefault(); }, { passive: false });
  board.addEventListener('contextmenu', function (e) { if (e.target.closest('.tier-chip')) e.preventDefault(); });

  document.getElementById('reset').addEventListener('click', function () { start(current); });
  document.getElementById('back').addEventListener('click', function () {
    choose.scrollIntoView({ block: 'start' });
    var first = choose.querySelector('button.tier-list');
    if (first) first.focus({ preventScroll: true });
  });

  // The picture: the board's title, the filled rows (letter, foods with their
  // names) and the site's address. At most six foods a line, and only as wide
  // as the fullest row needs (Patrick, 11 December 2026: with three foods a
  // row, a picture made for six left a wide empty band on the right), but
  // never narrower than the title.
  function drawPicture() {
    var PAD = 40, LABEL = 120, IMG = 116, CELL = 132, NAMEH = 48, GAP = 12, MAXLINE = 6;
    var font = getComputedStyle(document.body).fontFamily;
    var fullest = rows.reduce(function (n, row) { return Math.max(n, row.querySelectorAll('.tier-chip').length); }, 1);
    var perLine = Math.min(MAXLINE, Math.max(3, fullest));
    var measure = document.createElement('canvas').getContext('2d');
    measure.font = '800 44px ' + font;
    var W = Math.max(PAD * 2 + LABEL + GAP + perLine * CELL, Math.ceil(measure.measureText(title.textContent).width) + PAD * 2);
    var filled = rows.map(function (row) {
      return {
        letter: row.querySelector('.tier-label').textContent,
        colour: getComputedStyle(row.querySelector('.tier-label')).backgroundColor,
        ink: getComputedStyle(row.querySelector('.tier-label')).color,
        chips: all(row, '.tier-chip')
      };
    });
    var heights = filled.map(function (r) {
      var count = Math.max(1, Math.ceil(r.chips.length / perLine));
      return count * (IMG + NAMEH + GAP) + GAP;
    });
    var H = PAD + 70 + heights.reduce(function (a, b) { return a + b + 8; }, 0) + 60;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var g = canvas.getContext('2d');
    g.fillStyle = '#fffbf5';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f1a17';
    g.font = '800 44px ' + font;
    g.textBaseline = 'middle';
    g.fillText(title.textContent, PAD, PAD + 26);

    var y = PAD + 70;
    filled.forEach(function (r, i) {
      var h = heights[i];
      g.fillStyle = '#ffffff';
      roundRect(g, PAD, y, W - PAD * 2, h, 18); g.fill();
      g.fillStyle = r.colour;
      roundRect(g, PAD, y, LABEL, h, 18); g.fill();
      g.fillStyle = r.ink;
      g.font = '800 56px ' + font;
      g.textAlign = 'center';
      g.fillText(r.letter, PAD + LABEL / 2, y + h / 2);
      r.chips.forEach(function (c, k) {
        var cx = PAD + LABEL + GAP + (k % perLine) * CELL;
        var cy = y + GAP + Math.floor(k / perLine) * (IMG + NAMEH + GAP);
        g.save();
        roundRect(g, cx, cy, IMG, IMG, 16); g.clip();
        g.drawImage(c.querySelector('img'), cx, cy, IMG, IMG);
        g.restore();
        g.fillStyle = '#1f1a17';
        g.font = '700 19px ' + font;
        lines(g, plain(c.querySelector('.tier-name').textContent), CELL - 6).forEach(function (t, n) {
          g.fillText(t, cx + IMG / 2, cy + IMG + 15 + n * 22);
        });
      });
      g.textAlign = 'left';
      y += h + 8;
    });
    g.fillStyle = '#c9431f';
    g.font = '700 26px ' + font;
    g.textAlign = 'right';
    g.fillText(phrases.site, W - PAD, H - 34);
    return canvas;
  }

  // A name on one line, or two when it is too wide (split at the space that
  // leaves the longer line shortest); anything still too wide is shortened.
  function lines(g, text, max) {
    if (g.measureText(text).width <= max) return [text];
    var words = text.split(' ');
    var best = null;
    for (var i = 1; i < words.length; i += 1) {
      var a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      var w = Math.max(g.measureText(a).width, g.measureText(b).width);
      if (!best || w < best.w) best = { a: a, b: b, w: w };
    }
    if (!best) return [fit(g, text, max)];
    return [fit(g, best.a, max), fit(g, best.b, max)];
  }

  function fit(g, text, max) {
    if (g.measureText(text).width <= max) return text;
    while (text.length > 1 && g.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text.replace(/\s+$/, '') + '…';
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  save.addEventListener('click', function () {
    save.textContent = save.getAttribute('data-saving');
    // Every picture on the board must be loaded before it can be drawn.
    var imgs = all(board, '.tier-row img');
    Promise.all(imgs.map(function (im) { return im.decode ? im.decode().catch(function () {}) : null; })).then(function () {
      drawPicture().toBlob(function (blob) {
        save.textContent = saveLabel;
        if (!blob) return;
        var name = fill(phrases.file, { list: current }) + '.png';
        var file = window.File ? new File([blob], name, { type: 'image/png' }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: title.textContent }).catch(function () { /* closed by the visitor */ });
          return;
        }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 1000);
      }, 'image/png');
    });
  });
})();
