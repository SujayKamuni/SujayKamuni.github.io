/* "Fly the drone": an opt-in mini game, opened from the footer.
   Fly through eight gates in order; each one unlocks a skill. */
(function () {
  const dlg = document.getElementById("game");
  const openBtn = document.querySelector("[data-open-game]");
  if (!dlg || !openBtn) return;
  const cv = document.getElementById("gameCanvas");
  const ctx = cv.getContext("2d");
  const W = cv.width, H = cv.height;
  const scoreEl = document.getElementById("gameScore");
  const timeEl = document.getElementById("gameTime");
  const hintEl = document.getElementById("gameHint");
  const skillsEl = document.getElementById("gameSkills");

  const GATES = [
    [170, 120, "ROS 2"], [320, 360, "PyTorch"], [470, 130, "Unity"], [620, 370, "YOLO"],
    [780, 140, "ESP32"], [810, 360, "SLAM"], [545, 250, "OpenCV"], [270, 250, "C#"],
  ];
  const R = 30;
  let T = window.SK.tokens();
  window.addEventListener("sk:theme", () => { T = window.SK.tokens(); });

  let d, gate, started, t0, elapsed, done, keys = {}, pointer = null, raf = null, spin = 0;

  function best() { try { return parseFloat(localStorage.getItem("sk-drone-best")) || null; } catch (e) { return null; } }
  function saveBest(v) { try { localStorage.setItem("sk-drone-best", String(v)); } catch (e) { /* ignore */ } }

  function reset() {
    d = { x: 80, y: 420, vx: 0, vy: 0 };
    gate = 0; started = false; elapsed = 0; done = false;
    skillsEl.innerHTML = "";
    scoreEl.textContent = "0 / " + GATES.length;
    timeEl.textContent = "0.0 s";
    const b = best();
    hintEl.textContent = (b ? "Best " + b.toFixed(1) + " s · " : "") + "Arrow keys or WASD. On touch, hold where you want to fly.";
  }

  function input() {
    let ax = 0, ay = 0;
    if (keys.ArrowLeft || keys.a) ax -= 1;
    if (keys.ArrowRight || keys.d) ax += 1;
    if (keys.ArrowUp || keys.w) ay -= 1;
    if (keys.ArrowDown || keys.s) ay += 1;
    if (pointer) {
      const dx = pointer.x - d.x, dy = pointer.y - d.y, m = Math.hypot(dx, dy);
      if (m > 6) { ax = dx / m; ay = dy / m; }
    }
    return [ax, ay];
  }

  function step(dt) {
    const [ax, ay] = input();
    if ((ax || ay) && !started && !done) { started = true; t0 = performance.now(); }
    d.vx += ax * 0.55 * dt; d.vy += ay * 0.55 * dt;
    const drag = Math.pow(0.93, dt);
    d.vx *= drag; d.vy *= drag;
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.x < 24) { d.x = 24; d.vx *= -0.4; }
    if (d.x > W - 24) { d.x = W - 24; d.vx *= -0.4; }
    if (d.y < 24) { d.y = 24; d.vy *= -0.4; }
    if (d.y > H - 24) { d.y = H - 24; d.vy *= -0.4; }

    if (started && !done) {
      elapsed = (performance.now() - t0) / 1000;
      timeEl.textContent = elapsed.toFixed(1) + " s";
      const g = GATES[gate];
      if (Math.hypot(d.x - g[0], d.y - g[1]) < R - 4) {
        const c = document.createElement("span");
        c.className = "chip"; c.textContent = g[2];
        skillsEl.appendChild(c);
        gate++;
        scoreEl.textContent = gate + " / " + GATES.length;
        if (gate === GATES.length) {
          done = true;
          const b = best();
          if (!b || elapsed < b) saveBest(elapsed);
          hintEl.textContent = "All gates in " + elapsed.toFixed(1) + " s" + (!b || elapsed < b ? " · new best" : "") + ". Press R to fly again.";
        }
      }
    }
  }

  function drawDrone(x, y, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.fillStyle = T.ink; ctx.globalAlpha = 0.08;
    ctx.beginPath(); ctx.ellipse(0, 30, 16, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = T.ink2; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(16, 16); ctx.moveTo(16, -16); ctx.lineTo(-16, 16); ctx.stroke();
    [[-16, -16], [16, -16], [-16, 16], [16, 16]].forEach(([px, py], i) => {
      ctx.fillStyle = T.ink2;
      ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(px, py); ctx.rotate(spin + i);
      ctx.globalAlpha = 0.55; ctx.fillStyle = T.accent;
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = T.ink;
    roundRect(-8, -8, 16, 16, 5); ctx.fill();
    ctx.fillStyle = T.sage;
    ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function draw() {
    ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = T.line; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

    // Route preview to the next gate
    if (!done) {
      const g = GATES[gate];
      ctx.setLineDash([3, 6]); ctx.strokeStyle = T.accent; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(g[0], g[1]); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }

    ctx.font = "500 12px " + T.mono;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    GATES.forEach((g, i) => {
      const passed = i < gate, active = i === gate && !done;
      ctx.lineWidth = active ? 3 : 2;
      ctx.strokeStyle = passed ? T.sage : active ? T.accent : T.lineStrong;
      ctx.fillStyle = passed ? T.sageSoft : active ? T.accentSoft : "transparent";
      ctx.beginPath(); ctx.arc(g[0], g[1], R, 0, Math.PI * 2);
      if (passed || active) ctx.fill();
      ctx.stroke();
      ctx.fillStyle = passed ? T.sage : active ? T.accent : T.ink3;
      ctx.fillText(String(i + 1), g[0], g[1]);
      ctx.fillStyle = active ? T.ink : T.ink3;
      ctx.fillText(g[2], g[0], g[1] + R + 14);
    });

    drawDrone(d.x, d.y, Math.max(-0.35, Math.min(0.35, d.vx * 0.05)));

    if (!started && !done) {
      ctx.fillStyle = T.ink2; ctx.font = "500 14px " + T.mono;
      ctx.fillText("Fly to gate 1 to start the clock", W / 2, H - 28);
    }
  }

  let last = 0;
  function loop(now) {
    const dt = last ? Math.min(2.5, (now - last) / 16.67) : 1;
    last = now;
    spin += 0.9 * dt;
    step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function canvasPoint(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  cv.addEventListener("pointerdown", (e) => { pointer = canvasPoint(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (pointer) pointer = canvasPoint(e); });
  ["pointerup", "pointercancel"].forEach((t) => cv.addEventListener(t, () => { pointer = null; }));

  function onKey(e, down) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "w", "a", "s", "d"].includes(k)) {
      keys[k] = down; e.preventDefault();
    }
    if (down && k === "r") reset();
  }
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);

  openBtn.addEventListener("click", () => {
    reset();
    T = window.SK.tokens();
    dlg.showModal();
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    last = 0;
    raf = requestAnimationFrame(loop);
  });
  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", kd);
    window.removeEventListener("keyup", ku);
    keys = {}; pointer = null;
  }
  dlg.addEventListener("close", close);
  dlg.querySelector("[data-close-game]").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
})();
