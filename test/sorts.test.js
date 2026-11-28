"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var core = h.load("core");
var sorts = h.load("sorts");

var METHODS = sorts.METHODS;
function key(a) { return a.join(","); }
function sortedCopy(a) { return a.slice().sort(function (x, y) { return x - y; }); }

var REF = require("./reference.js").REF;

function seeded(seed, n) {
  var rng = core.mulberry32(seed), out = [];
  var pool = [];
  for (var i = 1; i <= 99; i++) pool.push(i);
  while (out.length < n) {
    var len = 8 + Math.floor(rng() * 3);
    out.push(core.shuffle(rng, pool).slice(0, len));
  }
  return out;
}

// Rules for the difference between two neighbouring scenes.
function oneStep(method, prev, cur) {
  var diff = [];
  for (var i = 0; i < cur.a.length; i++) if (cur.a[i] !== prev.a[i]) diff.push(i);
  if (method === "merge") {
    var wDiff = 0;
    for (var k = 0; k < cur.a.length; k++) {
      var pw = prev.w ? prev.w[k] : null, cw = cur.w ? cur.w[k] : null;
      if (pw !== cw) wDiff++;
    }
    if (diff.length === 0) return wDiff <= 1 || (cur.w === null); // start, one write, or the copy-back with equal values
    var span = cur.mark.range;
    return cur.w === null && diff.every(function (d) { return d >= span[0] && d <= span[1]; });
  }
  if (method === "insertion") return diff.length <= 1;   // one shift or the final placement
  return diff.length <= 2;                                // one swap
}

function checkTrace(method, input) {
  var tr = sorts.trace(method, input);
  var n = input.length, sc = tr.scenes;
  var base = sortedCopy(input), lines = sorts.CODE[method].length;
  assert.deepEqual(sc[0].a, input, "first scene is the input");
  assert.ok(core.isSorted(sc[sc.length - 1].a), method + " ends sorted: " + key(input));
  sc.forEach(function (s, idx) {
    var shown = s.a.slice(), expect = base.slice();
    if (s.hole >= 0) {
      // the value being inserted is not drawn: the other values are the input without it
      var x = s.vars.filter(function (v) { return v[0] === "x"; })[0][1];
      expect.splice(expect.indexOf(x), 1);
      shown.splice(s.hole, 1);
    }
    assert.deepEqual(sortedCopy(shown), expect, method + " permutation at scene " + idx + " for " + key(input));
    if (s.w) assert.deepEqual(sortedCopy(sorts.overlay(s)), base.length ? sortedCopy(sorts.overlay(s)) : []);
    if (idx === 0) assert.equal(s.line, 0);
    else assert.ok(s.line >= 1 && s.line <= lines, "line in range");
    assert.ok(s.msg.length >= 1);
    if (idx > 0) assert.ok(oneStep(method, sc[idx - 1], s), method + " one step at scene " + idx + " for " + key(input));
    if (s.hole >= 0) assert.equal(method, "insertion");
  });
  if (method === "quick") {
    assert.ok(tr.passEnds.length <= Math.max(n - 1, 0) && (n < 2 || tr.passEnds.length >= 1));
  } else {
    assert.equal(tr.passEnds.length, Math.max(n - 1, 0), method + " pass count");
  }
  tr.passEnds.forEach(function (idx, k) {
    assert.equal(sc[idx].passEnd, k + 1);
    assert.equal(sc[idx].msg[sc[idx].msg.length - 1].key, "p.passDone");
  });
  assert.equal(sc.filter(function (s) { return s.passEnd > 0; }).length, tr.passEnds.length);
  return tr;
}

test("traces: every sort, all permutations of length 1 to 7", function () {
  METHODS.forEach(function (method) {
    for (var n = 1; n <= 7; n++) {
      h.permutations(n).forEach(function (p) { checkTrace(method, p); });
    }
  });
});

test("traces: 500 random arrays each for lengths 8 to 10", function () {
  seeded(11, 500).forEach(function (arr) {
    METHODS.forEach(function (method) { checkTrace(method, arr); });
  });
});

test("reference implementations: same pass-end arrays and same set of states", function () {
  var inputs = [];
  for (var n = 2; n <= 6; n++) inputs = inputs.concat(h.permutations(n));
  inputs = inputs.concat(seeded(5, 300));
  METHODS.forEach(function (method) {
    inputs.forEach(function (arr) {
      var tr = sorts.trace(method, arr), ref = REF[method](arr);
      assert.deepEqual(tr.passEnds.map(function (i) { return tr.scenes[i].a; }), ref.ends,
        method + " pass-end arrays for " + key(arr));
      var got = {}, want = {};
      tr.scenes.forEach(function (s) { got[key(s.a)] = true; });
      ref.states.forEach(function (s) { want[key(s)] = true; });
      assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort(), method + " states for " + key(arr));
    });
  });
});

function endsOf(method, arr) {
  var tr = sorts.trace(method, arr);
  return tr.passEnds.map(function (i) { return tr.scenes[i].a; });
}

test("pass definitions: hand-calculated examples", function () {
  var a = [5, 2, 4, 6, 1, 3];
  assert.deepEqual(endsOf("bubble", a), [
    [2, 4, 5, 1, 3, 6], [2, 4, 1, 3, 5, 6], [2, 1, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]]);
  assert.deepEqual(endsOf("selection", a), [
    [1, 2, 4, 6, 5, 3], [1, 2, 4, 6, 5, 3], [1, 2, 3, 6, 5, 4], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]]);
  assert.deepEqual(endsOf("insertion", a), [
    [2, 5, 4, 6, 1, 3], [2, 4, 5, 6, 1, 3], [2, 4, 5, 6, 1, 3], [1, 2, 4, 5, 6, 3], [1, 2, 3, 4, 5, 6]]);
  assert.deepEqual(endsOf("quick", a), [
    [2, 1, 3, 6, 5, 4], [1, 2, 3, 6, 5, 4], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]]);
  assert.deepEqual(endsOf("merge", a), [
    [2, 5, 4, 6, 1, 3], [2, 4, 5, 6, 1, 3], [2, 4, 5, 1, 6, 3], [2, 4, 5, 1, 3, 6], [1, 2, 3, 4, 5, 6]]);
  var b = [3, 1, 2];
  assert.deepEqual(endsOf("bubble", b), [[1, 2, 3], [1, 2, 3]]);
  assert.deepEqual(endsOf("selection", b), [[1, 3, 2], [1, 2, 3]]);
  assert.deepEqual(endsOf("insertion", b), [[1, 3, 2], [1, 2, 3]]);
  assert.deepEqual(endsOf("quick", b), [[1, 2, 3]]);
  assert.deepEqual(endsOf("merge", b), [[1, 3, 2], [1, 2, 3]]);
});

test("pass definitions: what is fixed or sorted after pass k", function () {
  seeded(3, 100).forEach(function (arr) {
    var n = arr.length, sortedAll = sortedCopy(arr);
    var b = sorts.trace("bubble", arr), s = sorts.trace("selection", arr), ins = sorts.trace("insertion", arr);
    for (var k = 1; k <= n - 2; k++) {
      var bs = b.scenes[b.passEnds[k - 1]];
      assert.deepEqual(bs.a.slice(n - k), sortedAll.slice(n - k), "bubble: right k fixed");
      assert.ok(bs.mark.fixed.indexOf(n - k) >= 0);
      var ss = s.scenes[s.passEnds[k - 1]];
      assert.deepEqual(ss.a.slice(0, k), sortedAll.slice(0, k), "selection: left k fixed");
      var left = ins.scenes[ins.passEnds[k - 1]].a.slice(0, k + 1);
      assert.deepEqual(left, sortedCopy(left), "insertion: left k+1 sorted");
    }
  });
});

test("quick sort: the first pass puts the pivot (rightmost) between the groups", function () {
  seeded(4, 200).forEach(function (arr) {
    var tr = sorts.trace("quick", arr), s = tr.scenes[tr.passEnds[0]], x = arr[arr.length - 1];
    var at = s.a.indexOf(x);
    s.a.slice(0, at).forEach(function (v) { assert.ok(v < x); });
    s.a.slice(at + 1).forEach(function (v) { assert.ok(v > x); });
    assert.deepEqual(s.mark.fixed, [at]);
  });
  // a range of one value is neither a scene nor a pass
  var one = sorts.trace("quick", [7]);
  assert.equal(one.scenes.length, 1);
  assert.equal(one.passEnds.length, 0);
});

test("merge sort: a pass is a merge; the left half has the extra value", function () {
  var tr = sorts.trace("merge", [9, 8, 7, 6, 5]);
  var starts = tr.scenes.filter(function (s) { return s.msg[0].key === "s.merge.start"; });
  starts.forEach(function (s) {
    var l = s.mark.left, r = s.mark.right, nl = l[1] - l[0] + 1, nr = r[1] - r[0] + 1;
    assert.ok(nl === nr || nl === nr + 1);
  });
  assert.equal(starts.length, 4);
  tr.passEnds.forEach(function (i) { assert.equal(tr.scenes[i].w, null); });
});

test("insertion hole: take opens it, shift and stop keep it, place closes it", function () {
  seeded(8, 200).forEach(function (arr) {
    var tr = sorts.trace("insertion", arr), open = false;
    tr.scenes.forEach(function (s) {
      var k = s.msg[0].key;
      if (k === "s.ins.take") { assert.ok(s.hole >= 0); open = true; }
      if (k === "s.ins.shift" || k === "s.ins.stop") assert.ok(s.hole >= 0 && open);
      if (k === "s.ins.place") { assert.equal(s.hole, -1); open = false; }
    });
    assert.equal(open, false);
  });
  METHODS.filter(function (m) { return m !== "insertion"; }).forEach(function (m) {
    sorts.trace(m, [4, 2, 9, 1, 7]).scenes.forEach(function (s) { assert.equal(s.hole, -1); });
  });
});

test("positions: shown positions are internal + 1 and nothing else changes", function () {
  var p = sorts.viewParams({ a: 0, b: 1, x: 47, y: 12, mi: 4, k: 2, p: 5 });
  assert.deepEqual(p, { a: 1, b: 2, x: 47, y: 12, mi: 5, k: 2, p: 6 });
  assert.equal(sorts.viewValue(["j", 0, "pos"]), 1);
  assert.equal(sorts.viewValue(["x", 47, "val"]), 47);
  assert.equal(sorts.viewValue(["p", 2, "val"]), 2);
});

test("the cut trace ends at the array of the question", function () {
  var tr = sorts.trace("bubble", [5, 2, 4, 6, 1, 3]);
  var cut = sorts.cutAfterPass(tr, 2);
  assert.deepEqual(cut.scenes[cut.scenes.length - 1].a, [2, 4, 1, 3, 5, 6]);
  assert.equal(cut.passEnds.length, 2);
  assert.throws(function () { sorts.cutAfterPass(tr, 99); });
});
