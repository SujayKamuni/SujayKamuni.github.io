/* Drone companion (homepage only).
   - Hovers over the pad in the hero, and follows the cursor while it is in the hero.
   - Flies down and lands on the pad next to "Contact me" when the contact section is in view.
   - Takes off and loops when a message is sent.
   Only runs with a fine pointer, wide screens, and no reduced-motion preference.
   Otherwise a static drone sits on each pad instead. */
(function () {
  const heroPad = document.getElementById("heroPad");
  const landing = document.getElementById("landingPad");
  if (!heroPad || !landing) return;

  const SVGNS = "http://www.w3.org/2000/svg";
  function droneSvg(cls) {
    const s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("viewBox", "0 0 84 84");
    s.setAttribute("class", cls);
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<use href="#droneShape"/>';
    return s;
  }

  const live = window.SK.finePointer && !window.SK.reducedMotion && window.innerWidth > 860;
  const stateEl = document.getElementById("droneState");
  const altEl = document.getElementById("droneAlt");

  if (!live) {
    heroPad.appendChild(droneSvg("static-drone"));
    const hint = heroPad.querySelector(".drone-hint");
    if (hint) hint.remove();
    return;
  }

  document.body.classList.add("drone-live");
  const drone = droneSvg("drone");
  document.body.appendChild(drone);

  const hero = document.querySelector(".hero");
  const contact = document.getElementById("contact");

  function center(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + window.scrollX + r.width / 2, y: r.top + window.scrollY + r.height / 2 };
  }
  function heroBox() {
    const r = hero.getBoundingClientRect();
    return { l: r.left + window.scrollX, t: r.top + window.scrollY, r: r.right + window.scrollX, b: r.bottom + window.scrollY };
  }

  let mouse = null, inHero = false, contactVisible = false, override = null;
  document.addEventListener("mousemove", (e) => {
    mouse = { x: e.pageX, y: e.pageY };
    const h = heroBox();
    inHero = mouse.x >= h.l && mouse.x <= h.r && mouse.y >= h.t && mouse.y <= h.b;
  });
  document.addEventListener("mouseleave", () => { inHero = false; });

  new IntersectionObserver((es) => {
    es.forEach((en) => { contactVisible = en.isIntersecting; });
  }, { threshold: 0.35 }).observe(contact);

  const start = center(heroPad);
  const pos = { x: start.x, y: start.y };
  const vel = { x: 0, y: 0 };
  let last = performance.now();
  let shownState = "";

  function setState(s, alt) {
    if (s !== shownState) {
      shownState = s;
      if (stateEl) stateEl.textContent = s;
      landing.classList.toggle("landed", s === "LANDED");
      drone.style.setProperty("--rotor-state", s === "LANDED" ? "paused" : "running");
    }
    if (altEl) altEl.textContent = alt.toFixed(1) + " m";
  }

  function frame(now) {
    const dt = Math.min(2.5, (now - last) / 16.67);
    last = now;

    let target, state;
    const pad = center(heroPad);
    if (override) {
      target = override(now);
      if (!target) { override = null; target = pad; }
      state = "DELIVERING";
    } else if (contactVisible) {
      target = center(landing);
      target.y -= 3;
      state = Math.hypot(target.x - pos.x, target.y - pos.y) < 5 && Math.hypot(vel.x, vel.y) < 0.6 ? "LANDED" : "INBOUND";
    } else if (inHero && mouse) {
      const h = heroBox();
      target = {
        x: Math.min(h.r - 50, Math.max(h.l + 50, mouse.x + 56)),
        y: Math.min(h.b - 50, Math.max(h.t + 50, mouse.y - 44)),
      };
      state = "TRACKING";
    } else {
      target = pad;
      state = "HOVER";
    }

    // If the drone is far off-screen but its target is on-screen, bring it in from the nearest
    // viewport edge instead of making the visitor wait for a long flight down the page.
    const vh = window.innerHeight;
    if (Math.abs(pos.y - target.y) > vh * 1.2) {
      pos.y = target.y + (pos.y < target.y ? -vh * 0.75 : vh * 0.75);
      pos.x = target.x + (pos.x < target.x ? -220 : 220);
      vel.x = 0; vel.y = 0;
    }

    // Spring with damping, speed capped so long flights look like flying, not teleporting.
    vel.x += (target.x - pos.x) * 0.012 * dt;
    vel.y += (target.y - pos.y) * 0.012 * dt;
    const damp = Math.pow(0.86, dt);
    vel.x *= damp; vel.y *= damp;
    const sp = Math.hypot(vel.x, vel.y), cap = 34;
    if (sp > cap) { vel.x *= cap / sp; vel.y *= cap / sp; }
    pos.x += vel.x * dt; pos.y += vel.y * dt;

    const landed = state === "LANDED";
    const bob = landed ? 0 : Math.sin(now / 520) * 3;
    const tilt = Math.max(-18, Math.min(18, vel.x * 1.6));
    const scale = contactVisible && !override ? 0.82 : 1;
    drone.style.transform = "translate(" + (pos.x - 42) + "px," + (pos.y - 42 + bob) + "px) rotate(" + tilt + "deg) scale(" + scale + ")";

    const alt = landed ? 0 : Math.max(0.2, 1.2 + (pad.y - pos.y) / 220);
    setState(state, contactVisible && !landed ? Math.max(0.1, Math.hypot(target.x - pos.x, target.y - pos.y) / 300) : alt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Called by contact.js after a successful send: take off, loop once, land again.
  window.SKDrone = {
    deliver() {
      const t0 = performance.now();
      const base = center(landing);
      override = (now) => {
        const t = (now - t0) / 1000;
        if (t > 2.6) return null;
        const a = t / 2.6 * Math.PI * 2;
        return { x: base.x + Math.sin(a) * 160, y: base.y - 140 - Math.cos(a) * 60 + 60 };
      };
    },
  };
})();
