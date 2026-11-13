/* VR F1 AI driver, re-created for the browser.
   The racing line is a closed Catmull-Rom spline through the waypoints. The driver
   finds its place on the spline, steers toward a speed-dependent lookahead point
   (pure pursuit), and plans speed from the curvature ahead, so it brakes before
   corners and accelerates out of them. Click the track to add waypoints. */
(function () {
  const cv = document.getElementById("f1Canvas");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const W = 960, H = 520;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.scale(dpr, dpr);

  const ui = {
    speed: document.getElementById("f1Speed"),
    steer: document.getElementById("f1Steer"),
    thr: document.getElementById("f1Thr"),
    brk: document.getElementById("f1Brk"),
    lap: document.getElementById("f1Lap"),
    last: document.getElementById("f1LastLap"),
    mode: document.getElementById("f1Mode"),
  };

  const DEFAULT = [[150, 120], [430, 82], [700, 100], [850, 190], [820, 330], [640, 300], [520, 420], [300, 440], [140, 380], [96, 240]];
  let wps, line, lens, total, car, nearest, lap, lapStart, lastLap, trail;
  let T = window.SK.tokens();
  window.addEventListener("sk:theme", () => { T = window.SK.tokens(); });

  const WB = 26, MAX_STEER = 0.55, VMAX = 270, A_LAT = 950, A_THR = 230, A_BRK = 520;

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return [
      0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    ];
  }

  function build() {
    line = [];
    const n = wps.length;
    if (n < 3) { line = wps.map((p) => p.slice()); }
    else {
      for (let i = 0; i < n; i++) {
        const p0 = wps[(i - 1 + n) % n], p1 = wps[i], p2 = wps[(i + 1) % n], p3 = wps[(i + 2) % n];
        const seg = Math.max(8, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 6));
        for (let s = 0; s < seg; s++) line.push(catmull(p0, p1, p2, p3, s / seg));
      }
    }
    lens = [0];
    for (let i = 1; i <= line.length; i++) {
      const a = line[i - 1], b = line[i % line.length];
      lens.push(lens[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    total = lens[lens.length - 1];
    nearest = 0;
  }

  function placeCar() {
    const a = line[0], b = line[1] || [a[0] + 1, a[1]];
    car = { x: a[0], y: a[1], h: Math.atan2(b[1] - a[1], b[0] - a[0]), v: 0, steer: 0, thr: 0, brk: 0 };
    lap = 0; lapStart = null; lastLap = null; trail = [];
    nearest = 0;
  }

  function reset() { wps = DEFAULT.map((p) => p.slice()); build(); placeCar(); }

  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function at(i) { const n = line.length; return line[((i % n) + n) % n]; }

  function findNearest() {
    const n = line.length;
    let best = nearest, bd = Infinity;
    for (let k = -30; k <= 60; k++) {
      const i = ((nearest + k) % n + n) % n;
      const p = line[i], d = (p[0] - car.x) ** 2 + (p[1] - car.y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    if (bd > 120 * 120) {
      for (let i = 0; i < n; i++) {
        const p = line[i], d = (p[0] - car.x) ** 2 + (p[1] - car.y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }

  function aheadIndex(from, dist) {
    let i = from, acc = 0;
    const n = line.length;
    while (acc < dist && i - from < n) {
      const a = at(i), b = at(i + 1);
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      i++;
    }
    return i;
  }

  function heading(i) { const a = at(i), b = at(i + 2); return Math.atan2(b[1] - a[1], b[0] - a[0]); }

  let look = null;
  function update(dt) {
    if (line.length < 2) {
      car.v = Math.max(0, car.v - A_BRK * dt); car.thr = 0; car.brk = car.v > 0 ? 1 : 0;
      integrate(dt); return;
    }
    const prev = nearest;
    nearest = findNearest();
    if (lapStart === null && car.v > 5) lapStart = performance.now();
    if (line.length > 20 && prev > line.length * 0.8 && nearest < line.length * 0.2) {
      lap++;
      const now = performance.now();
      lastLap = (now - lapStart) / 1000;
      lapStart = now;
    }

    // Pure pursuit toward a lookahead point that moves further out with speed.
    const L = 46 + car.v * 0.32;
    const li = aheadIndex(nearest, L);
    look = at(li);
    const alpha = wrap(Math.atan2(look[1] - car.y, look[0] - car.x) - car.h);
    const ld = Math.max(10, Math.hypot(look[0] - car.x, look[1] - car.y));
    const target = Math.max(-MAX_STEER, Math.min(MAX_STEER, Math.atan(2 * WB * Math.sin(alpha) / ld)));
    car.steer += (target - car.steer) * Math.min(1, dt * 10);

    // Speed plan: find the tightest curvature in the braking window ahead and the
    // fastest speed that corner allows, then check if braking is needed now.
    const window_ = 60 + car.v * car.v / (2 * A_BRK);
    let vt = VMAX;
    const steps = 8;
    for (let s = 1; s <= steps; s++) {
      const d = window_ * s / steps;
      const i0 = aheadIndex(nearest, d), i1 = aheadIndex(i0, 30);
      const k = Math.abs(wrap(heading(i1) - heading(i0))) / 30;
      const vCorner = k > 1e-4 ? Math.sqrt(A_LAT / k) : VMAX;
      const vAllowed = Math.sqrt(vCorner * vCorner + 2 * A_BRK * Math.max(0, d - 20));
      vt = Math.min(vt, vAllowed, VMAX);
    }
    if (car.v < vt - 2) { car.v = Math.min(vt, car.v + A_THR * dt); car.thr = 1; car.brk = 0; }
    else if (car.v > vt + 2) { car.v = Math.max(vt, car.v - A_BRK * dt); car.thr = 0; car.brk = 1; }
    else { car.thr = 0.35; car.brk = 0; }
    integrate(dt);
  }

  function integrate(dt) {
    car.h += car.v * Math.tan(car.steer) / WB * dt;
    car.x += Math.cos(car.h) * car.v * dt;
    car.y += Math.sin(car.h) * car.v * dt;
    trail.push([car.x, car.y, car.brk]);
    if (trail.length > 140) trail.shift();
  }

  function path(points, closed) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (closed) ctx.closePath();
  }

  function drawCar() {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.h);
    ctx.fillStyle = T.ink;
    // wheels
    [[-9, -8], [-9, 8], [9, -8], [9, 8]].forEach(([x, y]) => ctx.fillRect(x - 3.5, y - 2.5, 7, 5));
    // body, wings
    ctx.fillStyle = T.accent;
    ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(6, -4); ctx.lineTo(-12, -4.5); ctx.lineTo(-12, 4.5); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
    ctx.fillRect(14, -7, 3, 14);
    ctx.fillRect(-15, -6, 3, 12);
    ctx.fillStyle = T.ink;
    ctx.beginPath(); ctx.arc(-1, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    if (car.brk) { ctx.fillStyle = T.danger; ctx.fillRect(-16, -2, 2, 4); }
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = T.line; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

    const closed = wps.length >= 3;
    if (line.length > 1) {
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      path(line, closed); ctx.strokeStyle = T.lineStrong; ctx.lineWidth = 38; ctx.stroke();
      path(line, closed); ctx.strokeStyle = T.surface2; ctx.lineWidth = 34; ctx.stroke();
      path(line, closed); ctx.strokeStyle = T.accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // start line
      const a = line[0], b = line[1];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      ctx.strokeStyle = T.ink3; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a[0] + Math.cos(ang) * 17, a[1] + Math.sin(ang) * 17); ctx.lineTo(a[0] - Math.cos(ang) * 17, a[1] - Math.sin(ang) * 17); ctx.stroke();
    }

    // trail: sage on throttle, sand under braking
    for (let i = 1; i < trail.length; i++) {
      ctx.strokeStyle = trail[i][2] ? T.sand : T.sage;
      ctx.globalAlpha = (i / trail.length) * 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.font = "500 11px " + T.mono; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    wps.forEach((p, i) => {
      ctx.fillStyle = T.surface; ctx.strokeStyle = T.ink3; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = T.ink2; ctx.fillText(String(i + 1), p[0], p[1] + 0.5);
    });

    if (look && line.length > 1) {
      ctx.strokeStyle = T.accent; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(car.x, car.y); ctx.lineTo(look[0], look[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(look[0], look[1], 4, 0, Math.PI * 2); ctx.fill();
    }
    drawCar();

    if (wps.length < 2) {
      ctx.fillStyle = T.ink2; ctx.font = "500 14px " + T.mono;
      ctx.fillText("Click to place at least 3 waypoints", W / 2, H / 2);
    }
  }

  function hud() {
    ui.speed.textContent = Math.round(car.v * 1.2) + " km/h";
    ui.steer.textContent = Math.round(car.steer * 180 / Math.PI) + "°";
    ui.thr.style.width = Math.round(car.thr * 100) + "%";
    ui.brk.style.width = Math.round(car.brk * 100) + "%";
    ui.lap.textContent = String(lap);
    ui.last.textContent = lastLap ? lastLap.toFixed(2) + " s" : "--";
    ui.mode.textContent = car.brk ? "BRAKING" : car.thr >= 1 ? "THROTTLE" : car.v < 1 ? "IDLE" : "COAST";
    ui.mode.className = car.brk ? "warn" : car.thr >= 1 ? "on" : "";
  }

  let last = 0, visible = true, hudTick = 0;
  function frame(now) {
    const dt = last ? Math.min(0.04, (now - last) / 1000) : 0.016;
    last = now;
    if (visible) {
      update(dt); draw();
      if ((hudTick += dt) > 0.08) { hud(); hudTick = 0; }
    }
    requestAnimationFrame(frame);
  }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(cv);

  cv.addEventListener("click", (e) => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    // insert the new waypoint between the closest existing pair so the loop stays tidy
    if (wps.length >= 3) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < wps.length; i++) {
        const a = wps[i], b = wps[(i + 1) % wps.length];
        const d = Math.hypot(x - a[0], y - a[1]) + Math.hypot(x - b[0], y - b[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d < bd) { bd = d; bi = i; }
      }
      wps.splice(bi + 1, 0, [x, y]);
    } else {
      wps.push([x, y]);
    }
    const wasEmpty = line.length < 2;
    build();
    if (wasEmpty && line.length >= 2) placeCar();
    else nearest = findNearest();
  });
  document.getElementById("f1Reset").addEventListener("click", reset);
  document.getElementById("f1Clear").addEventListener("click", () => { wps = []; build(); });

  reset();
  requestAnimationFrame(frame);
})();
