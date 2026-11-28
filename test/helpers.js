/* Shared helpers for the tests (not a test file). */
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = path.join(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}
function load(name) {
  return require(path.join(ROOT, "assets", name + ".js"));
}
function packs() {
  return {
    en: require(path.join(ROOT, "i18n", "en.js")),
    ja: require(path.join(ROOT, "i18n", "ja.js"))
  };
}

// All permutations of n distinct values (n <= 7 gives at most 5040).
function permutations(n) {
  var out = [];
  function rec(prefix, rest) {
    if (!rest.length) { out.push(prefix); return; }
    rest.forEach(function (v, i) {
      rec(prefix.concat([v]), rest.slice(0, i).concat(rest.slice(i + 1)));
    });
  }
  var base = [];
  for (var i = 1; i <= n; i++) base.push(i * 3);
  rec([], base);
  return out;
}

// All strings in a language pack (messages, arrays and language-only lines).
function allStrings(pack) {
  var out = [];
  function add(v) {
    if (Array.isArray(v)) v.forEach(add); else out.push(String(v));
  }
  Object.keys(pack.messages).forEach(function (k) { add(pack.messages[k]); });
  Object.keys(pack.langOnly || {}).forEach(function (k) { add(pack.langOnly[k]); });
  return out;
}

module.exports = { ROOT: ROOT, read: read, load: load, packs: packs, permutations: permutations, allStrings: allStrings };
