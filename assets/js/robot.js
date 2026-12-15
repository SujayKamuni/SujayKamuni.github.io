/* "Ask my robot": BM25 retrieval over the site's knowledge base, in the browser.
   Same idea as KisanAI's retriever: tokenise, score every document, answer from
   the best match, and show the sources and scores. */
(function () {
  const docs = window.SK_KNOWLEDGE;
  const log = document.getElementById("robotLog");
  const form = document.getElementById("robotForm");
  if (!docs || !log || !form) return;
  const input = document.getElementById("robotInput");
  const suggest = document.getElementById("robotSuggest");
  const indexLabel = document.getElementById("robotIndex");

  const STOP = new Set("a an and are as at be by can could did do does for from has have he his how i in is it its me my of on or so tell that the their them this to was what when where which who why will with you your about any some there".split(" "));
  function stem(w) {
    if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
    if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
    return w;
  }
  function tokens(s) {
    return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem);
  }

  // Build the BM25 index. Titles count twice.
  const K1 = 1.5, B = 0.75;
  const index = docs.map((d) => {
    const toks = tokens(d.title + " " + d.title + " " + d.text);
    const tf = new Map();
    toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    return { doc: d, tf, len: toks.length };
  });
  const avgLen = index.reduce((a, x) => a + x.len, 0) / index.length;
  const df = new Map();
  index.forEach((x) => x.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
  const N = index.length;
  function idf(t) { const n = df.get(t) || 0; return Math.log(1 + (N - n + 0.5) / (n + 0.5)); }
  indexLabel.textContent = "index: " + N + " docs · " + df.size + " terms";

  function search(q) {
    const qt = [...new Set(tokens(q))];
    return index.map((x) => {
      let s = 0;
      qt.forEach((t) => {
        const f = x.tf.get(t);
        if (!f) return;
        s += idf(t) * (f * (K1 + 1)) / (f + K1 * (1 - B + B * x.len / avgLen));
      });
      return { doc: x.doc, score: s };
    }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function scrollDown() { log.scrollTop = log.scrollHeight; }

  function userMsg(text) { log.appendChild(el("div", "msg user", text)); scrollDown(); }

  function botMsg(text, trace, sources) {
    const m = el("div", "msg bot");
    const b = el("div", "bubble");
    b.appendChild(el("p", null, text));
    m.appendChild(b);
    if (sources && sources.length) {
      const s = el("div", "sources");
      sources.forEach((d) => {
        const a = el("a", null, d.title);
        a.href = d.url;
        s.appendChild(a);
      });
      m.appendChild(s);
    }
    if (trace) m.appendChild(el("div", "trace", trace));
    log.appendChild(m);
    scrollDown();
  }

  function answer(q) {
    const t0 = performance.now();
    if (/^\s*(hi|hello|hey|yo|namaste)\b/i.test(q)) {
      botMsg("Hi, I'm Bolt. Ask me about Sujay's projects, experience, or skills.", null, []);
      return;
    }
    const res = search(q);
    const ms = (performance.now() - t0).toFixed(1);
    if (!res.length || res[0].score < 1.2) {
      botMsg("I don't have anything on that in my notes. Try asking about a project, an internship, or a skill.",
        "bm25 · " + N + " docs · no confident match · " + ms + " ms", []);
      return;
    }
    const top = res[0];
    const related = res.slice(0, 3).filter((r) => r.score >= top.score * 0.55).map((r) => r.doc);
    const close = res.slice(1, 3).filter((r) => r.score >= top.score * 0.7).map((r) => r.doc.title);
    const text = top.doc.answer + (close.length ? " Also related: " + close.join(" and ") + "." : "");
    botMsg(text,
      "bm25 · " + N + " docs · top: " + top.doc.title + " (" + top.score.toFixed(2) + ") · " + ms + " ms",
      related);
  }

  const SUGGESTIONS = ["How does your MCP server work?", "What is OptiLAM?", "Which projects use YOLO?", "How does the F1 AI drive?", "What did you do at IIT Bombay?", "How do I contact you?"];
  SUGGESTIONS.forEach((s) => {
    const c = el("button", "chip", s);
    c.type = "button";
    c.addEventListener("click", () => ask(s));
    suggest.appendChild(c);
  });

  let busy = false;
  function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    busy = true;
    userMsg(q);
    input.value = "";
    setTimeout(() => { answer(q); busy = false; }, 320);
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });

  botMsg("Hi, I'm Bolt. I've read every project write-up on this site. What would you like to know?", null, []);
})();
