"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var core = h.load("core");
var sorts = h.load("sorts");
var chart = h.load("chart");

function gaps(layout) {
  var out = [];
  layout.rows.forEach(function (row) { row.bars.forEach(function (b) { if (b.gap) out.push(b); }); });
  return out;
}

function inputs(count, seed) {
  var rng = core.mulberry32(seed), out = [], pool = [];
  for (var v = 1; v <= 99; v++) pool.push(v);
  for (var i = 0; i < count; i++) out.push(core.shuffle(rng, pool).slice(0, 5 + (i % 4)));
  return out;
}

test("gap: exactly one empty bar, at the recorded hole, while an insertion value is out", function () {
  inputs(200, 1).forEach(function (input) {
    var tr = sorts.trace("insertion", input);
    tr.scenes.forEach(function (s) {
      var g = gaps(chart.layout(s, "insertion"));
      if (s.hole >= 0) {
        assert.equal(g.length, 1, "one gap");
        assert.equal(g[0].i, s.hole, "at the hole");
        assert.equal(g[0].label, "b.gap");
        assert.equal(g[0].value, null, "no number in the gap");
      } else {
        assert.equal(g.length, 0, "no gap otherwise");
      }
    });
  });
});

test("gap: the other four sorts never show one", function () {
  inputs(100, 2).forEach(function (input) {
    ["bubble", "selection", "quick", "merge"].forEach(function (m) {
      sorts.trace(m, input).scenes.forEach(function (s) {
        assert.equal(gaps(chart.layout(s, m)).length, 0);
      });
    });
  });
});

test("gap: the figure follows the record (change the hole and the gap moves)", function () {
  var tr = sorts.trace("insertion", [5, 2, 4, 6, 1, 3]);
  var s = tr.scenes.filter(function (x) { return x.hole >= 0; })[2];
  var moved = JSON.parse(JSON.stringify(s));
  moved.hole = (s.hole + 1) % s.a.length;
  assert.equal(gaps(chart.layout(s, "insertion"))[0].i, s.hole);
  assert.equal(gaps(chart.layout(moved, "insertion"))[0].i, moved.hole);
  var closed = JSON.parse(JSON.stringify(s));
  closed.hole = -1;
  assert.equal(gaps(chart.layout(closed, "insertion")).length, 0);
});

test("states are shown by shape and word, not only by color", function () {
  var tr = sorts.trace("bubble", [5, 2, 4, 6]);
  var cmpScene = tr.scenes.filter(function (s) { return s.mark.cmp.length === 2; })[0];
  var lay = chart.layout(cmpScene, "bubble");
  var cmp = lay.rows[0].bars.filter(function (b) { return b.cmp; });
  assert.equal(cmp.length, 2);
  cmp.forEach(function (b) { assert.equal(b.label, "b.compare"); });
  var swapScene = tr.scenes.filter(function (s) { return s.mark.moved.length === 2; })[0];
  chart.layout(swapScene, "bubble").rows[0].bars.filter(function (b) { return b.moved; })
    .forEach(function (b) { assert.equal(b.label, "b.moved"); });
});

test("quick sort shows one pivot and a range; merge shows two rows and left/right brackets", function () {
  var q = sorts.trace("quick", [5, 2, 4, 6, 1, 3]);
  var s = q.scenes[1];
  var lay = chart.layout(s, "quick");
  assert.equal(lay.rows[0].bars.filter(function (b) { return b.pivot; }).length, 1);
  assert.equal(lay.rows[0].brackets[0].kind, "range");
  var m = sorts.trace("merge", [5, 2, 4, 6, 1, 3]);
  var start = m.scenes[1], lm = chart.layout(start, "merge");
  assert.equal(lm.rows.length, 2);
  assert.equal(lm.rows[1].visible, true);
  assert.deepEqual(lm.rows[0].brackets.map(function (b) { return b.kind; }), ["range", "left", "right"]);
  var done = m.scenes[m.passEnds[0]];
  assert.equal(chart.layout(done, "merge").rows[1].visible, false);
  assert.equal(chart.layout(m.scenes[0], "merge").rows[1].visible, false);
});

test("figure sizes grow with the chart height and fit two rows for merge", function () {
  ["bubble", "quick", "merge"].forEach(function (m) {
    assert.ok(chart.size(m, 300).height > chart.size(m, 200).height);
  });
  assert.equal(chart.size("merge", 200).rows.length, 2);
  assert.equal(chart.size("bubble", 200).rows.length, 1);
});
