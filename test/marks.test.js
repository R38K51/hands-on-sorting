"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var core = h.load("core");
var sorts = h.load("sorts");
var quiz = h.load("quiz");
var marks = h.load("marks");

var packs = h.packs();

// Fixed seeds, so the same questions are checked on every run.
function make(mode, count, seed) {
  var rng = core.mulberry32(seed), out = [];
  for (var i = 0; i < count; i++) {
    var q = quiz.makeQuestion(rng, { mode: mode, prev: null, first: false });
    assert.ok(q, "a question is made");
    out.push(q);
  }
  return out;
}

function sortedCopy(a) { return a.slice().sort(function (x, y) { return x - y; }); }
function slice(a, from, to) { return a.slice(from, to + 1); }

// The row the sign is laid over: the shown array (guess) or the right option (nth).
function signRow(q) { return q.mode === "guess" ? q.shown : q.options[q.answer].arr; }

var guess = make("guess", 400, 20261128);
var nth = make("nth", 300, 20261129);
var all = guess.concat(nth);

test("every method is covered by the fixed seeds", function () {
  sorts.METHODS.forEach(function (m) {
    assert.ok(guess.some(function (q) { return q.method === m; }), "guess " + m);
  });
  sorts.NTH_METHODS.forEach(function (m) {
    assert.ok(nth.some(function (q) { return q.method === m; }), "nth " + m);
  });
});

test("the sign is made from the record's last scene and matches the row it is laid over", function () {
  all.forEach(function (q) {
    var d = marks.build(q), row = signRow(q);
    assert.deepEqual(d.array, row, "sign array equals the shown row");
    assert.equal(d.n, row.length);
    assert.ok(d.segs.length >= 1);
    d.segs.forEach(function (sg) {
      assert.ok(sg.from >= 0 && sg.to <= row.length - 1 && sg.from <= sg.to, "segment inside the row");
      assert.equal(sg.align, sg.to === row.length - 1 ? "end" : "start");
    });
  });
});

test("bubble: the k marked cells are the k largest values, in order, at the right end", function () {
  var seen = 0;
  all.filter(function (q) { return q.method === "bubble"; }).forEach(function (q) {
    var d = marks.build(q), row = signRow(q), k = q.pass;
    assert.equal(d.segs.length, 1);
    assert.equal(d.segs[0].to, row.length - 1);
    assert.equal(d.segs[0].to - d.segs[0].from + 1, k);
    assert.equal(d.tint.length, k);
    assert.deepEqual(slice(row, d.segs[0].from, d.segs[0].to), sortedCopy(row).slice(row.length - k));
    seen++;
  });
  assert.ok(seen > 20);
});

test("selection: the k marked cells are the k smallest values, in order, at the left end", function () {
  var seen = 0;
  all.filter(function (q) { return q.method === "selection"; }).forEach(function (q) {
    var d = marks.build(q), row = signRow(q), k = q.pass;
    assert.equal(d.segs[0].from, 0);
    assert.equal(d.segs[0].to - d.segs[0].from + 1, k);
    assert.deepEqual(slice(row, 0, k - 1), sortedCopy(row).slice(0, k));
    seen++;
  });
  assert.ok(seen > 20);
});

test("insertion: the left k+1 cells are ascending and the right cells equal the starting array", function () {
  var seen = 0;
  all.filter(function (q) { return q.method === "insertion"; }).forEach(function (q) {
    var d = marks.build(q), row = signRow(q), k = q.pass;
    assert.equal(d.segs.length, 2);
    assert.equal(d.segs[0].style, "solid");
    assert.equal(d.segs[1].style, "dotted");
    assert.equal(d.segs[0].from, 0);
    assert.equal(d.segs[0].to, k);
    assert.equal(d.segs[1].from, k + 1);
    assert.equal(d.segs[1].to, row.length - 1);
    assert.ok(core.isSorted(slice(row, 0, k)));
    assert.deepEqual(slice(row, k + 1, row.length - 1), slice(q.input, k + 1, q.input.length - 1));
    assert.deepEqual(sortedCopy(slice(row, 0, k)), sortedCopy(slice(q.input, 0, k)), "same values as the start of the input");
    seen++;
  });
  assert.ok(seen > 20);
});

test("quick: the range is the pass's range; left of the pivot is smaller, right is larger", function () {
  var seen = 0;
  guess.filter(function (q) { return q.method === "quick"; }).forEach(function (q) {
    var d = marks.build(q), row = signRow(q), sg = d.segs[0], p = d.pivot;
    assert.equal(d.segs.length, 1);
    assert.ok(p >= sg.from && p <= sg.to, "the pivot is inside the range");
    slice(row, sg.from, p - 1).forEach(function (v) { assert.ok(v < row[p]); });
    slice(row, p + 1, sg.to).forEach(function (v) { assert.ok(v > row[p]); });
    assert.equal(row[p], sortedCopy(slice(row, sg.from, sg.to))[p - sg.from]);
    assert.deepEqual(d.tint, []);
    seen++;
  });
  assert.ok(seen > 20);
});

test("merge: the merged range is ascending", function () {
  var seen = 0;
  guess.filter(function (q) { return q.method === "merge"; }).forEach(function (q) {
    var d = marks.build(q), row = signRow(q), sg = d.segs[0];
    assert.equal(d.segs.length, 1);
    assert.ok(sg.to > sg.from, "a merged range has at least two cells");
    assert.ok(core.isSorted(slice(row, sg.from, sg.to)));
    assert.equal(d.pivot, -1);
    seen++;
  });
  assert.ok(seen > 20);
});

test("the sign follows the record: changing the record changes the sign", function () {
  function lastScene(q) { return q.trace.scenes[q.trace.scenes.length - 1]; }
  function copyOf(q) {
    var c = Object.assign({}, q), last = lastScene(q);
    c.trace = { method: q.trace.method, input: q.trace.input, passEnds: q.trace.passEnds, scenes: q.trace.scenes.slice() };
    c.trace.scenes[c.trace.scenes.length - 1] = Object.assign({}, last, {
      mark: Object.assign({}, last.mark, { fixed: last.mark.fixed.slice(), range: last.mark.range && last.mark.range.slice() })
    });
    return c;
  }
  function first(m) { return guess.filter(function (x) { return x.method === m; })[0]; }

  var q = first("bubble"), c = copyOf(q);
  lastScene(c).mark.fixed.pop();
  assert.notDeepEqual(marks.build(c).segs, marks.build(q).segs);

  q = first("quick"); c = copyOf(q);
  lastScene(c).mark.fixed.push(0);
  assert.notEqual(marks.build(c).pivot, marks.build(q).pivot);

  q = first("merge"); c = copyOf(q);
  lastScene(c).mark.range = [0, 0];
  assert.notDeepEqual(marks.build(c).segs, marks.build(q).segs);

  q = first("insertion"); c = copyOf(q);
  lastScene(c).pass += 1;
  assert.notDeepEqual(marks.build(c).segs, marks.build(q).segs);
});

test("sign sentences and labels have nothing left over, in both languages; positions are 1-based", function () {
  [packs.en.messages, packs.ja.messages].forEach(function (M) {
    all.forEach(function (q) {
      var d = marks.build(q), t = marks.ariaText(d, M);
      assert.ok(t.length > 0);
      assert.ok(!/[{}]/.test(t) && t.indexOf("undefined") < 0 && t.indexOf("NaN") < 0, t);
      d.segs.forEach(function (sg) {
        var l = marks.labelText(sg, M);
        assert.ok(l.length > 0 && !/[{}]/.test(l) && l.indexOf("undefined") < 0, l);
      });
    });
  });
  var q = guess.filter(function (x) { return x.method === "quick"; })[0], d = marks.build(q);
  assert.ok(marks.ariaText(d, packs.ja.messages).indexOf("基準は位置" + (d.pivot + 1)) > 0);
  assert.ok(marks.ariaText(d, packs.en.messages).indexOf("pivot is at position " + (d.pivot + 1)) > 0);
});

test("the reason for a wrong 'after pass n' answer points at the option's own method and pass", function () {
  var withStart = 0, withPass = 0;
  [packs.en.messages, packs.ja.messages].forEach(function (M) {
    nth.forEach(function (q) {
      q.options.forEach(function (opt, i) {
        var text = marks.why(q, i, M);
        if (i === q.answer) { assert.equal(text, null); return; }
        assert.ok(text && !/[{}]/.test(text) && text.indexOf("undefined") < 0, text);
        // the option really is that array: rerun the sort named in the reason
        var tr = sorts.trace(opt.src.method, q.input);
        var arr = opt.src.pass === 0 ? q.input : tr.scenes[tr.passEnds[opt.src.pass - 1]].a;
        assert.deepEqual(opt.arr, arr, "option array equals the array after the named pass");
        if (opt.src.pass === 0) {
          assert.equal(text, M["r.why.start"].replace("{letter}", M["q.letters"][i]));
          withStart++;
        } else {
          assert.ok(text.indexOf(M["m." + opt.src.method]) >= 0, "method name in the reason");
          assert.ok(text.indexOf(String(opt.src.pass)) >= 0, "pass number in the reason");
          withPass++;
        }
      });
    });
  });
  assert.ok(withStart > 0 && withPass > 0, "both kinds of reason are met by the fixed seeds");
});

test("wrong 'after pass n' answers name the chosen letter and quote the right method's pass definition", function () {
  [packs.en.messages, packs.ja.messages].forEach(function (M) {
    nth.forEach(function (q) {
      q.options.forEach(function (opt, i) {
        var why = marks.why(q, i, M), def = marks.defLine(q, i, M);
        if (i === q.answer) { assert.equal(def, null); return; }
        assert.ok(why.indexOf(M["q.letters"][i]) >= 0, "chosen letter in the reason");
        assert.ok(def.indexOf(M["d.def." + q.method]) >= 0 && def.indexOf(M["m." + q.method]) >= 0);
        assert.ok(!/[{}]/.test(def) && !/[{}]/.test(why));
      });
    });
  });
  // an option with no origin gets the "none" sentence
  var q0 = nth[0], fake = { mode: "nth", answer: q0.answer, options: q0.options.map(function (o) { return { arr: o.arr }; }) };
  var wrongIdx = q0.answer === 0 ? 1 : 0;
  [packs.en.messages, packs.ja.messages].forEach(function (M) {
    var t = marks.why(fake, wrongIdx, M);
    assert.ok(t.indexOf(M["q.letters"][wrongIdx]) >= 0 && !/[{}]/.test(t));
  });
  assert.equal(marks.defLine(guess[0], 0, packs.en.messages), null);
});

test("no reason line for guess questions", function () {
  assert.equal(marks.why(guess[0], 0, packs.ja.messages), null);
});
