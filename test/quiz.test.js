"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var core = h.load("core");
var sorts = h.load("sorts");
var quiz = h.load("quiz");
var REF = require("./reference.js").REF;

function key(a) { return a.join(","); }

// Every array the other sorts ever show for this input (reference implementations; merge laid-over rows included).
function refSet(method, input) {
  var set = {};
  REF[method](input).states.forEach(function (s) { set[key(s)] = true; });
  // merge: the output row laid over the source row is a shown state too
  if (method === "merge") sorts.trace(method, input).scenes.forEach(function (s) { set[key(sorts.overlay(s))] = true; });
  return set;
}

function run(mode, seeds, fn) {
  var prev = null;
  for (var seed = 1; seed <= seeds; seed++) {
    var rng = core.mulberry32(seed * 7919);
    var q = quiz.makeQuestion(rng, { mode: mode, prev: prev, first: false });
    assert.ok(q, "question made for seed " + seed);
    fn(q, prev, seed);
    prev = q.input;
  }
}

test("guess: the shown array is a real pass-end of the answer and appears in no other sort", function () {
  run("guess", 1000, function (q) {
    assert.ok(q.input.length >= 6 && q.input.length <= 8);
    assert.equal(new Set(q.input).size, q.input.length, "values differ");
    q.input.forEach(function (v) { assert.ok(v >= 1 && v <= 99); });
    var ref = REF[q.method](q.input);
    assert.ok(ref.ends.some(function (e) { return key(e) === key(q.shown); }), "shown is a pass-end of the answer");
    assert.notEqual(key(q.shown), key(q.input));
    assert.ok(!core.isSorted(q.shown));
    sorts.METHODS.filter(function (m) { return m !== q.method; }).forEach(function (m) {
      var set = refSet(m, q.input);
      assert.ok(!set[key(q.shown)], "shown array appears in " + m + " for " + key(q.input));
    });
    assert.deepEqual(q.trace.scenes[q.trace.scenes.length - 1].a, q.shown, "playback ends at the shown array");
    assert.equal(q.trace.passEnds.length, q.pass);
    assert.deepEqual(q.options, ["bubble", "selection", "insertion", "quick", "merge"]);
  });
});

test("guess: the same sequence is never asked twice in a row, and the first question has length 6", function () {
  run("guess", 300, function (q, prev) { if (prev) assert.notEqual(key(q.input), key(prev)); });
  for (var seed = 1; seed <= 200; seed++) {
    var q = quiz.makeQuestion(core.mulberry32(seed), { mode: "guess", prev: null, first: true });
    assert.equal(q.mode, "guess");
    assert.equal(q.input.length, 6);
  }
  // a previous sequence equal to the only possible draw is refused
  var rngA = core.mulberry32(5), a = quiz.makeQuestion(rngA, { mode: "guess", prev: null, first: true });
  var again = quiz.makeQuestion(core.mulberry32(5), { mode: "guess", prev: a.input, first: true });
  assert.ok(again === null || key(again.input) !== key(a.input));
});

test("guess: all five sorts come up as the answer", function () {
  var seen = {};
  run("guess", 300, function (q) { seen[q.method] = true; });
  assert.equal(Object.keys(seen).length, 5);
});

test("nth: four different real states, one correct, only bubble, selection and insertion", function () {
  var positions = [0, 0, 0, 0];
  run("nth", 1000, function (q) {
    assert.ok(["bubble", "selection", "insertion"].indexOf(q.method) >= 0);
    assert.ok(q.input.length >= 6 && q.input.length <= 7);
    assert.ok(q.pass >= 1 && q.pass <= q.input.length - 2);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options.map(function (o) { return key(o.arr); })).size, 4, "options all differ");
    var ref = REF[q.method](q.input);
    var right = q.options[q.answer];
    assert.equal(key(right.arr), key(ref.ends[q.pass - 1]), "answer is the array after pass n");
    assert.equal(q.options.filter(function (o) { return key(o.arr) === key(ref.ends[q.pass - 1]); }).length, 1, "one correct");
    q.options.forEach(function (o, i) {
      if (i === q.answer) return;
      // a wrong option is a real state: pass n-1, n+1 of the same sort, or pass n of another one
      var ok = ["bubble", "selection", "insertion"].some(function (m) {
        var e = REF[m](q.input).ends, list = [q.input].concat(e);
        return list.some(function (arr, k) { return key(arr) === key(o.arr) && k === o.src.pass && m === o.src.method; });
      });
      assert.ok(ok, "wrong option comes from a real state");
    });
    assert.ok(!core.isSorted(right.arr));
    assert.notEqual(key(right.arr), key(q.input));
    positions[q.answer]++;
  });
  positions.forEach(function (c) { assert.ok(c > 150, "the correct position is spread out: " + positions); });
});

test("same seed gives the same question", function () {
  ["guess", "nth"].forEach(function (mode) {
    var a = quiz.makeQuestion(core.mulberry32(42), { mode: mode }), b = quiz.makeQuestion(core.mulberry32(42), { mode: mode });
    assert.deepEqual(a.input, b.input);
    assert.equal(a.method, b.method);
    assert.equal(a.pass, b.pass);
  });
});

test("limit: a rigged generator ends with null after 200 tries and never loops", function () {
  // always the same numbers: after the first one every later draw equals prev
  var first = quiz.makeQuestion(function () { return 0.5; }, { mode: "guess", prev: null });
  var rigged = quiz.makeQuestion(function () { return 0.5; }, { mode: "guess", prev: first ? first.input : null });
  assert.equal(rigged, null);
  var riggedNth = quiz.makeQuestion(function () { return 0.5; }, { mode: "nth", prev: (quiz.makeQuestion(function () { return 0.5; }, { mode: "nth" }) || {}).input });
  assert.equal(riggedNth, null);
  assert.equal(quiz.MAX_TRIES, 200);
});

test("limit: the most tries per sort stay under half of the cap", function () {
  var worst = { overall: 0 };
  sorts.METHODS.forEach(function (m) { worst[m] = 0; });
  var rng = core.mulberry32(2026);
  for (var i = 0; i < 3000; i++) {
    var q = quiz.makeQuestion(rng, { mode: "guess", prev: null, first: i % 10 === 0 });
    assert.ok(q);
    worst[q.method] = Math.max(worst[q.method], q.tries);
    worst.overall = Math.max(worst.overall, q.tries);
  }
  for (var j = 0; j < 3000; j++) {
    var n = quiz.makeQuestion(rng, { mode: "nth", prev: null });
    assert.ok(n);
    worst.nth = Math.max(worst.nth || 0, n.tries);
  }
  console.log("max tries:", JSON.stringify(worst));
  Object.keys(worst).forEach(function (k) { assert.ok(worst[k] <= quiz.MAX_TRIES / 2, k + " " + worst[k]); });
});

// Each sign (hint.<method>) must hold on the shown array, for the correct method, in every question of the fixed seeds.
function ascending(a, from, to) {
  for (var i = from + 1; i <= to; i++) if (a[i - 1] > a[i]) return false;
  return true;
}
function signHolds(q) {
  var a = q.shown, k = q.pass, n = a.length;
  var sortedAll = a.slice().sort(function (x, y) { return x - y; });
  var scene = q.trace.scenes[q.trace.scenes.length - 1];
  switch (q.method) {
    case "bubble":
      return a.slice(n - k).join() === sortedAll.slice(n - k).join();
    case "selection":
      return a.slice(0, k).join() === sortedAll.slice(0, k).join();
    case "insertion":
      return ascending(a, 0, k);
    case "quick": {
      var l = scene.mark.range[0], r = scene.mark.range[1], s = scene.mark.moved[0], p = a[s], i;
      for (i = l; i < s; i++) if (a[i] >= p) return false;
      for (i = s + 1; i <= r; i++) if (a[i] <= p) return false;
      return true;
    }
    case "merge":
      return ascending(sorts.overlay(scene), scene.mark.range[0], scene.mark.range[1]);
  }
  return false;
}

test("guess: the sign of the correct method holds on the shown array (fixed seeds)", function () {
  var seen = {};
  run("guess", 1000, function (q) {
    seen[q.method] = true;
    assert.ok(signHolds(q), q.method + " sign fails for " + key(q.input) + " pass " + q.pass);
  });
  assert.equal(Object.keys(seen).length, 5, "all five methods covered");
});

test("every method has a sign in both languages", function () {
  var p = h.packs();
  sorts.METHODS.forEach(function (m) {
    assert.ok(p.ja.messages["hint." + m] && p.en.messages["hint." + m], m);
  });
});
