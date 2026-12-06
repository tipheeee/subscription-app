(function () {
  const cfg = window.APP_CONFIG, $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  document.title = cfg.name + " · " + cfg.tagline;
  document.querySelectorAll("[data-app-name]").forEach(e => e.textContent = cfg.name);
  document.querySelectorAll("[data-tagline]").forEach(e => e.textContent = cfg.tagline);


  // Logo tile: real logo if we have one, otherwise a coloured letter.
  // Services with no bundled logo: fetch their website icon instead (falls back to a letter).
  const SITES = { "boomplay": "boomplay.com", "google one": "one.google.com", "dstv": "dstv.com", "gotv": "gotvafrica.com", "showmax": "showmax.com", "deezer": "deezer.com", "hulu": "hulu.com", "disney": "disneyplus.com", "disney hotstar": "hotstar.com", "hotstar": "hotstar.com", "microsoft 365": "microsoft.com", "office 365": "microsoft.com", "onedrive": "onedrive.live.com", "masterclass": "masterclass.com", "xbox": "xbox.com", "midjourney": "midjourney.com", "startimes": "startimestv.com", "kiosk": "kiosk.ng", "capcut": "capcut.com", "picsart": "picsart.com", "remini": "remini.ai", "truecaller": "truecaller.com", "capcut": "capcut.com", "inshot": "inshot.com", "picsart": "picsart.com", "tiktok": "tiktok.com", "snapchat": "snapchat.com", "truecaller": "truecaller.com", "vsco": "vsco.co", "lightroom": "adobe.com", "bolt": "bolt.eu", "uber": "uber.com" };
  function logoHtml(name) {
    // Yanju's own entry ("Yanju Premium", "Yanju Business"...) uses the Yanju icon.
    if (/^yanju\b/i.test(String(name || "").trim())) return `<span class="logo" aria-hidden="true" style="overflow:hidden;padding:0"><img alt="" src="icon-192.png" width="40" height="40" style="width:100%;height:100%;object-fit:cover;display:block"></span>`;
    const n = " " + String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\b0ne\b/g, "one").trim() + " ";
    const aliases = window.LOGO_ALIASES || {}, logos = window.LOGOS || {};
    let best = null;
    for (const k in aliases) if (n.includes(" " + k + " ") && (!best || k.length > best.length)) best = k;
    const L = best && logos[aliases[best]];
    if (L) return `<span class="logo" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path fill="#${L[0]}" d="${L[1]}"/></svg></span>`;
    let h = 0; for (const c of String(name || "?")) h = (h * 31 + c.charCodeAt(0)) % 360;
    const letter = ((String(name || "").match(/[A-Za-z0-9]/) || ["?"])[0]).toUpperCase();
    const tile = `background:hsl(${h} 45% 88%);color:hsl(${h} 45% 25%)`;
    let site = null;
    for (const k in SITES) if (n.includes(" " + k + " ") && (!site || k.length > site.length)) site = k;
    if (site) return `<span class="logo" aria-hidden="true" data-l="${esc(letter)}" data-s="${esc(tile)}"><img alt="" width="28" height="28" src="https://www.google.com/s2/favicons?domain=${SITES[site]}&sz=64" onerror="var p=this.parentNode;p.className='logo letter';p.style.cssText=p.dataset.s;p.textContent=p.dataset.l"></span>`;
    // No bundled logo: use one found online (or remembered), otherwise a letter. A letter tile is swapped for the logo if one turns up.
    const OL = window.OnlineLogos, ln = OL ? OL.norm(name) : "";
    if (OL && OL.enabled() && ln.length >= 3) {
      const d = OL.domain(name);
      if (d) return `<span class="logo" aria-hidden="true" data-ln="${esc(ln)}" data-l="${esc(letter)}" data-s="${esc(tile)}" style="overflow:hidden;padding:0">${OL.imgTile(d)}</span>`;
      OL.want(name);
      return `<span class="logo letter" aria-hidden="true" data-ln="${esc(ln)}" data-l="${esc(letter)}" data-s="${esc(tile)}" style="${tile}">${esc(letter)}</span>`;
    }
    return `<span class="logo letter" aria-hidden="true" style="${tile}">${esc(letter)}</span>`;
  }

  const money = (n, c) => { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: c || cfg.defaultCurrency, maximumFractionDigits: 2 }).format(n); } catch (e) { return (c || "") + " " + n; } };
  const PER = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const daysTo = iso => Math.round((new Date(iso + "T00:00:00") - startOfToday()) / 86400000);
  const isoIn = n => { const d = startOfToday(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const sample = () => [
    { name: "Netflix", plan: "Standard", amount: 4400, currency: "NGN", freq: "monthly", date: isoIn(2), status: "active" },
    { name: "Spotify", plan: "Premium", amount: 1300, currency: "NGN", freq: "monthly", date: isoIn(5), status: "active" },
    { name: "Canva", plan: "Pro", amount: 36000, currency: "NGN", freq: "yearly", date: isoIn(19), status: "active" }
  ];

  // ---------- Dates: moving a renewal forward ----------
  const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const fmtDate = iso => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  // Add n billing periods to a date. Keeps the day of the month (31 Jan + 1 month = 28/29 Feb, then back to the 31st later).
  function addPeriods(iso, freq, n) {
    const [y, m, d] = iso.split("-").map(Number);
    if (freq === "weekly") return ymd(new Date(y, m - 1, d + 7 * n));
    const months = (freq === "yearly" ? 12 : freq === "quarterly" ? 3 : 1) * n;
    const first = new Date(y, m - 1 + months, 1);
    first.setDate(Math.min(d, new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()));
    return ymd(first);
  }
  // The first charge date that is still in the future.
  function nextCharge(s) {
    let n = 1, next = addPeriods(s.date, s.freq, n);
    while (next <= isoIn(0) && n < 600) { n++; next = addPeriods(s.date, s.freq, n); }
    return next;
  }

  // ---------- Small helpers for tags, categories and history events ----------
  const useOptions = v => [["", "Not set"], ["personal", "Personal"], ["business", "Business"]].map(([k, l]) => `<option value="${k}" ${(v || "") === k ? "selected" : ""}>${l}</option>`).join("");
  const catOptions = v => Insights.CATS.map(([k, l]) => `<option value="${k}" ${k === v ? "selected" : ""}>${esc(l)}</option>`).join("");
  const evt = (s, type, date) => ({ subId: s.id, name: s.name, type, date, amount: s.amount ?? null, currency: s.currency || "", freq: s.freq || "", use: s.use || "", client: s.client || "", cat: Insights.catOf(s) });

  // ---------- "Did it renew?" prompts ----------
  // Shows from the day a date arrives, and stays until answered (or snoozed to tomorrow).
  let notice = null;
  function noticeHtml() {
    if (!notice) return "";
    const id = esc(notice.id);
    if (notice.kind === "renewed") return `<div class="due"><b>${esc(notice.text)}</b> Update your calendar so its alert matches this date.
      <div class="acts"><button class="btn" data-act="calics" data-id="${id}">Add to calendar</button><button class="btn ghost" data-act="dismiss" data-id="${id}">Not now</button></div></div>`;
    return `<div class="due"><b>${esc(notice.text)}</b> Do you want to remove it from your list, or keep it there as cancelled? Your history is kept either way.${notice.cal ? " If you added it to your calendar, delete that event there." : ""}
      <div class="acts"><button class="btn" data-act="remove" data-id="${id}">Remove from my list</button><button class="btn ghost" data-act="dismiss" data-id="${id}">Keep it as cancelled</button></div></div>`;
  }
  function dueItems(list) {
    const t = isoIn(0);
    return list.filter(s => s.status === "active" && (!s.snooze || s.snooze <= t) && ((s.expiry && s.expiry <= t) || (s.date && s.date <= t)));
  }
  function dueHtml(items) {
    const t = isoIn(0);
    return items.map(s => {
      const ended = s.expiry && s.expiry <= t, when = ended ? s.expiry : s.date, n = daysTo(when);
      const ago = n === 0 ? "today" : n === -1 ? "yesterday" : `${-n} days ago`, id = esc(s.id);
      const later = `<button class="btn ghost" data-act="snooze" data-id="${id}">Ask me tomorrow</button>`;
      if (ended) return `<div class="due"><b>${esc(s.name)}</b> was set to end ${ago} (${esc(fmtDate(when))}). Has it ended?
        <div class="acts"><button class="btn" data-act="ended" data-id="${id}">Yes, it ended</button><button class="btn ghost" data-act="keep" data-id="${id}">No, it continues</button>${later}</div></div>`;
      const needDate = !PER[s.freq] ? `<div class="note" style="display:grid;gap:8px;margin:10px 0">We don’t know how often this is billed.
        <label>How often is it billed?<select data-nf="${id}"><option value="">Choose…</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></label>
        <label>Or pick the next charge date<input type="date" data-nd="${id}"></label>
        <span data-nm="${id}" style="color:var(--coral);font-weight:500" role="alert"></span></div>` : "";
      return `<div class="due"><b>${esc(s.name)}</b> was due ${ago} (${esc(fmtDate(when))}). Did it renew, or did you cancel it?${needDate}
        <div class="acts"><button class="btn" data-act="renewed" data-id="${id}">It renewed</button><button class="btn ghost" data-act="cancelled" data-id="${id}">I cancelled it</button>${later}</div></div>`;
    }).join("");
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-act]"); if (!b) return;
    const id = b.dataset.id, list = Store.load(), s = list.find(x => x.id === id); if (!s) return;
    const act = b.dataset.act;
    if (act === "renewed") {
      // Every charge date that has passed counts as paid, and is written to History.
      const paid = [];
      const rollForward = () => { let n = 0, d = s.date; while (d <= isoIn(0) && n < 24) { paid.push(d); n++; d = addPeriods(s.date, s.freq, n); } s.date = nextCharge(s); };
      if (PER[s.freq] && s.date) rollForward();
      else {
        const sel = document.querySelector(`[data-nf="${CSS.escape(id)}"]`), inp = document.querySelector(`[data-nd="${CSS.escape(id)}"]`), say = document.querySelector(`[data-nm="${CSS.escape(id)}"]`);
        const freq = sel ? sel.value : "", picked = inp ? inp.value : "";
        const warn = t => { if (say) say.textContent = t; else alert(t); };
        if (picked && picked > isoIn(0)) {
          if (s.date) paid.push(s.date);
          s.date = picked; if (freq) s.freq = freq;
        } else if (freq && s.date) { s.freq = freq; rollForward(); }
        else { warn(picked ? "Pick a date after today." : "Choose how often it is billed, or pick the next charge date."); return; }
      }
      delete s.snooze;
      Store.logEvents(paid.map(d => evt(s, "renewed", d)));
    } else if (act === "cancelled") { s.status = "cancelled"; delete s.snooze; Store.logEvents([evt(s, "cancelled", isoIn(0))]); }
    else if (act === "ended") { s.status = "expired"; delete s.snooze; Store.logEvents([evt(s, "ended", s.expiry && s.expiry <= isoIn(0) ? s.expiry : isoIn(0))]); }
    else if (act === "keep") { s.expiry = ""; delete s.snooze; }
    else if (act === "snooze") s.snooze = isoIn(1);
    if (act === "cancelled") notice = { id: s.id, kind: "cancelled", cal: prefs().calAsk !== false, text: `${s.name} is marked cancelled.` };
    else if (act === "renewed" && prefs().calAsk !== false) notice = { id: s.id, kind: "renewed", text: `Next charge for ${s.name}: ${fmtDate(s.date)}.` };
    else if (act === "remove") { list.splice(list.indexOf(s), 1); notice = null; }
    else if (act === "calics") { downloadIcs(buildIcs(s.id), "subscription.ics"); notice = null; }
    else if (act === "dismiss") notice = null;
    Store.save(list); renderAll();
  });

  // ---------- Currency conversion ----------
  // Rates come from a free public service (open.er-api.com), are saved on the device, and refresh about twice a day.
  const FX_KEY = "fx.v1", CUR_KEY = "totalCur", COMMON = ["NGN", "USD", "EUR", "GBP", "GHS", "KES", "ZAR", "INR", "CAD", "AUD", "AED", "EGP"];
  let fx = null, fxTried = false;
  try { fx = JSON.parse(localStorage.getItem(FX_KEY) || "null"); } catch (e) {}
  const totalCur = () => { try { return localStorage.getItem(CUR_KEY) || cfg.defaultCurrency; } catch (e) { return cfg.defaultCurrency; } };
  async function refreshFx() {
    if (fxTried || (fx && fx.at && Date.now() - fx.at < 12 * 3600e3)) return;
    fxTried = true;
    try {
      const r = await fetch("https://open.er-api.com/v6/latest/USD");
      const d = await r.json();
      if (d && d.result === "success" && d.rates) {
        fx = { rates: d.rates, at: Date.now() };
        try { localStorage.setItem(FX_KEY, JSON.stringify(fx)); } catch (e) {}
        renderAll();
      }
    } catch (e) { /* offline: keep the last saved rates, or show each currency separately */ }
  }
  function convert(v, from, to) {
    if (from === to) return v;
    const r = fx && fx.rates;
    return r && r[from] && r[to] ? v / r[from] * r[to] : null;
  }
  function fillCurSelect(target, codes, id) {
    const sel = $(id || "total-cur"); if (!sel) return;
    const all = Array.from(new Set(COMMON.concat(codes, [target])));
    const key = all.join(",") + "|" + target;
    if (sel.dataset.key === key) return;
    sel.dataset.key = key;
    sel.innerHTML = all.map(c => `<option value="${esc(c)}" ${c === target ? "selected" : ""}>${esc(c)}</option>`).join("");
  }
  ["total-cur", "ins-cur", "rep-cur"].forEach(id => { const sel = $(id); if (sel) sel.addEventListener("change", ev => { try { localStorage.setItem(CUR_KEY, ev.target.value); } catch (e) {} renderAll(); }); });

  // ---------- Editing a saved subscription ----------
  let editId = null;
  function openEditor(id) {
    const s = Store.load().find(x => x.id === id); if (!s) return;
    editId = id;
    const f = (k, label, type, extra) => `<label>${label}<input data-e="${k}" type="${type}" ${extra || ""} value="${esc(s[k] ?? "")}"></label>`;
    $("edit-form").innerHTML = `<h2 style="margin:0;font-size:20px">Edit ${esc(s.name)}</h2>
      ${f("name", "Name", "text")}${f("plan", "Plan", "text")}
      ${window.OnlineLogos && OnlineLogos.enabled() ? `<label>Website, for the logo (optional)<input data-e="website" type="text" inputmode="url" autocapitalize="none" placeholder="for example daya.co" value="${esc(OnlineLogos.domain(s.name))}"></label><div style="display:grid;gap:8px"><button type="button" class="btn ghost" id="logo-search">Find logo</button><div id="logo-results" style="display:grid;gap:8px"></div></div>` : ""}
      <div class="two">${f("amount", "Amount", "number", 'step="any" min="0" inputmode="decimal"')}${f("currency", "Currency", "text", 'maxlength="3"')}</div>
      <label>Billed<select data-e="freq">${FREQS.map(([v, l]) => `<option value="${v}" ${s.freq === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      ${f("date", "Next renewal", "date")}${f("expiry", "Ends / expires (leave empty if it keeps renewing)", "date")}
      <div class="two2"><label>Used for<select data-e="use">${useOptions(s.use)}</select></label><label>Category<select data-e="cat">${catOptions(Insights.catOf(s))}</select></label></div>
      <label id="edit-client-wrap" class="${s.use === "business" ? "" : "hide"}">Client or project (optional)<input data-e="client" type="text" list="client-list" maxlength="60" placeholder="Who is this tool for?" value="${esc(s.client || "")}"></label>
      <datalist id="client-list">${(Insights.clientNames ? Insights.clientNames(Store.load()) : []).map(n => `<option value="${esc(n)}">`).join("")}</datalist>
      <label>Status<select data-e="status">${STATS.map(x => `<option ${s.status === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <p class="warn hide" id="edit-err"></p>
      <div style="display:flex;gap:10px"><button class="btn" id="edit-save">Save changes</button><button class="btn ghost" id="edit-cancel">Cancel</button></div>`;
    $("editor").classList.remove("hide");
  }
  const closeEditor = () => { editId = null; $("editor").classList.add("hide"); };
  function saveEditor() {
    const list = Store.load(), s = list.find(x => x.id === editId); if (!s) { closeEditor(); return; }
    const v = {}; document.querySelectorAll("#edit-form [data-e]").forEach(el => { v[el.dataset.e] = el.value; });
    const err = m => { const p = $("edit-err"); p.textContent = m; p.classList.remove("hide"); };
    if (!v.name.trim()) return err("Add a name.");
    const amount = v.amount === "" ? null : parseFloat(v.amount);
    if (amount != null && !(amount >= 0)) return err("The amount must be a number.");
    let currency = v.currency.trim().toUpperCase();
    if (amount != null && !currency) currency = cfg.defaultCurrency;
    if (v.status === "active" && s.status !== "active" && !Plans.canAdd(list)) return err(`Free plans can track ${Plans.limit()} active subscriptions. Cancel or remove one first, or upgrade to Premium (${Plans.priceText()}).`);
    if (window.OnlineLogos && "website" in v) OnlineLogos.manual(v.name.trim(), v.website);
    const oldDate = s.date, oldStatus = s.status;
    Object.assign(s, { name: v.name.trim(), plan: v.plan.trim(), amount, currency, freq: v.freq, date: v.date, expiry: v.expiry, status: v.status, use: v.use || "", client: v.use === "business" ? String(v.client || "").replace(/\s+/g, " ").trim().slice(0, 60) : "", cat: v.cat || Insights.catOf(s) });
    if (s.date !== oldDate || s.status !== oldStatus) delete s.snooze;
    if (!Store.save(list)) return err("Couldn’t save on this device. Check that browser storage is allowed.");
    if (s.status !== oldStatus && s.status !== "active") Store.logEvents([evt(s, s.status === "cancelled" ? "cancelled" : "ended", isoIn(0))]);
    closeEditor(); renderAll();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-edit]");
    if (b) { openEditor(b.dataset.edit); return; }
    if (e.target.id === "edit-save") saveEditor();
    else if (e.target.id === "edit-cancel" || e.target.id === "editor") closeEditor();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && editId) closeEditor(); });
  document.addEventListener("change", e => {
    if (e.target.matches && e.target.matches('#edit-form [data-e="use"]') && $("edit-client-wrap")) $("edit-client-wrap").classList.toggle("hide", e.target.value !== "business");
  });

  // ---------- Reminder settings and notifications ----------
  // Browsers can only show a notification while the app has been opened recently. Notifications while the app is fully closed need an online server (a later step).
  const PREF_KEY = "notif.v1", SENT_KEY = "notif.sent.v1";
  const DEFAULTS = { days: [3, 0], am: "09:00", pm: "18:00", pmOn: true, calAsk: true, email: "" };
  const prefs = () => { try { const p = JSON.parse(localStorage.getItem(PREF_KEY) || "null"); if (p && Array.isArray(p.days)) return Object.assign({}, DEFAULTS, p); } catch (e) {} return Object.assign({}, DEFAULTS); };
  const savePrefs = p => { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (e) {} };
  const upd = patch => { savePrefs(Object.assign(prefs(), patch)); if (!("serverOn" in patch)) scheduleSync(); };
  // Push is on if the person switched it on; for people who allowed notifications before this setting existed, it counts as on.
  const pushOn = p => p.push !== undefined ? p.push : (canNotify() && Notification.permission === "granted");
  const loadSent = () => { try { return JSON.parse(localStorage.getItem(SENT_KEY) || "[]"); } catch (e) { return []; } };
  const canNotify = () => "Notification" in window;

  async function showNotif(title, body, tag) {
    const opts = { body, tag };
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) { await reg.showNotification(title, opts); return; }
    } catch (e) {}
    try { new Notification(title, opts); } catch (e) {}
  }
  // The words of a reminder. The test button uses the same function, so the test shows exactly what a real reminder looks like.
  function reminderMsg(s, n) {
    const price = s.amount != null && s.currency ? money(s.amount, s.currency) : "";
    const detail = [price, s.freq].filter(Boolean).join(" · ");
    if (n < 0) return { title: `${s.name}: did it renew?`, body: `It was due ${fmtDate(s.date)}. Open the app and tap renewed or cancelled.` };
    const when = n === 0 ? "today" : `in ${n} day${n === 1 ? "" : "s"}`;
    return { title: `${s.name} charges ${when}`, body: (detail ? detail + ". " : "") + "Tap to open and review." };
  }
  // One message per subscription per window. If the app is opened late, only the closest window fires (not all of them at once).
  // Push reminders come on the days you chose, in the morning and (if you want) the evening. If the app is opened late,
  // only the latest slot that has passed is sent, so you never get two at once.
  function checkReminders(now = new Date()) {
    const p = prefs();
    if (!pushOn(p) || !canNotify() || Notification.permission !== "granted") return;
    if (p.serverOn) return;   // the reminder server is sending these (also when the app is closed)
    const mins = now.getHours() * 60 + now.getMinutes(), today = ymd(now);
    const tm = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
    const slots = [["am", p.am || "09:00"]]; if (p.pmOn !== false) slots.push(["pm", p.pm || "18:00"]);
    const reached = slots.filter(([, t]) => tm(t) <= mins).map(([k]) => k);
    if (!reached.length) return;
    const latest = reached[reached.length - 1], sent = loadSent(), fresh = [];
    Store.load().filter(s => s.status === "active" && s.date).forEach(s => {
      const n = Math.round((new Date(s.date + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
      if (n >= 0 ? !p.days.includes(n) : n < -3) return;   // overdue: remind for up to 3 days
      const key = `${s.id}|${s.date}|${today}|${latest}`;
      if (sent.includes(key)) return;
      fresh.push(...reached.map(k => `${s.id}|${s.date}|${today}|${k}`));
      const m = reminderMsg(s, n); showNotif(m.title, m.body, key);
    });
    if (fresh.length) { try { localStorage.setItem(SENT_KEY, JSON.stringify(sent.concat(fresh).slice(-400))); } catch (e) {} }
  }
  // ---------- Reminder server (optional): reminders even when the app is closed ----------
  // Switched on by setting pushApi in config.js. Sends subscription names, prices and dates (never screenshots) so the server can send the reminders.
  const API = () => String(cfg.pushApi || "").replace(/\/$/, "");
  const deviceId = () => { try { let d = localStorage.getItem("device.id"); if (!d) { d = crypto.randomUUID ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2)); localStorage.setItem("device.id", d); } return d; } catch (e) { return ""; } };
  const b64uBytes = b => { const t = b.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - b.length % 4) % 4), bin = atob(t), o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; };
  const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("service worker not ready")), 6000))]);
  const postJson = (path, body) => fetch(API() + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let lastSync = "", syncTimer = null;
  function scheduleSync() { if (!API()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncServer(), 1500); }
  async function syncServer(force) {
    const p = prefs();
    if (!API() || !("PushManager" in window) || !("serviceWorker" in navigator) || !canNotify()) return;
    if (!pushOn(p) || Notification.permission !== "granted") return;
    try {
      const reg = await swReady();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const k = await (await fetch(API() + "/api/push/key")).json();
        if (!k || !k.key) throw new Error("no key");
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(k.key) });
      }
      const body = { device: deviceId(), sub: sub.toJSON(), tz: new Date().getTimezoneOffset(), prefs: { days: p.days, am: p.am, pm: p.pm, pmOn: p.pmOn !== false },
        subs: Store.load().filter(x => x.status === "active" && x.date).map(x => ({ id: x.id, name: x.name, amount: x.amount, currency: x.currency, freq: x.freq, date: x.date })) };
      const text = JSON.stringify(body);
      if (force || text !== lastSync) {
        const r = await postJson("/api/push/sync", body);
        if (!r.ok) throw new Error("server said " + r.status);
        lastSync = text;
      }
      if (!p.serverOn) { upd({ serverOn: true }); if ($("settings") && !$("settings").classList.contains("hide")) renderSettings(); }
    } catch (e) { if (prefs().serverOn) { upd({ serverOn: false }); } }
  }
  async function unsubServer() {
    if (!API()) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
      await postJson("/api/push/unsub", { device: deviceId() });
    } catch (e) {}
    lastSync = "";
  }

  function renderSettings() {
    const p = prefs(), granted = canNotify() && Notification.permission === "granted";
    document.querySelectorAll("[data-d]").forEach(c => { c.checked = p.days.includes(+c.dataset.d); });
    $("push-on").checked = pushOn(p) && granted;
    $("t-am").value = p.am; $("t-pm").value = p.pm; $("pm-on").checked = p.pmOn !== false;
    $("cal-ask").checked = p.calAsk !== false; $("email-addr").value = p.email || "";
    $("notif-status").textContent = !canNotify() ? "This browser doesn’t support notifications. Use the calendar option instead."
      : Notification.permission === "denied" ? "Notifications are blocked. Allow them for this site in your browser’s site settings, then come back."
      : $("push-on").checked ? (p.serverOn ? "Push notifications are on, including when the app is closed." : "Push notifications are on.") : "Push notifications are off.";
    const iph = " On iPhone, first add this site to your Home Screen.";
    $("push-note").textContent = API()
      ? (p.serverOn ? "Reminders arrive even when the app is closed. To do this, your subscription names, prices and dates (never your screenshots) are sent to the reminder server." : "Turn push on to get reminders even when the app is closed. This sends your subscription names, prices and dates (never your screenshots) to the reminder server.") + iph
      : "Reminders arrive when you have opened the app recently. They can’t arrive while it is fully closed yet." + iph;
    $("notif-test").classList.toggle("hide", !$("push-on").checked);
  }
  document.querySelectorAll("[data-d]").forEach(c => c.addEventListener("change", () => {
    upd({ days: Array.from(document.querySelectorAll("[data-d]")).filter(x => x.checked).map(x => +x.dataset.d).sort((a, b) => b - a) });
    renderAll();
  }));
  $("push-on").addEventListener("change", async ev => {
    if (ev.target.checked) {
      let r = "denied"; try { r = canNotify() ? await Notification.requestPermission() : "denied"; } catch (e) {}
      upd({ push: r === "granted" });
    } else { upd({ push: false, serverOn: false }); unsubServer(); }
    renderSettings(); checkReminders(); syncServer(true);
  });
  $("t-am").addEventListener("change", ev => upd({ am: ev.target.value || "09:00" }));
  $("t-pm").addEventListener("change", ev => upd({ pm: ev.target.value || "18:00" }));
  $("pm-on").addEventListener("change", ev => upd({ pmOn: ev.target.checked }));
  $("cal-ask").addEventListener("change", ev => upd({ calAsk: ev.target.checked }));
  $("email-addr").addEventListener("change", ev => upd({ email: ev.target.value.trim() }));
  $("notif-test").addEventListener("click", async () => {
    if (prefs().serverOn) {   // test the real route: the message comes from the server
      try { const r = await postJson("/api/push/test", { device: deviceId() }); $("notif-status").textContent = r.ok ? "Test sent from the server. It should arrive in a few seconds, even if you close the app." : "The server couldn’t send the test. Try again in a minute."; }
      catch (e) { $("notif-status").textContent = "Couldn’t reach the reminder server."; }
      return;
    }
    // Uses your soonest real subscription, so you see a real reminder (marked as a test).
    const next = Store.load().filter(x => x.status === "active" && x.date && daysTo(x.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0];
    const m = next ? reminderMsg(next, daysTo(next.date)) : { title: "Netflix charges in 3 days", body: "NGN 4,400.00 · monthly. Tap to open and review." };
    showNotif("Test: " + m.title, m.body, "test");
  });

  // ---------- Calendar file (.ics) ----------
  // Works with the app closed: the phone's own calendar sends the alerts. Same UID each time, so downloading again updates the events.
  const icsText = t => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const fold = line => { const out = []; while (line.length > 60) { out.push(line.slice(0, 60)); line = " " + line.slice(60); } out.push(line); return out.join("\r\n"); };
  function buildIcs(onlyId) {
    const days = prefs().days, stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const RULE = { weekly: "FREQ=WEEKLY", monthly: "FREQ=MONTHLY", quarterly: "FREQ=MONTHLY;INTERVAL=3", yearly: "FREQ=YEARLY" };
    const ev = [];
    Store.load().filter(x => x.status === "active" && x.date && (!onlyId || x.id === onlyId)).forEach(x => {
      const rec = !!RULE[x.freq];
      if (x.date < isoIn(0) && !rec) return;
      const start = x.date < isoIn(0) ? nextCharge(x) : x.date;
      const end = ymd(new Date(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10) + 1));
      const price = x.amount != null && x.currency ? " (" + money(x.amount, x.currency) + ")" : "";
      const L = ["BEGIN:VEVENT", `UID:${x.id}@yanju`, `DTSTAMP:${stamp}`, `SEQUENCE:${Math.floor(Date.now() / 1000)}`,
        `DTSTART;VALUE=DATE:${start.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${end.replace(/-/g, "")}`];
      if (rec) L.push("RRULE:" + RULE[x.freq] + (x.expiry && x.expiry >= start ? ";UNTIL=" + x.expiry.replace(/-/g, "") : ""));
      L.push("SUMMARY:" + icsText(`${x.name} charges${price}`), "DESCRIPTION:" + icsText(`Subscription renewal. Open ${cfg.name} to mark it renewed or cancelled.`));
      days.forEach(d => L.push("BEGIN:VALARM", "TRIGGER:" + (d === 0 ? "PT9H" : "-PT" + (d * 24 - 9) + "H"), "ACTION:DISPLAY",
        "DESCRIPTION:" + icsText(`${x.name} charges ${d === 0 ? "today" : "in " + d + " day" + (d === 1 ? "" : "s")}`), "END:VALARM"));
      L.push("END:VEVENT"); ev.push(L.map(fold).join("\r\n"));
    });
    if (!ev.length) return null;
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + cfg.name + "//Subscriptions//EN", "CALSCALE:GREGORIAN"].concat(ev, ["END:VCALENDAR"]).join("\r\n") + "\r\n";
  }
  function downloadIcs(ics, name) {
    if (!ics) return false;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  }
  const addAllToCalendar = msgId => {
    $(msgId).textContent = downloadIcs(buildIcs(), "subscriptions.ics")
      ? "Downloaded. Open the file and choose “Add to calendar”."
      : "Nothing to add yet. Save a subscription that has a renewal date first.";
  };
  $("cal-btn").addEventListener("click", () => addAllToCalendar("cal-msg"));
  if ($("cal-tip-btn")) $("cal-tip-btn").addEventListener("click", () => addAllToCalendar("cal-tip-msg"));
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  function rowsHtml(list, real) {
    const sorted = list.slice().sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
    return sorted.map(s => {
      let chip;
      if (s.status !== "active") chip = `<span class="chip far">${esc(s.status)}</span>`;
      else if (!s.date) chip = `<span class="chip far">No date</span>`;
      else { const n = daysTo(s.date); chip = n < 0 ? `<span class="chip late">Date passed</span>` : `<span class="chip ${n <= 3 ? "late" : n > 14 ? "far" : ""}">in ${n} day${n === 1 ? "" : "s"}</span>`; }
      const price = s.amount != null && s.currency ? money(s.amount, s.currency) : "No price";
      const sub = [s.plan, s.freq, s.use === "business" ? "Business" : s.use === "personal" ? "Personal" : "", s.expiry ? "ends " + fmtDate(s.expiry) : ""].filter(Boolean).map(esc).join(" · ");
      const altKey = s.id ? s.id : "n:" + (s.name || "");
      return `<div class="row">${logoHtml(s.name)}<div class="n">${esc(s.name || "Unnamed")}<small>${sub || "Plan not set"}</small><a class="altlink" href="#alternatives/${encodeURIComponent(altKey)}">${Plans.can("alternatives") ? "" : "🔒 "}Explore alternatives</a></div>
        <span class="amt">${price}</span>${chip}${real ? `<button class="x" data-edit="${esc(s.id)}" aria-label="Edit ${esc(s.name)}">✎</button><button class="x" data-del="${esc(s.id)}" aria-label="Delete ${esc(s.name)}">✕</button>` : ""}</div>`;
    }).join("");
  }

  // ---------- Repeated subscriptions (e.g. the same screenshot scanned on two devices) ----------
  const repKey = x => [Parser.dupKey(x), String(x.plan || "").trim().toLowerCase(), x.amount == null ? "" : +x.amount, String(x.currency || "").toUpperCase(), x.freq || ""].join("|");
  function findRepeats(list) {
    const g = {}; list.forEach(x => { if (x && x.name) (g[repKey(x)] = g[repKey(x)] || []).push(x); });
    return Object.values(g).filter(a => a.length > 1);
  }
  function renderRepeats(real) {
    const box = $("dup-box"); if (!box) return;
    const groups = real.length ? findRepeats(real) : [];
    const extra = groups.reduce((n, a) => n + a.length - 1, 0);
    box.innerHTML = extra ? `<div class="cal-tip"><b>${extra} repeated subscription${extra > 1 ? "s" : ""} found</b><p>The same subscription is listed more than once (${esc(groups.map(a => a[0].name).join(", "))}). This usually happens when a screenshot is scanned on two devices.</p><button class="btn" id="dup-fix">Remove the repeats</button></div>` : "";
  }
  document.addEventListener("click", e => {
    if (!e.target || e.target.id !== "dup-fix") return;
    const list = Store.load(), drop = new Set();
    findRepeats(list).forEach(a => { a.slice().sort((x, y) => (y.u || 0) - (x.u || 0)).slice(1).forEach(x => drop.add(x.id)); });
    if (!drop.size || !confirm(`Remove ${drop.size} repeated subscription${drop.size > 1 ? "s" : ""}? The newest copy of each is kept.`)) return;
    Store.save(list.filter(x => !drop.has(x.id))); renderAll();
  });

  function renderAll() {
    const real = Store.load(), signedIn = !!(window.Plans && Plans.signedIn && Plans.signedIn()), isEmpty = !real.length && signedIn, usingSample = !real.length && !signedIn, list = usingSample ? sample() : real;
    $("dashboard").classList.toggle("is-empty", isEmpty);
    $("sample-badge").classList.toggle("hide", !usingSample);
    if ($("demo-list")) $("demo-list").innerHTML = rowsHtml(sample(), false);
    $("dash-list").innerHTML = rowsHtml(list, !usingSample);
    const due = usingSample ? [] : dueItems(real);
    $("due-box").innerHTML = (usingSample ? "" : noticeHtml()) + (due.length ? `<h2>Needs your answer</h2>` + dueHtml(due) : "");
    renderRepeats(usingSample ? [] : real);
    const mx = Math.max(-1, ...prefs().days);
    const soon = usingSample ? [] : real.filter(s => s.status === "active" && s.date && daysTo(s.date) >= 0 && daysTo(s.date) <= mx).sort((a, b) => a.date.localeCompare(b.date));
    $("remind-box").innerHTML = soon.length ? `<h2>Charging soon</h2><div class="renewals">` + soon.map(s => { const n = daysTo(s.date); return `<div class="row">${logoHtml(s.name)}<div class="n">${esc(s.name)}<small>${n === 0 ? "charges today" : "charges in " + n + " day" + (n === 1 ? "" : "s")}</small></div><span class="amt">${s.amount != null && s.currency ? esc(money(s.amount, s.currency)) : ""}</span></div>`; }).join("") + `</div>` : "";
    const tot = {}; let unpriced = 0;
    list.filter(s => s.status === "active").forEach(s => {
      if (s.amount == null || !s.currency || !PER[s.freq]) { unpriced++; return; }
      tot[s.currency] = (tot[s.currency] || 0) + s.amount * PER[s.freq];
    });
    const codes = Object.keys(tot), target = totalCur();
    fillCurSelect(target, codes);
    const skipped = []; let sum = null;
    if (codes.length && (codes.length > 1 || codes[0] !== target) && !(fx && fx.rates)) refreshFx();
    if (codes.length) {
      sum = 0;
      for (const c of codes) { const v = convert(tot[c], c, target); if (v == null) skipped.push(c); else sum += v; }
      if (skipped.length === codes.length) sum = null;
    }
    if (sum != null) {
      $("s-month").textContent = money(sum, target);
      $("s-year").textContent = money(sum * 12, target);
    } else {
      const parts = Object.entries(tot);
      $("s-month").innerHTML = parts.length ? parts.map(([c, v]) => esc(money(v, c))).join("<br>") : "–";
      $("s-year").innerHTML = parts.length ? parts.map(([c, v]) => esc(money(v * 12, c))).join("<br>") : "–";
    }
    const mixed = codes.length > 1 || (codes.length === 1 && codes[0] !== target);
    let fxNote = "";
    if (mixed && sum != null) fxNote = `Everything is converted to ${target} at about today’s rates${fx && fx.at ? " (updated " + new Date(fx.at).toLocaleDateString() + ")" : ""}. Real charges will differ a little.` + (skipped.length ? ` Not counted, no rate for: ${skipped.join(", ")}.` : "");
    else if (mixed) fxNote = "Exchange rates couldn’t load, so each currency is shown separately. Open the app with internet to convert.";
    $("fx-note").textContent = fxNote;
    scheduleSync(); renderInsights(); try { renderReport(); } catch (e) { /* the report must never stop the dashboard */ } renderHistory();
    if ($("cal-tip")) $("cal-tip").hidden = usingSample || !real.some(s => s.status === "active" && s.date);
    const planNote = usingSample ? "" : Plans.usageText(real);
    $("plan-note").textContent = planNote; if ($("scan-plan")) $("scan-plan").textContent = planNote;
    $("unpriced").textContent = unpriced ? `${unpriced} subscription${unpriced > 1 ? "s are" : " is"} not counted yet: price, currency or billing period is missing.` : "";
  }

  document.addEventListener("click", e => {
    const id = e.target.dataset && e.target.dataset.del;
    if (!id || !confirm("Delete this subscription?")) return;
    Store.save(Store.load().filter(s => s.id !== id)); renderAll();
  });

  // ---------- Scanner ----------
  const STATS = ["active", "cancelled", "expired"];
  let draft = [];
  const OK_TYPES = ["image/png", "image/jpeg", "image/webp"], MAX_MB = 10, MAX_IMAGES = 10;

  function setMsg(t, bad) { const m = $("scan-msg"); m.textContent = t; m.className = "note" + (bad ? " bad" : ""); }

  const errText = err => (err && err.message) ? err.message : (typeof err === "string" ? err : JSON.stringify(err) || "unknown error");

  // ---------- Local reading pipeline (nothing here leaves the phone) ----------
  // Order of attempts: black-and-white + page mode 4, then 6, then an area-by-area black-and-white, then plain grey + sparse text.
  const PLAN = [["otsu", "4"], ["otsu", "6"], ["adaptive", "6"], ["gray", "11"]];
  // Smaller, more accurate English language file. If it can't be fetched we fall back to Tesseract's default one.
  const LANG_BEST = "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int";

  function loadScript(src) {
    if (window.Preprocess) return Promise.resolve();
    return new Promise((ok, fail) => {
      const s = document.createElement("script"); s.src = src; s.onload = ok;
      s.onerror = () => fail(new Error("could not load " + src)); document.head.appendChild(s);
    });
  }
  async function makeWorker(logger) {
    try { return await Tesseract.createWorker("eng", 1, { logger, langPath: LANG_BEST }); }
    catch (e) { console.warn("best language file failed, using the default", e); return await Tesseract.createWorker("eng", 1, { logger }); }
  }
  // Phones and tablets (touch screens) and low-core devices get a lighter, faster reading pass.
  const LITE = (window.matchMedia && matchMedia("(pointer:coarse)").matches) || (navigator.hardwareConcurrency || 8) <= 4;
  // The text reader (about 3 MB in total) is only downloaded when someone actually scans, not on every page load.
  let tessP = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    if (!tessP) tessP = new Promise((ok, fail) => {
      const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"; s.onload = ok;
      s.onerror = () => { tessP = null; fail(new Error("could not load the text reader")); }; document.head.appendChild(s);
    });
    return tessP;
  }
  // One reader is kept warm and reused, so a second scan doesn't start from zero. It is closed after 2 idle minutes to free memory.
  let workerP = null, idleT = null, onProg = null;
  function getWorker() {
    clearTimeout(idleT);
    if (!workerP) workerP = (async () => { await loadTesseract(); return makeWorker(m => { if (onProg) onProg(m); }); })().catch(e => { workerP = null; throw e; });
    return workerP;
  }
  function dropWorker() { const w = workerP; workerP = null; clearTimeout(idleT); if (w) w.then(x => x.terminate()).catch(() => {}); }
  function idleWorker() { clearTimeout(idleT); idleT = setTimeout(dropWorker, 120000); }
  // Start downloading the reader as soon as the Scan page opens, while the person is still choosing a screenshot.
  function prewarmReader() {
    const c = navigator.connection; if (!navigator.onLine || (c && c.saveData)) return;
    getWorker().then(idleWorker).catch(() => {});
  }
  const pause = ms => new Promise(r => setTimeout(r, ms));
  // Enlarge small screenshots (text needs to be tall enough to read), cap huge ones, return raw pixels.
  async function loadPixels(blob) {
    const bmp = await createImageBitmap(blob);
    const WANT = LITE ? 1080 : 1400, MAXPX = LITE ? 3e6 : 8e6;
    let k = bmp.width < WANT ? Math.min(LITE ? 1.5 : 3, WANT / bmp.width) : 1;
    k = Math.min(k, Math.sqrt(MAXPX / (bmp.width * bmp.height)));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high"; ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    return ctx.getImageData(0, 0, w, h);
  }
  // Hand the cleaned picture to the reader as it is, with no PNG save-and-reopen step in between (faster, less memory).
  function pixelsToCanvas(r) {
    const c = document.createElement("canvas"); c.width = r.width; c.height = r.height;
    c.getContext("2d").putImageData(new ImageData(r.data, r.width, r.height), 0, 0);
    return c;
  }
  // Screenshots that overlap (scrolling through the same list) find the same subscription twice. Keep one, fill its gaps from the other.
  function mergeRepeats(list) {
    const key = e => String(e.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "") + "|" + (e.amount == null ? "" : e.amount) + "|" + (e.currency || "");
    const seen = new Map(), out = []; let merged = 0;
    for (const e of list) {
      const k = key(e), first = seen.get(k);
      if (!first || !String(e.name || "").trim()) { seen.set(k, e); out.push(e); continue; }
      for (const f of ["date", "expiry", "freq", "plan"]) if (!first[f] && e[f]) first[f] = e[f];
      merged++;
    }
    return { list: out, merged };
  }
  // Tell the person when we repaired a misread ₦ sign, so they check it.
  function noteRepairs(entries, repairs) {
    for (const r of repairs) {
      const v = parseFloat(r.core.replace(/,/g, ""));
      for (const e of entries) {
        const note = `Read “${r.from}” as ₦${r.core}: the ₦ sign is often misread. Check it.`;
        if (e.amount === v && Array.isArray(e.notes) && !e.notes.includes(note)) e.notes.push(note);
      }
    }
  }

  $("file").addEventListener("change", async ev => {
    const picked = Array.from(ev.target.files);
    if (!picked.length) return;
    const bad = picked.find(f => !OK_TYPES.includes(f.type) || f.size > MAX_MB * 1048576);
    if (bad) { ev.target.value = ""; setMsg(`“${bad.name}” can’t be used. Choose PNG, JPG or WebP images under ${MAX_MB} MB.`, true); return; }
    if (picked.length > MAX_IMAGES) { ev.target.value = ""; setMsg(`Choose up to ${MAX_IMAGES} screenshots at a time. You can scan again for more.`, true); return; }
    $("review-wrap").classList.add("hide"); draft = [];
    setMsg("Opening your screenshot…");
    // Copy each file into memory first. Some phones lose access to a picked file if we wait.
    const imgs = [];
    try {
      for (const f of picked) imgs.push({ name: f.name, blob: new Blob([await f.arrayBuffer()], { type: f.type }) });
    } catch (err) {
      console.error(err); ev.target.value = "";
      setMsg("Your phone didn’t let the browser open this file. Save the screenshot to your phone’s gallery (not a cloud folder), or take a fresh screenshot, then pick it again.", true);
      return;
    }
    ev.target.value = "";
    let raw = "", repeatsMerged = 0;
    const texts = [], repairs = [];
    let label = "";
    setMsg("Starting the text reader… (the first time can take a minute)");
    let worker;
    try {
      await Promise.all([loadTesseract(), loadScript("preprocess.js")]);
      onProg = m => { if (m.status === "recognizing text") setMsg(`${label} ${Math.round(m.progress * 100)}%`); };
      worker = await getWorker();
    } catch (err) {
      console.error(err);
      setMsg(`The text reader didn’t load: ${errText(err)}. Check your internet connection and try again.`, true);
      return;
    }
    try {
      // The clean-up mode that worked on one screenshot is tried first on the next: screenshots from the same app look alike.
      let plan = PLAN.slice();
      for (let i = 0; i < imgs.length; i++) {
        label = `Reading image ${i + 1} of ${imgs.length}…`;
        setMsg(label); await pause(30);
        let px = await loadPixels(imgs[i].blob);
        imgs[i].blob = null;                                                   // free this picture's memory as soon as it is open
        let best = null; const t0 = performance.now();
        // Try the clean-up modes in turn. Stop as soon as every subscription found has a price,
        // or (on a phone) once a usable answer exists and the time budget is used up.
        for (const step of plan) {
          const [variant, psm] = step;
          label = `Reading image ${i + 1} of ${imgs.length}…`; await pause(30);
          const cleaned = pixelsToCanvas(Preprocess.run(px, variant));
          await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
          const res = await worker.recognize(cleaned);
          cleaned.width = cleaned.height = 0;
          const c = Preprocess.clean((res.data && res.data.text) || "");
          let ents = []; try { ents = Parser.parse(c.text); } catch (e) { /* reported below */ }
          const score = ents.filter(x => x.amount != null).length * 2 + ents.length;
          if (!best || score > best.score) best = { text: c.text, repairs: c.repairs, score };
          if (ents.length && ents.every(x => x.amount != null)) break;
          if (best.score > 0 && performance.now() - t0 > (LITE ? 15000 : 40000)) break;
        }
        px = null;
        texts.push(best.text); repairs.push(...best.repairs);
      }
    } catch (err) {
      console.error(err); dropWorker();
      setMsg(`The text reader failed: ${errText(err)}. Check your internet connection and try again.`, true);
      return;
    } finally { onProg = null; idleWorker(); }
    raw = texts.join("\n\n").trim();
    try {
      texts.forEach(t => { draft = draft.concat(Parser.parse(t)); });
      const mr = mergeRepeats(draft); draft = mr.list; repeatsMerged = mr.merged;
      noteRepairs(draft, repairs);
      draft.forEach(e => { e.use = ""; e.cat = Insights.suggestCategory(e.name); });
      Parser.markDuplicates(draft, Store.load());
    } catch (err) {
      console.error(err); draft = [];
      setMsg(`The text was read but couldn’t be sorted into subscriptions: ${errText(err)}. Open “What we read” below and send it to me.`, true);
      $("review").innerHTML = ""; $("save-row").classList.add("hide"); $("review-wrap").classList.remove("hide");
      return;
    }
    $("raw").textContent = "[Read by: on-device reader]\n" + (raw || "(nothing readable found)");
    if (!draft.length) {
      setMsg("The text was read, but no subscriptions were found in it. Open “What we read” below to see what the reader saw.", true);
      $("review").innerHTML = ""; $("save-row").classList.add("hide"); $("review-wrap").classList.remove("hide");
      return;
    }
    setMsg(`Found ${draft.length} possible subscription${draft.length > 1 ? "s" : ""}. Check each one before saving.` + (repeatsMerged ? ` ${repeatsMerged} repeat${repeatsMerged > 1 ? "s" : ""} from overlapping screenshots ${repeatsMerged > 1 ? "were" : "was"} merged.` : ""));
    $("save-row").classList.remove("hide"); $("review-wrap").classList.remove("hide"); renderReview();
  });

  const FREQS = [["", "Not found"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["quarterly", "Quarterly"], ["yearly", "Yearly"]];
  function renderReview() {
    const inp = (i, k, label, type, extra) => { const v = draft[i][k]; return `<label>${label}<input data-i="${i}" data-f="${k}" type="${type}" ${extra || ""} value="${esc(v ?? "")}" placeholder="Not found" class="${v === "" || v == null ? "miss" : ""}"></label>`; };
    $("review").innerHTML = draft.map((e, i) => `<div class="card ${e.include ? "" : "off"}">
      <div style="display:flex;align-items:center;gap:10px">${logoHtml(e.name)}<label class="inc"><input type="checkbox" data-i="${i}" data-f="include" ${e.include ? "checked" : ""}> Save this one</label></div>
      ${inp(i, "name", "Name", "text")}${inp(i, "plan", "Plan", "text")}
      <div class="two">${inp(i, "amount", "Amount", "number", 'step="any" min="0" inputmode="decimal"')}${inp(i, "currency", "Currency", "text", 'maxlength="3"')}</div>
      <label>Billed<select data-i="${i}" data-f="freq" class="${e.freq ? "" : "miss"}">${FREQS.map(([v, l]) => `<option value="${v}" ${e.freq === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      ${inp(i, "date", "Next renewal", "date")}${inp(i, "expiry", "Ends / expires (leave empty if it keeps renewing)", "date")}
      <div class="two2"><label>Used for<select data-i="${i}" data-f="use">${useOptions(e.use)}</select></label><label>Category<select data-i="${i}" data-f="cat">${catOptions(e.cat)}</select></label></div>
      <label>Status<select data-i="${i}" data-f="status">${STATS.map(s => `<option ${e.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
      ${e.notes.map(n => `<p class="warn">${esc(n)}</p>`).join("")}</div>`).join("");
  }
  $("review").addEventListener("input", ev => {
    const t = ev.target, i = t.dataset.i, f = t.dataset.f; if (i == null) return;
    let v = t.type === "checkbox" ? t.checked : t.value;
    if (f === "amount") v = v === "" ? null : parseFloat(v);
    if (f === "currency") { v = v.toUpperCase(); t.value = v; }
    draft[i][f] = v;
    if (f !== "include" && f !== "use") t.classList.toggle("miss", v === "" || v == null);
    else t.closest(".card").classList.toggle("off", !v);
  });

  $("save").addEventListener("click", () => {
    const chosen = draft.filter(e => e.include);
    if (!chosen.length) { setMsg("Nothing is ticked to save.", true); return; }
    const noName = chosen.find(e => !String(e.name).trim());
    if (noName) { setMsg("Add a name to every ticked subscription, or untick it.", true); return; }
    const existing = Store.load(), toSave = [];
    chosen.forEach(e => {
      // Skip a repeat of something already saved, unless it was flagged and the user ticked it on purpose.
      if (!e.dup && existing.concat(toSave).some(x => Parser.isDup(x, e))) return;
      toSave.push({ id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())), name: e.name.trim(), plan: e.plan, amount: e.amount, currency: e.currency, freq: e.freq, date: e.date, expiry: e.expiry, status: e.status, use: e.use || "", cat: e.cat || Insights.suggestCategory(e.name), addedAt: new Date().toISOString() });
    });
    const newActive = toSave.filter(s => s.status === "active").length;
    if (newActive && !Plans.canAdd(existing, newActive)) { setMsg(Plans.limitMessage(existing, newActive), true); return; }
    if (!Store.save(existing.concat(toSave))) { setMsg("Couldn’t save on this device. Check that browser storage is allowed.", true); return; }
    Store.logEvents(toSave.map(s => evt(s, "added", isoIn(0))));
    draft = []; $("review-wrap").classList.add("hide"); setMsg("");
    location.hash = "#dashboard";
  });

  // ---------- Insights (for freelancers and small businesses) ----------
  const FILTER_KEY = "insFilter";
  let insFilter = "all";
  try { const f = localStorage.getItem(FILTER_KEY); if (["all", "business", "personal"].includes(f)) insFilter = f; } catch (e) {}
  const bar = p => `<div class="bar" aria-hidden="true"><i style="width:${Math.max(2, Math.round(p * 100))}%"></i></div>`;
  const pct = p => Math.round(p * 100) + "%";
  const useLabel = u => u === "business" ? "Business" : u === "personal" ? "Personal" : "";

  function renderInsights() {
    const box = $("ins-body"); if (!box) return;
    const real = Store.load(), target = totalCur();
    const act = real.filter(s => s.status === "active");
    if (!act.length) {
      box.innerHTML = `<div class="card empty"><b>Nothing to analyse yet.</b><span class="note">Save at least one active subscription and your spending breakdown will appear here.</span><div><a class="btn" href="#scan">Scan a screenshot</a></div></div>`;
      return;
    }
    const codes = Array.from(new Set(act.filter(s => s.currency).map(s => s.currency)));
    fillCurSelect(target, codes, "ins-cur");
    if (codes.some(c => c !== target) && !(fx && fx.rates)) refreshFx();
    const B = Insights.breakdown(real, target, convert, insFilter);
    const unsetCount = act.filter(s => Insights.useOf(s) === "unset").length;
    let h = `<div class="seg" role="group" aria-label="Show">${[["all", "All"], ["business", "Business"], ["personal", "Personal"]].map(([k, l]) => `<button type="button" data-insf="${k}" aria-pressed="${insFilter === k}">${l}</button>`).join("")}</div>`;

    h += `<div class="stats" style="margin-top:14px"><div class="stat"><b>${esc(money(B.total, target))}</b><span>Per month</span></div><div class="stat"><b>${esc(money(B.total * 12, target))}</b><span>Per year (estimate)</span></div></div>`;
    if (B.unconverted) h += `<p class="note bad">${B.unconverted} subscription${B.unconverted > 1 ? "s" : ""} left out: exchange rates didn’t load. Open the app with internet to include them.</p>`;
    if (B.unpriced) h += `<p class="note">${B.unpriced} subscription${B.unpriced > 1 ? "s are" : " is"} not counted: price, currency or billing period is missing.</p>`;
    if (!B.count) h += `<p class="note">No active ${insFilter} subscriptions yet. Tap ✎ on the dashboard to set what each one is used for.</p>`;

    if (insFilter !== "personal") {
      const yStart = isoIn(0).slice(0, 4) + "-01-01";
      let bizPaid = 0;
      Store.history().forEach(e => { if (e.type === "renewed" && e.use === "business" && e.amount != null && e.currency && e.date >= yStart && e.date <= isoIn(0)) { const v = convert(e.amount, e.currency, target); if (v != null) bizPaid += v; } });
      if (bizPaid > 0) h += `<p class="note">Business paid this year: <b>${esc(money(bizPaid, target))}</b>. Only renewals you confirmed in the app are counted.</p>`;
    }
    if (insFilter === "all" && B.total > 0) {
      const parts = [["business", "Business"], ["personal", "Personal"], ["unset", "Not tagged"]].filter(([k]) => B.byUse[k] > 0);
      h += `<h2>Business and personal</h2><div class="card">${parts.map(([k, l]) => `<div class="ins-row"><div class="ins-top"><span>${l}</span><span class="amt">${esc(money(B.byUse[k], target))}<small> /month · ${pct(B.byUse[k] / B.total)}</small></span></div>${bar(B.byUse[k] / B.total)}</div>`).join("")}
        ${unsetCount ? `<p class="note" style="margin:0">${unsetCount} active subscription${unsetCount > 1 ? "s aren’t" : " isn’t"} tagged Business or Personal yet. Tap ✎ on the dashboard to tag ${unsetCount > 1 ? "them" : "it"}.</p>` : ""}</div>`;
    }
    if (insFilter !== "personal" && Insights.byClient) {
      const CL = Insights.byClient(real, target, convert);
      if (CL.rows.some(r => r.client)) h += `<h2>Business by client or project</h2><div class="card">${CL.rows.map(r => `<div class="ins-row"><div class="ins-top"><span>${esc(r.label)} <small>${r.count}</small></span><span class="amt">${esc(money(r.monthly, target))}<small> /month · ${pct(r.share)}</small></span></div>${bar(r.share)}</div>`).join("")}<a class="btn ghost" href="#report" style="justify-self:start">Business report</a></div>`;
      else if (CL.rows.length) h += `<p class="note"><a href="#report">See your business report</a>. Add a client or project name to a Business subscription to see the cost for each.</p>`;
    }
    if (B.byCat.length) {
      h += `<h2>Where the money goes</h2><div class="card">${B.byCat.map(c => `<div class="ins-row"><div class="ins-top"><span>${esc(c.label)} <small>${c.count}</small></span><span class="amt">${esc(money(c.monthly, target))}<small> /month · ${pct(c.share)}</small></span></div>${bar(c.share)}</div>`).join("")}</div>`;
      h += `<h2>Biggest costs</h2><div class="renewals">${B.top.map(r => `<div class="row">${logoHtml(r.name)}<div class="n">${esc(r.name)}<small>${esc(Insights.catLabel(r.cat))}${useLabel(r.use) ? " · " + useLabel(r.use) : ""} · ${pct(r.share)} of total</small></div><span class="amt">${esc(money(r.monthly, target))}<small> /mo</small></span></div>`).join("")}</div>`;
    }

    // Next 30 days
    const up = Insights.upcoming(real, isoIn(0), 30, addPeriods, insFilter);
    let upTotal = 0, upSkipped = 0;
    up.forEach(u => { const s = u.sub; if (s.amount == null || !s.currency) { upSkipped++; return; } const v = convert(s.amount, s.currency, target); if (v == null) upSkipped++; else upTotal += v; });
    h += `<h2>Next 30 days</h2>`;
    if (!up.length) h += `<p class="note">No charges due in the next 30 days.</p>`;
    else {
      h += `<div class="stat" style="margin-bottom:10px"><b>${esc(money(upTotal, target))}</b><span>${up.length} charge${up.length > 1 ? "s" : ""} coming. Keep this available.</span></div>
        <div class="renewals">${up.map(u => { const n = daysTo(u.date), s = u.sub; return `<div class="row">${logoHtml(s.name)}<div class="n">${esc(s.name)}<small>${esc(fmtDate(u.date))} · ${n === 0 ? "today" : "in " + n + " day" + (n === 1 ? "" : "s")}</small></div><span class="amt">${s.amount != null && s.currency ? esc(money(s.amount, s.currency)) : ""}</span></div>`; }).join("")}</div>`;
      if (upSkipped) h += `<p class="note">${upSkipped} charge${upSkipped > 1 ? "s are" : " is"} not in the total: missing price or exchange rate.</p>`;
    }

    // Overlaps
    const ov = Insights.overlaps(real, insFilter);
    if (ov.length) h += `<h2>Worth a look</h2>${ov.map(o => `<div class="due"><b>${o.names.length} ${esc(o.label.toLowerCase())} subscriptions:</b> ${o.names.map(esc).join(", ")}. Check that you use all of them.</div>`).join("")}`;

    h += `<p class="note">Monthly amounts are estimates: yearly plans are divided by 12. Totals in another currency use about today’s exchange rates, so real charges differ a little.</p>`;
    box.innerHTML = h;
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-insf]"); if (!b) return;
    insFilter = b.dataset.insf; try { localStorage.setItem(FILTER_KEY, insFilter); } catch (x) {}
    renderInsights();
  });

  // ---------- History and export ----------
  const EVT_LABEL = { added: "Added", renewed: "Renewed", cancelled: "Cancelled", ended: "Ended" };
  const monthLabel = iso => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" });
  function downloadFile(text, name, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const stamp = () => isoIn(0);

  function renderHistory() {
    const box = $("hist-body"); if (!box) return;
    const allEv = Store.history(), cutoff = Plans.historyCutoff(isoIn(0));
    const inWindow = e => !cutoff || !e.date || e.date >= cutoff;
    const ev = allEv.filter(inWindow).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.at || "").localeCompare(String(a.at || "")));
    const hidden = allEv.length - ev.length;
    if ($("hist-lock")) $("hist-lock").textContent = hidden ? `🔒 ${hidden} older record${hidden > 1 ? "s are" : " is"} kept safe but hidden. Free plans show the last ${window.APP_CONFIG.plans.freeHistoryDays} days. Premium (${Plans.priceText()}) shows everything.` : "";
    if (!ev.length) {
      box.innerHTML = `<div class="card empty"><b>No history yet.</b><span class="note">When a subscription is due and you tap “It renewed”, the charge is recorded here. Saving, cancelling and ending subscriptions are recorded too.</span></div>`;
      return;
    }
    const target = totalCur(), today = isoIn(0), yearStart = today.slice(0, 4) + "-01-01", yearAgo = addPeriods(today, "yearly", -1);
    const paid = allEv.filter(e => e.type === "renewed" && e.amount != null && e.currency && e.date <= today);
    if (paid.some(e => e.currency !== target) && !(fx && fx.rates)) refreshFx();
    let thisYear = 0, last12 = 0, bizYear = 0, skipped = 0; const byMonth = {};
    paid.forEach(e => {
      const v = convert(e.amount, e.currency, target); if (v == null) { skipped++; return; }
      if (e.date >= yearStart) { thisYear += v; if (e.use === "business") bizYear += v; }
      if (e.date > yearAgo) last12 += v;
      const m = e.date.slice(0, 7); byMonth[m] = (byMonth[m] || 0) + v;
    });
    let h = `<div class="stats"><div class="stat"><b>${esc(money(thisYear, target))}</b><span>Paid this year</span></div><div class="stat"><b>${esc(money(last12, target))}</b><span>Last 12 months</span></div></div>`;
    h += `<p class="note">${bizYear > 0 ? `Business this year: <b>${esc(money(bizYear, target))}</b>. ` : ""}Only renewals you confirmed in the app are counted, shown in ${esc(target)} at about today’s rates (the list below keeps each original amount).${skipped ? ` ${skipped} not counted: no exchange rate.` : ""}</p>`;
    const shown = ev.slice(0, 300); let cur = "";
    shown.forEach(e => {
      const m = String(e.date || "").slice(0, 7) || "0000-00";
      if (m !== cur) {
        if (cur) h += `</div>`;
        cur = m;
        h += `<h2>${e.date ? esc(monthLabel(e.date)) : "No date"}${byMonth[m] ? ` <small class="note">· ${esc(money(byMonth[m], target))}</small>` : ""}</h2><div class="renewals">`;
      }
      const price = e.type === "renewed" && e.amount != null && e.currency ? esc(money(e.amount, e.currency)) : "";
      h += `<div class="row">${logoHtml(e.name)}<div class="n">${esc(e.name || "Unnamed")}<small>${esc(EVT_LABEL[e.type] || e.type)}${e.freq ? " · " + esc(e.freq) : ""} · ${e.date ? esc(fmtDate(e.date)) : ""}${useLabel(e.use) ? " · " + useLabel(e.use) : ""}</small></div><span class="amt">${price}</span></div>`;
    });
    if (cur) h += `</div>`;
    if (ev.length > shown.length) h += `<p class="note">Showing the latest ${shown.length} of ${ev.length}. The download has everything.</p>`;
    box.innerHTML = h;
  }
  $("exp-subs").addEventListener("click", () => {
    const list = Store.load();
    if (!list.length) { $("exp-msg").textContent = "Nothing to export yet. Save a subscription first."; return; }
    const rows = list.map(s => { const m = Insights.monthly(s); return [s.name, s.plan, useLabel(s.use), Insights.catLabel(Insights.catOf(s)), s.amount, s.currency, s.freq, m == null ? "" : Math.round(m * 100) / 100, s.date, s.expiry, s.status, s.addedAt ? s.addedAt.slice(0, 10) : ""]; });
    downloadFile(Insights.toCsv(["Name", "Plan", "Used for", "Category", "Amount", "Currency", "Billed", "Monthly equivalent", "Next renewal", "Ends", "Status", "Added on"], rows), `${cfg.name.toLowerCase()}-subscriptions-${stamp()}.csv`, "text/csv");
    $("exp-msg").textContent = "Downloaded. Open it in Excel, Google Sheets or Numbers.";
  });
  $("exp-hist").addEventListener("click", () => {
    const cutoff = Plans.historyCutoff(isoIn(0));
    const ev = Store.history().filter(e => !cutoff || !e.date || e.date >= cutoff).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    if (!ev.length) { $("exp-msg").textContent = "No history to export yet."; return; }
    const rows = ev.map(e => [e.date, e.name, EVT_LABEL[e.type] || e.type, e.type === "renewed" ? e.amount : "", e.type === "renewed" ? e.currency : "", e.freq, useLabel(e.use), Insights.catLabel(e.cat), e.at]);
    downloadFile(Insights.toCsv(["Date", "Service", "Event", "Amount", "Currency", "Billed", "Used for", "Category", "Recorded at"], rows), `${cfg.name.toLowerCase()}-history-${stamp()}.csv`, "text/csv");
    $("exp-msg").textContent = "Downloaded. Open it in Excel, Google Sheets or Numbers." + (cutoff ? ` It has the last ${window.APP_CONFIG.plans.freeHistoryDays} days. Premium includes older records.` : "");
  });
  $("hist-clear").addEventListener("click", () => {
    if (!confirm("Delete your payment history from this device? Your subscriptions stay. This can’t be undone.")) return;
    Store.clearHistory(); $("exp-msg").textContent = "History cleared."; renderAll();
  });

  // ---------- Pages ----------
  const PAGES = ["dashboard", "insights", "history", "scan", "settings", "alternatives", "report", "account", "pricing", "invite"];
  let reportUnlocked = false;   // true after spending a credit, until the person leaves the report page
  document.addEventListener("click", async e => {
    if (!e.target || e.target.id !== "use-credit") return;
    const btn = e.target, say = t => { const m = $("rep-credit-msg"); if (m) m.textContent = t; };
    btn.disabled = true; say("Unlocking your report…");
    const r = await Plans.api("/api/report/use", { method: "POST" });
    if (!r.ok) { btn.disabled = false; say(r.data.message || "Couldn’t use a credit. Try again."); return; }
    reportUnlocked = true; await Plans.refresh(); renderReport();
  });
  function renderReport() {
    const box = $("rep-body"), page = $("report"); if (!box || !page || !window.Report || !Insights.byClient || page.classList.contains("hide")) return;
    const unlocked = Plans.can("report") || reportUnlocked;
    const repLabel = $("rep-cur") && $("rep-cur").parentNode;
    if (repLabel) repLabel.classList.toggle("hide", !unlocked);
    if (!unlocked) {
      // Free and Premium people see an example made of invented data. Their own report is made after payment.
      const p = window.APP_CONFIG.plans, today = isoIn(0), yr = today.slice(0, 4);
      const subs = [["Canva", "design", 36000, "yearly", "Ade Bakery"], ["Google Workspace", "productivity", 7200, "monthly", "Ade Bakery"], ["Zoom", "productivity", 14000, "monthly", "Lola Studio"], ["Adobe Creative Cloud", "design", 28000, "monthly", "Lola Studio"], ["Notion", "productivity", 4800, "monthly", ""]]
        .map(([name, cat, amount, freq, client], i) => ({ id: "ex" + i, name, cat, amount, currency: "NGN", freq, date: isoIn(3 + i * 5), status: "active", use: "business", client }));
      const hist = []; subs.forEach((s, i) => { for (let m = 1; m <= 4; m++) hist.push({ id: "eh" + i + m, subId: s.id, name: s.name, type: "renewed", date: addPeriods(today, "monthly", -m), amount: s.amount, currency: "NGN", freq: s.freq, use: "business", client: s.client, cat: s.cat, at: today }); });
      const cr = Plans.credits();
      const cta = `<div class="card lock no-print"><b>Want this with your own information?</b><p style="margin:0">Your own report is made from your own subscriptions and downloaded to your device. Nothing above is yours.</p><p class="note" style="margin:0">${cr ? `You have ${cr} report credit${cr > 1 ? "s" : ""}. Using one unlocks your report, with downloads, until you leave this page.` : `${Plans.money(p.reportPackNGN)} for ${p.reportPackSize} reports, or unlimited on the Business plan (${Plans.money(p.businessPriceNGN)} a month).`}</p><p class="note" id="rep-credit-msg" style="margin:0" role="status"></p><div>${cr ? `<button class="btn" id="use-credit" type="button">Use 1 report credit</button> ` : ""}<a class="btn ${cr ? "ghost" : ""}" href="#pricing">${cr ? "Buy more" : "Buy reports or a plan"}</a></div></div>`;
      window.Report.render({ el: box, Store: { load: () => subs, history: () => hist }, Insights, esc, money, fmtDate, convert, target: "NGN", cfg, today, addPeriods, fxReady: () => true, refreshFx() {}, download() {}, stamp, sample: true, sampleCta: cta });
      return;
    }
    const target = totalCur(), codes = Array.from(new Set(Store.load().filter(s => s.status === "active" && s.currency).map(s => s.currency)));
    fillCurSelect(target, codes, "rep-cur");
    window.Report.render({ el: box, Store, Insights, esc, money, fmtDate, convert, target, cfg, today: isoIn(0), addPeriods, fxReady: () => !!(fx && fx.rates), refreshFx, download: downloadFile, stamp });
  }
  function showAlternatives(key) {
    if (!Plans.can("alternatives")) { $("alternatives").innerHTML = `<h1 style="font-size:32px;margin:0 0 14px">Explore alternatives</h1>` + Plans.lockCard("alternatives", esc); return; }
    const real = Store.load().find(x => x.id === key);
    const name = real ? real.name : key.replace(/^n:/, "");
    const s = real || sample().find(x => x.name === name) || { name };
    window.Alternatives.show({ name, amount: s.amount, currency: s.currency, freq: s.freq, cat: Insights.catOf(real || { name }) },
      { el: $("alternatives"), esc, logoHtml, money, fmtDate, cfg });
  }
  function route() {
    const raw = (location.hash || "#dashboard").slice(1), h = raw.split("/")[0], page = PAGES.includes(h) && $(h) ? h : "dashboard";
    if (page !== "alternatives" && window.Alternatives) window.Alternatives.stop();
    if (page !== "report") reportUnlocked = false;
    PAGES.forEach(p => { const pg = $(p); if (pg) pg.classList.toggle("hide", p !== page); });
    if (page === "settings") renderSettings();
    const b = $("navbtn"); b.textContent = "Home"; b.href = "#dashboard";
    if (page === "scan") { prewarmReader(); if (window.Sync && window.Sync.syncNow) window.Sync.syncNow(); }
    renderAll(); window.scrollTo(0, 0);
    if (page === "alternatives") { let k = ""; try { k = decodeURIComponent(raw.slice(raw.indexOf("/") + 1)); } catch (e) { k = ""; } if (raw.includes("/") && k) showAlternatives(k); else location.hash = "#dashboard"; }
  }
  addEventListener("hashchange", route); route(); refreshFx(); checkReminders();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { renderAll(); checkReminders(); } });
  // Yanju adds itself to the person's list after they pay, so they are reminded before the plan ends (plans never renew by themselves).
  function ensureSelf(d) {
    const trial = d && d.kind === "trial";
    if (!d || (d.kind !== "plan" && !trial) || !d.plan_until || (!trial && !(d.amount > 0))) return false;
    const end = new Date(d.plan_until); if (isNaN(end)) return false;
    const date = end.getFullYear() + "-" + String(end.getMonth() + 1).padStart(2, "0") + "-" + String(end.getDate()).padStart(2, "0");
    const biz = d.plan === "business", list = Store.load(), i = list.findIndex(s => s.id === Plans.SELF_ID);
    const row = trial
      ? { id: Plans.SELF_ID, name: "Yanju Premium (free trial)", plan: "Free trial", amount: 0, currency: "NGN", freq: "monthly", date, expiry: "", status: "active", use: "personal", cat: "work", addedAt: i >= 0 ? list[i].addedAt : new Date().toISOString() }
      : { id: Plans.SELF_ID, name: biz ? "Yanju Business" : "Yanju Premium", plan: d.months === 1 ? "1 month" : d.months + " months", amount: d.amount, currency: "NGN", freq: d.months === 12 ? "yearly" : d.months === 3 ? "quarterly" : "monthly", date, expiry: "", status: "active", use: biz ? "business" : "personal", cat: "work", addedAt: i >= 0 ? list[i].addedAt : new Date().toISOString() };
    if (i >= 0 && list[i].date === date && list[i].amount === row.amount && list[i].freq === row.freq && list[i].name === row.name && list[i].status === "active") return true;   // already up to date
    if (i >= 0) list[i] = Object.assign({}, list[i], row); else list.push(row);
    if (!Store.save(list)) return false;
    Store.logEvents([evt(row, i >= 0 ? "renewed" : "added", isoIn(0))]); renderAll(); return true;
  }
  addEventListener("yanju:paid", e => {
    const d = e.detail || {};
    if (ensureSelf(d) && window.Auth && Auth.user && Auth.user() && d.plan_until) { try { localStorage.setItem("yanju.self.seen." + Auth.user().id, d.plan_until); } catch (err) { /* ignore */ } }
  });
  // Catch-up: whenever the plan's end date is one we haven't handled on this phone, look up their latest payment and add or update the entry.
  // This covers payments made before this feature existed, and payments made on another phone. A deleted entry stays deleted until they pay again.
  let selfBusy = false;
  // When the plan has ended and wasn't renewed, mark the Yanju entry as ended instead of asking "did it renew?".
  function expireSelf() {
    const list = Store.load(), i = list.findIndex(s => s.id === Plans.SELF_ID);
    if (i < 0 || list[i].status !== "active" || list[i].date > isoIn(0)) return;
    list[i] = Object.assign({}, list[i], { status: "expired" });
    if (Store.save(list)) { Store.logEvents([evt(list[i], "ended", isoIn(0))]); renderAll(); }
  }
  async function syncSelf() {
    if (selfBusy || !window.Plans || !Plans.signedIn()) return;
    if (!Plans.isPremium()) { expireSelf(); return; }
    const u = window.Auth.user(), until = Plans.until(), key = "yanju.self.seen." + u.id;
    if (!until) return;
    try { if (localStorage.getItem(key) === until) return; } catch (e) { /* storage blocked: just try */ }
    selfBusy = true;
    const r = await Plans.api("/api/pay/last");
    selfBusy = false;
    if (!r.ok) return;   // couldn't reach the server: try again next time
    if (r.data.last) ensureSelf({ kind: "plan", plan: r.data.plan, months: r.data.last.months, amount: r.data.last.amount, plan_until: r.data.plan_until || until });
    else if (r.data.trial) ensureSelf({ kind: "trial", plan_until: r.data.plan_until || until });
    try { localStorage.setItem(key, until); } catch (e) { /* ignore */ }
  }
  let selfTries = 0; const selfPoll = setInterval(() => { syncSelf(); if (++selfTries > 25) clearInterval(selfPoll); }, 1500);
  addEventListener("yanju:synced", syncSelf);
  addEventListener("yanju:synced", () => { renderAll(); });
  addEventListener("yanju:authchange", () => { renderAll(); });   // signed in or out: a new account starts with a blank dashboard   // subscriptions arrived from, or were cleared for, the account
  setInterval(() => checkReminders(), 30 * 60 * 1000);
})();
