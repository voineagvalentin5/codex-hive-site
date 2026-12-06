/* Codex Hive — back to top. No analytics or tracking. */
(function () {
  var THRESHOLD = 400;
  var btn = document.createElement("button");
  btn.type = "button";
  btn.id = "ch-top";
  btn.className = "ch-top";
  btn.setAttribute("aria-label", "Back to top");
  btn.innerHTML = '<span class="ch-top-icon" aria-hidden="true"></span><span class="ch-top-label">Top</span>';

  function reduced() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function syncClearance() {
    var c = document.getElementById("ch-cookie");
    var h = 0;
    if (c && !c.hidden) {
      var st = window.getComputedStyle(c);
      if (st.display !== "none" && st.visibility !== "hidden") {
        h = Math.ceil(c.getBoundingClientRect().height);
      }
    }
    document.documentElement.style.setProperty("--ch-top-clearance", h + "px");
  }

  function syncVis() {
    var show = window.scrollY >= THRESHOLD && !document.body.classList.contains("menu-open");
    btn.classList.toggle("is-in", show);
    btn.setAttribute("aria-hidden", show ? "false" : "true");
    btn.tabIndex = show ? 0 : -1;
  }

  btn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
  });

  function start() {
    document.body.appendChild(btn);
    syncClearance();
    syncVis();
    var tick = false;
    addEventListener("scroll", function () {
      if (!tick) {
        tick = true;
        requestAnimationFrame(function () { tick = false; syncVis(); });
      }
    }, { passive: true });
    addEventListener("resize", function () { syncClearance(); syncVis(); });
    var c = document.getElementById("ch-cookie");
    if (c && window.MutationObserver) {
      new MutationObserver(function () { syncClearance(); }).observe(c, {
        attributes: true,
        attributeFilter: ["hidden", "class", "style"]
      });
    }
    if (c) c.addEventListener("click", function () { setTimeout(syncClearance, 0); });
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
