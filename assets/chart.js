/*
 * Bar figure. layout() is pure (no DOM) and is what the tests look at; draw()
 * turns the layout into SVG. Everything on screen comes from the scene record
 * (the gap bar comes from scene.hole and nowhere else).
 *
 * Kinds of a bar (shape and text, never color alone):
 *   normal   light fill, 2px frame
 *   cmp      4px frame, triangle below, the word "compare"
 *   moved    hatched fill, the word "moved"
 *   gap      dotted empty frame, the word "gap" (insertion sort only)
 *   fixed    solid ink fill, a band under the position number
 *   pivot    amber fill, a diamond above, the word "pivot"
 */
(function (root) {
  "use strict";

  var isNode = typeof module === "object" && module.exports;
  var sorts = isNode ? require("./sorts.js") : root.HOS_SORTS;

  var NS = "http://www.w3.org/2000/svg";
  var MIN_RATIO = 0.12;

  function bar(i, value, scene, onWork) {
    var m = scene.mark;
    var b = {
      i: i, value: value, gap: false, empty: value === null,
      cmp: m.cmp.indexOf(i) >= 0, moved: m.moved.indexOf(i) >= 0,
      fixed: m.fixed.indexOf(i) >= 0, pivot: m.pivot === i, label: null
    };
    if (onWork) { b.cmp = false; b.fixed = false; b.pivot = false; }
    return b;
  }

  function labelOf(b) {
    if (b.gap) return "b.gap";
    if (b.cmp) return "b.compare";
    if (b.moved) return "b.moved";
    return null;
  }

  // Describes what one scene looks like. The merge sort always has two rows (the lower one is empty outside a merge).
  function layout(scene, method) {
    var a = scene.a, n = a.length, hasWork = scene.w !== null;
    var main = [];
    for (var i = 0; i < n; i++) {
      var b = bar(i, a[i], scene, false);
      if (hasWork) b.moved = false;           // while merging, the writes show in the lower row
      if (scene.hole === i) { b.gap = true; b.height = a[i]; b.value = null; b.empty = false; }
      b.label = labelOf(b);
      main.push(b);
    }
    var rows = [{ id: "main", bars: main, brackets: [] }];
    var mk = scene.mark;
    if (mk.range) rows[0].brackets.push({ kind: "range", from: mk.range[0], to: mk.range[1], label: "b.range" });
    if (mk.left) rows[0].brackets.push({ kind: "left", from: mk.left[0], to: mk.left[1], label: "b.left" });
    if (mk.right) rows[0].brackets.push({ kind: "right", from: mk.right[0], to: mk.right[1], label: "b.right" });
    if (method === "merge") {
      var work = [];
      for (var k = 0; k < n; k++) {
        var wv = hasWork ? scene.w[k] : null;
        var wb = bar(k, wv, scene, true);
        wb.label = labelOf(wb);
        work.push(wb);
      }
      rows.push({ id: "work", bars: work, brackets: [], visible: hasWork });
      rows[0].rowLabel = "b.source";
      rows[1].rowLabel = "b.work";
    }
    return { method: method, n: n, rows: rows };
  }

  // Total height of the figure and where each row starts.
  function size(method, chartH) {
    var hMax = Math.max(80, chartH - 60);
    var topPad = method === "quick" ? 76 : method === "merge" ? 54 : 24;
    var botPad = 56;
    if (method !== "merge") {
      return { height: topPad + hMax + botPad, rows: [{ top: topPad, hMax: hMax }] };
    }
    var hm = Math.round(hMax * 0.55);
    var second = topPad + hm + botPad + 30;
    return {
      height: second + 24 + hm + botPad,
      rows: [{ top: topPad, hMax: hm }, { top: second + 24, hMax: hm, labelY: second + 12 }]
    };
  }

  function el(name, attrs, text) {
    var e = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // Draws the scene into the svg element. ctx = { M, width, chartH, maxValue }.
  function draw(svg, scene, ctx) {
    var M = ctx.M, method = ctx.method, W = ctx.width;
    var lay = layout(scene, method), dim = size(method, ctx.chartH);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("width", W);
    svg.setAttribute("height", dim.height);
    svg.setAttribute("viewBox", "0 0 " + W + " " + dim.height);
    var defs = el("defs");
    var pat = el("pattern", { id: "hos-hatch", width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    pat.appendChild(el("line", { x1: 0, y1: 0, x2: 0, y2: 6, "class": "hos-hatch-line" }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    var n = lay.n, slot = W / n, bw = Math.min(slot - 4, 64);
    function bx(i) { return i * slot + (slot - bw) / 2; }

    lay.rows.forEach(function (row, ri) {
      var d = dim.rows[ri];
      if (row.visible === false && ri > 0) {
        if (d.labelY) svg.appendChild(el("text", { x: 0, y: d.labelY, "class": "hos-rowlabel" }, M[row.rowLabel]));
        return;
      }
      if (row.rowLabel && ri > 0) svg.appendChild(el("text", { x: 0, y: d.labelY, "class": "hos-rowlabel" }, M[row.rowLabel]));
      if (row.rowLabel && ri === 0) svg.appendChild(el("text", { x: W, y: 10, "text-anchor": "end", "class": "hos-rowlabel" }, M[row.rowLabel]));
      var y0 = d.top + d.hMax; // bottom of the bars
      // guide line at the bottom of the bars
      svg.appendChild(el("line", { x1: 0, y1: y0, x2: W, y2: y0, "class": "hos-grid" }));
      row.bars.forEach(function (b) {
        var v = b.gap ? b.height : b.value;
        var x = bx(b.i), cx = x + bw / 2;
        if (v !== null) {
          var h = Math.round(d.hMax * Math.max(MIN_RATIO, v / ctx.maxValue));
          var cls = "hos-bar", attrs = { x: x, y: y0 - h, width: bw, height: h };
          if (b.gap) cls += " hos-gap";
          else if (b.fixed) cls += " hos-fixed";
          else if (b.pivot) cls += " hos-pivot";
          else if (b.moved) attrs.fill = "url(#hos-hatch)";
          else cls += " hos-plain";
          if (b.cmp) cls += " hos-cmp";
          attrs["class"] = cls;
          svg.appendChild(el("rect", attrs));
          if (!b.gap) svg.appendChild(el("text", { x: cx, y: y0 - h - 4, "class": "hos-num", "text-anchor": "middle" }, String(v)));
          if (b.pivot) {
            var cy = y0 - h - 22;
            svg.appendChild(el("polygon", { points: [cx, cy - 7, cx + 7, cy, cx, cy + 7, cx - 7, cy].join(" "), "class": "hos-mark" }));
            svg.appendChild(el("text", { x: cx, y: cy - 11, "class": "hos-tag", "text-anchor": "middle" }, M["b.pivot"]));
          }
        }
        // under the bars: position number, fixed band, triangle, word
        svg.appendChild(el("text", { x: cx, y: y0 + 15, "class": "hos-pos", "text-anchor": "middle" }, String(b.i + 1)));
        if (b.fixed) svg.appendChild(el("rect", { x: x, y: y0 + 20, width: bw, height: 4, "class": "hos-band" }));
        if (b.cmp) {
          svg.appendChild(el("polygon", { points: [cx, y0 + 27, cx + 6, y0 + 36, cx - 6, y0 + 36].join(" "), "class": "hos-mark" }));
        }
        if (b.label) svg.appendChild(el("text", { x: cx, y: y0 + 52, "class": "hos-tag", "text-anchor": "middle" }, M[b.label]));
      });
      var lineY = { range: 16, left: 36, right: 36 };
      if (method === "quick") lineY.range = 16;
      row.brackets.forEach(function (br) {
        var y = lineY[br.kind], x1 = bx(br.from), x2 = bx(br.to) + bw;
        svg.appendChild(el("path", { d: "M" + x1 + " " + (y + 6) + " V" + y + " H" + x2 + " V" + (y + 6), "class": "hos-bracket" }));
        svg.appendChild(el("text", { x: x1, y: y - 4, "class": "hos-tag" }, M[br.label]));
      });
    });
  }

  var api = { layout: layout, size: size, draw: draw, MIN_RATIO: MIN_RATIO };

  if (isNode) {
    module.exports = api;
  } else {
    root.HOS_CHART = api;
  }
})(this);
