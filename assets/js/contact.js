/* Sensor-style contact form.
   Each field has a status LED; the signal meter fills as fields become valid.
   Sends through Formspree. Until FORMSPREE_ID is set, it falls back to opening
   the visitor's email app with the message filled in. */
(function () {
  // Paste your Formspree form ID here (the part after https://formspree.io/f/).
  const FORMSPREE_ID = "";
  const EMAIL = "kamunisujay@gmail.com";

  const form = document.getElementById("contactForm");
  if (!form) return;
  const status = document.getElementById("formStatus");
  const btn = document.getElementById("contactBtn");
  const bars = form.querySelectorAll(".signal i");
  const sigLabel = document.getElementById("signalLabel");

  const fields = {
    name: { el: form.elements.name, check: (v) => v.trim().length >= 2 ? "" : "Enter your name." },
    email: { el: form.elements.email, check: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Enter a valid email address." },
    message: { el: form.elements.message, check: (v) => v.trim().length >= 10 ? "" : "Write a message of at least 10 characters." },
  };

  function led(name, ok, touched) {
    const l = form.querySelector('[data-led="' + name + '"]');
    const t = form.querySelector('[data-led-text="' + name + '"]');
    l.classList.toggle("ok", ok);
    l.classList.toggle("bad", !ok && touched);
    t.textContent = ok ? "Locked" : touched ? "Check" : "Standby";
  }

  function meter() {
    let n = 0;
    Object.keys(fields).forEach((k) => { if (!fields[k].check(fields[k].el.value)) n++; });
    const lit = n === 3 ? 4 : n;
    bars.forEach((b, i) => b.classList.toggle("lit", i < lit));
    sigLabel.textContent = n === 3 ? "Ready to send" : n === 0 ? "No signal" : "Signal " + n + "/3";
    return n === 3;
  }

  Object.keys(fields).forEach((k) => {
    const f = fields[k];
    f.touched = false;
    f.el.addEventListener("input", () => {
      const err = f.check(f.el.value);
      led(k, !err, f.touched);
      if (!err) form.querySelector('[data-error="' + k + '"]').textContent = "";
      if (meter() && status.classList.contains("err")) setStatus("", "");
    });
    f.el.addEventListener("blur", () => {
      if (!f.el.value) return;
      f.touched = true;
      const err = f.check(f.el.value);
      led(k, !err, true);
      form.querySelector('[data-error="' + k + '"]').textContent = err;
    });
  });

  function setStatus(msg, kind) {
    status.textContent = msg;
    status.className = "form-status" + (kind ? " " + kind : "");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    let firstBad = null;
    Object.keys(fields).forEach((k) => {
      const f = fields[k];
      f.touched = true;
      const err = f.check(f.el.value);
      led(k, !err, true);
      form.querySelector('[data-error="' + k + '"]').textContent = err;
      if (err && !firstBad) firstBad = f.el;
    });
    if (firstBad) { firstBad.focus(); setStatus("Fix the highlighted fields.", "err"); return; }
    if (form.elements._gotcha.value) return;

    const data = {
      name: fields.name.el.value.trim(),
      email: fields.email.el.value.trim(),
      message: fields.message.el.value.trim(),
    };

    if (!FORMSPREE_ID) {
      const subject = encodeURIComponent("Portfolio message from " + data.name);
      const body = encodeURIComponent(data.message + "\n\n" + data.name + " <" + data.email + ">");
      window.location.href = "mailto:" + EMAIL + "?subject=" + subject + "&body=" + body;
      setStatus("Opening your email app…", "");
      return;
    }

    btn.disabled = true;
    setStatus("Transmitting…", "");
    try {
      const res = await fetch("https://formspree.io/f/" + FORMSPREE_ID, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("bad status");
      form.reset();
      Object.keys(fields).forEach((k) => { fields[k].touched = false; led(k, false, false); });
      meter();
      setStatus("Message received. I'll reply soon.", "ok");
      if (window.SKDrone) window.SKDrone.deliver();
    } catch (err) {
      setStatus("Couldn't send. Email me at " + EMAIL + ".", "err");
    } finally {
      btn.disabled = false;
    }
  });

  meter();
})();
