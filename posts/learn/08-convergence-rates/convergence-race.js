// Animation for the post "Rates of convergence": four algorithms minimise
// f(x) = x^3/3 - 2x, whose minimum is at sqrt(2). Same formulas as the
// Python code in the post, so the numbers match.
(function () {
  "use strict";
  const root = document.getElementById("conv-race");
  if (!root) return;

  const N = 40;                       // number of steps
  const ROOT = Math.SQRT2;
  const FLOOR = 1e-15;                // below this, double precision is exhausted
  const df = (x) => x * x - 2;        // f'(x)

  function gdShrinking() {
    let x = 2; const xs = [x];
    for (let k = 0; k < N; k++) { x = x - 0.25 / (k + 1) * df(x); xs.push(x); }
    return xs;
  }
  function gdFixed() {
    let x = 2; const xs = [x];
    for (let k = 0; k < N; k++) { x = x - 0.1 * df(x); xs.push(x); }
    return xs;
  }
  function secant() {
    let xPrev = 1, x = 2; const xs = [xPrev, x];
    for (let k = 0; k < N - 1; k++) {
      if (df(x) === df(xPrev)) { xs.push(x); continue; }
      const slope = (df(x) - df(xPrev)) / (x - xPrev);
      const next = x - df(x) / slope;
      xPrev = x; x = next; xs.push(x);
    }
    return xs;
  }
  function newton() {
    let x = 2; const xs = [x];
    for (let k = 0; k < N; k++) { x = x - df(x) / (2 * x); xs.push(x); }
    return xs;
  }

  const methods = [
    { name: "Gradient descent", detail: "shrinking rate", rate: "sublinear", xs: gdShrinking() },
    { name: "Gradient descent", detail: "fixed rate", rate: "linear", xs: gdFixed() },
    { name: "Secant method", detail: "", rate: "superlinear", xs: secant() },
    { name: "Newton's method", detail: "", rate: "quadratic", xs: newton() },
  ];
  const ROOT_STR = ROOT.toFixed(15);
  methods.forEach((m, i) => {
    m.color = "var(--cr-s" + (i + 1) + ")";
    m.err = m.xs.map((x) => Math.abs(x - ROOT));
    // first step at which the error is at the level of double precision
    m.done = m.err.findIndex((e) => e < FLOOR);
    if (m.done < 0) m.done = Infinity;
  });

  function correctDecimals(x) {
    const s = x.toFixed(15);
    let i = 0;
    while (i < s.length && s[i] === ROOT_STR[i]) i++;
    return { s: s, n: Math.max(0, i - 2), prefix: i };
  }

  // ---------- DOM ----------
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const SVG = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs) => {
    const e = document.createElementNS(SVG, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  const controls = el("div", "cr-controls");
  const PLAY = "▶︎ ";             // play triangle, text style (not emoji)
  const playBtn = el("button", "cr-btn cr-play", PLAY + "Play");
  const stepBtn = el("button", "cr-btn", "Step");
  const resetBtn = el("button", "cr-btn", "Reset");
  [playBtn, stepBtn, resetBtn].forEach((b) => { b.type = "button"; });
  const sliderWrap = el("label", "cr-slider");
  const kLabel = el("span", "cr-k");
  const slider = el("input");
  slider.type = "range"; slider.min = 0; slider.max = N; slider.step = 1; slider.value = 0;
  slider.setAttribute("aria-label", "Step k");
  sliderWrap.append(kLabel, slider);
  const speed = el("select", "cr-speed");
  speed.setAttribute("aria-label", "Speed");
  [["Slow", 600], ["Normal", 300], ["Fast", 120]].forEach(([t, v]) => {
    const o = el("option", null, t); o.value = v; if (t === "Normal") o.selected = true; speed.append(o);
  });
  controls.append(playBtn, stepBtn, resetBtn, sliderWrap, speed);

  const rows = el("div", "cr-rows");
  methods.forEach((m) => {
    const row = el("div", "cr-row");
    const sw = el("span", "cr-swatch"); sw.style.background = m.color;
    const name = el("div", "cr-name");
    const strong = el("strong", null, m.name);
    name.append(strong);
    if (m.detail) name.append(document.createTextNode(", " + m.detail));
    name.append(el("span", "cr-rate", m.rate));
    const xv = el("div", "cr-x");
    m.okSpan = el("span", "cr-ok"); m.restSpan = el("span", "cr-rest");
    xv.append(m.okSpan, m.restSpan);
    const err = el("div", "cr-err");
    m.errSpan = el("span", "cr-errv"); m.digSpan = el("span", "cr-dig");
    err.append(m.errSpan, m.digSpan);
    row.append(sw, name, xv, err);
    rows.append(row);
  });

  // chart geometry: one SVG unit is one CSS pixel, so the text keeps its size
  // on a phone; the chart is rebuilt when the container width changes
  const ML = 56, MR = 14, MT = 12, MB = 40;
  const YMIN = -16, YMAX = 0.5;
  let W = 640, H = 300;
  const xs = (k) => ML + (k / N) * (W - ML - MR);
  const ys = (e) => {
    const l = Math.max(YMIN, Math.log10(Math.max(e, 1e-16)));
    return MT + ((YMAX - l) / (YMAX - YMIN)) * (H - MT - MB);
  };

  const chartWrap = el("div", "cr-chart");
  const svg = sv("svg", { role: "img",
    "aria-label": "Error of the four algorithms on a logarithmic scale, step by step" });
  const hoverLine = sv("line", { class: "cr-hover", visibility: "hidden" });
  methods.forEach((m) => {
    m.line = sv("polyline", { class: "cr-line", stroke: m.color });
    m.dots = sv("g", { fill: m.color });
  });

  function buildChart() {
    W = Math.round(Math.min(640, Math.max(300, chartWrap.clientWidth || 640)));
    H = W < 480 ? 250 : 300;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    for (let p = 0; p >= -16; p -= 4) {
      const y = ys(Math.pow(10, p));
      svg.append(sv("line", { x1: ML, x2: W - MR, y1: y, y2: y, class: "cr-grid" }));
      const t = sv("text", { x: ML - 8, y: y + 5, class: "cr-tick", "text-anchor": "end" });
      t.append("10");
      const exp = sv("tspan", { dy: -6, class: "cr-exp" });
      exp.textContent = p === 0 ? "0" : "−" + -p;
      t.append(exp);
      svg.append(t);
    }
    for (let k = 0; k <= N; k += 10) {
      const t = sv("text", { x: xs(k), y: H - MB + 18, class: "cr-tick", "text-anchor": "middle" });
      t.textContent = k; svg.append(t);
    }
    svg.append(sv("line", { x1: ML, x2: W - MR, y1: H - MB, y2: H - MB, class: "cr-axis" }));
    const xl = sv("text", { x: (ML + W - MR) / 2, y: H - 4, class: "cr-label", "text-anchor": "middle" });
    xl.textContent = "step k"; svg.append(xl);
    const yl = sv("text", { x: 14, y: (MT + H - MB) / 2, class: "cr-label", "text-anchor": "middle",
      transform: `rotate(-90 14 ${(MT + H - MB) / 2})` });
    yl.textContent = "error (log scale)"; svg.append(yl);
    hoverLine.setAttribute("y1", MT); hoverLine.setAttribute("y2", H - MB);
    svg.append(hoverLine);
    methods.forEach((m) => svg.append(m.line, m.dots));
  }

  const tip = el("div", "cr-tip"); tip.hidden = true;
  chartWrap.append(svg, tip);

  const legendNote = el("p", "cr-note");
  legendNote.innerHTML =
    "A line stops when the error reaches the limit of double precision (about 10<sup>−16</sup>).";
  const status = el("p", "cr-status");
  status.setAttribute("aria-live", "polite");

  root.append(controls, rows, chartWrap, legendNote, status);

  // ---------- state ----------
  let K = 0, timer = null;

  function lastIndex(m) { return Math.min(K, m.done); }

  function render() {
    kLabel.textContent = "k = " + K;
    slider.value = K;
    methods.forEach((m) => {
      const x = m.xs[K], e = m.err[K];
      const c = correctDecimals(x);
      m.okSpan.textContent = c.s.slice(0, c.prefix);
      m.restSpan.textContent = c.s.slice(c.prefix);
      m.errSpan.textContent = e < FLOOR ? "error < 10⁻¹⁵" : "error " + e.toExponential(1).replace("e-", "e−");
      m.digSpan.textContent = c.n === 1 ? "1 correct decimal" : c.n + " correct decimals";
      const last = lastIndex(m);
      const pts = [];
      m.dots.replaceChildren();
      for (let k = 0; k <= last; k++) {
        const px = xs(k), py = ys(m.err[k]);
        pts.push(px.toFixed(1) + "," + py.toFixed(1));
        m.dots.append(sv("circle", { cx: px.toFixed(1), cy: py.toFixed(1), r: k === last ? 4.5 : 2.2,
          class: k === last ? "cr-dot cr-dot-last" : "cr-dot" }));
      }
      m.line.setAttribute("points", pts.join(" "));
    });
    status.textContent = message();
  }

  function message() {
    if (K === 0) return "Step 0: the starting guesses. Press Play.";
    const notes = [];
    methods.forEach((m) => {
      if (m.done === K) notes.push(m.name + (m.detail ? ", " + m.detail : "") +
        ": the error has reached the limit of double precision after " + K + " steps.");
    });
    if (notes.length) return "Step " + K + ". " + notes.join(" ");
    if (K === N) return "Step " + N + ". Gradient descent with a shrinking rate is still at " +
      methods[0].err[N].toExponential(1).replace("e-", "e−") + ".";
    return "Step " + K + ".";
  }

  function stop() {
    clearInterval(timer); timer = null;
    playBtn.textContent = PLAY + (K >= N ? "Replay" : "Play");
  }
  function tick() {
    if (K >= N) { stop(); return; }
    K++; render();
    if (K >= N) stop();
  }
  playBtn.addEventListener("click", () => {
    if (timer) { stop(); return; }
    if (K >= N) { K = 0; render(); }
    playBtn.textContent = "❚❚ Pause";
    timer = setInterval(tick, Number(speed.value));
  });
  speed.addEventListener("change", () => {
    if (timer) { clearInterval(timer); timer = setInterval(tick, Number(speed.value)); }
  });
  stepBtn.addEventListener("click", () => { if (timer) stop(); if (K < N) { K++; render(); } stop(); });
  resetBtn.addEventListener("click", () => { stop(); K = 0; render(); stop(); });
  slider.addEventListener("input", () => { if (timer) stop(); K = Number(slider.value); render(); stop(); });

  // hover: read the errors at one step
  function showTip(evt) {
    const r = svg.getBoundingClientRect();
    const sx = ((evt.clientX - r.left) / r.width) * W;
    let k = Math.round(((sx - ML) / (W - ML - MR)) * N);
    if (k < 0 || k > N || K === 0) { hideTip(); return; }
    k = Math.min(k, K);
    hoverLine.setAttribute("x1", xs(k)); hoverLine.setAttribute("x2", xs(k));
    hoverLine.setAttribute("visibility", "visible");
    tip.replaceChildren(el("div", "cr-tip-h", "step k = " + k));
    methods.forEach((m) => {
      const line = el("div", "cr-tip-r");
      const sw = el("span", "cr-swatch"); sw.style.background = m.color;
      const e = m.err[k];
      line.append(sw, el("span", null, m.rate + ": " +
        (e < FLOOR ? "< 10⁻¹⁵" : e.toExponential(1).replace("e-", "e−"))));
      tip.append(line);
    });
    tip.hidden = false;
    const px = (xs(k) / W) * r.width;
    const left = px + 12 + tip.offsetWidth > r.width ? px - 12 - tip.offsetWidth : px + 12;
    tip.style.left = Math.max(0, left) + "px";
    tip.style.top = "8px";
  }
  function hideTip() { tip.hidden = true; hoverLine.setAttribute("visibility", "hidden"); }
  svg.addEventListener("pointermove", showTip);
  svg.addEventListener("pointerleave", hideTip);

  buildChart();
  render();
  if (window.ResizeObserver) {
    let lastWidth = chartWrap.clientWidth;
    new ResizeObserver(() => {
      const w = chartWrap.clientWidth;
      if (Math.abs(w - lastWidth) < 4) return;
      lastWidth = w; hideTip(); buildChart(); render();
    }).observe(chartWrap);
  }
})();
