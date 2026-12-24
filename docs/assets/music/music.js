(function () {
  var RELEASES = {
    R01: { id: "R01", title: "Celestial Promise", artist: "ValenVox", suno: "0d0e0c85-4f1d-4af6-a4c0-a4f600019b50", cover: "/assets/music/covers/R01-celestial-promise.webp", cover480: "/assets/music/covers/R01-celestial-promise-480.webp", alt: "Celestial Promise cover: a starry night sky over mountains, with the title and The Artificial Pulse." },
    R02: { id: "R02", title: "WILD ADVENTURES", artist: "ValenVox", suno: "042f3784-58bf-4fd0-91c8-5f6d4fca343a", cover: "/assets/music/covers/R02-wild-adventures.webp", cover480: "/assets/music/covers/R02-wild-adventures-480.webp", alt: "WILD ADVENTURES cover: illustrated jungle animals under a bright sun." },
    R03: { id: "R03", title: "Gravity", artist: "Asher Skye", suno: "3d2733d9-92c5-44b8-900d-d52a9dbad387", cover: "/assets/music/covers/R03-gravity.webp", cover480: "/assets/music/covers/R03-gravity-480.webp", alt: "Gravity cover: a figure standing on a floating rock above swirling clouds, holding a line to a hanging light." },
    R04: { id: "R04", title: "My Younger Self", artist: "ValenVox", suno: "8f192d17-cfe4-4fee-be60-c1c1e9204b2c", cover: "/assets/music/covers/R04-my-younger-self.webp", cover480: "/assets/music/covers/R04-my-younger-self-480.webp", alt: "My Younger Self cover: an older figure kneeling and holding a young boy against a warm orange background." },
    R05: { id: "R05", title: "Runaway Lights (Remastered)", artist: "Asher Skye", suno: "1157e2f0-5de0-47c3-b42a-9e15391fb9a3", cover: "/assets/music/covers/R05-runaway-lights.webp", cover480: "/assets/music/covers/R05-runaway-lights-480.webp", alt: "Runaway Lights cover: a night city skyline with pink fireworks." },
    R06: { id: "R06", title: "Still Here, Still Moving", artist: "", suno: "824c4761-b6da-497a-a85f-4123456bf864", cover: "/assets/music/covers/R06-still-here-still-moving.webp", cover480: "/assets/music/covers/R06-still-here-still-moving-480.webp", alt: "Still Here, Still Moving cover: three glowing paths rising toward a star, with a small figure on the middle path." }
  };

  var now = document.getElementById("now-playing");
  var player = document.getElementById("hbr-player");
  var empty = document.getElementById("hbr-player-empty");
  var titleEl = document.getElementById("now-title");
  var artistEl = document.getElementById("now-artist");
  var statusEl = document.getElementById("now-status");
  var artEl = document.getElementById("now-art");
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

  function clearPlayer() {
    if (!player) return;
    player.querySelectorAll("iframe").forEach(function (frame) {
      frame.src = "about:blank";
      frame.remove();
    });
  }

  function setPressed(id) {
    document.querySelectorAll("[data-play]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-play") === id ? "true" : "false");
    });
  }

  function playRelease(id, scrollIntoView) {
    var track = RELEASES[id];
    if (!track || !player) return;
    fillR06Credits();
    pauseVideos();
    clearPlayer();
    current = id;
    if (titleEl) titleEl.textContent = track.title;
    if (artistEl) artistEl.textContent = track.artist;
    if (statusEl) statusEl.textContent = "Now playing";
    if (artEl) {
      artEl.src = track.cover480;
      artEl.alt = track.alt;
    }
    if (empty) empty.hidden = true;
    var iframe = document.createElement("iframe");
    iframe.className = "suno";
    iframe.src = "https://suno.com/embed/" + track.suno;
    iframe.allow = "autoplay";
    iframe.title = track.title + " by " + track.artist + " on Suno";
    iframe.setAttribute("loading", "eager");
    player.appendChild(iframe);
    setPressed(id);
    if (scrollIntoView && now && now.scrollIntoView) {
      var reduce = false;
      try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
      now.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    }
  }

  fillR06Credits();

  document.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-play]");
    if (!btn) return;
    event.preventDefault();
    playRelease(btn.getAttribute("data-play"), true);
  });

  document.querySelectorAll(".hbr-video video").forEach(function (video) {
    video.addEventListener("play", function () {
      document.querySelectorAll(".hbr-video video").forEach(function (other) {
        if (other !== video && !other.paused) other.pause();
      });
      clearPlayer();
      current = null;
      setPressed("");
      if (statusEl) statusEl.textContent = "Video playing";
      if (empty) empty.hidden = false;
    });
  });
})();
