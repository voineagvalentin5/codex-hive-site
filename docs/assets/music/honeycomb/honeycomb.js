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
  var rotX = -0.98;
  var rotY = 0.55;
  var torusScale = 80;
  var torusDepth = 4.05;
  var torusOffX = 0;
  var torusOffY = 0;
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
  var labelNodes = {};
  var projected = [];
  var lastChordView = null;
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
    labelNodes = {};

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

    var pathLayer = svgEl("g", { id: "nc-path-layer", "aria-hidden": "true" });
    svg.appendChild(pathLayer);

    var chordLayer = svgEl("g", { id: "nc-chord-layer", "aria-hidden": "true" });
    svg.appendChild(chordLayer);

    var labelLayer = svgEl("g", { id: "nc-label-layer", class: "nc-label-layer", "aria-hidden": "true" });
    for (var lr = 0; lr < T.ROWS; lr++) {
      for (var lq = 0; lq < T.COLS; lq++) {
        var lp = T.pitchAt(lq, lr);
        var lc = hexCenter(lq, lr);
        var topLabel = svgEl("text", {
          x: String(lc.x),
          y: String(lc.y + 1),
          "font-size": String(Math.max(10, Math.round(size * 0.42)))
        });
        topLabel.textContent = T.noteName(lp);
        labelLayer.appendChild(topLabel);
        labelNodes[cellKey(lq, lr)] = topLabel;
      }
    }
    svg.appendChild(labelLayer);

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
      var label = labelNodes[key];
      if (label) {
        label.classList.toggle("is-chord", inList(chordCells, pos.q, pos.r));
        label.classList.toggle("is-selected", pos.q === selected.q && pos.r === selected.r);
      }
    });
  }

  function shortenedSegment(ax, ay, bx, by, inset) {
    var dx = bx - ax;
    var dy = by - ay;
    var len = Math.hypot(dx, dy);
    if (len < inset * 2 + 6) return null;
    var t = inset / len;
    return {
      x1: ax + dx * t,
      y1: ay + dy * t,
      x2: bx - dx * t,
      y2: by - dy * t
    };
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
          var seg = shortenedSegment(a.x, a.y, b.x, b.y, size * 0.58);
          if (!seg) continue;
          layer.appendChild(svgEl("line", {
            class: "nc-path-halo",
            x1: String(seg.x1),
            y1: String(seg.y1),
            x2: String(seg.x2),
            y2: String(seg.y2)
          }));
          layer.appendChild(svgEl("line", {
            class: "nc-path-line " + key,
            x1: String(seg.x1),
            y1: String(seg.y1),
            x2: String(seg.x2),
            y2: String(seg.y2)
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
    if (folded || folding) drawFolded();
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

  function placeChord(root, quality) {
    return T.findChordCells(root, quality, false) || T.findChordCells(root, quality, true);
  }

  function tubeOutward(r) {
    var phi = ((r + 0.5) / T.ROWS) * Math.PI * 2;
    return Math.cos(phi);
  }

  function placeOuterChord(root, quality) {
    var wanted = T.chordPitches(root, quality);
    var cells = T.allCells();
    var best = null;
    var bestScore = -Infinity;
    var seen = {};
    for (var i = 0; i < cells.length; i++) {
      if (cells[i].pitch !== wanted[0]) continue;
      var nbs = T.neighbors(cells[i].q, cells[i].r, true);
      for (var a = 0; a < nbs.length; a++) {
        if (T.pitchAt(nbs[a].q, nbs[a].r) !== wanted[1]) continue;
        for (var b = 0; b < nbs.length; b++) {
          if (a === b) continue;
          if (T.pitchAt(nbs[b].q, nbs[b].r) !== wanted[2]) continue;
          var trio = [
            { q: cells[i].q, r: cells[i].r },
            { q: nbs[a].q, r: nbs[a].r },
            { q: nbs[b].q, r: nbs[b].r }
          ];
          if (!T.mutuallyTouching(trio, true)) continue;
          var key = trio.map(function (cell) { return cell.q + "," + cell.r; }).sort().join("|");
          if (seen[key]) continue;
          seen[key] = true;
          var minOut = Math.min(tubeOutward(trio[0].r), tubeOutward(trio[1].r), tubeOutward(trio[2].r));
          var score = minOut * 1000;
          if (score > bestScore) {
            bestScore = score;
            best = trio;
          }
        }
      }
    }
    return best || placeChord(root, quality);
  }

  function syncChordCellsForView() {
    if (chordCells.length !== 3 || !chordRootEl) return;
    var root = Number(chordRootEl.value);
    var quality = chordQualityEl.value;
    var next = folded && !folding ? placeOuterChord(root, quality) : placeChord(root, quality);
    if (!next) return;
    chordCells = next;
    if (!inList(chordCells, selected.q, selected.r)) {
      selected = { q: next[0].q, r: next[0].r };
      pathWalk = { q: next[0].q, r: next[0].r };
    }
  }

  function refreshStage() {
    if (folded && !folding) syncChordCellsForView();
    paintSvg();
    drawChordHull();
    if (folded || folding) {
      if (chordCells.length === 3 && !folding) aimCellsAtCamera(chordCells);
      drawFolded();
      if (folded && !folding && chordCells.length === 3) announceChordView();
    } else {
      scrollChordIntoView();
    }
  }

  function playSelectedChord() {
    var root = Number(chordRootEl.value);
    var quality = chordQualityEl.value;
    var cells = placeChord(root, quality);
    if (!cells) {
      setStatus("That chord could not be placed on the honeycomb.");
      return;
    }
    chordCells = cells;
    mirrorCells = [];
    selected = { q: cells[0].q, r: cells[0].r };
    pathWalk = { q: cells[0].q, r: cells[0].r };
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("nc-hex")) {
      document.activeElement.blur();
    }
    refreshStage();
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
        chordCells = placeChord(foundRoot, nextQuality) || [];
        if (chordCells.length) {
          selected = { q: chordCells[0].q, r: chordCells[0].r };
          pathWalk = { q: chordCells[0].q, r: chordCells[0].r };
        }
        label = T.chordName(root, quality) + " mirrors to " + T.chordName(foundRoot, nextQuality);
      } else {
        label = "Mirrored chord";
      }
      mirrorCells = [];
    } else {
      var current = T.pitchAt(selected.q, selected.r);
      pitches = [T.reflect(current)];
      var dest = nearestCellWithPitch(pitches[0], selected);
      if (dest) selected = dest;
      chordCells = [];
      mirrorCells = dest ? [dest] : [];
      label = T.noteSpoken(current) + " mirrors to " + T.noteSpoken(pitches[0]);
    }
    refreshStage();
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("nc-hex")) {
      document.activeElement.blur();
    }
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
    if (folded || folding) drawFolded();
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
    var R = 1.78;
    var tube = 0.56;
    var theta = u * Math.PI * 2;
    var phi = v * Math.PI * 2;
    return {
      x: (R + tube * Math.cos(phi)) * Math.cos(theta),
      y: tube * Math.sin(phi),
      z: (R + tube * Math.cos(phi)) * Math.sin(theta)
    };
  }

  function project(pt, width, height) {
    var f = torusDepth / (torusDepth - pt.z);
    return {
      x: torusOffX + pt.x * torusScale * f,
      y: torusOffY + pt.y * torusScale * f,
      z: pt.z
    };
  }

  function fitTorusScale(width, height) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var iu = 0; iu < 56; iu++) {
      for (var iv = 0; iv < 18; iv++) {
        var tor = torusPoint(iu / 56, iv / 18);
        var spun = rotatePoint(tor.x, tor.y, tor.z);
        var f = torusDepth / (torusDepth - spun.z);
        var px = spun.x * f;
        var py = spun.y * f;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    var pad = 22;
    torusScale = Math.min((width - pad * 2) / Math.max(0.001, maxX - minX), (height - pad * 2) / Math.max(0.001, maxY - minY));
    torusOffX = width / 2 - ((minX + maxX) / 2) * torusScale;
    torusOffY = height / 2 - ((minY + maxY) / 2) * torusScale;
  }

  function cellNormal(q, r) {
    var theta = ((q + 0.5) / T.COLS) * Math.PI * 2;
    var phi = ((r + 0.5) / T.ROWS) * Math.PI * 2;
    return rotatePoint(Math.cos(phi) * Math.cos(theta), Math.sin(phi), Math.cos(phi) * Math.sin(theta));
  }

  function foldedFacesForAim(cssW, cssH) {
    fitTorusScale(cssW, cssH);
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
          var tor = torusPoint((q + dq) / T.COLS, (r + dr) / T.ROWS);
          var spun = rotatePoint(tor.x, tor.y, tor.z);
          var pr = project(spun, cssW, cssH);
          verts.push(pr);
          zSum += pr.z;
        }
        var cx = 0, cy = 0;
        verts.forEach(function (p) { cx += p.x; cy += p.y; });
        faces.push({
          q: q,
          r: r,
          verts: verts,
          z: zSum / verts.length,
          cx: cx / verts.length,
          cy: cy / verts.length,
          front: cellNormal(q, r).z > 0.02
        });
      }
    }
    faces.sort(function (a, b) { return a.z - b.z; });
    return faces;
  }

  function faceProbe(face) {
    if (pointInPoly(face.cx, face.cy, face.verts)) return { x: face.cx, y: face.cy };
    for (var i = 0; i < face.verts.length; i++) {
      var x = face.cx * 0.45 + face.verts[i].x * 0.55;
      var y = face.cy * 0.45 + face.verts[i].y * 0.55;
      if (pointInPoly(x, y, face.verts)) return { x: x, y: y };
    }
    return { x: face.cx, y: face.cy };
  }

  function holeOpening(cssW, cssH) {
    fitTorusScale(cssW, cssH);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < 36; i++) {
      var tor = torusPoint(i / 36, 0.5);
      var spun = rotatePoint(tor.x, tor.y, tor.z);
      var pr = project(spun, cssW, cssH);
      if (pr.x < minX) minX = pr.x;
      if (pr.x > maxX) maxX = pr.x;
      if (pr.y < minY) minY = pr.y;
      if (pr.y > maxY) maxY = pr.y;
    }
    return { width: maxX - minX, height: maxY - minY };
  }

  function faceBounds(face) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < face.verts.length; i++) {
      if (face.verts[i].x < minX) minX = face.verts[i].x;
      if (face.verts[i].x > maxX) maxX = face.verts[i].x;
      if (face.verts[i].y < minY) minY = face.verts[i].y;
      if (face.verts[i].y > maxY) maxY = face.verts[i].y;
    }
    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY, width: maxX - minX, height: maxY - minY };
  }

  function measureChordFaces(cells, faces, cssW, cssH) {
    var notes = [];
    var ok = cells.length === 3;
    var minArea = Infinity;
    var areaNeed = Math.max(360, cssW * cssH * 0.0036);
    var hole = holeOpening(cssW, cssH);
    var holeNeedW = cssW < 520 ? 118 : cssW * 0.26;
    var holeNeedH = cssH < 420 ? 78 : Math.max(160, cssH * 0.3);
    for (var c = 0; c < cells.length; c++) {
      var face = null;
      for (var i = 0; i < faces.length; i++) {
        if (faces[i].q === cells[c].q && faces[i].r === cells[c].r) face = faces[i];
      }
      if (!face) {
        ok = false;
        continue;
      }
      var box = faceBounds(face);
      var area = Math.abs(signedArea(face.verts));
      var probe = faceProbe(face);
      var visible = false;
      for (var j = faces.length - 1; j >= 0; j--) {
        if (pointInPoly(probe.x, probe.y, faces[j].verts)) {
          visible = faces[j].q === face.q && faces[j].r === face.r;
          break;
        }
      }
      var nz = face.nz != null ? face.nz : cellNormal(face.q, face.r).z;
      var outward = tubeOutward(face.r);
      var labelX = face.cx;
      var labelY = face.cy;
      var labelInside = pointInPoly(labelX, labelY, face.verts);
      var labelOnCanvas = labelX >= 10 && labelY >= 10 && labelX <= cssW - 10 && labelY <= cssH - 10;
      var clear = visible && nz >= 0.32 && outward >= 0.45 && area >= areaNeed &&
        box.width >= 26 && box.height >= 20 && labelInside && labelOnCanvas;
      if (!clear) ok = false;
      if (area < minArea) minArea = area;
      notes.push({
        q: face.q,
        r: face.r,
        name: T.noteName(T.pitchAt(face.q, face.r)),
        area: Math.round(area),
        width: Math.round(box.width),
        height: Math.round(box.height),
        nz: Math.round(nz * 100) / 100,
        outward: Math.round(outward * 100) / 100,
        visible: visible,
        labelX: Math.round(labelX),
        labelY: Math.round(labelY),
        labelInside: labelInside,
        labelOnCanvas: labelOnCanvas,
        clear: clear
      });
    }
    if (hole.width < holeNeedW || hole.height < holeNeedH) ok = false;
    return {
      ok: ok,
      holeWidth: Math.round(hole.width),
      holeHeight: Math.round(hole.height),
      holeNeedW: Math.round(holeNeedW),
      holeNeedH: Math.round(holeNeedH),
      areaNeed: Math.round(areaNeed),
      minArea: minArea === Infinity ? 0 : Math.round(minArea),
      notes: notes
    };
  }

  function chordViewScore(cells, cssW, cssH) {
    var faces = foldedFacesForAim(cssW, cssH);
    var measured = measureChordFaces(cells, faces, cssW, cssH);
    var clearCount = 0;
    var visibleCount = 0;
    for (var n = 0; n < measured.notes.length; n++) {
      if (measured.notes[n].clear) clearCount += 1;
      if (measured.notes[n].visible) visibleCount += 1;
    }
    var score = measured.ok ? 1000000 : clearCount * 80000 + visibleCount * 12000;
    score += measured.holeHeight * (measured.ok ? 40 : 4) + measured.holeWidth * 2;
    score += Math.min(measured.minArea, measured.areaNeed * 4) * 0.05;
    for (var i = 0; i < measured.notes.length; i++) {
      var note = measured.notes[i];
      score += note.nz * 200 + Math.min(note.height, 80) * 4;
    }
    return score;
  }

  function announceChordView() {
    if (!canvas || chordCells.length !== 3) return;
    var cssW = canvas.clientWidth || stage.clientWidth;
    var cssH = canvas.clientHeight || Math.max(340, Math.min(560, Math.round(cssW * 0.78)));
    lastChordView = measureChordFaces(chordCells, projected, cssW, cssH);
    canvas.setAttribute("data-chord-view", JSON.stringify(lastChordView));
    if (lastChordView.ok) {
      setStatus("The donut is folded. The three chord notes are in view. Drag to turn it.");
    } else {
      setStatus("The donut is folded. Drag to turn it until the three chord notes are in view.");
    }
  }

  function aimCellsAtCamera(cells) {
    if (!cells || !cells.length || !stage) return;
    var cssW = stage.clientWidth || 640;
    var cssH = Math.max(340, Math.min(560, Math.round(cssW * 0.78)));
    var bestX = rotX;
    var bestY = rotY;
    var bestScore = -Infinity;
    for (var ix = 0; ix <= 32; ix++) {
      rotX = -1.32 + ix * 0.08;
      for (var iy = 0; iy < 72; iy++) {
        rotY = (iy / 72) * Math.PI * 2;
        var score = chordViewScore(cells, cssW, cssH);
        if (score > bestScore) {
          bestScore = score;
          bestX = rotX;
          bestY = rotY;
        }
      }
    }
    rotX = bestX;
    rotY = bestY;
  }

  function mixChannel(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function faceFill(light, front, selectedHere, chordHere, depthT) {
    var near = depthT == null ? 1 : depthT;
    if (selectedHere) return "#ffe08a";
    if (chordHere) return near > 0.45 ? "#F2A900" : "#b87c08";
    if (!front) {
      var dim = (0.04 + light * 0.1) * (0.35 + near * 0.4);
      return "rgb(" + mixChannel(4, 18, dim) + "," + mixChannel(4, 13, dim) + "," + mixChannel(6, 10, dim) + ")";
    }
    var glow = Math.max(0, Math.min(1, light * (0.12 + near * 0.88)));
    return "rgb(" + mixChannel(12, 228, glow) + "," + mixChannel(10, 154, glow) + "," + mixChannel(8, 28, glow) + ")";
  }

  function faceIsVisible(face, faces) {
    var probe = faceProbe(face);
    for (var j = faces.length - 1; j >= 0; j--) {
      if (pointInPoly(probe.x, probe.y, faces[j].verts)) {
        return faces[j].q === face.q && faces[j].r === face.r;
      }
    }
    return false;
  }

  function drawFaceLabel(ctx, face, chordHere, selectedHere) {
    var span = Math.hypot(face.verts[0].x - face.verts[3].x, face.verts[0].y - face.verts[3].y);
    if (span < 18) return;
    ctx.fillStyle = chordHere || selectedHere ? "#1a1206" : "#fff";
    ctx.font = "700 " + Math.max(10, Math.min(16, Math.round(span * 0.32))) + "px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(T.noteName(face.pitch), face.cx, face.cy);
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
    var cssH = Math.max(340, Math.min(560, Math.round(cssW * 0.78)));
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, cssW, cssH);
    fitTorusScale(cssW, cssH);
    if (foldT > 0.2) {
      ctx.save();
      ctx.globalAlpha = 0.28 * foldT;
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.ellipse(cssW / 2, cssH - 28, Math.min(cssW, cssH) * 0.32, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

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
        var normal = cellNormal(q, r);
        var light = Math.max(0, normal.x * -0.28 + normal.y * -0.22 + normal.z * 0.9);
        var vertexLight = [];
        for (var vi = 0; vi < flatPts.length; vi++) {
          var vdq = (flatPts[vi][0] - c.x) / (size * SQRT3) - ((flatPts[vi][1] - c.y) / (size * 1.5)) / 2;
          var vdr = (flatPts[vi][1] - c.y) / (size * 1.5);
          var vTheta = ((q + vdq) / T.COLS) * Math.PI * 2;
          var vPhi = ((r + vdr) / T.ROWS) * Math.PI * 2;
          var vNormal = rotatePoint(Math.cos(vPhi) * Math.cos(vTheta), Math.sin(vPhi), Math.cos(vPhi) * Math.sin(vTheta));
          vertexLight.push(Math.max(0, vNormal.x * -0.28 + vNormal.y * -0.22 + vNormal.z * 0.9));
        }
        faces[faces.length - 1].front = normal.z > 0.02;
        faces[faces.length - 1].light = light;
        faces[faces.length - 1].vertexLight = vertexLight;
        faces[faces.length - 1].nx = normal.x;
        faces[faces.length - 1].ny = normal.y;
        faces[faces.length - 1].nz = normal.z;
      }
    }
    faces.sort(function (a, b) { return a.z - b.z; });
    var zMin = faces[0].z;
    var zMax = faces[faces.length - 1].z;
    faces.forEach(function (face) {
      var selectedHere = face.q === selected.q && face.r === selected.r;
      var chordHere = inList(chordCells, face.q, face.r);
      var mirrorHere = inList(mirrorCells, face.q, face.r);
      var depthT = (face.z - zMin) / Math.max(0.001, zMax - zMin);
      ctx.beginPath();
      ctx.moveTo(face.verts[0].x, face.verts[0].y);
      for (var i = 1; i < face.verts.length; i++) ctx.lineTo(face.verts[i].x, face.verts[i].y);
      ctx.closePath();
      ctx.globalAlpha = face.front || chordHere || selectedHere || foldT < 0.72 ? 1 : 0.28;
      fillShadedFace(ctx, face, selectedHere, chordHere || mirrorHere, depthT);
      ctx.beginPath();
      ctx.moveTo(face.verts[0].x, face.verts[0].y);
      for (var si = 1; si < face.verts.length; si++) ctx.lineTo(face.verts[si].x, face.verts[si].y);
      ctx.closePath();
      ctx.lineWidth = selectedHere || chordHere ? 2.4 : face.front ? 1.05 : 0.7;
      ctx.strokeStyle = selectedHere || chordHere ? "#fff" : isAxis(face.pitch) ? (face.front ? "#fff" : "rgba(255,255,255,.35)") : face.front ? "rgba(242,169,0,.82)" : "rgba(242,169,0,.2)";
      if (isAxis(face.pitch)) ctx.setLineDash([4, 3]);
      else ctx.setLineDash([]);
      ctx.stroke();
      ctx.setLineDash([]);
      var cx = 0, cy = 0;
      face.verts.forEach(function (p) { cx += p.x; cy += p.y; });
      face.cx = cx / face.verts.length;
      face.cy = cy / face.verts.length;
      ctx.globalAlpha = 1;
      projected.push(face);
    });
    drawFoldedPaths(ctx);
    projected.forEach(function (face) {
      var selectedHere = face.q === selected.q && face.r === selected.r;
      var chordHere = inList(chordCells, face.q, face.r);
      if (!faceIsVisible(face, projected)) return;
      if (!(face.front || chordHere || selectedHere)) return;
      drawFaceLabel(ctx, face, chordHere, selectedHere);
    });
    if (foldT > 0.98 && chordCells.length === 3 && canvas) {
      var viewW = canvas.clientWidth || cssW;
      var viewH = canvas.clientHeight || cssH;
      lastChordView = measureChordFaces(chordCells, projected, viewW, viewH);
      canvas.setAttribute("data-chord-view", JSON.stringify(lastChordView));
    }
  }

  function fillShadedFace(ctx, face, selectedHere, chordHere, depthT) {
    var lights = face.vertexLight || [];
    ctx.beginPath();
    ctx.moveTo(face.verts[0].x, face.verts[0].y);
    for (var p = 1; p < face.verts.length; p++) ctx.lineTo(face.verts[p].x, face.verts[p].y);
    ctx.closePath();
    if (lights.length < 3 || foldT < 0.55) {
      ctx.fillStyle = faceFill(face.light || 0, face.front, selectedHere, chordHere, depthT);
      ctx.fill();
      return;
    }
    var minI = 0, maxI = 0;
    for (var i = 1; i < lights.length; i++) {
      if (lights[i] < lights[minI]) minI = i;
      if (lights[i] > lights[maxI]) maxI = i;
    }
    var a = face.verts[minI];
    var b = face.verts[maxI];
    var gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    gradient.addColorStop(0, faceFill(Math.max(0, lights[minI] - 0.06), face.front, selectedHere, chordHere, depthT * 0.88));
    gradient.addColorStop(0.5, faceFill(face.light || 0, face.front, selectedHere, chordHere, depthT));
    gradient.addColorStop(1, faceFill(Math.min(1, lights[maxI] + 0.16), face.front, selectedHere, chordHere, Math.min(1, depthT + 0.12)));
    ctx.fillStyle = gradient;
    ctx.fill();
  }

  function drawFoldedPaths(ctx) {
    if (foldT < 0.85) return;
    var byKey = {};
    projected.forEach(function (face) {
      byKey[cellKey(face.q, face.r)] = face;
    });
    Object.keys(T.PATHS).forEach(function (key) {
      if (!pathOn[key]) return;
      var color = key === "fifth" ? "#F2A900" : key === "majorThird" ? "#f4f4f5" : "#C87600";
      for (var r = 0; r < T.ROWS; r++) {
        for (var q = 0; q < T.COLS; q++) {
          var next = T.stepFrom(q, r, key, 1, true);
          if (!next) continue;
          var a = byKey[cellKey(q, r)];
          var b = byKey[cellKey(next.q, next.r)];
          if (!a || !b || a.cx == null || b.cx == null) continue;
          if (!a.front || !b.front) continue;
          var dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
          if (dist > Math.min(canvas.clientWidth, canvas.clientHeight) * 0.22) continue;
          var spanA = Math.hypot(a.verts[0].x - a.verts[3].x, a.verts[0].y - a.verts[3].y);
          var spanB = Math.hypot(b.verts[0].x - b.verts[3].x, b.verts[0].y - b.verts[3].y);
          var seg = shortenedSegment(a.cx, a.cy, b.cx, b.cy, Math.min(spanA, spanB) * 0.36);
          if (!seg) continue;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.strokeStyle = "rgba(7,7,9,.9)";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.strokeStyle = color;
          ctx.lineWidth = 3.6;
          ctx.stroke();
        }
      }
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
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var found = false;
    chordCells.forEach(function (cell) {
      var node = hexNodes[cellKey(cell.q, cell.r)];
      if (!node) return;
      var box = node.getBoundingClientRect();
      found = true;
      if (box.left < minX) minX = box.left;
      if (box.top < minY) minY = box.top;
      if (box.right > maxX) maxX = box.right;
      if (box.bottom > maxY) maxY = box.bottom;
    });
    if (!found) return;
    var stageBox = stage.getBoundingClientRect();
    stage.scrollLeft += (minX + maxX) / 2 - (stageBox.left + stageBox.width / 2);
    stage.scrollTop += (minY + maxY) / 2 - (stageBox.top + stageBox.height / 2);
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
      if (projected[i].front && pointInPoly(x, y, projected[i].verts)) return projected[i];
    }
    for (var j = projected.length - 1; j >= 0; j--) {
      if (pointInPoly(x, y, projected[j].verts)) return projected[j];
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
      if (chordCells.length === 3 && chordRootEl) {
        var outer = placeOuterChord(Number(chordRootEl.value), chordQualityEl.value);
        if (outer) {
          chordCells = outer;
          selected = { q: outer[0].q, r: outer[0].r };
          pathWalk = { q: outer[0].q, r: outer[0].r };
        }
      }
      setStatus(chordCells.length === 3
        ? "Folding the honeycomb into a donut."
        : "Folding the honeycomb into a donut. Drag to turn it.");
      showNode(svg, false);
      showNode(canvas, true);
      animateFold(1, function () {
        if (chordCells.length === 3) {
          syncChordCellsForView();
          aimCellsAtCamera(chordCells);
        }
        drawFolded();
        if (chordCells.length === 3) announceChordView();
        else setStatus("The honeycomb is folded into a donut. Drag to turn it, or tap a cell to hear it.");
      });
      if (stage && stage.scrollIntoView) stage.scrollIntoView({ block: "nearest" });
    } else {
      setStatus("Unfolding the honeycomb.");
      animateFold(0, function () {
        showNode(canvas, false);
        showNode(svg, true);
        if (chordCells.length === 3) syncChordCellsForView();
        buildSvg();
        if (chordCells.length === 3) scrollChordIntoView();
        setStatus(chordCells.length === 3
          ? "The honeycomb is flat again. The current chord is still lit."
          : "The honeycomb is flat again. Tap a cell to hear its note.");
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
      if (folded || folding) drawFolded();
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
      if (dragged) {
        if (chordCells.length === 3) announceChordView();
        return;
      }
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
