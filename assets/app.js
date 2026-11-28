/*
 * Page wiring for Hands-On Sorting: builds the question, checks the answer and
 * drives the playback. Nothing is stored or sent; the score lives in memory.
 */
(function () {
  "use strict";

  var core = window.HOS_CORE, sorts = window.HOS_SORTS, quiz = window.HOS_QUIZ;
  var player = window.HOS_PLAYER, chart = window.HOS_CHART, pack = window.HOS_I18N, marks = window.HOS_MARKS;
  if (!core || !sorts || !quiz || !player || !chart || !pack || !marks) return;
  var M = pack.messages;

  function $(id) { return document.getElementById(id); }
  function msg(key, values) { return values ? core.fmt(M[key], values) : M[key]; }
  function h(tag, cls, text, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }

  function newSeed() {
    try {
      var u = new Uint32Array(1);
      window.crypto.getRandomValues(u);
      return u[0];
    } catch (e) {
      return Math.floor(Math.random() * 4294967296);
    }
  }

  var rng = core.mulberry32(newSeed());
  var state = {
    mode: "guess", q: null, prev: null, firstPending: true,
    answered: false, score: { correct: 0, total: 0 }
  };
  var play = null; // { scenes, ps, timer, method, maxValue, broken }

  var questionBox = $("question"), resultBox = $("result"), playerBox = $("player");
  var emptyBox = $("player-empty"), statusBox = $("player-status");
  var svg = $("chart");

  // ---------- question ----------

  function tiles(values, withPos) {
    var row = h("div", "tiles", null, { role: "img", "aria-label": values.join(M["list.sep"]) });
    values.forEach(function (v, i) {
      var t = h("span", "tile");
      if (withPos) t.appendChild(h("span", "tile-pos", String(i + 1), { "aria-hidden": "true" }));
      t.appendChild(h("span", "tile-val", String(v), { "aria-hidden": "true" }));
      row.appendChild(t);
    });
    return row;
  }

  function arrayBlock(label, values) {
    var box = h("div", "array");
    box.appendChild(h("p", "array-label", label));
    box.appendChild(tiles(values, true));
    return box;
  }

  var SVG_NS = "http://www.w3.org/2000/svg";

  // Lays the sign of the right method over one row of tiles (after checking).
  // The sign comes from the question's step record (HOS_MARKS.build), not from a new calculation.
  function applyMarks(tilesEl, desc, fixedCell) {
    var wrap = h("div", "mk-wrap");
    tilesEl.parentNode.insertBefore(wrap, tilesEl);
    var cols = "repeat(" + desc.n + ", " + (fixedCell ? "32px" : "minmax(0, 46px)") + ")";
    if (desc.pivot >= 0) {
      var top = h("div", "mk-top", null, { "aria-hidden": "true" });
      top.style.gridTemplateColumns = cols;
      var pv = h("span", "mk-pivot-tag");
      pv.style.gridColumn = String(desc.pivot + 1);
      if (desc.pivot === 0) pv.style.justifySelf = "start";
      else if (desc.pivot === desc.n - 1) pv.style.justifySelf = "end";
      var dia = document.createElementNS(SVG_NS, "svg");
      dia.setAttribute("width", "10"); dia.setAttribute("height", "10");
      dia.setAttribute("viewBox", "0 0 10 10"); dia.setAttribute("aria-hidden", "true");
      dia.setAttribute("focusable", "false");
      var poly = document.createElementNS(SVG_NS, "polygon");
      poly.setAttribute("points", "5,0 10,5 5,10 0,5");
      poly.setAttribute("fill", "currentColor");
      dia.appendChild(poly);
      pv.appendChild(dia);
      pv.appendChild(document.createTextNode(M["b.pivot"]));
      top.appendChild(pv);
      wrap.appendChild(top);
    }
    wrap.appendChild(tilesEl);
    var vals = tilesEl.querySelectorAll(".tile-val");
    desc.tint.forEach(function (i) { if (vals[i]) vals[i].classList.add("mk-tint"); });
    if (desc.pivot >= 0 && vals[desc.pivot]) vals[desc.pivot].classList.add("mk-pivot");
    var band = h("div", "mk-band", null, { role: "img", "aria-label": marks.ariaText(desc, M) });
    band.style.gridTemplateColumns = cols;
    desc.segs.forEach(function (sg) {
      var span = (sg.from + 1) + " / " + (sg.to + 2);
      var br = h("span", "mk-br mk-" + sg.style, null, { "aria-hidden": "true" });
      br.style.gridColumn = span;
      var lab = h("span", "mk-lab mk-" + sg.align, marks.labelText(sg, M), { "aria-hidden": "true" });
      lab.style.gridColumn = span;
      band.appendChild(br);
      band.appendChild(lab);
    });
    wrap.appendChild(band);
  }

  function scoreText() {
    return msg("q.score", { total: state.score.total, correct: state.score.correct });
  }

  function renderQuestion() {
    var q = state.q;
    questionBox.textContent = "";
    if (!q) {
      questionBox.appendChild(h("h2", null, M["r.fail"], { id: "question-title", tabindex: "-1" }));
      var again = h("button", "primary", M["r.new"], { type: "button" });
      again.addEventListener("click", function () { newQuestion(true); });
      questionBox.appendChild(again);
      return;
    }
    var title = q.mode === "guess"
      ? M["q.guess.title"]
      : msg("q.nth.title", { method: M["m." + q.method], n: q.pass });
    questionBox.appendChild(h("h2", null, title, { id: "question-title", tabindex: "-1" }));

    if (q.mode === "guess") {
      questionBox.appendChild(arrayBlock(M["q.initial"], q.input));
      questionBox.appendChild(arrayBlock(M["q.middle"], q.shown));
      var note = h("p", "note", M["q.guess.note"] + " ");
      var link = h("a", null, M["q.guess.noteLink"], { href: "#defs" });
      link.addEventListener("click", function () {
        var det = document.querySelector("#defs details");
        det.open = true;
        document.getElementById("defs").scrollIntoView();
      });
      note.appendChild(link);
      questionBox.appendChild(note);
    } else {
      questionBox.appendChild(h("p", "def-line", M["d.def." + q.method]));
      questionBox.appendChild(arrayBlock(M["q.initial"], q.input));
    }

    var fs = h("fieldset", "options" + (q.mode === "nth" ? " options-arrays" : ""));
    fs.appendChild(h("legend", null, q.mode === "guess"
      ? M["q.guess.text"]
      : msg("q.nth.text", { method: M["m." + q.method], n: q.pass })));
    var letters = M["q.letters"];
    q.options.forEach(function (opt, i) {
      var label = h("label", "option");
      var input = h("input", null, null, { type: "radio", name: "answer", value: String(i) });
      label.appendChild(input);
      if (q.mode === "guess") {
        label.appendChild(h("span", "option-text", M["m." + opt]));
      } else {
        label.appendChild(h("span", "letter", letters[i]));
        label.appendChild(tiles(opt.arr, false));
      }
      fs.appendChild(label);
    });
    questionBox.appendChild(fs);

    var actions = h("div", "actions");
    var check = h("button", "check", M["q.check"], { type: "button", id: "check", disabled: "" });
    var hint = h("span", "hint", M["q.choose"], { id: "choose-hint" });
    check.setAttribute("aria-describedby", "choose-hint");
    actions.appendChild(check);
    actions.appendChild(hint);
    questionBox.appendChild(actions);
    questionBox.appendChild(h("p", "score", scoreText(), { id: "score" }));
    $("score").hidden = state.score.total === 0;

    fs.addEventListener("change", function () {
      check.disabled = false;
      hint.hidden = true;
    });
    check.addEventListener("click", checkAnswer);
  }

  function focusId(name) {
    var id = player.focusTarget(name);
    var e = id && $(id);
    if (!e) return;
    e.focus({ preventScroll: true });
    if (name === "check") revealResult();
  }

  // After checking, put the top of the question (the array and its sign) at the top of the screen.
  // Focus alone would scroll to fit the left column and push the array up.
  function revealResult() {
    var title = $("question-title");
    if (title && title.scrollIntoView) title.scrollIntoView({ block: "start" });
  }

  function newQuestion(focus) {
    stopPlay();
    state.answered = false;
    questionBox.classList.remove("is-answered");
    resultBox.hidden = true;
    playerBox.hidden = true;
    emptyBox.hidden = false;
    statusBox.textContent = "";
    var q = quiz.makeQuestion(rng, { mode: state.mode, prev: state.prev, first: state.firstPending && state.mode === "guess" });
    state.firstPending = false;
    state.q = q;
    if (q) state.prev = q.input;
    renderQuestion();
    if (focus) focusId("next");
  }

  function checkAnswer() {
    var q = state.q;
    var picked = questionBox.querySelector("input[name=answer]:checked");
    if (!q || !picked || state.answered) return;
    var idx = parseInt(picked.value, 10);
    var answer = q.mode === "guess" ? q.options[idx] : idx;
    var ok = quiz.isCorrect(q, answer);
    state.answered = true;
    state.score.total++;
    if (ok) state.score.correct++;
    $("score").textContent = scoreText();
    $("score").hidden = false;

    var correctIndex = q.mode === "guess" ? q.options.indexOf(q.answer) : q.answer;
    var labels = questionBox.querySelectorAll("label.option");
    Array.prototype.forEach.call(labels, function (label, i) {
      label.querySelector("input").disabled = true;
      if (i === correctIndex) {
        label.classList.add("is-correct");
        label.appendChild(h("span", "mark", M["r.mark.correct"]));
      } else if (i === idx) {
        label.classList.add("is-yours");
        label.appendChild(h("span", "mark", M["r.mark.yours"]));
      }
    });
    $("check").disabled = true;
    var desc = marks.build(q);
    questionBox.classList.add("is-answered");
    if (q.mode === "guess") {
      // Fold what is no longer needed: the question text, the other choices, the check button.
      questionBox.querySelector("legend").hidden = true;
      questionBox.querySelector(".note").hidden = true;
      questionBox.querySelector(".actions").hidden = true;
      Array.prototype.forEach.call(labels, function (label, i) {
        if (i !== correctIndex && i !== idx) label.hidden = true;
      });
      applyMarks(questionBox.querySelectorAll(".array")[1].querySelector(".tiles"), desc, false);
    } else {
      applyMarks(labels[correctIndex].querySelector(".tiles"), desc, true);
    }

    var verdict;
    if (ok) verdict = M["r.correct"];
    else if (q.mode === "guess") verdict = msg("r.wrong.guess", { method: M["m." + q.answer] });
    else verdict = msg("r.wrong.nth", { letter: M["q.letters"][q.answer] });
    var v = $("result-verdict");
    v.textContent = verdict;
    v.className = "verdict " + (ok ? "verdict-ok" : "verdict-ng");
    var where = $("result-where"), signs = $("result-signs"), whyBox = $("result-why");
    var whyText = ok ? null : marks.why(q, idx, M);
    whyBox.textContent = whyText || "";
    whyBox.hidden = !whyText;
    var defText = ok ? null : marks.defLine(q, idx, M), defBox = $("result-def");
    defBox.textContent = defText || "";
    defBox.hidden = !defText;
    signs.textContent = "";
    if (q.mode === "guess") {
      where.textContent = msg("r.where", { method: M["m." + q.method], k: q.pass });
      where.hidden = false;
      signs.appendChild(h("p", "sign", msg("r.sign.correct", { method: M["m." + q.answer], hint: M["hint." + q.answer] })));
      if (!ok) {
        var mine = q.options[idx];
        signs.appendChild(h("p", "sign", msg("r.sign.yours", { method: M["m." + mine], hint: M["hint." + mine] })));
      }
    } else {
      where.hidden = true;
    }
    resultBox.hidden = false;
    emptyBox.hidden = true;
    playerBox.hidden = false;
    startPlay(q);
    focusId("check");
  }

  // ---------- playback ----------

  function stopPlay() {
    if (play && play.timer) clearTimeout(play.timer);
    if (play) play.timer = null;
    play = null;
  }

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function startPlay(q) {
    stopPlay();
    var scenes = q.trace.scenes;
    play = {
      scenes: scenes, ps: player.init(scenes.length - 1), timer: null, method: q.method, pass: q.pass,
      maxValue: Math.max.apply(null, q.input), broken: false
    };
    $("player-def").textContent = M["d.def." + q.method];
    buildCode(q.method);
    Array.prototype.forEach.call(document.querySelectorAll("[data-speed]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-speed") === "normal" ? "true" : "false");
    });
    render();
    if (!reducedMotion()) act("play");
  }

  function buildCode(method) {
    var ol = $("code");
    ol.textContent = "";
    sorts.CODE[method].forEach(function (line, i) {
      var li = h("li", "code-line ind-" + line[1]);
      li.appendChild(h("span", "code-mark", null, { "aria-hidden": "true" }));
      li.appendChild(h("span", "code-no", String(i + 1)));
      li.appendChild(h("span", "code-main", line[0]));
      var key = "c." + method + "." + (i + 1);
      if (M[key]) li.appendChild(h("span", "code-note", M[key]));
      ol.appendChild(li);
    });
  }

  function chartHeight() {
    var v = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--chart-h"));
    return v > 0 ? v : 200;
  }

  function render() {
    if (!play) return;
    var ps = play.ps, scene = play.scenes[ps.index], isLast = ps.index === ps.last;
    var controls = $("controls");
    var hadFocus = controls.contains(document.activeElement);
    try {
      var lines = $("code").children;
      if (scene.line < 0 || scene.line > lines.length) throw new Error("line out of range");
      var width = $("chart").parentNode.clientWidth || 340;
      chart.draw(svg, scene, { M: M, width: width, chartH: chartHeight(), maxValue: play.maxValue, method: play.method });
      svg.setAttribute("aria-label", player.chartLabel(scene, ps.index, ps.last, M));
      $("step-line").textContent = player.stepLine(scene, ps.index, ps.last, M);
      $("step-text").textContent = player.stepText(scene, M, isLast);
      Array.prototype.forEach.call(lines, function (li, i) {
        if (i + 1 === scene.line) li.setAttribute("aria-current", "step");
        else li.removeAttribute("aria-current");
      });
      var vars = $("vars");
      vars.textContent = "";
      if (scene.vars.length) {
        vars.appendChild(h("span", "var-label", M["p.var"]));
        scene.vars.forEach(function (v) {
          vars.appendChild(h("span", "var", v[0] + " = " + sorts.viewValue(v)));
        });
      }
      $("chart-end").hidden = !isLast;
      $("at-question").hidden = !isLast;
      if (isLast) $("at-question-text").textContent = msg("p.atQuestion", { method: M["m." + play.method], k: play.pass });
      $("chart-error").hidden = true;
      svg.hidden = false;
    } catch (e) {
      svg.hidden = true;
      $("chart-error").hidden = false;
      $("chart-end").hidden = true;
      $("at-question").hidden = true;
      play.broken = true;
    }
    $("btn-first").disabled = ps.index === 0;
    $("btn-back").disabled = ps.index === 0;
    $("btn-forward").disabled = isLast;
    $("btn-toq").disabled = isLast;
    var playBtn = $("btn-play");
    playBtn.textContent = ps.playing ? M["p.pause"] : (isLast ? M["p.again"] : M["p.play"]);
    Array.prototype.forEach.call(document.querySelectorAll("[data-speed]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-speed") === ps.speed ? "true" : "false");
    });
    var now = document.activeElement;
    if (hadFocus && (!now || now === document.body || now.disabled)) playBtn.focus();
  }

  function schedule() {
    if (!play) return;
    if (play.timer) clearTimeout(play.timer);
    play.timer = null;
    if (play.ps.playing) {
      play.timer = setTimeout(function () { act("tick"); }, player.interval(play.ps));
    }
  }

  function announce(text) {
    statusBox.textContent = "";
    setTimeout(function () { statusBox.textContent = text; }, 60);
  }

  function act(action) {
    if (!play) return;
    var r = player.reduce(play.ps, action);
    play.ps = r.state;
    render();
    schedule();
    if (r.announce) {
      var scene = play.scenes[play.ps.index];
      announce(player.stepText(scene, M, play.ps.index === play.ps.last));
    }
  }

  $("btn-first").addEventListener("click", function () { act("first"); });
  $("btn-back").addEventListener("click", function () { act("back"); });
  $("btn-forward").addEventListener("click", function () { act("forward"); });
  $("btn-toq").addEventListener("click", function () {
    $("btn-play").focus({ preventScroll: true }); // the button turns disabled right after; keep the focus on the controls
    act("toQuestion");
  });
  $("btn-play").addEventListener("click", function () { act(play && play.ps.playing ? "pause" : "play"); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-speed]"), function (b) {
    b.addEventListener("click", function () { act({ speed: b.getAttribute("data-speed") }); });
  });
  // Left and right arrows step only while the focus is on the playback buttons.
  $("controls").addEventListener("keydown", function (ev) {
    if (!play) return;
    if (ev.key === "ArrowRight" && play.ps.index < play.ps.last) { ev.preventDefault(); act("forward"); }
    else if (ev.key === "ArrowLeft" && play.ps.index > 0) { ev.preventDefault(); act("back"); }
  });
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (!playerBox.hidden) render(); }, 100);
  });

  // ---------- mode and next ----------

  Array.prototype.forEach.call(document.querySelectorAll(".mode"), function (b) {
    b.addEventListener("click", function () {
      var mode = b.getAttribute("data-mode");
      if (mode === state.mode) return;
      state.mode = mode;
      Array.prototype.forEach.call(document.querySelectorAll(".mode"), function (o) {
        o.setAttribute("aria-pressed", o === b ? "true" : "false");
      });
      newQuestion(true);
    });
  });
  $("next").addEventListener("click", function () { newQuestion(true); });

  newQuestion(false);
})();
