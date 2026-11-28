"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var core = h.load("core");
var sorts = h.load("sorts");

var packs = h.packs();
var en = packs.en.messages, ja = packs.ja.messages;

function names(text) {
  var out = [], re = /\{([a-zA-Z0-9]+)\}/g, m;
  while ((m = re.exec(String(text)))) out.push(m[1]);
  return out.sort().filter(function (v, i, a) { return a.indexOf(v) === i; });
}

test("both languages have the same keys", function () {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ja).sort());
});

test("both languages use the same {names} in every message", function () {
  Object.keys(en).forEach(function (k) {
    var a = Array.isArray(en[k]) ? en[k].join(" ") : en[k];
    var b = Array.isArray(ja[k]) ? ja[k].join(" ") : ja[k];
    assert.deepEqual(names(a), names(b), "placeholders differ in " + k);
  });
});

test("every message is a non-empty string (the letters are four strings)", function () {
  [en, ja].forEach(function (M) {
    Object.keys(M).forEach(function (k) {
      if (k === "q.letters") { assert.equal(M[k].length, 4); return; }
      assert.equal(typeof M[k], "string", k);
      assert.ok(M[k].length > 0, k);
    });
  });
});

test("every scene of every sort is a sentence in both languages with nothing left over", function () {
  var rng = core.mulberry32(77), inputs = [];
  for (var i = 0; i < 120; i++) {
    var pool = [];
    for (var v = 1; v <= 99; v++) pool.push(v);
    inputs.push(core.shuffle(rng, pool).slice(0, 4 + (i % 7)));
  }
  var player = h.load("player");
  [en, ja].forEach(function (M) {
    sorts.METHODS.forEach(function (method) {
      inputs.forEach(function (input) {
        var tr = sorts.trace(method, input);
        tr.scenes.forEach(function (s, idx) {
          s.msg.forEach(function (m) { assert.ok(Object.prototype.hasOwnProperty.call(M, m.key), "missing " + m.key); });
          var texts = [player.sentence(s, M), player.stepText(s, M, idx === tr.scenes.length - 1),
            player.chartLabel(s, idx, tr.scenes.length - 1, M), player.stepLine(s, idx, tr.scenes.length - 1, M)];
          texts.forEach(function (t) {
            assert.ok(!/[{}]/.test(t) && t.indexOf("undefined") < 0 && t.indexOf("NaN") < 0, "left over in: " + t);
          });
        });
      });
    });
  });
});

test("comment keys point at lines that exist; code is the same in both languages by construction", function () {
  [en, ja].forEach(function (M) {
    Object.keys(M).filter(function (k) { return /^c\./.test(k); }).forEach(function (k) {
      var parts = k.split("."), method = parts[1], line = parseInt(parts[2], 10);
      assert.ok(sorts.CODE[method], "method of " + k);
      assert.ok(line >= 1 && line <= sorts.CODE[method].length, "line of " + k);
    });
    sorts.METHODS.forEach(function (m) {
      assert.ok(M["m." + m] && M["d.def." + m], "names and definitions for " + m);
    });
  });
});

test("exam wording: a.exam only in Japanese, a.examEn only in English", function () {
  assert.ok(packs.ja.langOnly["a.exam"]);
  assert.ok(!packs.ja.langOnly["a.examEn"]);
  assert.ok(packs.en.langOnly["a.examEn"]);
  assert.ok(!packs.en.langOnly["a.exam"]);
  assert.ok(/基本情報技術者試験など/.test(packs.ja.langOnly["a.exam"]));
  assert.ok(!/応用情報/.test(packs.ja.langOnly["a.exam"]), "no named advanced exam");
});

test("the English side has no exam words, anywhere (dictionary and page)", function () {
  var bad = /基本情報|応用情報|IPA|情報処理推進機構|Information-technology Promotion|Fundamental Information Technology|Applied Information/i;
  h.allStrings(packs.en).forEach(function (s) { assert.ok(!bad.test(s), "exam word in: " + s); });
  var page = h.read("index.html");
  assert.ok(!bad.test(page), "exam word in the English page");
  // the Japanese page names the exam in the about line only
  var ja_page = h.read("ja/index.html");
  var count = (ja_page.match(/基本情報技術者試験/g) || []).length;
  assert.equal(count, 1);
  assert.ok(ja_page.indexOf("exam-note") > ja_page.indexOf('id="about"'));
});

test("forbidden words are nowhere in the dictionaries, pages or docs of the page", function () {
  var banned = ["合格", "点が取れる", "覚えられる", "必ず", "誰でも", "シリーズ", "2本目", "series", "guarantee", "guaranteed"];
  var texts = h.allStrings(packs.en).concat(h.allStrings(packs.ja), [h.read("index.html"), h.read("ja/index.html")]);
  texts.forEach(function (t) {
    banned.forEach(function (w) { assert.ok(t.toLowerCase().indexOf(w.toLowerCase()) < 0, "banned word " + w); });
  });
});

test("the shown positions are the internal position plus one (sentences)", function () {
  var tr = sorts.trace("bubble", [5, 2, 4]);
  var player = h.load("player");
  assert.equal(player.sentence(tr.scenes[1], ja), "位置1の 5 と位置2の 2 を比べる。5 ＞ 2 なので入れ替える。");
  assert.equal(player.sentence(tr.scenes[1], en), "Compare 5 (position 1) with 2 (position 2). 5 > 2, so swap them.");
});
