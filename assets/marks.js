/*
 * The "sign of the right method" laid over the question's array after checking,
 * and the one-line reason for a wrong answer in the "after pass n" questions.
 * No DOM. Everything is read from the step record of the question (the scene
 * that closes the question's pass), never calculated again for display.
 * Positions are 0-based here; the sentences add one (core of the page: viewParams).
 */
(function (root) {
  "use strict";

  var isNode = typeof module === "object" && module.exports;
  var core = isNode ? require("./core.js") : root.HOS_CORE;

  // A segment: from..to (inclusive), solid or dotted, label { key, params }, align "start" | "end".
  // tint: positions drawn with the light ink ground. pivot: position of the pivot or -1.
  function build(q) {
    var tr = q.trace, s = tr.scenes[tr.scenes.length - 1], n = s.a.length, k = q.pass;
    var segs = [], tint = [], pivot = -1, aria = null;
    function seg(from, to, style, label) {
      segs.push({ from: from, to: to, style: style, label: label, align: to === n - 1 ? "end" : "start" });
    }
    function disp(i) { return i + 1; }

    if (q.method === "bubble" || q.method === "selection") {
      var f = s.mark.fixed.slice().sort(function (a, b) { return a - b; });
      if (f.length) {
        seg(f[0], f[f.length - 1], "solid", { key: "mk.fixedN", params: { k: f.length } });
        tint = f;
        aria = { key: "mk.a.fixed", params: { method: q.method, from: disp(f[0]), to: disp(f[f.length - 1]) } };
      }
    } else if (q.method === "insertion") {
      var left = s.pass + 1;
      seg(0, left - 1, "solid", { key: "mk.sorted", params: { n: left } });
      for (var i = 0; i < left; i++) tint.push(i);
      if (left < n) {
        seg(left, n - 1, "dotted", { key: "mk.keep", params: {} });
        aria = { key: "mk.a.insertion", params: { from: 1, to: left, from2: left + 1, to2: n } };
      } else {
        aria = { key: "mk.a.fixed", params: { method: "insertion", from: 1, to: n } };
      }
    } else if (q.method === "quick") {
      var rg = s.mark.range, fx = s.mark.fixed;
      pivot = fx.length ? fx[fx.length - 1] : -1;
      seg(rg[0], rg[1], "solid", { key: "b.range", params: {} });
      aria = { key: "mk.a.quick", params: { l: disp(rg[0]), r: disp(rg[1]), s: disp(pivot) } };
    } else if (q.method === "merge") {
      var mr = s.mark.range;
      seg(mr[0], mr[1], "solid", { key: "mk.merged", params: {} });
      aria = { key: "mk.a.merge", params: { l: disp(mr[0]), r: disp(mr[1]) } };
    }
    return { method: q.method, pass: k, n: n, array: s.a.slice(), segs: segs, tint: tint, pivot: pivot, aria: aria };
  }

  // Sentence for the sign's aria-label (no left-over braces).
  function ariaText(desc, M) {
    if (!desc.aria) return "";
    var p = {};
    Object.keys(desc.aria.params).forEach(function (key) { p[key] = desc.aria.params[key]; });
    if (p.method) p.method = M["m." + p.method];
    return core.fmt(M[desc.aria.key], p);
  }

  function labelText(seg, M) {
    return core.fmt(M[seg.label.key], seg.label.params);
  }

  // The reason line for a wrong option of an "after pass n" question (null for the right one).
  // The option's origin (src) is recorded when the question is made.
  function why(q, index, M) {
    if (q.mode !== "nth" || index === q.answer) return null;
    var src = q.options[index].src;
    var letter = M["q.letters"][index];
    if (!src) return core.fmt(M["r.why.none"], { letter: letter });
    if (src.pass === 0) return core.fmt(M["r.why.start"], { letter: letter });
    return core.fmt(M["r.why"], { letter: letter, method: M["m." + src.method], k: src.pass });
  }

  // How the right method counts a pass (reuses the definition line). Wrong "after pass n" answers only.
  function defLine(q, index, M) {
    if (q.mode !== "nth" || index === q.answer) return null;
    return core.fmt(M["r.def"], { method: M["m." + q.method], def: M["d.def." + q.method] });
  }

  var api = { build: build, ariaText: ariaText, labelText: labelText, why: why, defLine: defLine };

  if (isNode) {
    module.exports = api;
  } else {
    root.HOS_MARKS = api;
  }
})(this);
