// The "Alternatives" page: asks the alternatives server for options, then shows the options grouped by cost.
// Only the service NAME and its category are sent (never your price, email or account).
(function () {
  const SHORT = 5;
  let H = null, S = null, run = 0, timer = null;

  const safeUrl = u => { try { const x = new URL(u); return x.protocol === "https:" || x.protocol === "http:" ? x.href : ""; } catch (e) { return ""; } };
  const isFreeish = it => !!(it.openSource || it.cost === "free" || it.cost === "freemium");
  const countryName = code => { try { return code ? new Intl.DisplayNames(["en"], { type: "region" }).of(String(code).toUpperCase()) : ""; } catch (e) { return ""; } };

  // The product's own icon, loaded from its own website. If it can't be loaded, the letter logo underneath stays visible.
  function logoFor(it) {
    const site = safeUrl(it.website); let img = "";
    if (site) { const o = new URL(site).origin; img = `<img src="${H.esc(o)}/apple-touch-icon.png" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="if(!this.dataset.t){this.dataset.t=1;this.src='${H.esc(o)}/favicon.ico'}else{this.remove()}">`; }
    return `<span class="alt-logo">${H.logoHtml(it.name)}${img}</span>`;
  }

  function freePlanText(it) {
    if (it.cost === "free") return "Completely free";
    if (it.cost === "freemium") return "Available";
    if (it.openSource) return "Open source";
    return "Not listed";
  }

  const FIT = { same: ["Does the same job", "fit-same"], mostly: ["Does most of the job", "fit-most"], partly: ["Does part of the job", "fit-part"] };
  const groupOf = it => (it.cost === "free" || it.openSource) ? 0 : it.cost === "freemium" ? 1 : 2;
  const GROUPS = [
    { title: "Free", sub: "No payment needed" },
    { title: "Free plan available", sub: "Free to start, paid for more" },
    { title: "Paid", sub: "Costs money, may be cheaper or do more" }
  ];

  function cardHtml(it) {
    const site = safeUrl(it.website);
    const sub = it.category || (it.platforms && it.platforms.length ? "Works on " + it.platforms.slice(0, 3).join(", ") : "");
    const priceLink = safeUrl(it.pricingUrl) || site;
    const cost = it.cost === "free" ? "Free" : it.cost === "freemium" ? "Free plan available" : "Paid";
    const chips = [`<span class="alt-chip ${it.cost === "free" ? "c-free" : it.cost === "freemium" ? "c-plan" : "c-paid"}">${cost}</span>`]
      .concat(it.openSource ? [`<span class="alt-chip c-open">Open source</span>`] : [])
      .concat((it.highlights || []).filter(h => !/^(open source|free|paid|freemium)$/i.test(String(h).trim())).slice(0, 2).map(h => `<span class="alt-chip">${H.esc(h)}</span>`)).join("");
    const ai = it.ai && FIT[it.ai.fit] ? `<div class="alt-ai">
        <span class="alt-fit ${FIT[it.ai.fit][1]}">${FIT[it.ai.fit][0]}</span>
        ${it.ai.worth ? `<p><b>Why switch:</b> ${H.esc(it.ai.worth)}</p>` : ""}
        ${it.ai.tradeoff ? `<p><b>What you give up:</b> ${H.esc(it.ai.tradeoff)}</p>` : ""}
        <small>AI-generated. Check the company’s site for current prices.</small>
      </div>` : "";
    return `<article class="alt-card">
      <div class="alt-top">${logoFor(it)}<div class="n"><b>${H.esc(it.name)}</b>${sub ? `<div class="alt-sub">${H.esc(sub)}</div>` : ""}</div>${it.availability === "available" ? `<span class="alt-badge ok">Available</span>` : ""}</div>
      <div class="alt-chips">${chips}</div>
      ${it.blurb ? `<p class="alt-blurb">${H.esc(it.blurb)}</p>` : ""}
      ${ai}
      ${it.needsSetup ? `<p class="alt-warn">Needs technical setup. You run it yourself, so you may need to pay for hosting.</p>` : ""}
      <div class="alt-actions">
        ${site ? `<a class="btn ghost alt-go" href="${H.esc(site)}" target="_blank" rel="noopener noreferrer">Visit website <span aria-hidden="true">↗</span></a>` : ""}
        ${priceLink && priceLink !== site ? `<a class="btn ghost alt-go" href="${H.esc(priceLink)}" target="_blank" rel="noopener noreferrer">See pricing <span aria-hidden="true">↗</span></a>` : ""}
      </div>
    </article>`;
  }

  // Free and open-source options first, keeping the server's order inside each part.
  const ordered = items => [0, 1, 2].flatMap(g => items.filter(i => groupOf(i) === g));

  function render() {
    const box = H.el; if (!S) return;
    const name = S.country ? countryName(S.country) : "";
    const title = `<div class="alt-title"><h1 style="font-size:32px;margin:0">Explore alternatives</h1>${name ? `<span class="alt-badge ok">${H.esc(name)}</span>` : ""}</div>`;
    if (S.state === "loading") { box.innerHTML = title + `<p class="lead" style="font-size:16px" role="status">Looking for alternatives to ${H.esc(S.sub.name)}… this can take up to a minute the first time.</p>`; return; }
    if (S.state === "error") {
      const msg = S.reason === "not_configured" ? "Alternatives aren’t switched on yet." : S.reason === "busy" ? "Alternatives are busy right now. Try again in a few minutes." : "We couldn’t load alternatives right now. Check your connection and try again.";
      box.innerHTML = title + `<p class="lead" style="font-size:16px">${H.esc(msg)}</p><p><button class="btn" id="alt-retry">Try again</button> <a class="btn ghost" href="#dashboard">Back to dashboard</a></p>`; return;
    }
    const list = ordered(S.items);
    if (!list.length) {
      box.innerHTML = title + `<p class="lead" style="font-size:16px">We couldn’t find good alternatives to ${H.esc(S.sub.name)} yet.</p><p><a class="btn ghost" href="#dashboard">Back to dashboard</a></p>`; return;
    }
    const n = S.expanded ? list.length : Math.min(list.length, SHORT);
    const more = list.length > n || S.hasMore;
    const shown = list.slice(0, n);
    const grouped = GROUPS.map((g, i) => {
      const part = shown.filter(x => groupOf(x) === i);
      return part.length ? `<section class="alt-group"><h2>${g.title} <small>${g.sub}</small></h2>${part.map(cardHtml).join("")}</section>` : "";
    }).join("");
    box.innerHTML = title +
      `<p class="lead" style="font-size:16px">Looking for alternatives to ${H.esc(S.sub.name)}? Here are options that do a similar job, grouped by cost.</p>` +
      (S.fallback ? `<p class="note">We couldn’t find an exact match for ${H.esc(S.sub.name)}, so these are popular tools that do a similar job.</p>` : "") +
      grouped +
      (more ? `<p><button class="btn" id="alt-more"${S.loadingMore ? " disabled" : ""}>${S.loadingMore ? "Loading…" : "See more alternatives"}</button></p>` : "") +
      (S.stale ? `<p class="note">Showing saved results. We couldn’t refresh them just now.</p>` : "") +
      `<p class="note">Plans and prices differ by country, so check the company’s website before you sign up. Suggestions use public data from AlternativeTo.${shown.some(x => x.ai) ? " Comparisons marked AI-generated are written by an AI model from public information and can be wrong. It only receives app names, never your details." : ""}</p>` +
      `<p><a class="btn ghost" href="#dashboard">Back to dashboard</a></p>`;
  }

  function merge(old, fresh) {
    const seen = new Map(old.map(x => [x.slug, x]));
    fresh.forEach(x => seen.set(x.slug, x));
    return Array.from(seen.values());
  }

  async function fetchPage(page) {
    const base = (H.cfg.altApi || "").replace(/\/?$/, "/");
    const u = base + "alternatives?service=" + encodeURIComponent(S.sub.name) + "&cat=" + encodeURIComponent(S.sub.cat || "") + "&page=" + page;
    const r = await fetch(u, { headers: { accept: "application/json" } });
    let b = null; try { b = await r.json(); } catch (e) { /* ignore */ }
    if (!r.ok || !b || !b.ok) { const e = new Error("fail"); e.reason = b && b.reason; throw e; }
    return b;
  }

  async function load() {
    const my = ++run; clearTimeout(timer);
    S.state = "loading"; render();
    try {
      const b = await fetchPage(1); if (my !== run) return;
      Object.assign(S, { state: "ready", items: b.items, page: 1, hasMore: !!b.hasMore, stale: !!b.stale, fallback: !!b.fallback, country: b.country || "", expanded: false });
      render(); if (b.pending) poll(my, 0);
    } catch (e) { if (my !== run) return; S.state = "error"; S.reason = e.reason; render(); }
  }

  // Website links are looked up in the background. Ask again a few times so they appear without the person doing anything.
  function poll(my, n) {
    if (n >= 4) return;
    timer = setTimeout(async () => {
      if (my !== run) return;
      try {
        const bs = [];
        for (let p = 1; p <= S.page; p++) bs.push(await fetchPage(p));
        if (my !== run) return;
        S.items = bs.reduce((a, b) => merge(a, b.items), []);
        render();
        if (bs.some(b => b.pending)) poll(my, n + 1);
      } catch (e) { poll(my, n + 1); }
    }, n === 0 ? 6000 : 8000);
  }

  async function more() {
    const list = ordered(S.items);
    if (!S.expanded && list.length > SHORT) { S.expanded = true; render(); return; }
    S.expanded = true;
    if (!S.hasMore) { render(); return; }
    S.loadingMore = true; render();
    const my = run;
    try {
      const b = await fetchPage(S.page + 1); if (my !== run) return;
      S.items = merge(S.items, b.items); S.page += 1; S.hasMore = !!b.hasMore; S.loadingMore = false; render();
      if (b.pending) poll(my, 0);
    } catch (e) { S.loadingMore = false; S.hasMore = false; render(); }
  }

  window.Alternatives = {
    // sub: { name, cat }.  h: helpers from the app.
    show(sub, h) {
      H = h; S = { sub, state: "loading", items: [] };
      if (!h.cfg.altApi) { S.state = "error"; S.reason = "not_configured"; render(); return; }
      if (!H.el.dataset.bound) {
        H.el.dataset.bound = "1";
        H.el.addEventListener("click", e => {
          if (e.target.closest("#alt-more")) more();
          else if (e.target.closest("#alt-retry")) load();
        });
      }
      load();
    },
    stop() { run++; clearTimeout(timer); },
    _test: { ordered, freePlanText }
  };
})();
