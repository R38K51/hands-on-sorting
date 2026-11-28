"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("fs");
var path = require("path");
var h = require("./helpers.js");

var JS = ["core", "sorts", "quiz", "player", "chart", "app"].map(function (n) { return "assets/" + n + ".js"; });

test("scripts: nothing is stored or sent, and values never go through innerHTML", function () {
  JS.forEach(function (rel) {
    var code = h.read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    ["localStorage", "sessionStorage", "indexedDB", "document.cookie", "fetch(", "XMLHttpRequest", "WebSocket", "sendBeacon",
      "innerHTML", "outerHTML", "insertAdjacentHTML", "eval(", "new Function", "setInterval", "document.write"]
      .forEach(function (w) { assert.ok(code.indexOf(w) < 0, rel + " uses " + w); });
  });
});

test("scripts: the core files are DOM-free", function () {
  ["core", "sorts", "quiz", "player"].forEach(function (n) {
    var code = h.read("assets/" + n + ".js");
    assert.ok(!/\bdocument\b|\bwindow\b/.test(code.replace(/\/\*[\s\S]*?\*\//g, "")), n + " touches the DOM");
  });
});

test("app: every radio has a label, groups are fieldset + legend, tabindex is 0 or -1", function () {
  var app = h.read("assets/app.js");
  assert.ok(/h\("label", "option"\)/.test(app) && /type: "radio"/.test(app));
  assert.ok(/h\("fieldset"/.test(app) && /h\("legend"/.test(app));
  (app.match(/tabindex: "[^"]*"/g) || []).forEach(function (t) { assert.ok(/"(0|-1)"/.test(t), t); });
  assert.ok(/prefers-reduced-motion: reduce/.test(app), "automatic playback respects reduced motion");
  assert.ok(/role="status"/.test(h.read("index.html")));
  assert.ok(!/aria-live/.test(h.read("index.html")), "only the status element speaks, and only on demand");
});

test("no user data file would be committed: .gitignore lists backups", function () {
  assert.ok(/\*\.backup\.json/.test(h.read(".gitignore")));
});

test("repository files: license, no-jekyll marker, no dependencies", function () {
  assert.ok(fs.existsSync(path.join(h.ROOT, "LICENSE")));
  assert.ok(fs.existsSync(path.join(h.ROOT, ".nojekyll")));
  var pkg = JSON.parse(h.read("package.json"));
  assert.ok(!pkg.dependencies && !pkg.devDependencies);
});

test("scripts: the page files the template loads all exist", function () {
  var html = h.read("index.html");
  (html.match(/<script defer src="([^"]+)"/g) || []).forEach(function (s) {
    var rel = /src="([^"]+)"/.exec(s)[1];
    assert.ok(fs.existsSync(path.join(h.ROOT, rel)), rel);
  });
});

test("app: focus moves never scroll by themselves; the page reveals the result itself", function () {
  var src = fs.readFileSync(path.join(__dirname, "..", "assets", "app.js"), "utf8");
  assert.ok(/\.focus\(\{ preventScroll: true \}\)/.test(src));
  assert.ok(!/\.focus\(\)/.test(src.replace(/playBtn\.focus\(\)/, "")));
  assert.ok(/function revealResult/.test(src));
});
