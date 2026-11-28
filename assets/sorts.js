/*
 * Step records for the five sorts. No DOM.
 *
 * A trace is { method, input, scenes, passEnds }. Every scene keeps a full copy
 * of the array, so "step back" only moves an index. Positions inside a scene
 * are 0-based; they become 1-based only in viewParams() and viewValue()
 * (the single place where one is added).
 *
 * "pass" follows the definitions on the page (design document, section 4):
 *   bubble     one sweep, no early exit
 *   selection  find the minimum and swap (a pass even when nothing moves)
 *   insertion  insert the next value into the sorted left part
 *   quick      Lomuto scheme: pivot = rightmost, small values gathered on the left,
 *              pivot placed between the groups; ranges of one value or fewer are skipped
 *   merge      merging two ranges into one sorted range
 */
(function (root) {
  "use strict";

  var METHODS = ["bubble", "selection", "insertion", "quick", "merge"];
  // Methods whose "array after pass n" can be asked.
  var NTH_METHODS = ["bubble", "selection", "insertion"];

  // Pseudocode: [text, indent level]. Same in both languages; only the comments are translated.
  var CODE = {
    bubble: [
      ["for p = 1 .. n-1", 0],
      ["for j = 1 .. n-p", 1],
      ["if a[j] > a[j+1]", 2],
      ["swap a[j], a[j+1]", 3]
    ],
    selection: [
      ["for i = 1 .. n-1", 0],
      ["m = i", 1],
      ["for j = i+1 .. n", 1],
      ["if a[j] < a[m]", 2],
      ["m = j", 3],
      ["swap a[i], a[m]", 1]
    ],
    insertion: [
      ["for i = 2 .. n", 0],
      ["x = a[i];  j = i - 1", 1],
      ["while j >= 1 and a[j] > x", 1],
      ["a[j+1] = a[j]", 2],
      ["j = j - 1", 2],
      ["a[j+1] = x", 1]
    ],
    quick: [
      ["quick(l, r):", 0],
      ["if l >= r: return", 1],
      ["x = a[r];  s = l", 1],
      ["for j = l .. r-1", 1],
      ["if a[j] < x", 2],
      ["swap a[s], a[j];  s = s + 1", 3],
      ["swap a[s], a[r]", 1],
      ["quick(l, s-1);  quick(s+1, r)", 1]
    ],
    merge: [
      ["msort(l, r):", 0],
      ["if l >= r: return", 1],
      ["m = floor((l + r) / 2)", 1],
      ["msort(l, m);  msort(m+1, r)", 1],
      ["i = l;  j = m+1;  k = l", 1],
      ["while i <= m and j <= r", 1],
      ["if a[i] <= a[j]: w[k] = a[i];  i = i + 1", 2],
      ["else: w[k] = a[j];  j = j + 1", 2],
      ["k = k + 1", 2],
      ["copy the rest into w", 1],
      ["a[l..r] = w[l..r]", 1]
    ]
  };

  // Names of message parameters that are positions (shown 1-based).
  var POS_PARAMS = ["a", "b", "i", "j", "mi", "s", "l", "r", "e", "m2", "p"];

  function range(from, to) {
    var out = [];
    for (var i = from; i <= to; i++) out.push(i);
    return out;
  }

  function scene(a, o) {
    o = o || {};
    return {
      a: a.slice(),
      w: o.w ? o.w.slice() : null,
      hole: o.hole === undefined ? -1 : o.hole,
      line: o.line || 0,
      vars: o.vars || [],
      mark: {
        cmp: o.cmp || [],
        moved: o.moved || [],
        fixed: o.fixed || [],
        pivot: o.pivot === undefined ? -1 : o.pivot,
        range: o.range || null,
        left: o.left || null,
        right: o.right || null
      },
      msg: o.msg || [],
      pass: o.pass || 0,
      passEnd: 0
    };
  }

  function Recorder(method, input) {
    this.method = method;
    this.input = input.slice();
    this.scenes = [scene(input, { msg: [{ key: "p.start", p: {} }] })];
    this.passEnds = [];
  }
  Recorder.prototype.add = function (s) {
    this.scenes.push(s);
    return s;
  };
  // The scene closes the next pass: it gets the pass number and the "pass done" sentence.
  Recorder.prototype.end = function (s) {
    var k = this.passEnds.length + 1;
    s.passEnd = k;
    s.pass = k;
    s.msg.push({ key: "p.passDone", p: { k: k } });
    this.passEnds.push(this.scenes.length);
    this.scenes.push(s);
    return s;
  };
  Recorder.prototype.result = function () {
    return { method: this.method, input: this.input, scenes: this.scenes, passEnds: this.passEnds };
  };
  // At the end of a full run everything is in place.
  function fixAll(t) {
    var last = t.scenes[t.scenes.length - 1];
    last.mark.fixed = range(0, last.a.length - 1);
  }

  function bubble(input) {
    var a = input.slice(), n = a.length, t = new Recorder("bubble", input);
    for (var p = 0; p < n - 1; p++) {
      for (var j = 0; j < n - 1 - p; j++) {
        var x = a[j], y = a[j + 1], swap = x > y, last = j === n - 2 - p;
        if (swap) { a[j] = y; a[j + 1] = x; }
        var fixed = range(n - p, n - 1);
        var msg = [{ key: swap ? "s.cmp.swap" : "s.cmp.keep", p: { a: j, b: j + 1, x: x, y: y } }];
        if (last) {
          fixed.push(n - 1 - p);
          msg.push({ key: "s.bubble.fixed", p: { x: a[n - 1 - p] } });
        }
        var s = scene(a, {
          line: swap ? 4 : 3,
          vars: [["p", p + 1, "val"], ["j", j, "pos"]],
          cmp: swap ? [] : [j, j + 1],
          moved: swap ? [j, j + 1] : [],
          fixed: fixed, msg: msg, pass: p + 1
        });
        if (last) t.end(s); else t.add(s);
      }
    }
    if (n > 1) fixAll(t);
    return t.result();
  }

  function selection(input) {
    var a = input.slice(), n = a.length, t = new Recorder("selection", input);
    for (var i = 0; i < n - 1; i++) {
      var m = i, before = range(0, i - 1);
      for (var j = i + 1; j < n; j++) {
        var x = a[j], mv = a[m], mOld = m, better = x < mv;
        if (better) m = j;
        t.add(scene(a, {
          line: better ? 5 : 4,
          vars: [["i", i, "pos"], ["m", m, "pos"], ["j", j, "pos"]],
          cmp: [j, mOld], fixed: before, pass: i + 1,
          msg: [{ key: better ? "s.sel.better" : "s.sel.keep", p: { j: j, x: x, m: mv, mi: mOld } }]
        }));
      }
      var minVal = a[m], other = a[i], moved = m !== i;
      if (moved) { a[m] = other; a[i] = minVal; }
      var fixed = range(0, i);
      if (i === n - 2) fixed.push(n - 1);
      t.end(scene(a, {
        line: 6, vars: [["i", i, "pos"], ["m", m, "pos"]],
        moved: moved ? [i, m] : [], fixed: fixed, pass: i + 1,
        msg: [moved ? { key: "s.sel.swap", p: { m: minVal, mi: m, i: i, y: other } }
                    : { key: "s.sel.same", p: { m: minVal, i: i } }]
      }));
    }
    if (n > 1) fixAll(t);
    return t.result();
  }

  function insertion(input) {
    var a = input.slice(), n = a.length, t = new Recorder("insertion", input);
    for (var i = 1; i < n; i++) {
      var x = a[i], hole = i, j = i - 1;
      function vars() { return [["i", i, "pos"], ["j", j, "pos"], ["x", x, "val"]]; }
      t.add(scene(a, {
        line: 2, hole: hole, vars: vars(), pass: i,
        msg: [{ key: "s.ins.take", p: { i: i, x: x } }]
      }));
      while (j >= 0 && a[j] > x) {
        var y = a[j];
        a[j + 1] = y;
        hole = j;
        t.add(scene(a, {
          line: 4, hole: hole, vars: vars(), moved: [j + 1], pass: i,
          msg: [{ key: "s.ins.shift", p: { j: j, y: y, x: x } }]
        }));
        j--;
      }
      if (j >= 0) {
        t.add(scene(a, {
          line: 3, hole: hole, vars: vars(), cmp: [j], pass: i,
          msg: [{ key: "s.ins.stop", p: { j: j, y: a[j], x: x } }]
        }));
      }
      a[hole] = x;
      t.end(scene(a, {
        line: 6, hole: -1, vars: vars(), moved: [hole], pass: i,
        msg: [{ key: "s.ins.place", p: { x: x, p: hole } }]
      }));
    }
    if (n > 1) fixAll(t);
    return t.result();
  }

  function quick(input) {
    var a = input.slice(), n = a.length, t = new Recorder("quick", input);
    var fixed = [];
    function rec(l, r) {
      if (l >= r) return;
      var x = a[r], s = l, pass = t.passEnds.length + 1;
      function vars(j) {
        var v = [["l", l, "pos"], ["r", r, "pos"], ["s", s, "pos"]];
        if (j !== undefined) v.push(["j", j, "pos"]);
        v.push(["x", x, "val"]);
        return v;
      }
      t.add(scene(a, {
        line: 3, vars: vars(), pivot: r, range: [l, r], fixed: fixed.slice(), pass: pass,
        msg: [{ key: "s.quick.pivot", p: { l: l, r: r, x: x } }]
      }));
      for (var j = l; j < r; j++) {
        var y = a[j];
        if (y < x) {
          var sOld = s, tmp = a[s];
          a[s] = a[j]; a[j] = tmp;
          s++;
          t.add(scene(a, {
            line: 6, vars: vars(j), pivot: r, range: [l, r], fixed: fixed.slice(), pass: pass,
            moved: sOld === j ? [j] : [sOld, j],
            msg: [{ key: "s.quick.small", p: { j: j, y: y, x: x, s: sOld } }]
          }));
        } else {
          t.add(scene(a, {
            line: 5, vars: vars(j), pivot: r, range: [l, r], fixed: fixed.slice(), pass: pass,
            cmp: [j],
            msg: [{ key: "s.quick.large", p: { j: j, y: y, x: x } }]
          }));
        }
      }
      var tmp2 = a[s];
      a[s] = a[r]; a[r] = tmp2;
      fixed.push(s);
      t.end(scene(a, {
        line: 7, vars: vars(), range: [l, r], fixed: fixed.slice(), moved: s === r ? [s] : [s, r],
        msg: [{ key: "s.quick.place", p: { x: x, s: s } }]
      }));
      rec(l, s - 1);
      rec(s + 1, r);
    }
    rec(0, n - 1);
    if (t.scenes.length > 1) fixAll(t);
    return t.result();
  }

  function merge(input) {
    var a = input.slice(), n = a.length, t = new Recorder("merge", input);
    var w = [];
    for (var q = 0; q < n; q++) w.push(null);
    function rec(l, r) {
      if (l >= r) return;
      var m = Math.floor((l + r) / 2);
      rec(l, m);
      rec(m + 1, r);
      var pass = t.passEnds.length + 1, i = l, j = m + 1, k = l;
      function vars() {
        return [["l", l, "pos"], ["r", r, "pos"], ["m", m, "pos"], ["i", i, "pos"], ["j", j, "pos"], ["k", k, "pos"]];
      }
      function base(o) {
        o.range = [l, r]; o.left = [l, m]; o.right = [m + 1, r]; o.w = w; o.pass = pass; o.vars = vars();
        return scene(a, o);
      }
      t.add(base({ line: 5, msg: [{ key: "s.merge.start", p: { l: l, r: r, e: m, m2: m + 1 } }] }));
      while (i <= m && j <= r) {
        var x = a[i], y = a[j], z, line;
        if (x <= y) { z = x; w[k] = x; i++; line = 7; } else { z = y; w[k] = y; j++; line = 8; }
        k++;
        t.add(base({ line: line, moved: [k - 1], msg: [{ key: "s.merge.write", p: { x: x, y: y, z: z } }] }));
      }
      while (i <= m || j <= r) {
        var rest = i <= m ? a[i] : a[j];
        if (i <= m) i++; else j++;
        w[k] = rest;
        k++;
        t.add(base({ line: 10, moved: [k - 1], msg: [{ key: "s.merge.rest", p: { z: rest } }] }));
      }
      for (var u = l; u <= r; u++) { a[u] = w[u]; w[u] = null; }
      var done = scene(a, {
        line: 11, vars: vars(), range: [l, r], moved: range(l, r),
        msg: [{ key: "s.merge.done", p: { l: l, r: r } }]
      });
      t.end(done);
    }
    rec(0, n - 1);
    if (t.scenes.length > 1) fixAll(t);
    return t.result();
  }

  var BUILD = { bubble: bubble, selection: selection, insertion: insertion, quick: quick, merge: merge };

  function trace(method, input) {
    if (!BUILD[method]) throw new Error("unknown method " + method);
    return BUILD[method](input);
  }

  // The same trace cut after pass k (used for playback: it ends at the array in the question).
  function cutAfterPass(tr, k) {
    var end = tr.passEnds[k - 1];
    if (end === undefined) throw new Error("no pass " + k);
    return { method: tr.method, input: tr.input, scenes: tr.scenes.slice(0, end + 1), passEnds: tr.passEnds.slice(0, k) };
  }

  // The array as drawn in one row: the output row laid over the source row (merge only).
  function overlay(s) {
    if (!s.w) return s.a.slice();
    return s.a.map(function (v, i) { return s.w[i] === null ? v : s.w[i]; });
  }

  // Message parameters for display: positions get +1 here and nowhere else.
  function viewParams(p) {
    var out = {};
    Object.keys(p || {}).forEach(function (k) {
      out[k] = POS_PARAMS.indexOf(k) >= 0 ? p[k] + 1 : p[k];
    });
    return out;
  }
  function viewValue(v) {
    return v[2] === "pos" ? v[1] + 1 : v[1];
  }

  var api = {
    METHODS: METHODS,
    NTH_METHODS: NTH_METHODS,
    CODE: CODE,
    POS_PARAMS: POS_PARAMS,
    trace: trace,
    cutAfterPass: cutAfterPass,
    overlay: overlay,
    viewParams: viewParams,
    viewValue: viewValue
  };

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.HOS_SORTS = api;
  }
})(this);
