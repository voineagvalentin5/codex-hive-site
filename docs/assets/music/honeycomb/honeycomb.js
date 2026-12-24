(function () {
  "use strict";

  var T = window.NoteCombTheory;
  if (!T) return;

  var SQRT3 = Math.sqrt(3);
  var stage = document.getElementById("nc-stage");
  var svg = document.getElementById("nc-svg");
  var canvas = document.getElementById("nc-canvas");
  var statusEl = document.getElementById("nc-status");
  var hintEl = document.getElementById("nc-hint");
  var chordRootEl = document.getElementById("nc-chord-root");
  var chordQualityEl = document.getElementById("nc-chord-quality");
  var volumeEl = document.getElementById("nc-volume");
  var muteBtn = document.getElementById("nc-mute");
  var foldBtn = document.getElementById("nc-fold");
  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  var size = 26;
  var selected = { q: 0, r: 0 };
  var chordCells = [];
  var mirrorCells = [];
  var pathOn = { fifth: false, majorThird: false, minorThird: false };
  var pathWalk = null;
  var folded = false;
  var foldT = 0;
  var folding = false;
  var rotX = 1.08;
  var rotY = 0.42;
  var dragging = false;
  var dragged = false;
  var lastX = 0;
  var lastY = 0;
  var downX = 0;
  var downY = 0;
  var audioCtx = null;
  var master = null;
  var muted = false;
  var volume = 0.7;
  var hexNodes = {};
  var projected = [];
  var canvasOk = !!(canvas && canvas.getContext && canvas.getContext("2d"));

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
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function applyGain() {
    if (master) master.gain.value = muted ? 0 : volume;
  }

  function playPitch(pitch, when, dur, gainScale) {
    var ctx = ensureAudio();
    if (!ctx || !master) return;
    var t0 = ctx.currentTime + (when || 0);
    var length = dur || 0.7;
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
    filter.frequency.value = 1650;
    filter.Q.value = 0.7;
    var peak = 0.15 * (gainScale == null ? 1 : gainScale);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    oscA.start(t0);
    oscB.start(t0);
    oscA.stop(t0 + length + 0.02);
    oscB.stop(t0 + length + 0.02);
  }

  function playChord(pitches) {
    for (var i = 0; i < pitches.length; i++) playPitch(pitches[i], i * 0.03, 0.95, 0.72);
  }

  function hexCenter(q, r) {
    return {
      x: size * SQRT3 * (q + r / 2),
      y: size * 1.5 * r
    };
  }

  function hexPoints(cx, cy, rad) {
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = (Math.PI / 180) * (60 * i - 90);
      pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
    }
    return pts;
  }

  function bounds() {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var r = 0; r < T.ROWS; r++) {
      for (var q = 0; q < T.COLS; q++) {
        var c = hexCenter(q, r);
        var pts = hexPoints(c.x, c.y, size);
        for (var i = 0; i < pts.length; i++) {
          if (pts[i][0] < minX) minX = pts[i][0];
          if (pts[i][1] < minY) minY = pts[i][1];
          if (pts[i][0] > maxX) maxX = pts[i][0];
          if (pts[i][1] > maxY) maxY = pts[i][1];
        }
      }
    }
    var pad = 10;
    return { minX: minX - pad, minY: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
  }

  function chooseSize() {
    var avail = Math.max(280, (stage && stage.clientWidth) || 360);
    var fit = avail / (SQRT3 * (T.COLS - 1 + (T.ROWS - 1) / 2) + SQRT3 + 1.2);
    size = Math.max(26, Math.min(34, fit));
    if (fit < 26) size = 26;
  }

  function cellKey(q, r) {
    return T.cellId(q, r);
  }

  function isAxis(pitch) {
    return pitch === 2 || pitch === 8;
  }

  function inList(list, q, r) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].q === q && list[i].r === r) return true;
    }
    return false;
  }

  function svgEl(name, attrs) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", name);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        el.setAttribute(key, attrs[key]);
      });
    }
    return el;
  }

  function buildSvg() {
    if (!svg) return;
    chooseSize();
    var box = bounds();
    svg.setAttribute("viewBox", box.minX + " " + box.minY + " " + box.width + " " + box.height);
    svg.setAttribute("width", String(Math.ceil(box.width)));
    svg.setAttribute("height", String(Math.ceil(box.height)));
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    hexNodes = {};

    var outline = svgEl("polygon", {
      class: "nc-comb-outline",
      fill: "none",
      stroke: "rgba(242,169,0,.45)",
      "stroke-width": "3"
    });
    var oMin = hexCenter(0, 0);
    var oMaxQ = hexCenter(T.COLS - 1, 0);
    var oMaxR = hexCenter(0, T.ROWS - 1);
    var oMax = hexCenter(T.COLS - 1, T.ROWS - 1);
    var pad = size + 8;
    outline.setAttribute("points", [
      [oMin.x - pad, oMin.y - pad],
      [oMaxQ.x + pad, oMaxQ.y - pad],
      [oMax.x + pad, oMax.y + pad],
      [oMaxR.x - pad, oMaxR.y + pad]
    ].map(function (p) { return p.join(","); }).join(" "));
    svg.appendChild(outline);

    var axisLayer = svgEl("g", { class: "nc-axis-layer", "aria-hidden": "true" });
    svg.appendChild(axisLayer);
    drawAxis(axisLayer);

    var pathLayer = svgEl("g", { id: "nc-path-layer", "aria-hidden": "true" });
    svg.appendChild(pathLayer);

    var chordLayer = svgEl("g", { id: "nc-chord-layer", "aria-hidden": "true" });
    svg.appendChild(chordLayer);

    for (var r = 0; r < T.ROWS; r++) {
      for (var q = 0; q < T.COLS; q++) {
        var pitch = T.pitchAt(q, r);
        var c = hexCenter(q, r);
        var g = svgEl("g", {
          class: "nc-hex",
          role: "button",
          tabindex: q === selected.q && r === selected.r ? "0" : "-1",
          "data-q": String(q),
          "data-r": String(r),
          "aria-label": T.noteSpoken(pitch) + " cell, column " + (q + 1) + ", row " + (r + 1)
        });
        var pts = hexPoints(c.x, c.y, size - 1.2);
        g.appendChild(svgEl("polygon", {
          points: pts.map(function (p) { return p.join(","); }).join(" ")
        }));
        var label = svgEl("text", { x: String(c.x), y: String(c.y + 1), "font-size": String(Math.max(10, Math.round(size * 0.42))) });
        label.textContent = T.noteName(pitch);
        g.appendChild(label);
        svg.appendChild(g);
        hexNodes[cellKey(q, r)] = g;
      }
    }
    paintSvg();
    drawPaths();
    drawChordHull();
  }

  function drawAxis(layer) {
    var pts = [];
    for (var r = 0; r < T.ROWS; r++) {
      for (var q = 0; q < T.COLS; q++) {
        if (isAxis(T.pitchAt(q, r))) pts.push(hexCenter(q, r));
      }
    }
    if (pts.length < 2) return;
    pts.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var line = svgEl("line", {
      class: "nc-axis-line",
      x1: String(pts[0].x),
      y1: String(pts[0].y),
      x2: String(pts[pts.length - 1].x),
      y2: String(pts[pts.length - 1].y)
    });
    layer.appendChild(line);
  }

  function paintSvg() {
    Object.keys(hexNodes).forEach(function (key) {
      var node = hexNodes[key];
      var pos = T.parseId(key);
      var pitch = T.pitchAt(pos.q, pos.r);
      node.classList.toggle("is-axis", isAxis(pitch));
      node.classList.toggle("is-selected", pos.q === selected.q && pos.r === selected.r);
      node.classList.toggle("is-chord", inList(chordCells, pos.q, pos.r));
      node.classList.toggle("is-mirror", inList(mirrorCells, pos.q, pos.r));
      node.classList.toggle("is-path", !!(pathWalk && pathWalk.q === pos.q && pathWalk.r === pos.r));
      node.setAttribute("tabindex", pos.q === selected.q && pos.r === selected.r ? "0" : "-1");
      var extra = [];
      if (isAxis(pitch)) extra.push("mirror axis");
      if (inList(chordCells, pos.q, pos.r)) extra.push("in the chosen chord");
      if (pos.q === selected.q && pos.r === selected.r) extra.push("selected");
      node.setAttribute(
        "aria-label",
        T.noteSpoken(pitch) + " cell, column " + (pos.q + 1) + ", row " + (pos.r + 1) +
          (extra.length ? ", " + extra.join(", ") : "")
      );
    });
  }

  function drawPaths() {
    var layer = document.getElementById("nc-path-layer");
    if (!layer) return;
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    Object.keys(T.PATHS).forEach(function (key) {
      if (!pathOn[key]) return;
      for (var r = 0; r < T.ROWS; r++) {
        for (var q = 0; q < T.COLS; q++) {
          var next = T.stepFrom(q, r, key, 1, false);
          if (!next) continue;
          var a = hexCenter(q, r);
          var b = hexCenter(next.q, next.r);
          layer.appendChild(svgEl("line", {
            class: "nc-path-line " + key,
            x1: String(a.x),
            y1: String(a.y),
            x2: String(b.x),
            y2: String(b.y)
          }));
        }
      }
    });
  }

  function drawChordHull() {
    var layer = document.getElementById("nc-chord-layer");
    if (!layer) return;
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    if (chordCells.length !== 3) return;
    var pts = chordCells.map(function (cell) {
      var c = hexCenter(cell.q, cell.r);
      return c.x + "," + c.y;
    });
    layer.appendChild(svgEl("polygon", { class: "nc-chord-hull", points: pts.join(" ") }));
  }

  function selectCell(q, r, play) {
    selected = { q: q, r: r };
    pathWalk = { q: q, r: r };
    mirrorCells = [];
    paintSvg();
    var pitch = T.pitchAt(q, r);
    setStatus("Selected " + T.noteSpoken(pitch) + ".");
    if (play) playPitch(pitch);
    var node = hexNodes[cellKey(q, r)];
    if (node && !folded) node.focus();
  }

  function nearestCellWithPitch(pitch, from) {
    var best = null;
    var bestScore = Infinity;
    for (var r = 0; r < T.ROWS; r++) {
      for (var q = 0; q < T.COLS; q++) {
        if (T.pitchAt(q, r) !== pitch) continue;
        var score = Math.abs(q - from.q) + Math.abs(r - from.r);
        if (score < bestScore) {
          bestScore = score;
          best = { q: q, r: r };
        }
      }
    }
    return best;
  }

  function playSelectedChord() {
    var root = Number(chordRootEl.value);
    var quality = chordQualityEl.value;
    var cells = T.findChordCells(root, quality, folded);
    if (!cells) {
      setStatus("That chord could not be placed on the honeycomb.");
      return;
    }
    chordCells = cells;
    mirrorCells = [];
    selected = { q: cells[0].q, r: cells[0].r };
    paintSvg();
    drawChordHull();
    scrollChordIntoView();
    playChord(T.chordPitches(root, quality));
    setStatus("Playing " + T.chordName(root, quality) + ": " +
      T.chordPitches(root, quality).map(T.noteSpoken).join(", ") +
      ". The three lit cells all touch.");
  }

  function mirrorCurrent() {
    var pitches;
    var label;
    if (chordCells.length === 3) {
      var root = Number(chordRootEl.value);
      var quality = chordQualityEl.value;
      pitches = T.chordPitches(root, quality).map(T.reflect);
      var nextQuality = quality === "major" ? "minor" : "major";
      var foundRoot = null;
      var want = pitches.slice().sort(function (a, b) { return a - b; }).join(",");
      for (var n = 0; n < 12; n++) {
        var cand = T.chordPitches(n, nextQuality).slice().sort(function (a, b) { return a - b; }).join(",");
        if (cand === want) { foundRoot = n; break; }
      }
      if (foundRoot != null) {
        chordRootEl.value = String(foundRoot);
        chordQualityEl.value = nextQuality;
        chordCells = T.findChordCells(foundRoot, nextQuality, folded) || [];
        label = T.chordName(root, quality) + " mirrors to " + T.chordName(foundRoot, nextQuality);
      } else {
        label = "Mirrored chord";
      }
    } else {
      var current = T.pitchAt(selected.q, selected.r);
      pitches = [T.reflect(current)];
      var dest = nearestCellWithPitch(pitches[0], selected);
      if (dest) selected = dest;
      chordCells = [];
      label = T.noteSpoken(current) + " mirrors to " + T.noteSpoken(pitches[0]);
    }
    mirrorCells = [];
    pitches.forEach(function (p) {
      var cell = nearestCellWithPitch(p, selected);
      if (cell) mirrorCells.push(cell);
    });
    paintSvg();
    drawChordHull();
    if (pitches.length === 3) playChord(pitches);
    else playPitch(pitches[0]);
    setStatus(label + ". Reflection keeps D and A-flat in place.");
  }

  function walkPath() {
    var key = pathOn.fifth ? "fifth" : pathOn.majorThird ? "majorThird" : pathOn.minorThird ? "minorThird" : null;
    if (!key) {
      setStatus("Turn on a fifths, major-thirds, or minor-thirds path first.");
      return;
    }
    var from = pathWalk || selected;
    var next = T.stepFrom(from.q, from.r, key, 1, folded);
    if (!next) {
      next = T.stepFrom(from.q, from.r, key, 1, true);
      setStatus("That path reached the edge, so it wrapped to the matching note.");
    }
    if (!next) return;
    pathWalk = next;
    selected = next;
    paintSvg();
    playPitch(T.pitchAt(next.q, next.r));
    setStatus("Path step: " + T.noteSpoken(T.pitchAt(next.q, next.r)) + " along the " + T.PATHS[key].label.toLowerCase() + ".");
  }

  function rotatePoint(x, y, z) {
    var cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    var x1 = x * cosY + z * sinY;
    var z1 = -x * sinY + z * cosY;
    var cosX = Math.cos(rotX), sinX = Math.sin(rotX);
    var y1 = y * cosX - z1 * sinX;
    var z2 = y * sinX + z1 * cosX;
    return { x: x1, y: y1, z: z2 };
  }

  function torusPoint(u, v) {
    var R = 1.42;
    var tube = 0.7;
    var theta = u * Math.PI * 2;
    var phi = v * Math.PI * 2;
    return {
      x: (R + tube * Math.cos(phi)) * Math.cos(theta),
      y: tube * Math.sin(phi),
      z: (R + tube * Math.cos(phi)) * Math.sin(theta)
    };
  }

  function project(pt, width, height) {
    var depth = 6.2;
    var scale = Math.min(width, height) * 0.22;
    var f = depth / (depth - pt.z);
    return {
      x: width / 2 + pt.x * scale * f,
      y: height / 2 + pt.y * scale * f,
      z: pt.z
    };
  }

  function flatCanvasPoint(x, y, box, cssW, cssH) {
    var pad = 18;
    var s = Math.min((cssW - pad * 2) / box.width, (cssH - pad * 2) / box.height);
    var ox = (cssW - box.width * s) / 2;
    var oy = (cssH - box.height * s) / 2;
    return {
      x: ox + (x - box.minX) * s,
      y: oy + (y - box.minY) * s,
      z: 0
    };
  }

  function signedArea(verts) {
    var area = 0;
    for (var i = 0; i < verts.length; i++) {
      var j = (i + 1) % verts.length;
      area += verts[i].x * verts[j].y - verts[j].x * verts[i].y;
    }
    return area / 2;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function drawFolded() {
    if (!canvasOk) return;
    var ctx = canvas.getContext("2d");
    var dpr = Math.max(1, window.devicePixelRatio || 1);
    var cssW = stage.clientWidth;
    var cssH = Math.max(280, Math.min(520, Math.round(cssW * 0.72)));
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, cssW, cssH);

    var box = bounds();
    projected = [];
    var faces = [];
    for (var r = 0; r < T.ROWS; r++) {
      for (var q = 0; q < T.COLS; q++) {
        var c = hexCenter(q, r);
        var flatPts = hexPoints(c.x, c.y, size + 0.35);
        var verts = [];
        var zSum = 0;
        for (var i = 0; i < flatPts.length; i++) {
          var dq = (flatPts[i][0] - c.x) / (size * SQRT3) - ((flatPts[i][1] - c.y) / (size * 1.5)) / 2;
          var dr = (flatPts[i][1] - c.y) / (size * 1.5);
          var u = (q + dq) / T.COLS;
          var v = (r + dr) / T.ROWS;
          var tor = torusPoint(u, v);
          var spun = rotatePoint(tor.x, tor.y, tor.z);
          var tor2 = project(spun, cssW, cssH);
          var flat2 = flatCanvasPoint(flatPts[i][0], flatPts[i][1], box, cssW, cssH);
          var pr = {
            x: lerp(flat2.x, tor2.x, foldT),
            y: lerp(flat2.y, tor2.y, foldT),
            z: lerp(flat2.z, tor2.z, foldT)
          };
          verts.push(pr);
          zSum += pr.z;
        }
        faces.push({
          q: q,
          r: r,
          pitch: T.pitchAt(q, r),
          verts: verts,
          z: zSum / verts.length,
          area: signedArea(verts),
          front: true
        });
        var theta = ((q + 0.5) / T.COLS) * Math.PI * 2;
        var phi = ((r + 0.5) / T.ROWS) * Math.PI * 2;
        var normal = rotatePoint(Math.cos(phi) * Math.cos(theta), Math.sin(phi), Math.cos(phi) * Math.sin(theta));
        faces[faces.length - 1].front = normal.z > -0.05;
      }
    }
    faces.sort(function (a, b) { return a.z - b.z; });
    faces.forEach(function (face) {
      if (foldT > 0.55 && !face.front) return;
      ctx.beginPath();
      ctx.moveTo(face.verts[0].x, face.verts[0].y);
      for (var i = 1; i < face.verts.length; i++) ctx.lineTo(face.verts[i].x, face.verts[i].y);
      ctx.closePath();
      var selectedHere = face.q === selected.q && face.r === selected.r;
      var chordHere = inList(chordCells, face.q, face.r);
      var mirrorHere = inList(mirrorCells, face.q, face.r);
      ctx.fillStyle = selectedHere ? "#5a3d08" : chordHere ? "#3a2a08" : mirrorHere ? "#1d2a22" : "#17181d";
      ctx.fill();
      ctx.lineWidth = selectedHere || chordHere ? 2.4 : 1.2;
      ctx.strokeStyle = selectedHere ? "#fff" : chordHere ? "#F2A900" : isAxis(face.pitch) ? "#fff" : "rgba(242,169,0,.55)";
      if (isAxis(face.pitch)) ctx.setLineDash([4, 3]);
      else ctx.setLineDash([]);
      ctx.stroke();
      ctx.setLineDash([]);
      var cx = 0, cy = 0;
      face.verts.forEach(function (p) { cx += p.x; cy += p.y; });
      cx /= face.verts.length;
      cy /= face.verts.length;
      var span = Math.hypot(face.verts[0].x - face.verts[3].x, face.verts[0].y - face.verts[3].y);
      if (span > 16) {
        ctx.fillStyle = "#fff";
        ctx.font = "700 " + Math.max(9, Math.min(14, Math.round(span * 0.28))) + "px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(T.noteName(face.pitch), cx, cy);
      }
      projected.push(face);
    });
  }

  function showNode(node, show) {
    if (!node) return;
    node.classList.toggle("is-hidden", !show);
    if (show) node.removeAttribute("hidden");
    else node.setAttribute("hidden", "");
  }

  function scrollChordIntoView() {
    if (!chordCells.length || folded || !stage) return;
    var cell = chordCells[0];
    var node = hexNodes[cellKey(cell.q, cell.r)];
    if (!node) return;
    var box = node.getBoundingClientRect();
    var stageBox = stage.getBoundingClientRect();
    stage.scrollLeft += box.left + box.width / 2 - (stageBox.left + stageBox.width / 2);
    stage.scrollTop += box.top + box.height / 2 - (stageBox.top + stageBox.height / 2);
  }

  function pointInPoly(x, y, verts) {
    var inside = false;
    for (var i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      var xi = verts[i].x, yi = verts[i].y;
      var xj = verts[j].x, yj = verts[j].y;
      var intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function hitFolded(x, y) {
    for (var i = projected.length - 1; i >= 0; i--) {
      if (pointInPoly(x, y, projected[i].verts)) return projected[i];
    }
    return null;
  }

  function setFolded(next) {
    if (!canvasOk && next) {
      setStatus("3D drawing is not available here. The flat honeycomb still works.");
      return;
    }
    folded = next;
    foldBtn.setAttribute("aria-pressed", next ? "true" : "false");
    foldBtn.textContent = next ? "Unfold honeycomb" : "Fold into a donut";
    stage.classList.toggle("is-folded", next);
    if (hintEl) {
      hintEl.textContent = next
        ? "Drag to turn the donut. Tap a cell to hear it, or unfold to use the flat keyboard grid."
        : "Tap a cell to hear its note. On a narrow screen, swipe the honeycomb sideways. Page scrolling still works.";
    }
    if (next) {
      showNode(svg, false);
      showNode(canvas, true);
      animateFold(1);
      if (stage && stage.scrollIntoView) stage.scrollIntoView({ block: "nearest" });
    } else {
      animateFold(0, function () {
        showNode(canvas, false);
        showNode(svg, true);
        buildSvg();
      });
    }
  }

  function animateFold(target, done) {
    if (reduceMotion) {
      foldT = target;
      if (target > 0) drawFolded();
      if (done) done();
      return;
    }
    folding = true;
    var start = foldT;
    var t0 = performance.now();
    var dur = 900;
    function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      var eased = t * t * (3 - 2 * t);
      foldT = lerp(start, target, eased);
      showNode(svg, false);
      showNode(canvas, true);
      drawFolded();
      if (t < 1) requestAnimationFrame(frame);
      else {
        folding = false;
        if (done) done();
      }
    }
    requestAnimationFrame(frame);
  }

  function moveSelection(dq, dr) {
    var nq = selected.q + dq;
    var nr = selected.r + dr;
    if (folded) {
      var w = T.wrapCoord(nq, nr);
      selectCell(w.q, w.r, true);
      drawFolded();
      return;
    }
    if (nq < 0 || nq >= T.COLS || nr < 0 || nr >= T.ROWS) return;
    selectCell(nq, nr, true);
  }

  function fillChordSelects() {
    if (!chordRootEl) return;
    for (var i = 0; i < 12; i++) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = T.noteName(i);
      chordRootEl.appendChild(opt);
    }
  }

  fillChordSelects();
  if (!canvasOk && foldBtn) {
    foldBtn.disabled = true;
    foldBtn.title = "3D drawing is not available. The flat honeycomb still works.";
  }

  buildSvg();
  setStatus("Tap a honeycomb cell to hear its note. Sound starts after you tap.");

  if (svg) {
    svg.addEventListener("click", function (event) {
      var hex = event.target.closest(".nc-hex");
      if (!hex) return;
      selectCell(Number(hex.getAttribute("data-q")), Number(hex.getAttribute("data-r")), true);
    });
    svg.addEventListener("keydown", function (event) {
      var hex = event.target.closest(".nc-hex");
      if (!hex) return;
      var key = event.key;
      if (key === "Enter" || key === " ") {
        event.preventDefault();
        selectCell(Number(hex.getAttribute("data-q")), Number(hex.getAttribute("data-r")), true);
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
      }
    });
  }

  document.getElementById("nc-play-chord").addEventListener("click", playSelectedChord);
  document.getElementById("nc-mirror").addEventListener("click", mirrorCurrent);
  document.getElementById("nc-walk").addEventListener("click", walkPath);
  foldBtn.addEventListener("click", function () { setFolded(!folded); });

  document.querySelectorAll("[data-path]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-path");
      pathOn[key] = !pathOn[key];
      btn.setAttribute("aria-pressed", pathOn[key] ? "true" : "false");
      drawPaths();
      setStatus((pathOn[key] ? "Showing " : "Hiding ") + T.PATHS[key].label.toLowerCase() + " paths.");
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

  if (canvas) {
    canvas.addEventListener("pointerdown", function (event) {
      dragging = true;
      dragged = false;
      lastX = event.clientX;
      lastY = event.clientY;
      downX = event.clientX;
      downY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", function (event) {
      if (!dragging) return;
      var dx = event.clientX - lastX;
      var dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      if (Math.abs(event.clientX - downX) + Math.abs(event.clientY - downY) > 6) dragged = true;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      rotY += dx * 0.01;
      rotX += dy * 0.01;
      drawFolded();
    });
    canvas.addEventListener("pointerup", function (event) {
      dragging = false;
      if (dragged) return;
      var rect = canvas.getBoundingClientRect();
      var hit = hitFolded(event.clientX - rect.left, event.clientY - rect.top);
      if (hit) {
        selectCell(hit.q, hit.r, true);
        drawFolded();
      }
    });
    canvas.addEventListener("pointercancel", function () { dragging = false; });
  }

  window.addEventListener("resize", function () {
    if (folded || folding) drawFolded();
    else buildSvg();
  });
})();
