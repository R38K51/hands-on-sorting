/*
 * Small shared helpers for Hands-On Sorting. No DOM, clock or storage access.
 * mulberry32 is a tiny seeded random generator (not for security).
 */
(function (root) {
  "use strict";

  // Returns a function that gives numbers in [0, 1). The same seed gives the same sequence.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Integer in [lo, hi] (both included).
  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  // Fisher-Yates on a copy.
  function shuffle(rng, list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function sameArray(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function isSorted(a) {
    for (var i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return false;
    return true;
  }

  // Replaces {name} with values[name]. A missing name stays as it is (tests look for that).
  function fmt(text, values) {
    return String(text).replace(/\{([a-zA-Z0-9]+)\}/g, function (all, name) {
      return Object.prototype.hasOwnProperty.call(values || {}, name) ? String(values[name]) : all;
    });
  }

  var api = {
    mulberry32: mulberry32,
    randInt: randInt,
    pick: pick,
    shuffle: shuffle,
    sameArray: sameArray,
    isSorted: isSorted,
    fmt: fmt
  };

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.HOS_CORE = api;
  }
})(this);
