(function () {
  "use strict";

  var T = window.NoteCombTheory;
  if (!T) return;

  var stage = document.getElementById("nc-stage");
  var canvas = document.getElementById("nc-canvas");
  var fallback = document.getElementById("nc-fallback");
  var statusEl = document.getElementById("nc-status");
  var hintEl = document.getElementById("nc-hint");
  var chordRootEl = document.getElementById("nc-chord-root");
  var chordQualityEl = document.getElementById("nc-chord-quality");
  var volumeEl = document.getElementById("nc-volume");
  var muteBtn = document.getElementById("nc-mute");
  var foldBtn = document.getElementById("nc-fold");
  var playBtn = document.getElementById("nc-play");
  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  var canvasOk = !!(canvas && canvas.getContext && canvas.getContext("2d"));
  var cells = T.starCells();
  cells.forEach(function (cell) {
    cell._c = T.hexCenter(cell.q, cell.r);
  });
  var boundsCache = null;
  var frameTf = null;
  var frameCssW = 0;
  var frameCssH = 0;
  var selected = T.spokeCell(0, 1);
  var chordPitchesOn = null;
  var featuredRow = null;
  var spokeOn = [true, true, true, true, true, true, true, true, true, true, true, true];
  var showMirror = false;
  var tintHalves = false;
  var grownRings = 12;
  var foldAcross = 0;
  var openT = 0;
  var torusT = 0;
  var inside = false;
  var showThreads = false;
  var showCentreThreads = false;
  var litChordStep = -1;
  var rotX = -0.85;
  var rotY = 0.4;
  var zoom = 1;
  var panX = 0;
  var panY = 0;
  var audioCtx = null;
  var master = null;
  var muted = false;
  var volume = 0.7;
  var pointers = {};
  var dragMode = null;
  var lastPinch = 0;
  var moved = false;
  var downX = 0;
  var downY = 0;
  var step = 0;
  var playing = false;
  var playTimer = 0;
  var walkSpoke = 7;
  var walkRing = 1;
  var viewW = 0;
  var viewH = 0;
  var viewDpr = 0;
  var torusScale = 80;
  var torusOffX = 0;
  var torusOffY = 0;
  var torusDepth = 4.8;
  var torusAnim = 0;
  var foldAnim = 0;
  var openAnim = 0;
  var pairTimer = 0;
  var insideTimer = 0;
  var chordTimers = [];

  var SPOKE_STYLE = [
    { color: "#F4F1E8", dash: [], width: 2.4 },
    { color: "#7DCCC4", dash: [], width: 2 },
    { color: "#E0B15A", dash: [], width: 2 },
    { color: "#E08A12", dash: [2, 3], width: 2 },
    { color: "#F7F1DE", dash: [7, 4], width: 2 },
    { color: "#F6D27A", dash: [8, 3, 2, 3], width: 2.2 },
    { color: "#FFFFFF", dash: [4, 3], width: 2.2 },
    { color: "#F2A900", dash: [], width: 3 },
    { color: "#F7F1DE", dash: [2, 3], width: 2 },
    { color: "#E08A12", dash: [7, 4], width: 2 },
    { color: "#E0B15A", dash: [7, 4], width: 2 },
    { color: "#7DCCC4", dash: [7, 4], width: 2 }
  ];

  var STEP_COPY = [
    "The whole star is in view, with every spoke lit. Tap a cell to hear it.",
    "The star grows ring by ring from the empty centre.",
    "The vertical D / A-flat line appears, and the two halves take different tints.",
    "The fifths spoke lights and plays from the centre to the tip.",
    "The star folds across the mirror. The fourths spoke is the reflection of the fifths.",
    "Major chords step along the fifths, then reflect into minor chords along the fourths.",
    "Threads join equal notes between the fifths and fourths, in opposite order.",
    "The other mirrored pairs light in turn. Every spoke stays lit in its own colour.",
    "The centre sinks and opens, showing a second star whose spokes run the other way.",
    "Threads join the same notes between the two centres. The centres close, and the pair becomes a round torus. Each spoke is one circle around the tube.",
    "A view from inside the torus, with the circles mirrored around D."
  ];

  var PAIR_ORDER = [
    [1, 11],
    [2, 10],
    [3, 9],
    [4, 8],
    [6, 0]
  ];

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function ensureAudio() {
    if (!audioCtx) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
      master = audioCtx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(audioCtx.destination);
    }
    return audioCtx;
  }

  function unlockAudio() {
    var ctx = ensureAudio();
    if (!ctx) return Promise.resolve(null);
    if (ctx.state === "suspended") return ctx.resume().then(function () { return ctx; });
    return Promise.resolve(ctx);
  }

  function applyGain() {
    if (master) master.gain.value = muted ? 0 : volume;
  }

  function schedulePitch(ctx, pitch, when, dur, gainScale) {
    var t0 = ctx.currentTime + (when || 0);
    var length = dur || 0.42;
    var freq = T.freqForPitch(pitch, 4);
    var oscA = ctx.createOscillator();
    var oscB = ctx.createOscillator();
    var filter = ctx.createBiquadFilter();
    var gain = ctx.createGain();
    oscA.type = "sine";
    oscB.type = "triangle";
    oscA.frequency.value = freq;
    oscB.frequency.value = freq;
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    var peak = 0.16 * (gainScale == null ? 1 : gainScale);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    oscA.start(t0);
    oscB.start(t0);
    oscA.stop(t0 + length + 0.02);
    oscB.stop(t0 + length + 0.02);
  }

  function playPitch(pitch, when, dur, gainScale) {
    var ctx = ensureAudio();
    if (!ctx || !master) return;
    if (ctx.state === "running") {
      schedulePitch(ctx, pitch, when, dur, gainScale);
      return;
    }
    unlockAudio().then(function (ready) {
      if (ready) schedulePitch(ready, pitch, when, dur, gainScale);
    });
  }

  function playChord(pitches) {
    for (var i = 0; i < pitches.length; i++) playPitch(pitches[i], i * 0.03, 0.7, 0.7);
  }

  function stageSize() {
    var cssW = Math.max(280, stage.clientWidth || 320);
    var top = stage.getBoundingClientRect().top;
    var avail = Math.max(240, window.innerHeight - top - 12);
    var cssH = Math.max(240, Math.min(cssW * 1.02, avail, 620));
    return { cssW: cssW, cssH: cssH };
  }

  function fitCanvas(force) {
    var size = stageSize();
    var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    if (!force && size.cssW === viewW && size.cssH === viewH && dpr === viewDpr && canvas.width) {
      return size;
    }
    viewW = size.cssW;
    viewH = size.cssH;
    viewDpr = dpr;
    canvas.style.width = size.cssW + "px";
    canvas.style.height = size.cssH + "px";
    canvas.width = Math.round(size.cssW * dpr);
    canvas.height = Math.round(size.cssH * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return size;
  }

  function starBounds() {
    if (boundsCache) return boundsCache;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    cells.forEach(function (cell) {
      var c = cell._c;
      minX = Math.min(minX, c.x - 1.1);
      maxX = Math.max(maxX, c.x + 1.1);
      minY = Math.min(minY, c.y - 1.1);
      maxY = Math.max(maxY, c.y + 1.1);
    });
    boundsCache = { minX: minX, minY: minY, maxX: maxX, maxY: maxY, width: maxX - minX, height: maxY - minY };
    return boundsCache;
  }

  function flatTransform(cssW, cssH) {
    if (frameTf && frameCssW === cssW && frameCssH === cssH) return frameTf;
    var box = starBounds();
    var pad = 14;
    var scale = Math.min((cssW - pad * 2) / box.width, (cssH - pad * 2) / box.height) * zoom;
    var ox = cssW / 2 + panX - ((box.minX + box.maxX) / 2) * scale;
    var oy = cssH / 2 + panY - ((box.minY + box.maxY) / 2) * scale;
    frameTf = { scale: scale, ox: ox, oy: oy };
    frameCssW = cssW;
    frameCssH = cssH;
    return frameTf;
  }

  function flatPoint(q, r, cssW, cssH, flip) {
    var cell = T.cellAt(q, r);
    var c = cell && cell._c ? cell._c : T.hexCenter(q, r);
    var tf = flatTransform(cssW, cssH);
    var x = tf.ox + (flip ? -c.x : c.x) * tf.scale;
    var y = tf.oy + c.y * tf.scale;
    if (foldAcross > 0 && !flip && c.x > 0) {
      var cx = cssW / 2 + panX;
      var mirrored = cx - (x - cx);
      x = x + (mirrored - x) * foldAcross;
    }
    return { x: x, y: y, scale: tf.scale };
  }

  function rotatePoint(x, y, z) {
    var cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    var x1 = x * cosY + z * sinY;
    var z1 = -x * sinY + z * cosY;
    var cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    return { x: x1, y: y * cosX - z1 * sinX, z: y * sinX + z1 * cosX };
  }

  function torusPoint(theta, phi) {
    var R = 1.55;
    var tube = 0.58;
    return {
      x: (R + tube * Math.cos(phi)) * Math.cos(theta),
      y: tube * Math.sin(phi),
      z: (R + tube * Math.cos(phi)) * Math.sin(theta)
    };
  }

  function fitTorus(cssW, cssH) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    var iu, iv;
    for (iu = 0; iu < 28; iu++) {
      for (iv = 0; iv < 14; iv++) {
        var p = torusPoint(iu / 28 * Math.PI * 2, iv / 14 * Math.PI * 2);
        var spun = rotatePoint(p.x, p.y, p.z);
        var f = torusDepth / (torusDepth - spun.z);
        var px = spun.x * f;
        var py = spun.y * f;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    var pad = 16;
    torusScale = Math.min((cssW - pad * 2) / Math.max(0.001, maxX - minX), (cssH - pad * 2) / Math.max(0.001, maxY - minY));
    if (inside) torusScale *= 1.18;
    torusOffX = cssW / 2 - ((minX + maxX) / 2) * torusScale;
    torusOffY = cssH / 2 - ((minY + maxY) / 2) * torusScale;
  }

  function projectTorus(theta, phi) {
    var p = torusPoint(theta, phi);
    var spun = rotatePoint(p.x, p.y, p.z);
    if (inside) spun.z = -spun.z;
    var f = torusDepth / (torusDepth - spun.z);
    return {
      x: torusOffX + spun.x * torusScale * f,
      y: torusOffY + spun.y * torusScale * f,
      z: spun.z,
      front: inside ? spun.z < 0.55 : spun.z > -0.35
    };
  }

  function cellTheta(cell, second) {
    var turn = cell.index / (12 * cell.ring);
    if (second) turn = -turn;
    if (inside) turn = -turn;
    return -Math.PI / 2 + turn * Math.PI * 2;
  }

  /* t = 0 at the centre, t = 12 at the rim. Centres sit by the hole. */
  function cellPhi(cell, second) {
    var t = second ? 24 - cell.ring : cell.ring;
    return Math.PI + (t / 12) * Math.PI;
  }

  function starCellScreen(cell, cssW, cssH, second) {
    var flat = flatPoint(cell.q, cell.r, cssW, cssH, second);
    if (second) {
      flat.x = cssW / 2 + (flat.x - cssW / 2) * (1.02 + 0.04 * openT);
      flat.y = cssH / 2 + (flat.y - cssH / 2) * (1.02 + 0.04 * openT) + 18 * openT * (1 - torusT);
    }
    if (torusT <= 0) {
      return {
        x: flat.x,
        y: flat.y,
        z: second ? -1 : 0,
        scale: flat.scale * (second ? 0.78 + 0.22 * openT : 1),
        front: true
      };
    }
    var tor = projectTorus(cellTheta(cell, second), cellPhi(cell, second));
    var t = torusT * torusT * (3 - 2 * torusT);
    return {
      x: flat.x + (tor.x - flat.x) * t,
      y: flat.y + (tor.y - flat.y) * t,
      z: tor.z,
      scale: flat.scale * (1 - t) + Math.max(2.4, torusScale * 0.038) * t,
      front: t < 0.45 || tor.front
    };
  }

  function hexCorners(cx, cy, rad) {
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i);
      pts.push({ x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) });
    }
    return pts;
  }

  function drawHex(ctx, cx, cy, rad, fill, stroke, dash) {
    var pts = hexCorners(cx, cy, rad);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.setLineDash(dash || []);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(0.5, rad * 0.08);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawTube(ctx) {
    var stepsU = 28;
    var stepsV = 14;
    var quads = [];
    for (var v = 0; v < stepsV; v++) {
      for (var u = 0; u < stepsU; u++) {
        var p00 = projectTorus(u / stepsU * Math.PI * 2, v / stepsV * Math.PI * 2);
        var p10 = projectTorus((u + 1) / stepsU * Math.PI * 2, v / stepsV * Math.PI * 2);
        var p11 = projectTorus((u + 1) / stepsU * Math.PI * 2, (v + 1) / stepsV * Math.PI * 2);
        var p01 = projectTorus(u / stepsU * Math.PI * 2, (v + 1) / stepsV * Math.PI * 2);
        quads.push({ p00: p00, p10: p10, p11: p11, p01: p01, z: (p00.z + p10.z + p11.z + p01.z) / 4 });
      }
    }
    quads.sort(function (a, b) { return a.z - b.z; });
    quads.forEach(function (q) {
      var light = Math.max(0.12, Math.min(1, 0.34 + q.z * 0.36));
      ctx.beginPath();
      ctx.moveTo(q.p00.x, q.p00.y);
      ctx.lineTo(q.p10.x, q.p10.y);
      ctx.lineTo(q.p11.x, q.p11.y);
      ctx.lineTo(q.p01.x, q.p01.y);
      ctx.closePath();
      ctx.fillStyle = "rgb(" + Math.round(18 + light * 118) + "," + Math.round(13 + light * 76) + "," + Math.round(8 + light * 18) + ")";
      ctx.fill();
    });
  }

  function visibleCell(cell) {
    return cell.ring <= grownRings;
  }

  function inChord(cell) {
    if (!chordPitchesOn) return false;
    return chordPitchesOn.indexOf(cell.pitch) !== -1;
  }

  function inFeatured(cell) {
    if (!featuredRow) return false;
    return (featuredRow.root.q === cell.q && featuredRow.root.r === cell.r) ||
      (featuredRow.fifth.q === cell.q && featuredRow.fifth.r === cell.r) ||
      (featuredRow.third.q === cell.q && featuredRow.third.r === cell.r);
  }

  function cellFill(cell, second) {
    var fill = second ? "#2c2114" : "#2a241c";
    var stroke = "rgba(242,169,0,.55)";
    if (tintHalves && !second) {
      var centre = T.hexCenter(cell.q, cell.r);
      fill = centre.x < -0.01 ? "#1c2430" : centre.x > 0.01 ? "#2a2114" : "#1a1c22";
    }
    if (cell.pitch === 2 || cell.pitch === 8) stroke = "rgba(255,255,255,.45)";
    if (inChord(cell)) {
      fill = "#7a4e08";
      stroke = "#f0c56a";
    }
    if (inFeatured(cell) && !second) {
      fill = "#F2A900";
      stroke = "#fff4cc";
    }
    if (!second && selected && cell.q === selected.q && cell.r === selected.r) {
      fill = "#ffd56a";
      stroke = "#fff";
    }
    return { fill: fill, stroke: stroke };
  }

  function drawCells(ctx, cssW, cssH, second) {
    var drawn = [];
    var showLabels = zoom > 1.18 && torusT < 0.35;
    cells.forEach(function (cell) {
      if (!visibleCell(cell)) return;
      if (!second && openT > 0.35 && torusT < 0.2 && cell.ring <= Math.round(2 + 3 * openT)) return;
      var screen = starCellScreen(cell, cssW, cssH, second);
      if (torusT > 0.72 && !screen.front) return;
      drawn.push({ cell: cell, screen: screen });
    });
    if (torusT > 0.02) drawn.sort(function (a, b) { return a.screen.z - b.screen.z; });
    drawn.forEach(function (item) {
      var cell = item.cell;
      var screen = item.screen;
      var paint = cellFill(cell, second);
      if (torusT > 0.28) {
        var rad = Math.max(1.5, screen.scale * 0.85);
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = paint.fill;
        ctx.globalAlpha = screen.front ? 0.95 : 0.35;
        ctx.fill();
        ctx.globalAlpha = 1;
        return;
      }
      var hexRad = Math.max(1.7, screen.scale * 0.99);
      drawHex(ctx, screen.x, screen.y, hexRad, paint.fill, hexRad < 3.2 ? null : paint.stroke);
      if (showLabels && hexRad >= 7) {
        ctx.fillStyle = "#f4f4f5";
        ctx.font = "700 " + Math.max(8, Math.round(hexRad * 0.7)) + "px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(T.noteName(cell.pitch), screen.x, screen.y + 0.4);
      }
    });
  }

  function drawSpokes(ctx, cssW, cssH, second) {
    var j, k;
    for (j = 0; j < 12; j++) {
      if (!spokeOn[j]) continue;
      var style = SPOKE_STYLE[j];
      ctx.save();
      ctx.strokeStyle = style.color;
      ctx.lineWidth = style.width;
      ctx.setLineDash(style.dash);
      ctx.lineCap = "round";
      ctx.beginPath();
      var started = false;
      if (torusT > 0.65) {
        var theta = -Math.PI / 2 + (inside ? -1 : 1) * (second ? -j : j) * Math.PI / 6;
        var samples = 48;
        for (k = 0; k <= samples; k++) {
          var phi = (k / samples) * Math.PI * 2;
          var tp = projectTorus(theta, phi);
          if (!started) {
            ctx.moveTo(tp.x, tp.y);
            started = true;
          } else ctx.lineTo(tp.x, tp.y);
        }
      } else {
        for (k = 1; k <= grownRings; k++) {
          var cell = T.spokeCell(second ? T.oppositeSpoke(j) : j, k);
          if (!cell) continue;
          var p = starCellScreen(cell, cssW, cssH, second);
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMirror(ctx, cssW, cssH) {
    if (!showMirror) return;
    var top = flatPoint(0, -12, cssW, cssH, false);
    var bot = flatPoint(0, 12, cssW, cssH, false);
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 8);
    ctx.lineTo(bot.x, bot.y + 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawThreads(ctx, cssW, cssH) {
    if (!showThreads) return;
    ctx.save();
    ctx.strokeStyle = "rgba(242,169,0,.8)";
    ctx.lineWidth = 1.4;
    T.threadPairs().forEach(function (pair) {
      var a = starCellScreen(pair.fifths, cssW, cssH, false);
      var b = starCellScreen(pair.fourths, cssW, cssH, false);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawCentreThreads(ctx, cssW, cssH) {
    if (!showCentreThreads) return;
    ctx.save();
    ctx.strokeStyle = "rgba(242,169,0,.75)";
    ctx.lineWidth = 1.3;
    var j, k;
    for (j = 0; j < 12; j++) {
      for (k = 1; k <= 12; k++) {
        var top = T.spokeCell(j, k);
        var bottom = T.spokeCell(T.oppositeSpoke(j), 12 - k || 12);
        if (k === 12) bottom = T.spokeCell(T.oppositeSpoke(j), 12);
        if (!top || !bottom) continue;
        var a = starCellScreen(top, cssW, cssH, false);
        var b = starCellScreen(bottom, cssW, cssH, true);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCentre(ctx, cssW, cssH) {
    var p = flatPoint(0, 0, cssW, cssH, false);
    var tf = flatTransform(cssW, cssH);
    var rad = Math.max(3, tf.scale * (0.92 + openT * 8.2));
    if (torusT > 0) return;
    if (openT > 0.15) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.clip();
      cells.forEach(function (cell) {
        var screen = starCellScreen(cell, cssW, cssH, true);
        var paint = cellFill(cell, true);
        var hexRad = Math.max(1.5, screen.scale * 0.95);
        drawHex(ctx, screen.x, screen.y, hexRad, paint.fill, hexRad < 3.2 ? null : paint.stroke);
      });
      ctx.restore();
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.strokeStyle = "#F2A900";
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }
    drawHex(ctx, p.x, p.y, rad, "#070709", "rgba(242,169,0,.8)");
    if (rad >= 8) {
      ctx.fillStyle = "#F2A900";
      ctx.font = "700 " + Math.max(9, Math.round(rad * 0.7)) + "px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("D", p.x, p.y);
    }
  }

  function draw() {
    if (!canvasOk) return;
    var size = fitCanvas(false);
    var ctx = canvas.getContext("2d");
    var cssW = size.cssW;
    var cssH = size.cssH;
    frameTf = null;
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, cssW, cssH);

    if (torusT > 0.02) fitTorus(cssW, cssH);

    if (torusT > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, torusT);
      drawTube(ctx);
      ctx.restore();
    }

    if (openT > 0.05 && torusT > 0.05 && torusT < 0.95 && !(torusT > 0.2 && openT > 0.2)) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, openT);
      drawCells(ctx, cssW, cssH, true);
      drawSpokes(ctx, cssW, cssH, true);
      ctx.restore();
    }

    if (openT > 0.2 && torusT < 0.2) {
      var hole = flatPoint(0, 0, cssW, cssH, false);
      var tf = flatTransform(cssW, cssH);
      var holeR = Math.max(8, tf.scale * (0.92 + openT * 8.2));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cssW, cssH);
      ctx.arc(hole.x, hole.y, holeR, 0, Math.PI * 2, true);
      ctx.clip("evenodd");
      drawCells(ctx, cssW, cssH, false);
      drawSpokes(ctx, cssW, cssH, false);
      ctx.restore();
    } else {
      drawCells(ctx, cssW, cssH, false);
      drawSpokes(ctx, cssW, cssH, false);
    }

    if (torusT > 0.2 && openT > 0.2) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - torusT);
      drawCells(ctx, cssW, cssH, true);
      drawSpokes(ctx, cssW, cssH, true);
      ctx.restore();
    }

    if (torusT < 0.4) {
      drawMirror(ctx, cssW, cssH);
      drawThreads(ctx, cssW, cssH);
      drawCentreThreads(ctx, cssW, cssH);
      drawCentre(ctx, cssW, cssH);
    }

    var label = selected ? T.noteSpoken(selected.pitch) : "D";
    canvas.setAttribute("aria-label", "Note star. Selected " + label + ". Use arrow keys to move, Enter to hear, plus and minus to zoom.");
  }

  function hitCell(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    var size = stageSize();
    frameTf = null;
    if (torusT > 0.02) fitTorus(size.cssW, size.cssH);
    var best = null;
    var bestDist = Infinity;
    cells.forEach(function (cell) {
      if (!visibleCell(cell)) return;
      var screen = starCellScreen(cell, size.cssW, size.cssH, false);
      if (torusT > 0.7 && !screen.front) return;
      var dist = Math.hypot(screen.x - x, screen.y - y);
      var rad = Math.max(10, screen.scale * 0.95);
      if (dist < rad && dist < bestDist) {
        bestDist = dist;
        best = cell;
      }
    });
    return best;
  }

  function selectCell(cell, play) {
    if (!cell) return;
    selected = cell;
    draw();
    setStatus("Selected " + T.noteSpoken(cell.pitch) + ".");
    if (play) playPitch(cell.pitch);
  }

  function setZoom(next) {
    zoom = Math.max(1, Math.min(7, next));
    if (zoom === 1) {
      panX = 0;
      panY = 0;
    }
    stage.classList.toggle("is-zoomed", zoom > 1.02 && torusT < 0.5);
    draw();
    setStatus(zoom > 1.02 ? "Zoomed in. Drag to move around the star." : "Showing the whole star.");
  }

  function lightChord(root, quality, play) {
    var pitches = T.chordPitches(root, quality);
    chordPitchesOn = pitches;
    var rows = T.findChordRows(root, quality);
    featuredRow = rows.length ? rows[0] : null;
    if (featuredRow) selected = featuredRow.fifth;
    draw();
    if (play) playChord(pitches);
    setStatus("Playing " + T.chordName(root, quality) + ". Every " + pitches.map(T.noteName).join(", ") + " cell is lit" + (featuredRow ? ", and one row is brighter." : "."));
  }

  function playSelectedChord() {
    lightChord(Number(chordRootEl.value), chordQualityEl.value, true);
  }

  function mirrorCurrent() {
    if (featuredRow) {
      var nextQuality = chordQualityEl.value === "major" ? "minor" : "major";
      var mirroredRoot = T.reflect(featuredRow.fifth.pitch);
      chordRootEl.value = String(mirroredRoot);
      chordQualityEl.value = nextQuality;
      var before = T.chordName(featuredRow.rootPitch, featuredRow.quality);
      lightChord(mirroredRoot, nextQuality, true);
      setStatus(before + " mirrors to " + T.chordName(mirroredRoot, nextQuality) + ".");
      return;
    }
    if (!selected) return;
    var turned = T.mirrorCell(selected);
    selectCell(turned, true);
    setStatus(T.noteSpoken(selected.pitch) + " is the mirror of the note across the D / A-flat line.");
  }

  function walkPath() {
    if (!spokeOn[walkSpoke]) {
      setStatus("Turn that spoke on first.");
      return;
    }
    walkRing += 1;
    if (walkRing > 12) walkRing = 1;
    var cell = T.spokeCell(walkSpoke, walkRing);
    selectCell(cell, true);
    setStatus("Spoke step: " + T.noteSpoken(cell.pitch) + " along the " + T.SPOKES[walkSpoke].name.toLowerCase() + ".");
  }

  function clearTimers() {
    if (pairTimer) clearTimeout(pairTimer);
    pairTimer = 0;
    if (insideTimer) clearTimeout(insideTimer);
    insideTimer = 0;
    chordTimers.forEach(function (id) { clearTimeout(id); });
    chordTimers = [];
  }

  function animateScalar(kind, target, setter, getter, duration) {
    var start = getter();
    var t0 = performance.now();
    var token;
    if (kind === "torus") token = ++torusAnim;
    else if (kind === "fold") token = ++foldAnim;
    else token = ++openAnim;
    function frame(now) {
      if (kind === "torus" && token !== torusAnim) return;
      if (kind === "fold" && token !== foldAnim) return;
      if (kind === "open" && token !== openAnim) return;
      var t = Math.min(1, (now - t0) / duration);
      setter(start + (target - start) * (t * t * (3 - 2 * t)));
      draw();
      if (t < 1) requestAnimationFrame(frame);
      else setter(target);
    }
    requestAnimationFrame(frame);
  }

  function setFoldTarget(target) {
    if (reduceMotion || !canvasOk) {
      foldAnim += 1;
      foldAcross = target;
      return;
    }
    if (Math.abs(foldAcross - target) < 0.001) {
      foldAcross = target;
      return;
    }
    animateScalar("fold", target, function (v) { foldAcross = v; }, function () { return foldAcross; }, 900);
  }

  function setOpenTarget(target) {
    if (reduceMotion || !canvasOk) {
      openAnim += 1;
      openT = target;
      return;
    }
    if (Math.abs(openT - target) < 0.001) {
      openT = target;
      return;
    }
    animateScalar("open", target, function (v) { openT = v; }, function () { return openT; }, 900);
  }

  function setTorusTarget(target) {
    if (reduceMotion || !canvasOk) {
      torusAnim += 1;
      torusT = target;
      return;
    }
    if (Math.abs(torusT - target) < 0.001) {
      torusT = target;
      return;
    }
    animateScalar("torus", target, function (v) { torusT = v; }, function () { return torusT; }, 1400);
  }

  function revealPairs() {
    spokeOn = [false, false, false, false, false, true, false, true, false, false, false, false];
    if (reduceMotion) {
      spokeOn = [true, true, true, true, true, true, true, true, true, true, true, true];
      draw();
      return;
    }
    var idx = 0;
    function nextPair() {
      if (step !== 7) return;
      if (idx >= PAIR_ORDER.length) {
        spokeOn = [true, true, true, true, true, true, true, true, true, true, true, true];
        draw();
        return;
      }
      var pair = PAIR_ORDER[idx];
      spokeOn[pair[0]] = true;
      spokeOn[pair[1]] = true;
      idx += 1;
      draw();
      pairTimer = setTimeout(nextPair, 320);
    }
    nextPair();
  }

  function applyStep(next) {
    clearTimers();
    step = Math.max(0, Math.min(10, next));
    grownRings = step === 1 ? grownRings : 12;
    showMirror = step >= 2;
    tintHalves = step >= 2 && step < 8;
    showThreads = step >= 6 && step < 9;
    showCentreThreads = step >= 9 && torusT < 0.85;
    litChordStep = step === 5 ? 0 : -1;
    inside = false;
    rotX = -0.85;
    rotY = 0.4;
    spokeOn = [true, true, true, true, true, true, true, true, true, true, true, true];
    if (step === 3) {
      spokeOn = [false, false, false, false, false, false, false, true, false, false, false, false];
    }
    if (step === 4 || step === 5 || step === 6) {
      spokeOn = [false, false, false, false, false, true, false, true, false, false, false, false];
    }
    if (step === 0) {
      showMirror = false;
      tintHalves = false;
      showThreads = false;
      showCentreThreads = false;
      grownRings = 12;
      chordPitchesOn = null;
      featuredRow = null;
    }
    setFoldTarget(step === 4 ? 1 : 0);
    setOpenTarget(step >= 8 ? 1 : 0);
    var wantTorus = step >= 9 ? 1 : 0;
    setTorusTarget(wantTorus);
    if (step === 7) revealPairs();
    if (step === 10) {
      inside = true;
      rotX = -0.2;
      rotY = 0;
      if (!reduceMotion) {
        insideTimer = setTimeout(function () {
          if (step !== 10) return;
          inside = false;
          rotX = -0.85;
          rotY = 0.4;
          setStatus("Back outside the torus. Drag to turn it by hand.");
          draw();
        }, 1800);
      }
    }
    stage.classList.toggle("is-folded", wantTorus > 0.5);
    if (foldBtn) {
      foldBtn.setAttribute("aria-pressed", wantTorus > 0.5 ? "true" : "false");
      foldBtn.textContent = wantTorus > 0.5 ? "Unfold star" : "Fold into a donut";
    }
    if (hintEl) {
      hintEl.textContent = wantTorus > 0.5
        ? "Drag to turn the torus. The spokes match where the stars meet. Cells between the spokes generally do not."
        : "The whole star is in view. Zoom in to read the letters and tap a cell. Page scrolling still works.";
    }
    setStatus(STEP_COPY[step]);
    draw();
    if (step === 3) playSpoke(7);
    if (step === 5) playChordRun();
  }

  function playSpoke(j) {
    var k;
    for (k = 1; k <= 12; k++) playPitch(T.spokeCell(j, k).pitch, (k - 1) * 0.16, 0.28, 0.8);
  }

  function playChordRun() {
    var rows = T.majorRows();
    rows.forEach(function (row, idx) {
      chordTimers.push(setTimeout(function () {
        if (step !== 5) return;
        featuredRow = row;
        chordPitchesOn = row.pitches;
        litChordStep = idx;
        draw();
        playChord(row.pitches);
      }, idx * 280));
    });
    chordTimers.push(setTimeout(function () {
      if (step !== 5) return;
      T.minorRows().forEach(function (row, idx) {
        chordTimers.push(setTimeout(function () {
          if (step !== 5) return;
          featuredRow = row;
          chordPitchesOn = row.pitches;
          litChordStep = 11 + idx;
          draw();
          playChord(row.pitches);
        }, idx * 280));
      });
    }, rows.length * 280));
  }

  function stopPlay() {
    playing = false;
    if (playTimer) clearTimeout(playTimer);
    playTimer = 0;
    if (playBtn) playBtn.setAttribute("aria-pressed", "false");
  }

  function stepWait() {
    if (reduceMotion) return 1100;
    if (step === 1) return 1600;
    if (step === 5) return 6800;
    if (step === 7) return 2200;
    if (step === 9) return 2000;
    if (step === 10) return 2400;
    return 2200;
  }

  function scheduleNext() {
    if (!playing) return;
    playTimer = setTimeout(function () {
      if (!playing) return;
      if (step >= 10) {
        stopPlay();
        return;
      }
      goStep(step + 1, true);
      scheduleNext();
    }, stepWait());
  }

  function goStep(next, fromPlay) {
    if (next === 1 && !reduceMotion) {
      grownRings = 0;
      step = 1;
      applyStep(1);
      grownRings = 0;
      draw();
      setStatus(STEP_COPY[1]);
      var k = 0;
      function grow() {
        k += 1;
        grownRings = k;
        draw();
        if (k < 12 && step === 1) setTimeout(grow, 90);
        else if (step === 1) grownRings = 12;
      }
      grow();
      if (!fromPlay) stopPlay();
      return;
    }
    applyStep(next);
    if (!fromPlay) stopPlay();
  }

  function fillChordSelects() {
    if (!chordRootEl) return;
    for (var i = 0; i < 12; i++) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = T.noteName(i);
      if (i === 0) opt.selected = true;
      chordRootEl.appendChild(opt);
    }
  }

  function fillFallback() {
    if (!fallback) return;
    var html = "<p>The star needs drawing support. The centre stands for D. Ring by ring, the notes run through the chromatic scale.</p><ol>";
    for (var j = 0; j < 12; j++) {
      var names = [];
      for (var k = 1; k <= 12; k++) names.push(T.noteName(T.spokeCell(j, k).pitch));
      html += "<li>" + T.SPOKES[j].name + ": " + names.join(" ") + "</li>";
    }
    html += "</ol>";
    fallback.innerHTML = html;
  }

  function pointerList() {
    return Object.keys(pointers).map(function (id) { return pointers[id]; });
  }

  function moveSelection(dq, dr) {
    if (!selected) return;
    var next = T.cellAt(selected.q + dq, selected.r + dr);
    if (next) selectCell(next, true);
  }

  if (!canvasOk) {
    if (canvas) canvas.hidden = true;
    if (fallback) fallback.hidden = false;
    fillFallback();
    if (foldBtn) foldBtn.disabled = true;
    setStatus("Drawing is not available here. The spoke notes are listed below.");
  } else {
    if (fallback) fallback.hidden = true;
    canvas.hidden = false;
    canvas.tabIndex = 0;
  }

  fillChordSelects();
  document.querySelectorAll("[data-spoke]").forEach(function (btn) {
    btn.setAttribute("aria-pressed", "true");
  });

  if (canvasOk) {
    applyStep(0);
    requestAnimationFrame(function () { applyStep(0); });
  }

  if (canvasOk) {
    canvas.addEventListener("pointerdown", function (event) {
      unlockAudio();
      canvas.setPointerCapture(event.pointerId);
      pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
      downX = event.clientX;
      downY = event.clientY;
      moved = false;
      var list = pointerList();
      if (list.length === 2) {
        dragMode = "pinch";
        lastPinch = Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y);
      } else if (torusT > 0.5) dragMode = "turn";
      else if (zoom > 1.02) dragMode = "pan";
      else dragMode = "maybe";
    });
    canvas.addEventListener("pointermove", function (event) {
      if (!pointers[event.pointerId]) return;
      var prev = pointers[event.pointerId];
      pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
      var list = pointerList();
      if (Math.abs(event.clientX - downX) + Math.abs(event.clientY - downY) > 6) moved = true;
      if (dragMode === "pinch" && list.length === 2) {
        var dist = Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y);
        if (lastPinch > 0) setZoom(zoom * (dist / lastPinch));
        lastPinch = dist;
        event.preventDefault();
        return;
      }
      if (dragMode === "turn" && moved) {
        rotY += (event.clientX - prev.x) * 0.01;
        rotX += (event.clientY - prev.y) * 0.01;
        draw();
        event.preventDefault();
        return;
      }
      if (dragMode === "pan" && moved) {
        panX += event.clientX - prev.x;
        panY += event.clientY - prev.y;
        draw();
        event.preventDefault();
      }
    });
    function endPointer(event) {
      var wasMoved = moved;
      delete pointers[event.pointerId];
      if (pointerList().length < 2) lastPinch = 0;
      if (!wasMoved && dragMode !== "pinch") {
        var hit = hitCell(event.clientX, event.clientY);
        if (hit) selectCell(hit, true);
        else if (zoom === 1 && torusT < 0.5) {
          setZoom(2.6);
          setStatus("Zoomed in so the letters are easier to read. Tap a cell to hear it.");
        }
      }
      dragMode = null;
    }
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", function (event) {
      delete pointers[event.pointerId];
      dragMode = null;
    });
    canvas.addEventListener("wheel", function (event) {
      if (torusT > 0.5) return;
      if (!event.ctrlKey && zoom <= 1.02) return;
      event.preventDefault();
      setZoom(zoom * (event.deltaY < 0 ? 1.12 : 0.9));
    }, { passive: false });
    canvas.addEventListener("keydown", function (event) {
      var key = event.key;
      if (key === "Enter" || key === " ") {
        event.preventDefault();
        if (selected) selectCell(selected, true);
      } else if (key === "ArrowRight") {
        event.preventDefault();
        moveSelection(1, 0);
      } else if (key === "ArrowLeft") {
        event.preventDefault();
        moveSelection(-1, 0);
      } else if (key === "ArrowDown") {
        event.preventDefault();
        moveSelection(0, 1);
      } else if (key === "ArrowUp") {
        event.preventDefault();
        moveSelection(0, -1);
      } else if (key === "+" || key === "=") {
        event.preventDefault();
        setZoom(zoom * 1.25);
      } else if (key === "-" || key === "_") {
        event.preventDefault();
        setZoom(zoom / 1.25);
      }
    });
  }

  document.getElementById("nc-play-chord").addEventListener("click", function () {
    unlockAudio();
    playSelectedChord();
  });
  document.getElementById("nc-mirror").addEventListener("click", function () {
    unlockAudio();
    showMirror = true;
    tintHalves = true;
    mirrorCurrent();
  });
  document.getElementById("nc-walk").addEventListener("click", function () {
    unlockAudio();
    walkPath();
  });
  document.getElementById("nc-start").addEventListener("click", function () {
    unlockAudio();
    goStep(1);
    playing = true;
    if (playBtn) playBtn.setAttribute("aria-pressed", "true");
    scheduleNext();
  });
  playBtn.addEventListener("click", function () {
    unlockAudio();
    playing = true;
    this.setAttribute("aria-pressed", "true");
    if (step === 0) goStep(1, true);
    else if (step >= 10) goStep(1, true);
    scheduleNext();
  });
  document.getElementById("nc-pause").addEventListener("click", function () {
    stopPlay();
    setStatus("Paused. You can still tap, zoom, or step.");
  });
  document.getElementById("nc-next").addEventListener("click", function () {
    unlockAudio();
    stopPlay();
    goStep(step >= 10 ? 10 : step + 1);
  });
  document.getElementById("nc-back").addEventListener("click", function () {
    stopPlay();
    goStep(step <= 0 ? 0 : step - 1);
  });
  foldBtn.addEventListener("click", function () {
    unlockAudio();
    stopPlay();
    if (torusT > 0.5) applyStep(0);
    else applyStep(9);
  });
  document.getElementById("nc-zoom-in").addEventListener("click", function () { setZoom(zoom * 1.35); });
  document.getElementById("nc-zoom-out").addEventListener("click", function () { setZoom(zoom / 1.35); });
  document.getElementById("nc-zoom-reset").addEventListener("click", function () { setZoom(1); });

  document.querySelectorAll("[data-spoke]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var j = Number(btn.getAttribute("data-spoke"));
      spokeOn[j] = !spokeOn[j];
      var pair = T.SPOKES[j].pair;
      if (pair !== j) spokeOn[pair] = spokeOn[j];
      walkSpoke = j;
      walkRing = 0;
      btn.setAttribute("aria-pressed", spokeOn[j] ? "true" : "false");
      draw();
      setStatus((spokeOn[j] ? "Showing " : "Hiding ") + T.SPOKES[j].name.toLowerCase() + ".");
    });
  });

  volumeEl.addEventListener("input", function () {
    volume = Number(volumeEl.value);
    if (volume > 0 && muted) {
      muted = false;
      muteBtn.setAttribute("aria-pressed", "false");
      muteBtn.textContent = "Mute";
    }
    applyGain();
  });
  muteBtn.addEventListener("click", function () {
    muted = !muted;
    muteBtn.setAttribute("aria-pressed", muted ? "true" : "false");
    muteBtn.textContent = muted ? "Unmute" : "Mute";
    applyGain();
    setStatus(muted ? "Sound is muted." : "Sound is on.");
  });

  window.addEventListener("resize", function () {
    if (canvasOk) {
      fitCanvas(true);
      draw();
    }
  });
})();
