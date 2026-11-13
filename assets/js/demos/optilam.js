/* OptiLAM page demos.
   1. Live GA nesting: a browser re-implementation of OptiLAM's GA (ga-core.js) running on the real layer masks of the
      Bracket job, next to the software's own recorded result and convergence curve.
   2. Nested outputs: the real vector sheets from the GA run, with the real batch report numbers. */
(function () {
  const G = window.OPTILAM_GA, SH = window.OPTILAM_SHEETS, A = window.OptiGA;
  if (!G || !SH || !A) return;

  let T = window.SK.tokens();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const $ = (id) => document.getElementById(id);
  function setupCanvas(cv, w, h) { cv.width = w * dpr; cv.height = h * dpr; const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); return c; }
  const partColors = () => [T.accent, T.sage, T.sand, T.ink2];
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }

  /* ------------------------------------------------------------------ live GA */
  const gaCv = $("gaCanvas"), chCv = $("gaChart");
  const GW = 600, CW = 560, CH = 190;
  const gx = setupCanvas(gaCv, GW, GW), cx = setupCanvas(chCv, CW, CH);
  const N = G.canvas, CELL = GW / N;
  const ui = {
    gen: $("gaGen"), evals: $("gaEvals"), fit: $("gaFit"), overlap: $("gaOverlap"), canvasU: $("gaCanvasU"), bboxU: $("gaBboxU"),
    state: $("gaState"), play: $("gaPlay"), restart: $("gaRestart"), note: $("gaNote"),
  };

  let sheet = "1", P, ga, playing = false, speed = 1, view = "live", dirty = true, visible = false, started = false, doneFlag = false, refineLeft = 0;
  const REFINE = 500;

  function resultGenes() {
    const f = G.sheets[sheet].final, g = new Int16Array(P.n * 3);
    f.forEach((p, i) => { g[i * 3] = p[0]; g[i * 3 + 1] = p[1]; g[i * 3 + 2] = G.rotations.indexOf(p[2]); });
    return g;
  }

  function newRun() {
    P = A.makeProblem(G, sheet);
    ga = new A.GA(P);
    doneFlag = false; refineLeft = REFINE; dirty = true;
    $("gaLayers").textContent = P.n + " layers";
    ui.play.textContent = playing ? "Pause" : "Run GA";
  }

  function drawLayout(genes) {
    const counts = new Uint8Array(N * N);
    let oob = 0;
    for (let i = 0; i < P.n; i++) {
      const m = P.layers[i][genes[i * 3 + 2]], x0 = genes[i * 3], y0 = genes[i * 3 + 1];
      for (let k = 0; k < m.xs.length; k++) {
        const x = x0 + m.xs[k], y = y0 + m.ys[k];
        if (x < 0 || x >= N || y < 0 || y >= N) { oob++; continue; }
        counts[y * N + x]++;
      }
    }
    gx.fillStyle = T.bg; gx.fillRect(0, 0, GW, GW);
    gx.strokeStyle = T.line; gx.lineWidth = 1;
    for (let k = 0; k <= 10; k++) {
      const p = Math.round(k * GW / 10) + 0.5;
      gx.beginPath(); gx.moveTo(p, 0); gx.lineTo(p, GW); gx.moveTo(0, p); gx.lineTo(GW, p); gx.stroke();
    }
    const cols = partColors();
    for (let i = 0; i < P.n; i++) {
      const m = P.layers[i][genes[i * 3 + 2]], x0 = genes[i * 3], y0 = genes[i * 3 + 1];
      gx.fillStyle = cols[i % cols.length];
      gx.globalAlpha = 0.85;
      for (let k = 0; k < m.xs.length; k++) {
        const x = x0 + m.xs[k], y = y0 + m.ys[k];
        if (x < 0 || x >= N || y < 0 || y >= N) continue;
        gx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }
    gx.globalAlpha = 1;
    gx.fillStyle = T.danger;
    for (let idx = 0; idx < counts.length; idx++) {
      if (counts[idx] > 1) gx.fillRect((idx % N) * CELL, ((idx / N) | 0) * CELL, CELL, CELL);
    }
    if (oob > 0) { gx.strokeStyle = T.danger; gx.lineWidth = 4; gx.strokeRect(2, 2, GW - 4, GW - 4); }
    gx.font = "500 11px " + T.mono; gx.fillStyle = T.ink3; gx.textBaseline = "top"; gx.textAlign = "left";
    gx.fillText("400 × 400 mm sheet · 4 mm per pixel", 10, 8);
  }

  function drawChart() {
    const cvs = G.curves[sheet].pts;
    const maxE = Math.max(25000, ga.evals * 1.05, cvs[cvs.length - 1][0] * 1.05);
    const yMin = -3000, yMax = 9000, L = 52, R = 10, TP = 12, B = 40;
    const X = (e) => L + (e / maxE) * (CW - L - R), Y = (v) => TP + (1 - (v - yMin) / (yMax - yMin)) * (CH - TP - B);
    cx.fillStyle = T.surface; cx.fillRect(0, 0, CW, CH);
    cx.font = "11px " + T.mono; cx.textBaseline = "middle"; cx.textAlign = "right";
    cx.lineWidth = 1;
    [-2000, 0, 3000, 6000, 9000].forEach((v) => {
      cx.strokeStyle = v === 0 ? T.lineStrong : T.line;
      cx.beginPath(); cx.moveTo(L, Math.round(Y(v)) + 0.5); cx.lineTo(CW - R, Math.round(Y(v)) + 0.5); cx.stroke();
      cx.fillStyle = T.ink3; cx.fillText(String(v), L - 8, Y(v));
    });
    cx.textAlign = "center"; cx.textBaseline = "top";
    const step = maxE > 60000 ? 20000 : 5000;
    for (let e = 0; e <= maxE; e += step) { cx.fillStyle = T.ink3; cx.fillText(e === 0 ? "0" : e / 1000 + "k", X(e), CH - B + 8); }
    cx.textAlign = "center"; cx.fillText("evaluations", (L + CW - R) / 2, CH - 14);

    function stepLine(pts, endE) {
      cx.beginPath();
      pts.forEach((p, i) => { const x = X(p[0]), y = Y(p[1]); if (i === 0) cx.moveTo(x, y); else { cx.lineTo(x, Y(pts[i - 1][1])); cx.lineTo(x, y); } });
      const last = pts[pts.length - 1];
      cx.lineTo(X(endE), Y(last[1]));
    }
    // software's recorded run for this sheet
    cx.setLineDash([4, 4]); cx.strokeStyle = T.ink3; cx.lineWidth = 1.5;
    stepLine(cvs, cvs[cvs.length - 1][0]); cx.stroke(); cx.setLineDash([]);
    // this browser run
    if (view === "live" && ga.history.length) {
      cx.strokeStyle = T.accent; cx.lineWidth = 2;
      stepLine(ga.history, ga.evals); cx.stroke();
    }
    // legend
    cx.textAlign = "left"; cx.textBaseline = "middle";
    cx.strokeStyle = T.accent; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(L + 8, TP + 8); cx.lineTo(L + 26, TP + 8); cx.stroke();
    cx.fillStyle = T.ink2; cx.fillText("this run", L + 32, TP + 8);
    cx.setLineDash([4, 4]); cx.strokeStyle = T.ink3; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(L + 100, TP + 8); cx.lineTo(L + 118, TP + 8); cx.stroke(); cx.setLineDash([]);
    cx.fillText("OptiLAM's recorded run", L + 124, TP + 8);
  }

  function updateStats() {
    const rep = G.report[+sheet - 1];
    if (view === "result") {
      const g = resultGenes(), o = {};
      A.evaluate(P, g, o);
      ui.gen.textContent = fmt(G.curves[sheet].gens || 0);
      ui.evals.textContent = fmt(G.curves[sheet].pts[G.curves[sheet].pts.length - 1][0]);
      ui.fit.textContent = fmt(o.fitness);
      ui.overlap.textContent = o.overlap + " px";
      ui.canvasU.textContent = rep.canvas.toFixed(1) + "%";
      ui.bboxU.textContent = rep.bbox.toFixed(1) + "%";
      ui.state.textContent = "RECORDED · " + rep.time;
      ui.state.className = "";
      return;
    }
    const b = ga.best.info || {};
    ui.gen.textContent = fmt(ga.gen);
    ui.evals.textContent = fmt(ga.evals);
    ui.fit.textContent = fmt(ga.best.fitness);
    ui.overlap.textContent = (b.overlap != null ? b.overlap : 0) + " px";
    ui.canvasU.textContent = (b.totA ? (b.totA / (N * N) * 100).toFixed(1) : "0.0") + "%";
    ui.bboxU.textContent = b.bboxArea ? (b.totA / b.bboxArea * 100).toFixed(1) + "%" : "--";
    let s, cls = "";
    if (doneFlag) { s = "CONVERGED"; cls = "on"; }
    else if (ga.firstFeasible !== null) { s = "REFINING " + (REFINE - refineLeft) + "/" + REFINE; cls = "on"; }
    else { s = playing ? "SEARCHING" : "READY"; cls = "warn"; }
    ui.state.textContent = s; ui.state.className = cls;
  }

  let lastBest = -Infinity;
  function runGenerations(budgetMs) {
    const t0 = performance.now();
    let n = 0;
    while (n < speed && !doneFlag) {
      ga.step(); n++;
      if (ga.firstFeasible !== null) { refineLeft--; if (refineLeft <= 0) { doneFlag = true; playing = false; ui.play.textContent = "Run again"; } }
      if (ga.gen >= 10000) { doneFlag = true; playing = false; }
      if (performance.now() - t0 > budgetMs) break;
    }
    if (ga.best.fitness !== lastBest) { lastBest = ga.best.fitness; dirty = true; }
  }

  function frame() {
    if (visible) {
      if (view === "live" && playing && !doneFlag) runGenerations(10);
      if (dirty) {
        drawLayout(view === "live" ? (ga.best.genes || ga.pop[0]) : resultGenes());
        dirty = false;
      }
      updateStats(); drawChart();
    }
    requestAnimationFrame(frame);
  }

  function setView(v) {
    view = v; dirty = true;
    document.querySelectorAll("#gaView button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
    ui.note.textContent = v === "live"
      ? "Parts are drawn as 4 mm pixel masks that already include the 10 mm kerf margin. Red marks overlap."
      : "OptiLAM's own best_layout.csv for this sheet, scored by the same fitness function. This is what the desktop app produced.";
  }

  $("gaSheets").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    sheet = b.dataset.sheet; lastBest = -Infinity;
    $("gaSheets").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    newRun(); setView(view);
  }));
  $("gaView").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  $("gaSpeed").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    speed = +b.dataset.speed;
    $("gaSpeed").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));
  ui.play.addEventListener("click", () => {
    if (view !== "live") setView("live");
    if (doneFlag) { lastBest = -Infinity; newRun(); }
    playing = !playing; started = true;
    ui.play.textContent = playing ? "Pause" : "Run GA";
  });
  ui.restart.addEventListener("click", () => { lastBest = -Infinity; if (view !== "live") setView("live"); newRun(); playing = true; started = true; ui.play.textContent = "Pause"; });

  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible && !started && !window.SK.reducedMotion) { playing = true; started = true; ui.play.textContent = "Pause"; }
  }, { threshold: 0.3 }).observe($("gaDemo"));

  window.addEventListener("sk:theme", () => { T = window.SK.tokens(); dirty = true; sheetDirty = true; });

  /* ------------------------------------------------------------- nested outputs */
  const shCv = $("sheetCanvas"), sx = setupCanvas(shCv, 600, 600);
  let sel = 1, sheetDirty = true;
  const barsEl = $("sheetBars");
  const maxCanvas = Math.max(...G.report.map((r) => r.canvas));

  G.report.forEach((r) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "bar-col"; b.dataset.sheet = r.sheet;
    b.setAttribute("aria-pressed", String(r.sheet === 1));
    b.setAttribute("aria-label", "Sheet " + r.sheet + ", " + r.canvas.toFixed(1) + "% canvas utilisation");
    b.innerHTML = '<span class="bar-fill" style="height:' + Math.max(4, r.canvas / 50 * 100) + '%"></span><span class="bar-n">' + r.sheet + "</span>";
    b.addEventListener("click", () => { sel = r.sheet; sheetDirty = true; barsEl.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(+x.dataset.sheet === sel))); });
    barsEl.appendChild(b);
  });

  function drawSheet() {
    const layers = SH[sel - 1], S = 600 / 400;
    sx.fillStyle = T.bg; sx.fillRect(0, 0, 600, 600);
    sx.strokeStyle = T.line; sx.lineWidth = 1;
    for (let k = 0; k <= 8; k++) { const p = Math.round(k * 75 * S) + 0.5; sx.beginPath(); sx.moveTo(p, 0); sx.lineTo(p, 600); sx.moveTo(0, p); sx.lineTo(600, p); sx.stroke(); }
    const cols = partColors();
    layers.forEach((l, i) => {
      sx.beginPath();
      l.p.forEach((poly) => {
        for (let k = 0; k < poly.length; k += 2) { const x = poly[k] * S, y = poly[k + 1] * S; k === 0 ? sx.moveTo(x, y) : sx.lineTo(x, y); }
        sx.closePath();
      });
      sx.fillStyle = cols[i % cols.length]; sx.globalAlpha = 0.85; sx.fill("evenodd"); sx.globalAlpha = 1;
      sx.strokeStyle = T.ink; sx.lineWidth = 0.8; sx.stroke();
    });
    sx.font = "500 11px " + T.mono; sx.fillStyle = T.ink3; sx.textBaseline = "top"; sx.textAlign = "left";
    sx.fillText("sheet_" + String(sel).padStart(3, "0") + ".svg · 400 × 400 mm", 10, 8);
    const r = G.report[sel - 1], c = G.curves[sel];
    $("shLayers").textContent = r.layers + " (IDs " + r.first + "–" + r.last + ")";
    $("shCanvas").textContent = r.canvas.toFixed(1) + "%";
    $("shBbox").textContent = r.bbox.toFixed(1) + "%";
    $("shTime").textContent = r.time;
    $("shGens").textContent = c.gens ? fmt(c.gens) : "--";
    $("shEvals").textContent = fmt(c.pts[c.pts.length - 1][0]);
  }

  function sheetFrame() { if (sheetDirty) { drawSheet(); sheetDirty = false; } requestAnimationFrame(sheetFrame); }

  /* ----------------------------------------------------------------- screenshots */
  const dlg = $("shotDialog");
  document.querySelectorAll("[data-shot]").forEach((b) => b.addEventListener("click", () => {
    $("shotImg").src = b.dataset.shot; $("shotImg").alt = b.dataset.alt || "";
    $("shotCap").textContent = b.dataset.cap || "";
    dlg.showModal();
  }));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());

  /* ------------------------------------------------------------------------ go */
  newRun(); setView("live");
  requestAnimationFrame(frame); requestAnimationFrame(sheetFrame);
})();
