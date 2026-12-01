// Interface only: marks the current page in the top menu and bottom tab bar. It does not touch accounts, payments, sync or reminders.
(function () {
  // The invite card is drawn by referral.js; this only asks it to refresh when the Invite page opens.
  function showInvite() { try { if (window.Referral && window.Referral.mount) window.Referral.mount(); } catch (e) {} }
  addEventListener("yanju:synced", function () { if ((location.hash || "") === "#invite") showInvite(); });
  setTimeout(function () { if ((location.hash || "") === "#invite") showInvite(); }, 1500);
  function mark() {
    var page = (location.hash || "#dashboard").slice(1).split("/")[0] || "dashboard";
    if (page === "home") page = "dashboard";
    var group = { report: "insights", alternatives: "dashboard", pricing: "pricing", account: "account" };
    if (page === "invite") showInvite();
    var cur = page in group ? group[page] : page;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.getAttribute("data-nav") === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  addEventListener("hashchange", mark); mark();
})();
