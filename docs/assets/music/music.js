(function () {
  var ORDER = ["R01", "R02", "R03", "R04", "R05", "R06"];
  var RELEASES = {
    R01: { id: "R01", title: "Celestial Promise", artist: "ValenVox", suno: "0d0e0c85-4f1d-4af6-a4c0-a4f600019b50", audio: "", cover480: "/assets/music/covers/R01-celestial-promise-480.webp", alt: "Celestial Promise cover: a starry night sky over mountains, with the title and The Artificial Pulse." },
    R02: { id: "R02", title: "WILD ADVENTURES", artist: "ValenVox", suno: "042f3784-58bf-4fd0-91c8-5f6d4fca343a", audio: "", cover480: "/assets/music/covers/R02-wild-adventures-480.webp", alt: "WILD ADVENTURES cover: illustrated jungle animals under a bright sun." },
    R03: { id: "R03", title: "Gravity", artist: "Asher Skye", suno: "3d2733d9-92c5-44b8-900d-d52a9dbad387", audio: "", cover480: "/assets/music/covers/R03-gravity-480.webp", alt: "Gravity cover: a figure standing on a floating rock above swirling clouds, holding a line to a hanging light." },
    R04: { id: "R04", title: "My Younger Self", artist: "ValenVox", suno: "8f192d17-cfe4-4fee-be60-c1c1e9204b2c", audio: "", cover480: "/assets/music/covers/R04-my-younger-self-480.webp", alt: "My Younger Self cover: an older figure kneeling and holding a young boy against a warm orange background." },
    R05: { id: "R05", title: "Runaway Lights (Remastered)", artist: "Asher Skye", suno: "1157e2f0-5de0-47c3-b42a-9e15391fb9a3", audio: "", cover480: "/assets/music/covers/R05-runaway-lights-480.webp", alt: "Runaway Lights cover: a night city skyline with pink fireworks." },
    R06: { id: "R06", title: "Still Here, Still Moving", artist: "", suno: "824c4761-b6da-497a-a85f-4123456bf864", audio: "", cover480: "/assets/music/covers/R06-still-here-still-moving-480.webp", alt: "Still Here, Still Moving cover: three glowing paths rising toward a star, with a small figure on the middle path." }
  };

  var bar = document.getElementById("hbr-bar");
  var player = document.getElementById("hbr-player");
  var audioEl = document.getElementById("hbr-audio");
  var titleEl = document.getElementById("bar-title");
  var artistEl = document.getElementById("bar-artist");
  var statusEl = document.getElementById("bar-status");
  var artEl = document.getElementById("bar-art");
  var prevBtn = document.getElementById("bar-prev");
  var nextBtn = document.getElementById("bar-next");
  var current = null;

  function r06Artist() {
    var node = document.getElementById("r06-artist");
    return node ? node.textContent.trim() : "Asher Skye";
  }

  function fillR06Credits() {
    var name = r06Artist();
    RELEASES.R06.artist = name;
    document.querySelectorAll("[data-r06-credit]").forEach(function (el) {
      if (el.id !== "r06-artist") el.textContent = name;
    });
  }

  function pauseVideos() {
    document.querySelectorAll(".hbr-video video").forEach(function (video) {
      if (!video.paused) video.pause();
    });
  }

  /* Playback adapter. Today every release uses Suno's official embed, which
     owns play, pause, time and waveform. When a release later has an audio
     file, set RELEASES[id].audio and this engine can drive real controls. */
  var Playback = {
    kind: "suno-embed",
    canDriveTransport: function () {
      return this.kind === "html-audio";
    },
    mount: function (track) {
      this.unmount();
      if (track.audio && audioEl) {
        this.kind = "html-audio";
        audioEl.hidden = false;
        audioEl.src = track.audio;
        if (player) player.hidden = true;
        return;
      }
      this.kind = "suno-embed";
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute("src");
        audioEl.hidden = true;
      }
      if (!player) return;
      player.hidden = false;
      var iframe = document.createElement("iframe");
      iframe.className = "suno";
      iframe.src = "https://suno.com/embed/" + track.suno;
      iframe.allow = "autoplay";
      iframe.title = track.title + " by " + track.artist + " on Suno";
      iframe.setAttribute("loading", "eager");
      player.appendChild(iframe);
    },
    unmount: function () {
      if (player) {
        player.querySelectorAll("iframe").forEach(function (frame) {
          frame.src = "about:blank";
          frame.remove();
        });
      }
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute("src");
      }
    }
  };

  function setPressed(id) {
    document.querySelectorAll("[data-play]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-play") === id ? "true" : "false");
    });
  }

  function syncChrome() {
    var cookie = document.getElementById("ch-cookie");
    var cookieOpen = !!(cookie && !cookie.hidden);
    var cookieH = cookieOpen ? Math.ceil(cookie.getBoundingClientRect().height) + 18 : 0;
    var barOpen = !!(bar && !bar.hidden);
    var barH = barOpen ? Math.ceil(bar.getBoundingClientRect().height) + 16 : 0;
    document.body.style.setProperty("--hbr-cookie-space", cookieH + "px");
    document.body.style.setProperty("--hbr-bar-space", barH + "px");
    document.body.classList.toggle("hbr-bar-open", barOpen);
    document.body.classList.toggle("hbr-cookie-open", cookieOpen);
  }

  function openRelease(id) {
    var track = RELEASES[id];
    if (!track || !bar) return;
    fillR06Credits();
    pauseVideos();
    current = id;
    if (titleEl) titleEl.textContent = track.title;
    if (artistEl) artistEl.textContent = track.artist;
    if (artEl) {
      artEl.src = track.cover480;
      artEl.alt = track.alt;
    }
    if (statusEl) {
      statusEl.textContent = Playback.canDriveTransport() ? "" : "Player open";
      statusEl.hidden = !statusEl.textContent;
    }
    bar.hidden = false;
    Playback.mount(track);
    setPressed(id);
    syncChrome();
  }

  function step(delta) {
    if (!current) return;
    var index = ORDER.indexOf(current);
    if (index < 0) index = 0;
    var next = ORDER[(index + delta + ORDER.length) % ORDER.length];
    openRelease(next);
  }

  fillR06Credits();
  syncChrome();

  document.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-play]");
    if (!btn) return;
    var slide = btn.closest(".depth-carousel-slide");
    if (slide) {
      var root = slide.closest("[data-depth-carousel]");
      var slides = root ? [].slice.call(root.querySelectorAll(".depth-carousel-slide")) : [];
      var active = root ? Number(root.getAttribute("data-active") || 0) : 0;
      /* A side cover only comes to the center. Play waits until that song is centered. */
      if (slides.indexOf(slide) !== active) return;
    }
    event.preventDefault();
    openRelease(btn.getAttribute("data-play"));
  }, true);

  var stack = document.getElementById("catalog-stack");
  if (stack) {
    stack.addEventListener("click", function (event) {
      var edge = event.target.closest(".hbr-stack-edge");
      if (!edge || !stack.contains(edge)) return;
      var card = edge.closest(".hbr-stack-card");
      var open = card.classList.contains("is-open");
      stack.querySelectorAll(".hbr-stack-card").forEach(function (item) {
        item.classList.remove("is-open");
        var button = item.querySelector(".hbr-stack-edge");
        if (button) button.setAttribute("aria-expanded", "false");
      });
      if (!open) {
        card.classList.add("is-open");
        edge.setAttribute("aria-expanded", "true");
        card.scrollIntoView({ block: "nearest" });
      }
    });
  }

  if (prevBtn) prevBtn.addEventListener("click", function () { step(-1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { step(1); });

  document.querySelectorAll(".hbr-video video").forEach(function (video) {
    video.addEventListener("play", function () {
      document.querySelectorAll(".hbr-video video").forEach(function (other) {
        if (other !== video && !other.paused) other.pause();
      });
      Playback.unmount();
      current = null;
      setPressed("");
      if (bar) bar.hidden = true;
      syncChrome();
    });
  });

  var cookie = document.getElementById("ch-cookie");
  if (cookie && "MutationObserver" in window) {
    new MutationObserver(syncChrome).observe(cookie, { attributes: true, attributeFilter: ["hidden", "class"] });
  }
  window.addEventListener("resize", syncChrome);
  if (cookie) cookie.addEventListener("click", function () { setTimeout(syncChrome, 0); });

  /* Phone swipes: Chrome can fling past the next snap point even with
     scroll-snap-stop:always. Keep one gesture to one song on this page only. */
  (function limitSwipe() {
    var root = document.querySelector(".hbr-carousel");
    if (!root) return;
    var track = root.querySelector(".depth-carousel-track");
    if (!track) return;
    var startX = 0;
    var startY = 0;
    var startScroll = 0;
    var startIndex = 0;
    var tracking = false;
    var horizontal = false;

    function slideList() {
      return [].slice.call(track.querySelectorAll(".depth-carousel-slide"));
    }

    function leftFor(index) {
      var list = slideList();
      index = Math.max(0, Math.min(list.length - 1, index));
      var slide = list[index];
      return slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    }

    function go(index) {
      var list = slideList();
      index = Math.max(0, Math.min(list.length - 1, index));
      track.scrollTo({ left: leftFor(index), behavior: "auto" });
    }

    track.addEventListener("touchstart", function (event) {
      if (!event.touches[0]) return;
      tracking = true;
      horizontal = false;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      startScroll = track.scrollLeft;
      startIndex = Number(root.getAttribute("data-active") || 0);
    }, { passive: true });

    track.addEventListener("touchmove", function (event) {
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
      var min = leftFor(startIndex - 1);
      var max = leftFor(startIndex + 1);
      var next = startScroll - dx;
      if (next < min) next = min;
      if (next > max) next = max;
      track.scrollLeft = next;
    }, { passive: false });

    function finish(event) {
      if (!tracking && !horizontal) return;
      var touch = event.changedTouches && event.changedTouches[0];
      var dx = touch ? touch.clientX - startX : 0;
      var dy = touch ? touch.clientY - startY : 0;
      var target = startIndex;
      if (horizontal && Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy)) {
        target = dx < 0 ? startIndex + 1 : startIndex - 1;
      }
      tracking = false;
      horizontal = false;
      go(target);
    }

    track.addEventListener("touchend", finish, { passive: true });
    track.addEventListener("touchcancel", finish, { passive: true });
  })();
})();
