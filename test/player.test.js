"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var sorts = h.load("sorts");
var player = h.load("player");

var M = h.packs().ja.messages;

test("automatic playback does not ask for a spoken update; the user's steps and the end do", function () {
  var r = player.reduce({ index: 0, last: 3, playing: true, speed: "normal" }, "tick");
  assert.equal(r.state.index, 1);
  assert.equal(r.announce, false);
  r = player.reduce(r.state, "tick");
  assert.equal(r.announce, false);
  r = player.reduce(r.state, "tick");
  assert.equal(r.state.index, 3);
  assert.equal(r.state.playing, false);
  assert.equal(r.announce, true, "arriving at the last scene is announced");
  assert.equal(player.reduce({ index: 1, last: 3, playing: false, speed: "normal" }, "forward").announce, true);
  assert.equal(player.reduce({ index: 1, last: 3, playing: false, speed: "normal" }, "back").announce, true);
  assert.equal(player.reduce({ index: 1, last: 3, playing: true, speed: "normal" }, "pause").announce, true);
  assert.equal(player.reduce({ index: 1, last: 3, playing: false, speed: "normal" }, "play").announce, false);
});

test("playback moves: bounds, restart from the end, stopping on manual steps, speeds", function () {
  var st = player.init(4);
  assert.deepEqual(st, { index: 0, last: 4, playing: false, speed: "normal" });
  assert.equal(player.reduce(st, "back").state.index, 0);
  var p = player.reduce(st, "play").state;
  assert.equal(p.playing, true);
  assert.equal(player.reduce(p, "forward").state.playing, false, "a manual step stops the playback");
  var end = { index: 4, last: 4, playing: false, speed: "normal" };
  assert.equal(player.reduce(end, "forward").state.index, 4);
  var again = player.reduce(end, "play").state;
  assert.equal(again.index, 0);
  assert.equal(again.playing, true);
  assert.equal(player.reduce(end, "first").state.index, 0);
  assert.equal(player.reduce(st, { speed: "fast" }).state.speed, "fast");
  assert.equal(player.reduce(st, { speed: "bogus" }).state.speed, "normal");
  assert.deepEqual(player.INTERVALS, { slow: 1200, normal: 700, fast: 300 });
  assert.equal(player.interval({ speed: "fast" }), 300);
  assert.equal(player.reduce({ index: 2, last: 4, playing: false, speed: "normal" }, "tick").state.index, 2, "a tick while paused does nothing");
  assert.throws(function () { player.reduce(st, "jump"); });
});

test("the figure label names the step, the array and the gap (positions 1-based)", function () {
  var tr = sorts.trace("insertion", [5, 2, 4]);
  var s = tr.scenes.filter(function (x) { return x.hole >= 0; })[0];
  var text = player.chartLabel(s, 1, 9, M);
  assert.ok(text.indexOf("手順 1 / 9") === 0);
  assert.ok(text.indexOf("位置" + (s.hole + 1) + "が空き") > 0);
  assert.ok(text.indexOf("空き、") >= 0 || text.indexOf("、空き") >= 0, "the array names the gap");
  var plain = player.chartLabel(tr.scenes[0], 0, 9, M);
  assert.ok(plain.indexOf("が空き") < 0);
});

test("the last scene's text ends with the closing line; the first scene's does not", function () {
  var tr = sorts.trace("bubble", [3, 1, 2]);
  var last = tr.scenes[tr.passEnds[0]];
  assert.ok(player.stepText(last, M, true).indexOf(M["p.end"]) > 0);
  assert.ok(player.stepText(last, M, false).indexOf(M["p.end"]) < 0);
  assert.equal(player.stepText(tr.scenes[0], M, false), M["p.start"]);
});

test("the step line shows the pass in progress, and not on a pass-end scene", function () {
  var tr = sorts.trace("selection", [3, 1, 2, 4]);
  assert.ok(player.stepLine(tr.scenes[1], 1, 5, M).indexOf("1 回目の処理の途中") > 0);
  var end = tr.scenes[tr.passEnds[0]];
  assert.ok(player.stepLine(end, 3, 5, M).indexOf("処理の途中") < 0);
});

test("focus goes to the result heading after checking, to the question heading otherwise", function () {
  assert.equal(player.focusTarget("check"), "result-title");
  assert.equal(player.focusTarget("next"), "question-title");
  assert.equal(player.focusTarget("mode"), "question-title");
  assert.equal(player.focusTarget("other"), null);
});

test("every scene highlights one line inside the pseudocode", function () {
  sorts.METHODS.forEach(function (m) {
    sorts.trace(m, [8, 3, 9, 1, 7, 2, 6]).scenes.forEach(function (s, i) {
      if (i === 0) { assert.equal(s.line, 0); return; }
      assert.ok(Number.isInteger(s.line) && s.line >= 1 && s.line <= sorts.CODE[m].length);
    });
  });
});

test("jump to the question: goes to the last scene, stops playing, is spoken; playing again restarts", function () {
  var r = player.reduce({ index: 1, last: 5, playing: true, speed: "fast" }, "toQuestion");
  assert.equal(r.state.index, 5);
  assert.equal(r.state.playing, false);
  assert.equal(r.state.speed, "fast");
  assert.equal(r.announce, true);
  assert.equal(player.reduce(r.state, "first").state.index, 0);
  assert.equal(player.reduce(r.state, "play").state.index, 0);
});
