"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var h = require("./helpers.js");
var build = require("../tools/build.js");

var files = build.buildFiles();

test("build --check: committed pages are the generated pages", function () {
  Object.keys(files).forEach(function (rel) {
    assert.equal(h.read(rel), files[rel], rel + " is out of date (run node tools/build.js)");
  });
});

function firstMeta(html) {
  var m = /<head>\s*<meta ([^>]*)>/.exec(html);
  return m ? m[1] : "";
}

["index.html", "ja/index.html"].forEach(function (rel) {
  var html = files[rel], lang = rel === "index.html" ? "en" : "ja";

  test(rel + ": CSP is the first meta and exact", function () {
    assert.equal(firstMeta(html), 'http-equiv="Content-Security-Policy" content="' + build.CSP + '"');
    assert.ok(/default-src 'none'/.test(build.CSP));
  });

  test(rel + ": no inline script, style or event attributes, no absolute URLs except links", function () {
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), "inline script");
    assert.ok(!/<style/.test(html), "style element");
    assert.ok(!/\sstyle="/.test(html), "style attribute");
    assert.ok(!/\son[a-z]+="/.test(html), "event attribute");
    var abs = html.match(/(?:src|href)="https?:\/\/[^"]*"/g) || [];
    abs.forEach(function (a) {
      assert.ok(/rel="alternate"|rel="canonical"|noopener/.test(html.slice(html.indexOf(a) - 80, html.indexOf(a) + 120)) || a.indexOf(build.REPO_URL) > 0, "unexpected absolute URL " + a);
    });
  });

  test(rel + ": language, canonical, hreflang, one h1, h2 order", function () {
    assert.ok(html.indexOf('<html lang="' + lang + '">') === 0 || html.indexOf('<html lang="' + lang + '">') > 0);
    assert.ok(/<link rel="canonical" href="https:\/\/r38k51\.github\.io\/hands-on-sorting\/(ja\/)?">/.test(html));
    assert.ok(html.indexOf('hreflang="en"') > 0 && html.indexOf('hreflang="ja"') > 0 && html.indexOf('hreflang="x-default"') > 0);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
    assert.ok(!/<h[3-6]/.test(html), "headings do not skip levels (only h1 and h2)");
    var ids = (html.match(/<h2 id="([a-z-]+)"/g) || []).map(function (s) { return /"([a-z-]+)"/.exec(s)[1]; });
    assert.deepEqual(ids, ["result-title", "player-title", "defs-title", "about-title"]);
  });

  test(rel + ": skip link, pressed buttons, tabindex only 0 or -1", function () {
    assert.ok(/<a class="skip-link" href="#main">/.test(html));
    assert.ok(/id="main"/.test(html));
    assert.equal((html.match(/aria-pressed="true"/g) || []).length, 2, "one mode button and the normal speed");
    (html.match(/tabindex="[^"]*"/g) || []).forEach(function (t) { assert.ok(/tabindex="(0|-1)"/.test(t)); });
    assert.ok(/<noscript>/.test(html));
  });

  test(rel + ": the sentence about no outside requests is not shown", function () {
    assert.equal(build.SHOW_NO_NETWORK, false);
    var pack = h.packs()[lang];
    assert.ok(html.indexOf(pack.messages["a.offline"]) < 0);
    assert.ok(html.indexOf("no-network") < 0);
  });

  test(rel + ": the five definitions are on the page", function () {
    var pack = h.packs()[lang];
    ["bubble", "selection", "insertion", "quick", "merge"].forEach(function (m) {
      assert.ok(html.indexOf(pack.messages["d.def." + m].replace(/"/g, "&quot;")) > 0, m);
    });
  });
});

test("the language links point at each other", function () {
  assert.ok(files["index.html"].indexOf('<a href="ja/" lang="ja" hreflang="ja">') > 0);
  assert.ok(files["ja/index.html"].indexOf('<a href="../" lang="en" hreflang="en">') > 0);
});

test("sitemap lists both pages with alternates", function () {
  var s = files["sitemap.xml"];
  assert.equal((s.match(/<url>/g) || []).length, 2);
  assert.ok(s.indexOf("<loc>" + build.SITE + "</loc>") > 0);
  assert.ok(s.indexOf("<loc>" + build.SITE + "ja/</loc>") > 0);
});

test("style rules: no outline:none, no text-overflow, em in media queries, no inline-style needs", function () {
  var css = h.read("assets/style.css");
  assert.ok(!/outline:\s*none/.test(css));
  assert.ok(!/text-overflow/.test(css));
  (css.match(/@media[^{]*\(\s*(min|max)-width[^)]*\)/g) || []).forEach(function (m) {
    assert.ok(/em\)/.test(m) && !/px\)/.test(m), "media query in em: " + m);
  });
  assert.ok(/prefers-color-scheme: dark/.test(css));
  assert.ok(/:focus-visible/.test(css));
  assert.ok(/min-height:\s*var\(--tap-min\)/.test(css));
});

test("pages carry the sign script, the reason line, the question marker and the jump button", function () {
  Object.keys(files).filter(function (r) { return /\.html$/.test(r); }).forEach(function (rel) {
    ["assets/marks.js", 'id="result-why"', 'id="at-question"', 'id="btn-toq"'].forEach(function (needle) {
      assert.ok(files[rel].indexOf(needle) > 0, rel + " has " + needle);
    });
  });
});
