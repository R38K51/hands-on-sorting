/*
 * Question generation. No DOM. makeQuestion is a pure function of its random
 * generator: the same seed and the same options give the same question.
 *
 * "guess": the shown array is the array right after one pass of the correct
 * sort, and it appears in no scene of the other four sorts (the merge sort
 * output row laid over the source row is checked too).
 * "nth": four options, all real states taken from running the sorts.
 */
(function (root) {
  "use strict";

  var isNode = typeof module === "object" && module.exports;
  var core = isNode ? require("./core.js") : root.HOS_CORE;
  var sorts = isNode ? require("./sorts.js") : root.HOS_SORTS;

  var MAX_TRIES = 200;

  function randomValues(rng, len) {
    var pool = [];
    for (var i = 1; i <= 99; i++) pool.push(i);
    return core.shuffle(rng, pool).slice(0, len);
  }

  // Does the array appear in any scene of the trace (as a row or as the laid-over rows)?
  function appearsIn(tr, arr) {
    return tr.scenes.some(function (s) {
      return core.sameArray(s.a, arr) || (s.w && core.sameArray(sorts.overlay(s), arr));
    });
  }

  function afterPass(tr, k) {
    return k === 0 ? tr.input : tr.scenes[tr.passEnds[k - 1]].a;
  }

  function makeGuess(rng, opts) {
    var method = core.pick(rng, sorts.METHODS);
    for (var tries = 1; tries <= MAX_TRIES; tries++) {
      var len = opts.first ? 6 : core.randInt(rng, 6, 8);
      var input = randomValues(rng, len);
      if (opts.prev && core.sameArray(input, opts.prev)) continue;
      var tr = sorts.trace(method, input);
      var candidates = [];
      tr.passEnds.forEach(function (idx, i) {
        var a = tr.scenes[idx].a;
        if (!core.sameArray(a, input) && !core.isSorted(a)) candidates.push(i + 1);
      });
      if (!candidates.length) continue;
      var pass = core.pick(rng, candidates);
      var shown = afterPass(tr, pass).slice();
      var clash = sorts.METHODS.some(function (m) {
        return m !== method && appearsIn(sorts.trace(m, input), shown);
      });
      if (clash) continue;
      return {
        mode: "guess", input: input, method: method, pass: pass, shown: shown,
        options: sorts.METHODS.slice(), answer: method,
        trace: sorts.cutAfterPass(tr, pass), tries: tries
      };
    }
    return null;
  }

  function makeNth(rng, opts) {
    for (var tries = 1; tries <= MAX_TRIES; tries++) {
      var method = core.pick(rng, sorts.NTH_METHODS);
      var len = core.randInt(rng, 6, 7);
      var n = core.randInt(rng, 1, len - 2);
      var input = randomValues(rng, len);
      if (opts.prev && core.sameArray(input, opts.prev)) continue;
      var trs = {};
      sorts.NTH_METHODS.forEach(function (m) { trs[m] = sorts.trace(m, input); });
      var correct = afterPass(trs[method], n);
      if (core.sameArray(correct, input) || core.isSorted(correct)) continue;
      var pool = [
        { arr: afterPass(trs[method], n - 1), src: { method: method, pass: n - 1 } },
        { arr: afterPass(trs[method], n + 1), src: { method: method, pass: n + 1 } }
      ];
      sorts.NTH_METHODS.forEach(function (m) {
        if (m !== method) pool.push({ arr: afterPass(trs[m], n), src: { method: m, pass: n } });
      });
      var seen = {};
      seen[correct.join(",")] = true;
      var wrong = pool.filter(function (c) {
        var k = c.arr.join(",");
        if (seen[k]) return false;
        seen[k] = true;
        return true;
      }).map(function (c) { return { arr: c.arr.slice(), src: c.src }; });
      if (wrong.length < 3) continue;
      wrong = core.shuffle(rng, wrong).slice(0, 3);
      var at = core.randInt(rng, 0, 3);
      var options = wrong.slice();
      options.splice(at, 0, { arr: correct.slice(), src: { method: method, pass: n } });
      return {
        mode: "nth", input: input, method: method, pass: n, shown: null,
        options: options, answer: at,
        trace: sorts.cutAfterPass(trs[method], n), tries: tries
      };
    }
    return null;
  }

  // opts: { mode: "guess" | "nth", prev: array | null, first: boolean }
  function makeQuestion(rng, opts) {
    opts = opts || {};
    return opts.mode === "nth" ? makeNth(rng, opts) : makeGuess(rng, opts);
  }

  function isCorrect(q, answer) {
    return q.answer === answer;
  }

  var api = { MAX_TRIES: MAX_TRIES, makeQuestion: makeQuestion, isCorrect: isCorrect, appearsIn: appearsIn };

  if (isNode) {
    module.exports = api;
  } else {
    root.HOS_QUIZ = api;
  }
})(this);
