(function () {
  var root = document.querySelector("[data-explore]");
  if (!root) return;

  var fallback = root.querySelector(".hub-explore-fallback");
  var ui = root.querySelector(".hub-rolo");
  var stackBar = root.querySelector(".hub-rolo-stacks");
  var stage = root.querySelector(".hub-rolo-stage");
  var deck = root.querySelector(".hub-rolo-deck");
  var prevBtn = root.querySelector("[data-rolo-prev]");
  var nextBtn = root.querySelector("[data-rolo-next]");
  var surpriseBtn = root.querySelector("[data-rolo-surprise]");
  var statusEl = root.querySelector(".hub-rolo-status");
  var liveEl = root.querySelector(".hub-rolo-live");
  if (!fallback || !ui || !stackBar || !stage || !deck) return;

  var STACKS = [
    { id: "everything", label: "Everything" },
    { id: "space", label: "Space & Earth" },
    { id: "bible", label: "The Bible" },
    { id: "learn", label: "Learn & Play" },
    { id: "listen", label: "Listen & News" }
  ];

  var cards = [].slice.call(fallback.querySelectorAll("[data-card]")).map(function (article) {
    return {
      id: article.getAttribute("data-card"),
      stacks: (article.getAttribute("data-stacks") || "").split(/\s+/).filter(Boolean),
      random: article.getAttribute("data-random") !== "0",
      name: (article.querySelector("h3") || {}).textContent || "",
      line: (article.querySelector("[data-line]") || {}).textContent || "",
      status: (article.querySelector(".badge") || {}).textContent || "",
      html: article.innerHTML
    };
  });
  if (!cards.length) return;

  var reduce = false;
  try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  var stackId = "everything";
  var index = 0;
  var busy = false;
  var currentEl = null;
  var FLIP_MS = 360;
  var FADE_MS = 200;

  function stackCards() {
    return cards.filter(function (card) {
      return card.stacks.indexOf(stackId) !== -1;
    });
  }

  function setBusy(on) {
    busy = on;
    [prevBtn, nextBtn, surpriseBtn].forEach(function (btn) {
      if (btn) btn.disabled = on;
    });
    stackBar.querySelectorAll("button").forEach(function (btn) {
      btn.disabled = on;
    });
  }

  function setFocusing(on, spinning) {
    if (reduce) {
      root.classList.remove("is-focusing", "is-spinning");
      return;
    }
    root.classList.toggle("is-focusing", !!on);
    root.classList.toggle("is-spinning", !!spinning);
  }

  function armMotion(nodes) {
    if (reduce) return;
    nodes.forEach(function (node) {
      if (node) node.style.willChange = "transform, opacity, filter";
    });
  }

  function clearMotion() {
    root.querySelectorAll(".hub-rolo-card, .hub-explore-dof, .hub-explore-head").forEach(function (node) {
      node.style.willChange = "";
    });
  }

  function announce(card) {
    if (!liveEl || !card) return;
    var bits = [card.name];
    if (card.status) bits.push(card.status);
    if (card.line) bits.push(card.line);
    liveEl.textContent = bits.join(". ");
  }

  function updateStatus(list) {
    if (statusEl) statusEl.textContent = (index + 1) + " / " + list.length;
  }

  function makeCard(card, state) {
    var el = document.createElement("article");
    el.className = "hub-rolo-card " + state;
    el.setAttribute("data-card", card.id);
    el.innerHTML = '<div class="hub-rolo-front">' + card.html + '</div><div class="hub-rolo-back" aria-hidden="true">Codex Hive</div>';
    var link = el.querySelector("a");
    var soon = el.querySelector(".hub-explore-soon");
    if (state !== "is-current") {
      el.setAttribute("aria-hidden", "true");
      if (link) link.tabIndex = -1;
      if (soon) soon.tabIndex = -1;
    } else {
      el.removeAttribute("aria-hidden");
      if (link) link.tabIndex = 0;
    }
    return el;
  }

  function render(announceNow) {
    var list = stackCards();
    if (!list.length) return;
    if (index >= list.length) index = 0;
    if (index < 0) index = list.length - 1;
    var card = list[index];
    deck.innerHTML = "";
    currentEl = makeCard(card, "is-current");
    currentEl.style.filter = "none";
    deck.appendChild(currentEl);
    updateStatus(list);
    if (announceNow) announce(card);
  }

  function pulse(el) {
    if (!el || reduce) return;
    el.classList.remove("is-pulse");
    void el.offsetWidth;
    el.classList.add("is-pulse");
    window.setTimeout(function () { el.classList.remove("is-pulse"); }, 700);
  }

  function settle(nextIndex, announceNow, doPulse) {
    index = nextIndex;
    render(announceNow);
    setFocusing(false, false);
    root.classList.remove("is-landing");
    clearMotion();
    if (doPulse) pulse(currentEl);
    setBusy(false);
  }

  function flipTo(nextIndex, direction, announceNow, doPulse, duration, spinning) {
    var list = stackCards();
    if (!list.length || busy) return;
    nextIndex = (nextIndex + list.length) % list.length;
    if (index >= 0 && nextIndex === index) return;

    var outgoing = currentEl;
    var incoming = list[nextIndex];
    setBusy(true);
    setFocusing(true, !!spinning);
    armMotion([outgoing, root.querySelector(".hub-explore-dof"), root.querySelector(".hub-explore-head")]);

    var under = makeCard(incoming, "is-under");
    if (!reduce) under.classList.add("is-arriving");
    deck.appendChild(under);
    armMotion([under]);

    if (!outgoing) {
      settle(nextIndex, announceNow, doPulse);
      return;
    }

    outgoing.classList.remove("is-current");
    outgoing.classList.add("is-flip");
    if (reduce) outgoing.classList.add("is-fade");
    else outgoing.classList.add(direction < 0 ? "is-flip-prev" : "is-flip-next");

    var wait = duration || (reduce ? FADE_MS : FLIP_MS);
    window.setTimeout(function () {
      settle(nextIndex, announceNow, doPulse);
    }, wait);
  }

  function step(delta) {
    if (busy) return;
    var list = stackCards();
    if (list.length < 2) return;
    flipTo(index + delta, delta, true, false);
  }

  function selectStack(id) {
    if (busy || id === stackId) return;
    var current = stackCards()[index];
    stackId = id;
    stackBar.querySelectorAll("button").forEach(function (btn) {
      var on = btn.getAttribute("data-stack") === id;
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
    });
    var list = stackCards();
    var keep = current ? list.findIndex(function (card) { return card.id === current.id; }) : -1;
    var nextIndex = keep >= 0 ? keep : 0;
    if (reduce) {
      index = nextIndex;
      render(true);
      return;
    }
    index = -1;
    flipTo(nextIndex, 1, true, false);
  }

  function pickRandom() {
    var list = stackCards();
    var current = list[index];
    var pool = list.filter(function (card) {
      return card.random && (!current || card.id !== current.id);
    });
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function surprise() {
    if (busy) return;
    var list = stackCards();
    var target = pickRandom();
    if (!target) return;
    var targetIndex = list.findIndex(function (card) { return card.id === target.id; });
    if (targetIndex < 0 || targetIndex === index) return;

    if (reduce) {
      flipTo(targetIndex, 1, true, true, FADE_MS);
      return;
    }

    var hops = Math.min(8, Math.max(5, list.length + 2));
    var sequence = [];
    var cursor = index;
    for (var i = 0; i < hops - 1; i++) {
      cursor = (cursor + 1) % list.length;
      if (cursor === targetIndex && i < hops - 2) cursor = (cursor + 1) % list.length;
      sequence.push(cursor);
    }
    sequence.push(targetIndex);

    setBusy(true);
    setFocusing(true, true);
    root.classList.remove("is-landing");
    var hop = 0;
    function runHop() {
      var next = sequence[hop];
      var last = hop === sequence.length - 1;
      var outgoing = currentEl;
      var incoming = list[next];
      var under = makeCard(incoming, "is-under");
      under.classList.add("is-arriving");
      deck.appendChild(under);
      armMotion([outgoing, under]);
      if (outgoing) {
        outgoing.classList.remove("is-current", "is-soft");
        outgoing.style.filter = "";
        outgoing.classList.add("is-flip", "is-flip-next");
      }
      if (last) root.classList.add("is-landing");
      var delay = last ? FLIP_MS : 150 + hop * 28;
      window.setTimeout(function () {
        if (last) {
          settle(next, true, true);
        } else {
          index = next;
          render(false);
          if (currentEl) {
            currentEl.classList.add("is-soft");
            currentEl.style.filter = "blur(14px)";
          }
          hop += 1;
          runHop();
        }
      }, delay);
    }
    runHop();
  }

  STACKS.forEach(function (stack, i) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("data-stack", stack.id);
    btn.setAttribute("aria-selected", i === 0 ? "true" : "false");
    btn.tabIndex = i === 0 ? 0 : -1;
    btn.textContent = stack.label;
    btn.addEventListener("click", function () { selectStack(stack.id); });
    stackBar.appendChild(btn);
  });
  stackBar.setAttribute("role", "tablist");
  stackBar.setAttribute("aria-label", "Card stacks");

  if (prevBtn) prevBtn.addEventListener("click", function () { step(-1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { step(1); });
  if (surpriseBtn) surpriseBtn.addEventListener("click", surprise);

  stage.addEventListener("keydown", function (event) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      step(-1);
    }
  });

  root.addEventListener("keydown", function (event) {
    if (event.target.closest("input, textarea, select")) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  });

  var startX = 0;
  var startY = 0;
  var tracking = false;
  var horizontal = false;
  stage.addEventListener("touchstart", function (event) {
    if (!event.touches[0] || busy) return;
    tracking = true;
    horizontal = false;
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener("touchmove", function (event) {
    if (!tracking || !event.touches[0]) return;
    var dx = event.touches[0].clientX - startX;
    var dy = event.touches[0].clientY - startY;
    if (!horizontal) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        tracking = false;
        return;
      }
      horizontal = true;
    }
    event.preventDefault();
  }, { passive: false });
  function endSwipe(event) {
    if (!tracking && !horizontal) return;
    var touch = event.changedTouches && event.changedTouches[0];
    var dx = touch ? touch.clientX - startX : 0;
    var dy = touch ? touch.clientY - startY : 0;
    if (horizontal && Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    }
    tracking = false;
    horizontal = false;
  }
  stage.addEventListener("touchend", endSwipe, { passive: true });
  stage.addEventListener("touchcancel", endSwipe, { passive: true });

  if (!root.querySelector(".hub-explore-dof")) {
    var dof = document.createElement("div");
    dof.className = "hub-explore-dof";
    dof.setAttribute("aria-hidden", "true");
    root.insertBefore(dof, root.firstChild);
  }

  fallback.setAttribute("hidden", "");
  fallback.setAttribute("aria-hidden", "true");
  root.classList.add("is-ready");
  stage.tabIndex = 0;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-label", "Rolodex cards. Use arrow keys to flip.");
  render(false);
})();
