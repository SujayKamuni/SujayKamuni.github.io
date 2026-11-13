/* OptiLAM GA nesting core (browser re-implementation).
   Same problem as the desktop app: each layer is a 1-bit mask on a 100 x 100 canvas (4 mm per pixel, kerf baked in),
   a chromosome stores X, Y and one of 8 rotations per layer, and fitness follows FitnessEvaluator.cs:
     overlap > 0   ->  fitness = -overlap
     overlap = 0   ->  fitness = (canvas area - bounding-box area) + utilisation * 10000
   Overlap counts any part pixel that lands on another part or falls off the canvas.
   Population 50, one elite, tournament selection, about 8% gene mutation (the settings documented for the app). */
(function (root) {
  "use strict";

  function decodeMask(m) {
    const bits = typeof atob === "function" ? Uint8Array.from(atob(m.d), (c) => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(m.d, "base64"));
    const xs = [], ys = [];
    for (let i = 0; i < m.w * m.h; i++) {
      if (bits[i >> 3] & (1 << (i & 7))) { xs.push(i % m.w); ys.push((i / m.w) | 0); }
    }
    return { w: m.w, h: m.h, xs: Int16Array.from(xs), ys: Int16Array.from(ys), area: xs.length };
  }

  function makeProblem(G, sheetKey) {
    const sd = G.sheets[sheetKey];
    return {
      N: G.canvas,
      rotations: G.rotations,
      n: sd.layers.length,
      layers: sd.layers.map((rots) => rots.map(decodeMask)),
      scratch: new Uint8Array(G.canvas * G.canvas),
    };
  }

  function evaluate(P, genes, out) {
    const N = P.N, cv = P.scratch;
    cv.fill(0);
    let totA = 0, union = 0, minX = N, maxX = -1, minY = N, maxY = -1;
    for (let i = 0; i < P.n; i++) {
      const m = P.layers[i][genes[i * 3 + 2]];
      totA += m.area;
      const x0 = genes[i * 3], y0 = genes[i * 3 + 1];
      const xs = m.xs, ys = m.ys;
      for (let k = 0; k < xs.length; k++) {
        const x = x0 + xs[k], y = y0 + ys[k];
        if (x < 0 || x >= N || y < 0 || y >= N) continue;
        const idx = y * N + x;
        if (cv[idx] === 0) {
          cv[idx] = 1; union++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    const overlap = totA - union;
    let fitness, bboxArea = 0;
    if (overlap > 0) {
      fitness = -overlap;
    } else {
      bboxArea = (maxX - minX + 1) * (maxY - minY + 1);
      fitness = (N * N - bboxArea) + (totA / bboxArea) * 10000;
    }
    if (out) { out.fitness = fitness; out.overlap = overlap; out.totA = totA; out.bboxArea = bboxArea; out.union = union; }
    return fitness;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function GA(P, opts) {
    opts = opts || {};
    this.P = P;
    this.popSize = opts.popSize || 50;
    this.mutRate = opts.mutRate || 0.08;
    this.crossRate = opts.crossRate || 0.9;
    this.tournament = opts.tournament || 3;
    this.rnd = mulberry32(opts.seed != null ? opts.seed : (Math.random() * 2 ** 31) | 0);
    this.reset();
  }

  GA.prototype.randomGenes = function () {
    const P = this.P, g = new Int16Array(P.n * 3), r = this.rnd;
    for (let i = 0; i < P.n; i++) {
      g[i * 3] = (r() * P.N) | 0;
      g[i * 3 + 1] = (r() * P.N) | 0;
      g[i * 3 + 2] = (r() * 8) | 0;
    }
    return g;
  };

  GA.prototype.reset = function () {
    this.gen = 0; this.evals = 0; this.history = []; this.firstFeasible = null; this.sinceImprove = 0;
    this.pop = []; this.fit = new Float64Array(this.popSize);
    this.best = { genes: null, fitness: -Infinity };
    this.info = {};
    for (let i = 0; i < this.popSize; i++) {
      const g = this.randomGenes();
      this.pop.push(g);
      this.fit[i] = this.score(g);
    }
  };

  GA.prototype.score = function (genes) {
    const f = evaluate(this.P, genes, this.info);
    this.evals++;
    if (f > this.best.fitness) {
      this.best.fitness = f;
      this.best.genes = Int16Array.from(genes);
      this.best.info = { overlap: this.info.overlap, totA: this.info.totA, bboxArea: this.info.bboxArea, union: this.info.union };
      this.history.push([this.evals, f]);
      this.sinceImprove = 0;
      if (f > 0 && this.firstFeasible === null) this.firstFeasible = this.evals;
    }
    return f;
  };

  GA.prototype.pick = function () {
    const r = this.rnd, n = this.popSize;
    let b = (r() * n) | 0;
    for (let t = 1; t < this.tournament; t++) {
      const c = (r() * n) | 0;
      if (this.fit[c] > this.fit[b]) b = c;
    }
    return this.pop[b];
  };

  GA.prototype.step = function () {
    const P = this.P, r = this.rnd, n = this.popSize, L = P.n * 3;
    let ei = 0;
    for (let i = 1; i < n; i++) if (this.fit[i] > this.fit[ei]) ei = i;
    const next = [this.pop[ei]], nf = [this.fit[ei]];
    while (next.length < n) {
      const a = this.pick(), b = this.pick();
      const c = Int16Array.from(a);
      if (r() < this.crossRate) {
        for (let i = 0; i < P.n; i++) {
          if (r() < 0.5) { c[i * 3] = b[i * 3]; c[i * 3 + 1] = b[i * 3 + 1]; c[i * 3 + 2] = b[i * 3 + 2]; }
        }
      }
      for (let k = 0; k < L; k++) {
        if (r() >= this.mutRate) continue;
        const kind = k % 3;
        if (kind === 2) c[k] = (r() * 8) | 0;
        else if (r() < 0.5) c[k] = (r() * P.N) | 0;
        else c[k] = Math.max(0, Math.min(P.N - 1, c[k] + ((r() * 13) | 0) - 6));
      }
      next.push(c); nf.push(this.score(c));
    }
    this.pop = next;
    this.fit = Float64Array.from(nf);
    this.gen++;
    this.sinceImprove++;
  };

  root.OptiGA = { makeProblem, evaluate, GA };
  if (typeof module !== "undefined") module.exports = root.OptiGA;
})(typeof window !== "undefined" ? window : globalThis);
