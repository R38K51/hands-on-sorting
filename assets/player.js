/*
 * Playback state and the texts that go with it. No DOM, no timers.
 * The page owns the timer (a chain of setTimeout); this file only decides
 * what the next state is, whether a screen reader should be told, and what
 * the sentences say.
 */
(function (root) {
  "use strict";

  var isNode = typeof module === "object" && module.exports;
  var core = isNode ? require("./core.js") : root.HOS_CORE;
  var sorts = isNode ? require("./sorts.js") : root.HOS_SORTS;

  var INTERVALS = { slow: 1200, normal: 700, fast: 300 };
  var SPEEDS = ["slow", "normal", "fast"];

  // last = index of the final scene.
  function init(last) {
    return { index: 0, last: last, playing: false, speed: "normal" };
  }

  // action: "forward" | "back" | "first" | "toQuestion" | "play" | "pause" | "tick" | { speed: "slow" | "normal" | "fast" }.
  // Returns { state, announce }. announce is true only for the user's own steps, a pause,
  // and arriving at the last scene (never for the steps of automatic playback).
  function reduce(st, action) {
    var s = { index: st.index, last: st.last, playing: st.playing, speed: st.speed };
    var announce = false;
    if (action && typeof action === "object") {
      if (SPEEDS.indexOf(action.speed) >= 0) s.speed = action.speed;
      return { state: s, announce: false };
    }
    switch (action) {
      case "forward":
        if (s.index < s.last) s.index++;
        s.playing = false;
        announce = true;
        break;
      case "back":
        if (s.index > 0) s.index--;
        s.playing = false;
        announce = true;
        break;
      case "first":
        s.index = 0;
        s.playing = false;
        break;
      case "toQuestion":
        s.index = s.last;
        s.playing = false;
        announce = true;
        break;
      case "play":
        if (s.index >= s.last) s.index = 0;
        s.playing = s.last > 0;
        break;
      case "pause":
        s.playing = false;
        announce = true;
        break;
      case "tick":
        if (s.playing) {
          if (s.index < s.last) s.index++;
          if (s.index >= s.last) {
            s.playing = false;
            announce = true;
          }
        }
        break;
      default:
        throw new Error("unknown action " + action);
    }
    if (action === "forward" && s.index === s.last) announce = true;
    return { state: s, announce: announce };
  }

  function interval(st) {
    return INTERVALS[st.speed];
  }

  // The sentences of one scene, in the dictionary's language.
  function sentence(scene, M) {
    return scene.msg.map(function (m) {
      return core.fmt(M[m.key], sorts.viewParams(m.p));
    }).join(" ");
  }

  // What the step line says: the scene's sentence, plus the closing line on the last scene.
  function stepText(scene, M, isLast) {
    var text = sentence(scene, M);
    if (isLast && scene.msg[0].key !== "p.start") text += " " + M["p.end"];
    return text;
  }

  // The value list for the figure's label: the gap is named instead of the stale value.
  function valuesText(scene, M) {
    return sorts.overlay(scene).map(function (v, i) {
      return i === scene.hole ? M["b.gap"] : String(v);
    }).join(M["list.sep"]);
  }

  // The aria-label of the bar figure. The gap sentence is added after the step sentence.
  function chartLabel(scene, index, last, M) {
    var text = sentence(scene, M);
    if (scene.hole >= 0) text += " " + core.fmt(M["b.gapLabel"], { h: scene.hole + 1 });
    return core.fmt(M["p.chart"], { i: index, n: last, values: valuesText(scene, M), text: text });
  }

  // "Step 3 / 12" with the pass in progress.
  function stepLine(scene, index, last, M) {
    var line = core.fmt(M["p.step"], { i: index, n: last });
    if (scene.pass > 0 && scene.passEnd === 0) line += M["p.sep"] + core.fmt(M["p.pass"], { k: scene.pass });
    return line;
  }

  // Where the focus goes after an event. The page maps the id to an element.
  function focusTarget(event) {
    if (event === "check") return "result-title";
    if (event === "next" || event === "mode" || event === "new") return "question-title";
    return null;
  }

  var api = {
    INTERVALS: INTERVALS,
    SPEEDS: SPEEDS,
    init: init,
    reduce: reduce,
    interval: interval,
    sentence: sentence,
    stepText: stepText,
    valuesText: valuesText,
    chartLabel: chartLabel,
    stepLine: stepLine,
    focusTarget: focusTarget
  };

  if (isNode) {
    module.exports = api;
  } else {
    root.HOS_PLAYER = api;
  }
})(this);
