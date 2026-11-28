/* Reference implementations for the tests: recursive and immutable, written differently from assets/sorts.js. */
"use strict";

function swapped(a, i, j) { var c = a.slice(); c[i] = a[j]; c[j] = a[i]; return c; }

function refBubble(input) {
  var states = [input], ends = [];
  (function pass(cur, end) {
    if (end < 1) return;
    var after = (function sweep(c, j) {
      if (j >= end) return c;
      var nxt = c[j] > c[j + 1] ? swapped(c, j, j + 1) : c;
      states.push(nxt);
      return sweep(nxt, j + 1);
    })(cur, 0);
    ends.push(after);
    pass(after, end - 1);
  })(input, input.length - 1);
  return { states: states, ends: ends };
}

function refSelection(input) {
  var states = [input], ends = [];
  (function pass(cur, i) {
    if (i >= cur.length - 1) return;
    var m = cur.slice(i).reduce(function (best, v, off) { return v < cur[best] ? i + off : best; }, i);
    var nxt = m === i ? cur : swapped(cur, i, m);
    states.push(nxt);
    ends.push(nxt);
    pass(nxt, i + 1);
  })(input, 0);
  return { states: states, ends: ends };
}

function refInsertion(input) {
  var states = [input], ends = [];
  (function pass(cur, i) {
    if (i >= cur.length) return;
    var x = cur[i];
    var after = (function slide(c, j) {
      if (j >= 0 && c[j] > x) {
        var nxt = c.slice(); nxt[j + 1] = c[j];
        states.push(nxt);
        return slide(nxt, j - 1);
      }
      var done = c.slice(); done[j + 1] = x;
      states.push(done);
      return done;
    })(cur, i - 1);
    ends.push(after);
    pass(after, i + 1);
  })(input, 1);
  return { states: states, ends: ends };
}

function refQuick(input) {
  var states = [input], ends = [];
  function part(cur, l, r) {
    var x = cur[r];
    var res = (function scan(c, j, s) {
      if (j >= r) return { c: c, s: s };
      if (c[j] < x) { var nxt = swapped(c, s, j); states.push(nxt); return scan(nxt, j + 1, s + 1); }
      states.push(c);
      return scan(c, j + 1, s);
    })(cur, l, l);
    var placed = swapped(res.c, res.s, r);
    states.push(placed);
    ends.push(placed);
    return { arr: placed, s: res.s };
  }
  (function go(cur, l, r) {
    if (l >= r) return cur;
    var p = part(cur, l, r);
    var left = go(p.arr, l, p.s - 1);
    return go(left, p.s + 1, r);
  })(input, 0, input.length - 1);
  return { states: states, ends: ends };
}

function refMerge(input) {
  // The source row does not change while two ranges are merged; it changes once, when the range is copied back.
  var states = [input], ends = [];
  function mergeLists(l, r) {
    var out = [], i = 0, j = 0;
    while (i < l.length && j < r.length) out.push(l[i] <= r[j] ? l[i++] : r[j++]);
    return out.concat(l.slice(i), r.slice(j));
  }
  (function go(cur, l, r) {
    if (l >= r) return cur;
    var m = Math.floor((l + r) / 2);
    var c2 = go(go(cur, l, m), m + 1, r);
    var done = c2.slice(0, l).concat(mergeLists(c2.slice(l, m + 1), c2.slice(m + 1, r + 1)), c2.slice(r + 1));
    ends.push(done);
    states.push(done);
    return done;
  })(input, 0, input.length - 1);
  return { states: states, ends: ends };
}

var REF = { bubble: refBubble, selection: refSelection, insertion: refInsertion, quick: refQuick, merge: refMerge };

module.exports = { REF: REF, swapped: swapped };
