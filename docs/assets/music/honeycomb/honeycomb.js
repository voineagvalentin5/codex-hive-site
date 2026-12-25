import * as THREE from "./vendor/three.module.min.js";
import { frame as surfaceFrame, sm as surfaceSmooth, lerp as surfaceLerp } from "./surface.js";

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
  var stayBtn = document.getElementById("nc-stay");
  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  var cells = T.starCells();
  var cellSlot = {};
  cells.forEach(function (cell, slot) {
    var c = T.hexCenter(cell.q, cell.r);
    cell._x = c.x;
    cell._y = -c.y;
    cellSlot[cell.q + ":" + cell.r] = slot;
  });
  var poseTop = [];
  var poseBot = [];

  var selected = T.spokeCell(0, 1);
  var chordPitchesOn = null;
  var featuredRow = null;
  var softRows = [];
  var activeRow = null;
  var rowOnly = false;
  var spokeOn = [true, true, true, true, true, true, true, true, true, true, true, true];
  var showMirror = false;
  var tintHalves = false;
  var grownRings = 12;
  var foldAngle = 0;
  var openT = 0;
  var viewTilt = 0;
  var torusT = 0;
  var insideT = 0;
  var surf = { part: 0, sink: 0, close: 0, horn: 0, second: false, inside: false };
  var surfT = 0;
  var threadReveal = 0;
  var surfEl = 38;
  var surfYaw = 24;
  var surfDist = 112;
  var surfLook = [0, 0, 0];
  var surfFov = 34;
  var dragEl = 0;
  var dragYaw = 0;
  var stayInside = false;
  var showThreads = false;
  var showCentreThreads = false;
  var showSecond = false;
  var zoom = 1;
  var panX = 0;
  var panY = 0;
  var rotX = 0.42;
  var rotY = 0.55;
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
  var labelMode = "notes";
  var numberView = null;
  var notesBtn = document.getElementById("nc-mode-notes");
  var numbersBtn = document.getElementById("nc-mode-numbers");
  var numbersPanel = document.getElementById("nc-numbers");
  var numberCaptionEl = document.getElementById("nc-number-caption");
  var stepTimers = [];
  var chordTimers = [];
  var animToken = 0;
  var needsDraw = true;
  var viewW = 0;
  var viewH = 0;
  var viewDpr = 0;

  var SPOKE_COLOR = [
    "#FFFFFF",
    "#2EE6C7",
    "#FF7A1A",
    "#C084FC",
    "#7DCE6A",
    "#3D8BFF",
    "#FFFFFF",
    "#F2A900",
    "#7DCE6A",
    "#C084FC",
    "#FF7A1A",
    "#2EE6C7"
  ];

  var STEP_COPY = [
    "The whole star is in view, with every spoke lit. Tap a cell to hear it.",
    "The star grows ring by ring from the empty centre.",
    "The vertical D / A-flat line appears, and the two halves take different tints.",
    "The fifths spoke lights and plays from the centre to the tip.",
    "The fifths half turns over the mirror, then the star opens flat with the fourths beside the fifths.",
    "Major chord rows step along the fifths, then minor rows step along the fourths.",
    "Threads join equal notes between the fifths and fourths, in opposite order.",
    "The other mirrored pairs light in turn. Every spoke stays lit in its own colour.",
    "The centre sinks into a funnel, and a second star shows underneath.",
    "Threads join the same notes on the two stars. Then both surfaces bend into a torus.",
    "Inside the torus, the spoke circles curve around the view, mirrored around D."
  ];

  var STEP_COPY_NUMBERS = [
    "The whole star is in view, with every line lit. Each hexagon shows its clock number.",
    "The star grows ring by ring from the empty centre. Each hexagon shows its clock number.",
    "The vertical 12 / 6 line appears, and the two halves take different tints.",
    "Line 7 lights and plays from the centre to the tip.",
    "Line 5 is the mirror of line 7: the two always add up to 12 or 24.",
    "Chord rows step along line 7, then mirrored rows step along line 5.",
    "Threads join matching clock numbers between line 7 and line 5, in opposite order.",
    "The other mirrored pairs light in turn. Every line stays lit in its own colour.",
    "The centre sinks into a funnel, and a second star shows underneath.",
    "Threads join matching clock numbers on the two stars. Then both surfaces bend into a torus.",
    "Inside the torus, the line circles curve around the view, mirrored around 12."
  ];

  var HIGHLIGHT = "#FFE566";

  var PAIR_ORDER = [[1, 11], [2, 10], [3, 9], [4, 8], [6, 0]];

  var STAR_RIM = 36.2;

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function cellCaption(cell) {
    if (!cell) return numbersOn() ? "12" : "D";
    if (!numbersOn()) return T.noteSpoken(cell.pitch);
    if (numberView && numberView.kind === "primes") {
      return T.runningCount(cell) + ", clock " + T.cellClock(cell) + ", note " + T.noteSpoken(cell.pitch);
    }
    if (numberView && numberView.kind === "powers") {
      return T.cellPower(cell) + ", note " + T.noteSpoken(cell.pitch);
    }
    return "clock " + T.cellClock(cell) + ", note " + T.noteSpoken(cell.pitch);
  }

  function numberCaption() {
    if (!numberView) return "Each hexagon shows its clock number from 1 to 12. The empty centre is 12.";
    if (numberView.kind === "table") return T.timesTableCaption(numberView.n);
    if (numberView.kind === "cross") {
      return "3, 6, 9 and 12 are the multiples of 3 on a 12-hour clock. They make a cross because 12 divides by 3.";
    }
    if (numberView.kind === "primes") {
      return "There are 158 primes from 1 to 936. Apart from 2 and 3 they sit at clock 1, 5, 7 or 11, and the only primes on the spokes are 2, 3, 5, 7 and 11 on ring 1.";
    }
    return "Doubling and keeping the remainder after dividing by 13 visits all 12 numbers before it repeats. Lines 1, 5, 7 and 11 pass through all 12.";
  }

  function overlayActive() {
    return numbersOn() && !!numberView;
  }

  function tileShows() {
    if (numberView && numberView.kind === "primes") return "running count";
    if (numberView && numberView.kind === "powers") return "power of 2";
    return "clock number";
  }

  function tileShowsPlural() {
    if (numberView && numberView.kind === "primes") return "running counts";
    if (numberView && numberView.kind === "powers") return "powers of 2";
    return "clock numbers";
  }

  function tileSentence() {
    return "Each hexagon shows its " + tileShows() + ".";
  }

  function overlayStepStatus() {
    var show = tileSentence();
    if (step === 0) return "The whole star is in view. " + show;
    if (step === 1) return "The star grows ring by ring from the empty centre. " + show;
    if (step === 2) return STEP_COPY_NUMBERS[2];
    if (step === 3) return "Line 7 plays from the centre to the tip. " + show;
    if (step === 4) return STEP_COPY_NUMBERS[4];
    if (step === 5) return STEP_COPY_NUMBERS[5];
    if (step === 6) return "Threads join matching " + tileShowsPlural() + " between line 7 and line 5, in opposite order.";
    if (step === 7) return "The other mirrored pairs play in turn. " + show;
    if (step === 8) return "The view tilts into 3D.";
    if (step === 9) return "Threads join matching " + tileShowsPlural() + " on the two stars. Then both surfaces bend into a torus.";
    return "Inside the torus, the line circles curve around the view. " + show;
  }

  function stepStatus() {
    if (overlayActive()) return overlayStepStatus();
    if (step === 8) return "The view tilts into 3D.";
    return numbersOn() ? STEP_COPY_NUMBERS[step] : STEP_COPY[step];
  }

  function stepHint() {
    if (step === 10) return "The view is moving inside the tube. Stay inside keeps this view. Then it comes back out.";
    if (step === 9) {
      return numbersOn()
        ? "Threads join matching " + (overlayActive() ? tileShowsPlural() : "clock numbers") + " first. Then both surfaces bend into the torus."
        : "Threads join the same notes first. Then both surfaces bend into the torus.";
    }
    if (step === 8) return "The view tilts, the centre sinks, and the second star shows underneath.";
    if (step >= 9) {
      return numbersOn()
        ? "Drag to turn the torus. Matching " + (overlayActive() ? tileShowsPlural() : "clock numbers") + " meet on the spokes. Cells between the spokes generally do not."
        : "Drag to turn the torus. The spokes match where the stars meet. Cells between the spokes generally do not.";
    }
    if (step === 1) {
      return numbersOn()
        ? "The star grows from the centre. The view pulls back as each ring appears, and every hexagon carries its " + (overlayActive() ? tileShows() : "clock number") + "."
        : "The star grows from the centre. The view pulls back as each ring appears, and every hexagon carries its note name.";
    }
    if (step === 3 || step === 5 || step === 6) {
      return numbersOn()
        ? "The lower lines are framed so the " + (overlayActive() ? tileShowsPlural() : "clock numbers") + " are easier to read. Tap a cell to hear it. Page scrolling still works."
        : "The lower spokes are framed so the note names are easier to read. Tap a cell to hear it. Page scrolling still works.";
    }
    if (step === 4) {
      return numbersOn()
        ? "The whole star stays in view while the line 7 half turns over the mirror."
        : "The whole star stays in view while the fifths half turns over the mirror.";
    }
    return numbersOn()
      ? "The whole star is in view. Each hexagon carries its " + (overlayActive() ? tileShows() : "clock number") + ". Tap a cell to hear it. Page scrolling still works."
      : "The whole star is in view. Each hexagon carries its note name. Tap a cell to hear it. Page scrolling still works.";
  }

  function syncLegend() {
    var legend = document.getElementById("nc-legend");
    if (!legend) return;
    var notes = [
      "Solid swatch, honey cells: fifths",
      "Dashed swatch, blue cells: fourths",
      "Long-dash swatch, green cells: major thirds",
      "Dotted swatch, violet cells: minor thirds",
      "Dash-dot swatch, orange cells: whole tones",
      "Short-dash swatch, teal cells: chromatic steps",
      "Solid white swatch: octave and tritone on the mirror line"
    ];
    var numbers = [
      "Solid swatch, honey cells: line 7",
      "Dashed swatch, blue cells: line 5",
      "Long-dash swatch, green cells: line 4",
      "Dotted swatch, violet cells: line 3",
      "Dash-dot swatch, orange cells: line 2",
      "Short-dash swatch, teal cells: line 1",
      "Solid white swatch: lines 12 and 6 on the mirror line"
    ];
    var labels = numbersOn() ? numbers : notes;
    var spans = legend.querySelectorAll("span");
    var i;
    for (i = 0; i < spans.length && i < labels.length; i++) {
      var swatch = spans[i].querySelector(".nc-swatch");
      spans[i].textContent = "";
      if (swatch) spans[i].appendChild(swatch);
      spans[i].appendChild(document.createTextNode(" " + labels[i]));
    }
  }

  function syncNumberButtons() {
    document.querySelectorAll("[data-table]").forEach(function (btn) {
      var on = !!(numberView && numberView.kind === "table" && numberView.n === Number(btn.getAttribute("data-table")));
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var crossBtn = document.getElementById("nc-cross");
    var primesBtn = document.getElementById("nc-primes");
    var powersBtn = document.getElementById("nc-powers");
    if (crossBtn) crossBtn.setAttribute("aria-pressed", numberView && numberView.kind === "cross" ? "true" : "false");
    if (primesBtn) primesBtn.setAttribute("aria-pressed", numberView && numberView.kind === "primes" ? "true" : "false");
    if (powersBtn) powersBtn.setAttribute("aria-pressed", numberView && numberView.kind === "powers" ? "true" : "false");
    if (numberCaptionEl) numberCaptionEl.textContent = numberCaption();
  }

  function setNumberView(next) {
    if (!numbersOn()) return;
    if (numberView && next && numberView.kind === next.kind && numberView.n === next.n) numberView = null;
    else numberView = next;
    applyLabelAtlas();
    syncNumberButtons();
    if (hintEl) hintEl.textContent = stepHint();
    setStatus(stepStatus());
    requestDraw();
  }

  function setLabelMode(next) {
    labelMode = next === "numbers" ? "numbers" : "notes";
    if (!numbersOn()) numberView = null;
    if (notesBtn) notesBtn.setAttribute("aria-pressed", numbersOn() ? "false" : "true");
    if (numbersBtn) numbersBtn.setAttribute("aria-pressed", numbersOn() ? "true" : "false");
    if (numbersPanel) numbersPanel.hidden = !numbersOn();
    syncLegend();
    applyLabelAtlas();
    syncNumberButtons();
    if (hintEl) hintEl.textContent = stepHint();
    setStatus(stepStatus());
    requestDraw();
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

  function later(fn, ms) {
    var id = setTimeout(fn, ms);
    stepTimers.push(id);
    return id;
  }

  function clearStepTimers() {
    stepTimers.forEach(function (id) { clearTimeout(id); });
    stepTimers = [];
    chordTimers.forEach(function (id) { clearTimeout(id); });
    chordTimers = [];
    animToken += 1;
  }

  function stageSize() {
    var cssW = Math.max(280, stage.clientWidth || 320);
    var top = stage.getBoundingClientRect().top;
    var phone = window.innerWidth <= 480;
    var reserve = phone ? 8 : 12;
    var avail = Math.max(220, window.innerHeight - top - reserve);
    var cssH = phone ? Math.min(cssW, Math.max(280, avail - 58)) : Math.max(280, Math.min(cssW * 0.92, avail, 640));
    return { cssW: cssW, cssH: cssH };
  }

  var renderer = null;
  var scene = null;
  var camera = null;
  var topMesh = null;
  var bottomMesh = null;
  var topLit = null;
  var bottomLit = null;
  var topFlat = null;
  var bottomFlat = null;
  var spokeMesh = null;
  var bottomSpokeMesh = null;
  var spokeLines = null;
  var centreMesh = null;
  var threadLines = null;
  var centreThreadLines = null;
  var insideLight = null;
  var mirrorLine = null;
  var topShell = null;
  var bottomShell = null;
  var shellIndex = null;
  var surfUnder = null;
  var surfBody = null;
  var surfLit = null;
  var surfBasis = null;
  var keyLight = null;
  var fillLight = null;
  var underLight = null;
  var ambientLight = null;
  var fadeEl = null;
  var letterTop = null;
  var letterBottom = null;
  var letterSurf = null;
  var letterCentre = null;
  var letterCentreBot = null;
  var step4Settled = false;
  var frameLookY = 0;
  var frameHalf = 38.2;
  var frameFromLook = 0;
  var frameFromHalf = 38.2;
  var frameToLook = 0;
  var frameToHalf = 38.2;
  var frameT0 = 0;
  var frameDur = 0;
  var surfStamp = "";
  var letterAtlas = null;
  var letterTexture = null;
  var clockAtlas = null;
  var clockTexture = null;
  var primeAtlas = null;
  var primeTexture = null;
  var atlasCols = 4;
  var atlasRows = 3;
  var letterScale = 1;
  var letterMatrix = new THREE.Matrix4();
  var hideLetter = new THREE.Matrix4().makeScale(0, 0, 0);
  var raycaster = new THREE.Raycaster();
  var pointerNdc = new THREE.Vector2();
  var dummy = new THREE.Object3D();
  var color = new THREE.Color();
  var webglOk = false;

  function hexGeometry(radius) {
    var shape = new THREE.Shape();
    var i;
    var rad = radius == null ? 0.9 : radius;
    for (i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i);
      var x = Math.cos(a) * rad;
      var y = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }

  function makeInstances(count, basic) {
    var mat = basic
      ? new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide
      });
    var mesh = new THREE.InstancedMesh(hexGeometry(), mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    return mesh;
  }

  var axisZ = new THREE.Vector3(0, 0, 1);
  var axisY = new THREE.Vector3(0, 1, 0);
  var normalScratch = new THREE.Vector3();
  var linePos = {};
  var lineCol = {};

  function initGL() {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    } catch (err) {
      renderer = null;
    }
    if (!renderer || !renderer.getContext()) return false;
    renderer.setClearColor(0x070709, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 800);
    ambientLight = new THREE.AmbientLight(0xfff6ea, 0.86);
    scene.add(ambientLight);
    keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(6, 10, 14);
    scene.add(keyLight);
    fillLight = new THREE.DirectionalLight(0x9ec4ff, 0.28);
    fillLight.position.set(-8, -4, 6);
    scene.add(fillLight);
    underLight = new THREE.DirectionalLight(0xffe2b0, 0.55);
    underLight.position.set(2, -6, -10);
    scene.add(underLight);
    insideLight = new THREE.PointLight(0xfff1d2, 0, 18, 1.4);
    scene.add(insideLight);
    topLit = makeInstances(cells.length, false);
    bottomLit = makeInstances(cells.length, false);
    topFlat = makeInstances(cells.length, true);
    bottomFlat = makeInstances(cells.length, true);
    topMesh = topLit;
    bottomMesh = bottomLit;
    spokeMesh = makeInstances(cells.length, true);
    bottomSpokeMesh = makeInstances(cells.length, true);
    bottomMesh.visible = false;
    bottomSpokeMesh.visible = false;
    scene.add(topLit);
    scene.add(bottomLit);
    scene.add(topFlat);
    scene.add(bottomFlat);
    topFlat.visible = false;
    bottomFlat.visible = false;
    scene.add(spokeMesh);
    scene.add(bottomSpokeMesh);
    var centreGeo = hexGeometry();
    centreMesh = new THREE.Mesh(centreGeo, new THREE.MeshLambertMaterial({ color: 0x1a140c, side: THREE.DoubleSide }));
    scene.add(centreMesh);
    threadLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffe08a, depthTest: false })
    );
    centreThreadLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xf6d27a, depthTest: false, transparent: true, opacity: 0.55 })
    );
    threadLines.frustumCulled = false;
    centreThreadLines.frustumCulled = false;
    threadLines.renderOrder = 3;
    centreThreadLines.renderOrder = 3;
    mirrorLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    spokeLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffffff, vertexColors: true, depthTest: true })
    );
    spokeLines.frustumCulled = false;
    scene.add(threadLines);
    scene.add(centreThreadLines);
    scene.add(spokeLines);
    scene.add(mirrorLine);
    shellIndex = buildShellIndex();
    topShell = makeShell(0x6a4524);
    bottomShell = makeShell(0x8a5428);
    topShell.visible = false;
    bottomShell.visible = false;
    scene.add(topShell);
    scene.add(bottomShell);
    var surfCount = cells.length * 2;
    surfUnder = new THREE.InstancedMesh(
      hexGeometry(1.14),
      new THREE.MeshLambertMaterial({ color: 0x17110b, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 40 }),
      surfCount
    );
    surfBody = new THREE.InstancedMesh(
      hexGeometry(0.93),
      new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
      surfCount
    );
    surfLit = new THREE.InstancedMesh(
      hexGeometry(0.9),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }),
      surfCount
    );
    surfUnder.frustumCulled = false;
    surfBody.frustumCulled = false;
    surfLit.frustumCulled = false;
    surfUnder.visible = false;
    surfBody.visible = false;
    surfLit.visible = false;
    scene.add(surfUnder);
    scene.add(surfBody);
    scene.add(surfLit);
    surfBasis = new THREE.Matrix4();
    buildLetterAtlas();
    buildNumberAtlases();
    letterTop = makeLetterMesh(cells.length);
    letterBottom = makeLetterMesh(cells.length);
    letterSurf = makeLetterMesh(cells.length * 2);
    letterCentre = makeLetterMesh(1);
    letterCentreBot = makeLetterMesh(1);
    letterBottom.visible = false;
    letterSurf.visible = false;
    letterCentre.visible = false;
    letterCentreBot.visible = false;
    scene.add(letterTop);
    scene.add(letterBottom);
    scene.add(letterSurf);
    scene.add(letterCentre);
    scene.add(letterCentreBot);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        buildLetterAtlas();
        buildNumberAtlases();
        applyLabelAtlas();
        requestDraw();
      });
    }
    fadeEl = document.createElement("div");
    fadeEl.setAttribute("aria-hidden", "true");
    fadeEl.style.cssText = "position:absolute;inset:0;background:#070709;opacity:0;pointer-events:none;z-index:3";
    stage.appendChild(fadeEl);
    canvas.addEventListener("webglcontextlost", function (event) {
      event.preventDefault();
      webglOk = false;
      setStatus("The 3D view stopped. Reload the page to draw the star again.");
    });
    return true;
  }

  function fitCanvas(force) {
    var size = stageSize();
    var dpr = Math.max(1, Math.min(window.innerWidth <= 480 ? 1.25 : 1.5, window.devicePixelRatio || 1));
    if (!force && size.cssW === viewW && size.cssH === viewH && dpr === viewDpr && canvas.width) return size;
    viewW = size.cssW;
    viewH = size.cssH;
    viewDpr = dpr;
    canvas.style.width = size.cssW + "px";
    canvas.style.height = size.cssH + "px";
    if (renderer) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(size.cssW, size.cssH, false);
      camera.aspect = size.cssW / Math.max(1, size.cssH);
      camera.updateProjectionMatrix();
    }
    return size;
  }

  function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  function buildShellIndex() {
    var index = [];
    var i;
    for (i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var d;
      for (d = 0; d < 6; d++) {
        var a = T.cellAt(cell.q + T.DIRS[d][0], cell.r + T.DIRS[d][1]);
        var b = T.cellAt(cell.q + T.DIRS[(d + 1) % 6][0], cell.r + T.DIRS[(d + 1) % 6][1]);
        if (!a || !b) continue;
        var ia = cellSlot[a.q + ":" + a.r];
        var ib = cellSlot[b.q + ":" + b.r];
        if (ia == null || ib == null) continue;
        if (i < ia && i < ib) index.push(i, ia, ib);
      }
    }
    return index;
  }

  function makeShell(hex) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cells.length * 3), 3));
    geo.setIndex(shellIndex);
    var mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
      color: hex,
      side: THREE.DoubleSide
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    return mesh;
  }

  function updateShell(mesh, second) {
    var pos = mesh.geometry.attributes.position;
    var i;
    for (i = 0; i < cells.length; i++) {
      var cell = cells[i];
      if (cell.ring > grownRings) {
        pos.setXYZ(i, 0, 0, 0);
        continue;
      }
      var pose = cellPose(cell, second);
      var back = foldAngle > 0.02 ? 0.28 : 0.12;
      pos.setXYZ(i, pose.x - pose.nx * back, pose.y - pose.ny * back, pose.z - pose.nz * back);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.material.side = insideT > 0.2 ? THREE.BackSide : THREE.DoubleSide;
    mesh.material.color.set(second ? 0x7a4c24 : 0x5c3c1e);
  }

  function starPoint(cell, second) {
    var x = second ? -cell._x : cell._x;
    var y = cell._y;
    var z = 0;
    if (!second && foldAngle > 0 && cell._x < -0.001) {
      var turn = Math.min(Math.PI, foldAngle);
      var c = Math.cos(turn);
      var s = Math.sin(turn);
      x = cell._x * c;
      z = -cell._x * s;
      z += 14 * s;
      z += 2.4 * (1 - c);
    }
    return { x: x, y: y, z: z };
  }

  function rawPose(cell, second) {
    var flat = starPoint(cell, second);
    var face = second ? -1 : 1;
    var nx = 0, ny = 0, nz = face;
    var foldT = 0;
    if (!second && foldAngle > 0 && cell._x < -0.001) {
      var turn = Math.min(Math.PI, foldAngle);
      nx = Math.sin(turn);
      nz = Math.cos(turn);
      foldT = 1;
    }
    return {
      x: flat.x, y: flat.y, z: flat.z,
      nx: nx, ny: ny, nz: nz,
      tx: 1, ty: 0, tz: 0,
      scale: 1, sx: 1, sy: 1,
      theta: Math.atan2(flat.y, flat.x || 0.0001),
      torusBlend: 0,
      refined: 0,
      foldT: foldT
    };
  }

  function poseOf(cell, second) {
    var slot = cellSlot[cell.q + ":" + cell.r];
    var cached = second ? poseBot[slot] : poseTop[slot];
    return cached || rawPose(cell, second);
  }

  function rebuildPoses() {
    var i;
    for (i = 0; i < cells.length; i++) {
      poseTop[i] = rawPose(cells[i], false);
      poseBot[i] = rawPose(cells[i], true);
    }
  }

  function cellPose(cell, second) {
    return poseOf(cell, second);
  }

  function rowHas(row, cell) {
    if (!row || !cell) return false;
    return (row.root.q === cell.q && row.root.r === cell.r) ||
      (row.fifth.q === cell.q && row.fifth.r === cell.r) ||
      (row.third.q === cell.q && row.third.r === cell.r);
  }

  function softHas(cell) {
    var i;
    for (i = 0; i < softRows.length; i++) if (rowHas(softRows[i], cell)) return true;
    return false;
  }

  function shadeHex(hex, amount) {
    color.set(hex);
    color.multiplyScalar(Math.max(0.35, Math.min(1, amount)));
    return "#" + color.getHexString();
  }

  function bodyColor(cell, second) {
    var fill = torusT > 0.55 ? (second ? "#b07a42" : "#c99252") : (second ? "#e0a056" : "#5a3c20");
    if (insideT > 0.2) fill = second ? "#d4a05c" : "#e0b06a";
    if (!second && openT > 0.05 && torusT < 0.2) {
      var rhoFill = Math.hypot(cell._x, cell._y);
      var shade = Math.max(0, 1 - rhoFill / STAR_RIM);
      var dim = 1 - openT * 0.82 * shade;
      fill = shadeHex(fill, dim);
    }
    if (tintHalves && !second && torusT < 0.2) {
      fill = cell._x < -0.05 ? "#6b4a26" : cell._x > 0.05 ? "#34465f" : "#5a5348";
    }
    return fill;
  }

  function numbersOn() {
    return labelMode === "numbers";
  }

  function overlayLit(cell) {
    if (!overlayActive() || !cell || cell.ring > grownRings) return false;
    if (numberView.kind === "primes") return T.isPrime(T.runningCount(cell));
    if (cell.spoke < 0) return false;
    if (numberView.kind === "table") return cell.spoke === T.timesTableSpoke(numberView.n);
    if (numberView.kind === "cross") return T.crossSpokes().indexOf(cell.spoke) !== -1;
    if (numberView.kind === "powers") return T.powerSpokes().indexOf(cell.spoke) !== -1;
    return false;
  }

  function overlaySpokeOn(j) {
    if (!overlayActive() || numberView.kind === "primes") return false;
    return overlayLit(T.spokeCell(j, 1));
  }

  function spokeLit(cell, second) {
    if (overlayActive()) return overlayLit(cell);
    if (rowOnly) return false;
    return cell.spoke >= 0 && spokeOn[cell.spoke] && cell.ring <= grownRings;
  }

  function spokeHue(cell, second) {
    if (overlayLit(cell)) return HIGHLIGHT;
    return SPOKE_COLOR[cell.spoke];
  }

  function cellColor(cell, second) {
    var fill = bodyColor(cell, second);
    if (overlayActive()) {
      if (overlayLit(cell)) fill = HIGHLIGHT;
      return fill;
    }
    if (spokeLit(cell, second)) {
      fill = spokeHue(cell, second);
    }
    if (rowOnly) {
      fill = bodyColor(cell, second);
      if (softHas(cell)) fill = "#f0c056";
      if (rowHas(activeRow, cell)) fill = activeRow && activeRow.quality === "minor" ? "#e8f4ff" : "#fff8dc";
    } else if (chordPitchesOn && chordPitchesOn.indexOf(cell.pitch) !== -1) {
      fill = "#e0a01a";
      if (featuredRow && rowHas(featuredRow, cell) && !second) fill = "#ffe08a";
    }
    if (!second && selected && cell.q === selected.q && cell.r === selected.r && !rowOnly) fill = "#fff1c2";
    return fill;
  }

  function glowColor(cell, second) {
    if (overlayActive()) return overlayLit(cell) ? HIGHLIGHT : null;
    if (rowOnly) {
      if (rowHas(activeRow, cell)) return activeRow && activeRow.quality === "minor" ? "#eaf6ff" : "#fff8dc";
      if (softHas(cell)) return "#f0c56a";
      return null;
    }
    if (spokeLit(cell, second)) return spokeHue(cell, second);
    if (chordPitchesOn && chordPitchesOn.indexOf(cell.pitch) !== -1) {
      if (featuredRow && rowHas(featuredRow, cell) && !second) return "#ffe08a";
      return "#f0b429";
    }
    if (!second && selected && cell.q === selected.q && cell.r === selected.r) return "#fff6d8";
    return null;
  }

  var basisX = new THREE.Vector3();
  var basisY = new THREE.Vector3();
  var basisZ = new THREE.Vector3();
  var basisMat = new THREE.Matrix4();
  var starQuat = new THREE.Quaternion();
  var torusQuat = new THREE.Quaternion();

  function setLatticeQuaternion(pose, target) {
    basisZ.set(pose.nx, pose.ny, pose.nz);
    if (basisZ.lengthSq() < 1e-6) basisZ.set(0, 0, pose.nz < 0 ? -1 : 1);
    else basisZ.normalize();
    basisX.set(1, 0, 0);
    basisX.addScaledVector(basisZ, -basisX.dot(basisZ));
    if (basisX.lengthSq() < 1e-4) {
      basisX.set(0, 1, 0);
      basisX.addScaledVector(basisZ, -basisX.dot(basisZ));
    }
    basisX.normalize();
    basisY.crossVectors(basisZ, basisX).normalize();
    basisX.crossVectors(basisY, basisZ).normalize();
    basisMat.makeBasis(basisX, basisY, basisZ);
    target.setFromRotationMatrix(basisMat);
  }

  function setTorusQuaternion(pose, target) {
    basisX.set(-Math.sin(pose.theta), Math.cos(pose.theta), 0);
    basisZ.set(pose.nx, pose.ny, pose.nz);
    if (basisZ.lengthSq() < 1e-6) basisZ.set(0, 0, 1);
    else basisZ.normalize();
    basisY.crossVectors(basisZ, basisX);
    if (basisY.lengthSq() < 1e-6) basisY.set(0, 1, 0);
    else basisY.normalize();
    basisX.crossVectors(basisY, basisZ).normalize();
    basisMat.makeBasis(basisX, basisY, basisZ);
    target.setFromRotationMatrix(basisMat);
  }

  function orientDummy(pose) {
    if (pose.foldT) {
      dummy.quaternion.setFromAxisAngle(axisY, foldAngle);
      return;
    }
    if (pose.torusBlend > 0.82) {
      setTorusQuaternion(pose, torusQuat);
      dummy.quaternion.copy(torusQuat);
      return;
    }
    setLatticeQuaternion(pose, starQuat);
    if (!pose.torusBlend) {
      dummy.quaternion.copy(starQuat);
      return;
    }
    setTorusQuaternion(pose, torusQuat);
    dummy.quaternion.copy(starQuat).slerp(torusQuat, smooth(pose.torusBlend / 0.82));
  }

  function placeMesh(mesh, glow, second) {
    var i;
    for (i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var visible = cell.ring <= grownRings;
      var pose = cellPose(cell, second);
      var glowHex = glow ? glowColor(cell, second) : null;
      var sc = visible ? (pose.scale || 1) : 0.0001;
      if (glow && glowHex && second && openT > 0.2) sc *= 1.12;
      if (glow && glowHex && foldAngle > 0.04) sc *= 1.16;
      if (glow && glowHex && openT > 0.2 && torusT < 0.2) sc *= 1.08;
      if (glow && glowHex && torusT < 0.02 && openT < 0.05 && foldAngle < 0.02) sc *= 1.06;
      if (glow && glowHex && torusT > 0.7) sc *= overlayLit(cell) ? 1.12 : 1.04;
      if (glow && glowHex && overlayLit(cell)) sc *= 1.1;
      var sx = pose.sx || 1;
      var sy = pose.sy || 1;
      if (glow) sc = glowHex ? sc * (torusT > 0.7 ? 0.94 : 1.02) : 0.0001;
      if (insideT > 0.45 && camera) {
        var nearCam = Math.hypot(pose.x - camera.position.x, pose.y - camera.position.y, pose.z - camera.position.z);
        if (nearCam < 1.35) sc = 0.0001;
      }
      else if (!glow && torusT > 0.7) sc *= 1.04;
      else if (!glow && foldAngle > 0.02) sc *= 1.03;
      else if (!glow && torusT > 0.02) sc *= 1.22;
      else if (!glow && openT > 0.05) sc *= 1.14;
      else if (rowOnly && (rowHas(activeRow, cell) || softHas(cell))) sc *= 1.42;
      var lift = glow && glowHex ? (foldAngle > 0.04 ? 0.22 : 0.08) : 0;
      var lx = pose.nx;
      var ly = pose.ny;
      var lz = pose.nz;
      if (lift && camera) {
        var facing = (camera.position.x - pose.x) * lx + (camera.position.y - pose.y) * ly + (camera.position.z - pose.z) * lz;
        if (facing < 0) {
          lx = -lx;
          ly = -ly;
          lz = -lz;
        }
      }
      dummy.position.set(pose.x + lx * lift, pose.y + ly * lift, pose.z + lz * lift);
      dummy.scale.set(sc * sx, sc * sy, sc);
      orientDummy(pose);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(glow ? (glowHex || "#000000") : cellColor(cell, second));
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function spokeLinePairs() {
    var pairs = [];
    var colors = [];
    var j, k, second;
    if (rowOnly || torusT > 0.92) return { pairs: pairs, colors: colors };
    for (second = 0; second < 2; second++) {
      if (second && !(showSecond && openT > 0.08)) continue;
      for (j = 0; j < 12; j++) {
        var overlayLine = overlaySpokeOn(j);
        if (overlayActive()) {
          if (!overlayLine) continue;
        } else if (!spokeOn[j]) continue;
        var hue = overlayLine ? HIGHLIGHT : SPOKE_COLOR[second ? T.oppositeSpoke(j) : j];
        for (k = 1; k < 12; k++) {
          var aCell = T.spokeCell(j, k);
          var bCell = T.spokeCell(j, k + 1);
          if (!aCell || !bCell || aCell.ring > grownRings || bCell.ring > grownRings) continue;
          var a = cellPose(aCell, !!second);
          var b = cellPose(bCell, !!second);
          pairs.push([a, b]);
          colors.push(hue, hue);
        }
      }
    }
    return { pairs: pairs, colors: colors };
  }

  function setSpokeLines() {
    var data = spokeLinePairs();
    writeLine(spokeLines, data.pairs, data.colors, 0.16);
    spokeLines.visible = data.pairs.length > 0 && torusT < 0.05 && openT < 0.08;
  }

  function writeLine(line, pairs, colors, lift) {
    var need = Math.max(1, pairs.length) * 6;
    if (!linePos[line.id] || linePos[line.id].length < need) {
      linePos[line.id] = new Float32Array(need);
      line.geometry.setAttribute("position", new THREE.BufferAttribute(linePos[line.id], 3));
      if (colors) {
        lineCol[line.id] = new Float32Array(need);
        line.geometry.setAttribute("color", new THREE.BufferAttribute(lineCol[line.id], 3));
      }
    }
    var arr = linePos[line.id];
    var col = lineCol[line.id];
    var i;
    var zLift = lift || 0;
    for (i = 0; i < pairs.length; i++) {
      arr[i * 6] = pairs[i][0].x;
      arr[i * 6 + 1] = pairs[i][0].y;
      arr[i * 6 + 2] = pairs[i][0].z + zLift;
      arr[i * 6 + 3] = pairs[i][1].x;
      arr[i * 6 + 4] = pairs[i][1].y;
      arr[i * 6 + 5] = pairs[i][1].z + zLift;
      if (colors && col) {
        color.set(colors[i * 2]);
        col[i * 6] = color.r;
        col[i * 6 + 1] = color.g;
        col[i * 6 + 2] = color.b;
        col[i * 6 + 3] = color.r;
        col[i * 6 + 4] = color.g;
        col[i * 6 + 5] = color.b;
      }
    }
    line.geometry.setDrawRange(0, pairs.length * 2);
    line.geometry.attributes.position.needsUpdate = true;
    if (colors && line.geometry.attributes.color) line.geometry.attributes.color.needsUpdate = true;
    line.visible = pairs.length > 0;
  }

  function setLinePositions(line, pairs) {
    writeLine(line, pairs, null, 0);
  }

  function fitDistance(half) {
    var vFov = camera.fov * Math.PI / 180;
    var hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    var distH = half / Math.tan(vFov / 2);
    var distW = half / Math.tan(hFov / 2);
    return Math.max(distH, distW) * 1.06;
  }

  function closeFrame() {
    return step === 3 || step === 5 || step === 6 || (step === 4 && step4Settled);
  }

  function desiredFrame() {
    if (step === 1 && grownRings < 12) {
      return { lookY: 0, half: 4.6 + grownRings * (38.2 - 4.6) / 12 };
    }
    if (closeFrame() && foldAngle < 0.001) return { lookY: -14.5, half: 19 };
    return { lookY: 0, half: 38.2 };
  }

  function tickFrame(now) {
    var want = desiredFrame();
    if (Math.abs(want.lookY - frameToLook) > 0.001 || Math.abs(want.half - frameToHalf) > 0.001) {
      frameFromLook = frameLookY;
      frameFromHalf = frameHalf;
      frameToLook = want.lookY;
      frameToHalf = want.half;
      frameT0 = now;
      frameDur = reduceMotion || (step === 1 && grownRings < 12) ? 0 : 800;
    }
    var u = frameDur <= 0 ? 1 : Math.min(1, (now - frameT0) / frameDur);
    var e = u * u * (3 - 2 * u);
    frameLookY = frameFromLook + (frameToLook - frameFromLook) * e;
    frameHalf = frameFromHalf + (frameToHalf - frameFromHalf) * e;
    if (u < 1) needsDraw = true;
  }

  function updateCamera() {
    camera.fov = 32;
    camera.up.set(0, 1, 0);
    camera.near = 0.1;
    camera.updateProjectionMatrix();
    var flatDist = fitDistance(frameHalf / zoom);
    if (insideLight) insideLight.intensity = 0;
    if (foldAngle > 0.001) {
      var foldDist = fitDistance(45 / zoom);
      var swing = Math.sin(Math.min(foldAngle, Math.PI));
      camera.fov = 32;
      camera.up.set(0, 1, 0);
      camera.updateProjectionMatrix();
      camera.position.set(
        -foldDist * (0.06 + 0.30 * swing),
        foldDist * (0.08 + 0.10 * swing),
        foldDist * (0.99 - 0.08 * swing)
      );
      camera.lookAt(-2.2 * swing, 0, 1.6 * swing);
      return;
    }
    var lookX = -panX * 0.02 / zoom;
    var lookY = frameLookY + panY * 0.02 / zoom;
    camera.position.set(lookX, lookY, flatDist);
    camera.lookAt(lookX, lookY, 0);
  }

  function makeAtlasTexture(canvas) {
    var texture = new THREE.CanvasTexture(canvas);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function paintAtlas(canvas, cols, rows, cell, labels, fontPx) {
    canvas.width = cols * cell;
    canvas.height = rows * cell;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 " + fontPx + "px Inter, sans-serif";
    var i;
    for (i = 0; i < labels.length; i++) {
      var col = i % cols;
      var row = Math.floor(i / cols);
      var text = labels[i];
      var size = fontPx;
      if (text.length > 2) size = Math.round(fontPx * 0.72);
      else if (text.length > 1) size = Math.round(fontPx * 0.86);
      ctx.font = "700 " + size + "px Inter, sans-serif";
      ctx.fillText(text, col * cell + cell / 2, row * cell + cell / 2 + 2);
    }
  }

  function buildLetterAtlas() {
    var cell = 128;
    var cols = 4;
    var rows = 3;
    if (!letterAtlas) letterAtlas = document.createElement("canvas");
    var labels = [];
    var i;
    for (i = 0; i < 12; i++) labels.push(T.noteName(i));
    paintAtlas(letterAtlas, cols, rows, cell, labels, 64);
    if (!letterTexture) letterTexture = makeAtlasTexture(letterAtlas);
    else letterTexture.needsUpdate = true;
  }

  function buildNumberAtlases() {
    var i;
    var clockLabels = [];
    for (i = 1; i <= 12; i++) clockLabels.push(String(i));
    if (!clockAtlas) clockAtlas = document.createElement("canvas");
    paintAtlas(clockAtlas, 4, 3, 128, clockLabels, 72);
    if (!clockTexture) clockTexture = makeAtlasTexture(clockAtlas);
    else clockTexture.needsUpdate = true;
    var primeLabels = [];
    for (i = 1; i <= 936; i++) primeLabels.push(String(i));
    if (!primeAtlas) primeAtlas = document.createElement("canvas");
    paintAtlas(primeAtlas, 32, 30, 64, primeLabels, 30);
    if (!primeTexture) primeTexture = makeAtlasTexture(primeAtlas);
    else primeTexture.needsUpdate = true;
  }

  function currentAtlas() {
    if (!numbersOn()) return { texture: letterTexture, cols: 4, rows: 3, scale: 1 };
    if (numberView && numberView.kind === "primes") return { texture: primeTexture, cols: 32, rows: 30, scale: 0.78 };
    return { texture: clockTexture, cols: 4, rows: 3, scale: 1 };
  }

  function labelGlyph(cell) {
    if (!cell) {
      if (numberView && numberView.kind === "powers") return 0;
      return 11;
    }
    if (!numbersOn()) return T.glyphIndex(cell.pitch);
    if (numberView && numberView.kind === "primes") return T.runningCount(cell) - 1;
    if (numberView && numberView.kind === "powers") return T.cellPower(cell) - 1;
    return T.cellClock(cell) - 1;
  }

  function writeGlyphs(mesh, count, centre) {
    if (!mesh) return;
    var attr = mesh.geometry.getAttribute("pitchIndex");
    var i;
    for (i = 0; i < count; i++) {
      attr.array[i] = centre ? labelGlyph(null) : labelGlyph(cells[i % cells.length]);
    }
    attr.needsUpdate = true;
  }

  function applyLabelAtlas() {
    var atlas = currentAtlas();
    atlasCols = atlas.cols;
    atlasRows = atlas.rows;
    letterScale = atlas.scale;
    [letterTop, letterBottom, letterSurf, letterCentre, letterCentreBot].forEach(function (mesh) {
      if (!mesh) return;
      mesh.material.map = atlas.texture;
      if (mesh.material.userData.shader) {
        mesh.material.userData.shader.uniforms.atlas.value = atlas.texture;
        mesh.material.userData.shader.uniforms.atlasCols.value = atlas.cols;
        mesh.material.userData.shader.uniforms.atlasRows.value = atlas.rows;
      }
    });
    writeGlyphs(letterTop, cells.length, false);
    writeGlyphs(letterBottom, cells.length, false);
    writeGlyphs(letterSurf, cells.length * 2, false);
    writeGlyphs(letterCentre, 1, true);
    writeGlyphs(letterCentreBot, 1, true);
  }

  function makeLetterMesh(count) {
    var geo = new THREE.PlaneGeometry(1.25, 1.25);
    var pitch = new Float32Array(count);
    var i;
    for (i = 0; i < count; i++) pitch[i] = count === 1 ? 11 : T.glyphIndex(cells[i % cells.length].pitch);
    geo.setAttribute("pitchIndex", new THREE.InstancedBufferAttribute(pitch, 1));
    var mat = new THREE.MeshBasicMaterial({
      map: letterTexture,
      side: THREE.DoubleSide,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: -8
    });
    mat.forceSinglePass = true;
    mat.toneMapped = false;
    mat.userData.atlasCols = { value: 4 };
    mat.userData.atlasRows = { value: 3 };
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.atlas = { value: letterTexture };
      shader.uniforms.atlasCols = mat.userData.atlasCols;
      shader.uniforms.atlasRows = mat.userData.atlasRows;
      mat.userData.shader = shader;
      shader.vertexShader = "attribute float pitchIndex;\nvarying float vPitch;\nvarying vec2 vLetterUv;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        [
          "#include <begin_vertex>",
          "vPitch = pitchIndex;",
          "vLetterUv = uv;",
          "#ifdef USE_INSTANCING",
          "vec3 letterN = normalize(mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));",
          "vec3 letterP = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;",
          "float letterFacing = dot(cameraPosition - letterP, normalize(mat3(modelMatrix) * letterN));",
          "transformed.z += letterFacing < 0.0 ? -0.06 : 0.06;",
          "#endif"
        ].join("\n")
      );
      shader.fragmentShader = "uniform sampler2D atlas;\nuniform float atlasCols;\nuniform float atlasRows;\nvarying float vPitch;\nvarying vec2 vLetterUv;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        [
          "float glyph = floor(vPitch + 0.5);",
          "float col = mod(glyph, atlasCols);",
          "float row = floor(glyph / atlasCols);",
          "vec2 local = vLetterUv;",
          "if (!gl_FrontFacing) local.x = 1.0 - local.x;",
          "vec2 atlasUv = vec2((col + local.x) / atlasCols, 1.0 - (row + 1.0 - local.y) / atlasRows);",
          "vec4 glyphSample = texture2D(atlas, atlasUv);",
          "diffuseColor.a *= glyphSample.a;"
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "note-letter-atlas-lift-3"; };
    var mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    mesh.raycast = function () {};
    return mesh;
  }

  function letterInk(cell, second) {
    return glowColor(cell, second) ? "#070709" : "#efe3cc";
  }

  function scaleLetterMatrix(src) {
    letterMatrix.copy(src);
    if (letterScale === 1) return letterMatrix;
    var e = letterMatrix.elements;
    e[0] *= letterScale;
    e[1] *= letterScale;
    e[2] *= letterScale;
    e[4] *= letterScale;
    e[5] *= letterScale;
    e[6] *= letterScale;
    return letterMatrix;
  }

  function placeFlatLetters(mesh, body, spokes, second) {
    var i;
    for (i = 0; i < cells.length; i++) {
      var cell = cells[i];
      if (cell.ring > grownRings) {
        mesh.setMatrixAt(i, hideLetter);
      } else if (glowColor(cell, second)) {
        spokes.getMatrixAt(i, letterMatrix);
        mesh.setMatrixAt(i, scaleLetterMatrix(letterMatrix));
      } else {
        body.getMatrixAt(i, letterMatrix);
        mesh.setMatrixAt(i, scaleLetterMatrix(letterMatrix));
      }
      mesh.setColorAt(i, color.set(letterInk(cell, second)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = true;
  }

  function placeCentreLetter(mesh, second) {
    if (!mesh) return;
    var show = numbersOn() && centreMesh && centreMesh.visible && !(numberView && numberView.kind === "primes");
    if (!show) {
      mesh.visible = false;
      return;
    }
    dummy.position.set(0, 0, second ? -0.12 : 0.12);
    dummy.quaternion.identity();
    dummy.scale.set(letterScale, letterScale, letterScale);
    dummy.updateMatrix();
    mesh.setMatrixAt(0, dummy.matrix);
    mesh.setColorAt(0, color.set("#efe3cc"));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = true;
  }

  function fadeStage(to, ms, done) {
    if (!fadeEl || reduceMotion || ms <= 0) {
      if (fadeEl) fadeEl.style.opacity = String(to);
      if (done) done();
      return;
    }
    var token = animToken;
    var from = Number(fadeEl.style.opacity || 0);
    var t0 = performance.now();
    function frame(now) {
      if (token !== animToken) return;
      var t = Math.min(1, (now - t0) / ms);
      fadeEl.style.opacity = String(from + (to - from) * t);
      if (t < 1) requestAnimationFrame(frame);
      else if (done) done();
    }
    requestAnimationFrame(frame);
  }

  function surfaceActive() {
    return step >= 8;
  }

  function setSurfaceLights(on) {
    if (!ambientLight) return;
    if (on) {
      ambientLight.color.set(0xffffff);
      ambientLight.intensity = 1.1;
      keyLight.intensity = 1.6;
      keyLight.position.set(-10, -20, 40);
      fillLight.intensity = 0;
      underLight.intensity = 0;
    } else {
      ambientLight.color.set(0xfff6ea);
      ambientLight.intensity = 0.86;
      keyLight.intensity = 1.05;
      keyLight.position.set(6, 10, 14);
      fillLight.intensity = 0.28;
      underLight.intensity = 0.55;
    }
  }

  function viewSurface(el, yaw, dist, look, fov) {
    var e = el * Math.PI / 180;
    var w = yaw * Math.PI / 180;
    var scale = camera.aspect < 1 ? 1 / camera.aspect : 1;
    camera.fov = fov;
    camera.near = 20;
    camera.position.set(
      Math.sin(w) * Math.cos(e) * dist * scale,
      -Math.cos(w) * Math.cos(e) * dist * scale,
      Math.sin(e) * dist * scale
    );
    camera.position.x += look[0];
    camera.position.y += look[1];
    camera.position.z += look[2];
    camera.up.set(-Math.sin(w) * Math.sin(e), Math.cos(w) * Math.sin(e), Math.cos(e));
    camera.lookAt(look[0], look[1], look[2]);
    camera.updateProjectionMatrix();
  }

  function surfacePoint(cell, second) {
    var x = second ? -cell._x : cell._x;
    var p = surfaceFrame(x, cell._y, second, surf, 0).p;
    return { x: p[0], y: p[1], z: p[2] };
  }

  function placeSurface() {
    var i = 0;
    var hideZero = new THREE.Matrix4().makeScale(0, 0, 0);
    var side = THREE.DoubleSide;
    surfUnder.material.side = side;
    surfBody.material.side = side;
    surfLit.material.side = side;
    if (letterSurf.material.side !== side) {
      letterSurf.material.side = side;
      letterSurf.material.needsUpdate = true;
    }
    [false, true].forEach(function (second) {
      cells.forEach(function (cell) {
        var x = second ? -cell._x : cell._x;
        var show = !second || surf.second;
        var hide = !show || (second && cell.ring === 12 && surf.close > 0.97);
        var f = surfaceFrame(x, cell._y, second, surf, 0);
        if (hide) {
          surfUnder.setMatrixAt(i, hideZero);
          surfBody.setMatrixAt(i, hideZero);
          surfLit.setMatrixAt(i, hideZero);
          letterSurf.setMatrixAt(i, hideZero);
        } else {
          surfBasis.makeBasis(
            new THREE.Vector3(f.X[0], f.X[1], f.X[2]),
            new THREE.Vector3(f.Y[0], f.Y[1], f.Y[2]),
            new THREE.Vector3(f.n[0], f.n[1], f.n[2])
          ).setPosition(f.p[0], f.p[1], f.p[2]);
          surfUnder.setMatrixAt(i, surfBasis);
          letterSurf.setMatrixAt(i, scaleLetterMatrix(surfBasis));
          var lit = overlayActive() ? overlayLit(cell) : (cell.spoke >= 0 && spokeOn[cell.spoke]);
          surfBody.setMatrixAt(i, lit ? hideZero : surfBasis);
          if (lit && overlayLit(cell)) {
            dummy.matrix.copy(surfBasis);
            dummy.matrix.scale(new THREE.Vector3(1.08, 1.08, 1.08));
            surfLit.setMatrixAt(i, dummy.matrix);
          } else {
            surfLit.setMatrixAt(i, lit ? surfBasis : hideZero);
          }
        }
        letterSurf.setColorAt(i, color.set(letterInk(cell, second)));
        var tint = x < -0.05 ? "#6b4a26" : x > 0.05 ? "#34465f" : "#5a5348";
        surfBody.setColorAt(i, color.set(tint));
        if (overlayLit(cell)) surfLit.setColorAt(i, color.set(HIGHLIGHT));
        else if (cell.spoke >= 0) surfLit.setColorAt(i, color.set(SPOKE_COLOR[cell.spoke]));
        i += 1;
      });
    });
    [surfUnder, surfBody, surfLit, letterSurf].forEach(function (mesh) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.visible = true;
    });
  }

  function hideFlatMeshes() {
    topLit.visible = false;
    bottomLit.visible = false;
    topFlat.visible = false;
    bottomFlat.visible = false;
    spokeMesh.visible = false;
    bottomSpokeMesh.visible = false;
    centreMesh.visible = false;
    topShell.visible = false;
    bottomShell.visible = false;
    spokeLines.visible = false;
    mirrorLine.visible = false;
    if (letterTop) letterTop.visible = false;
    if (letterBottom) letterBottom.visible = false;
    if (letterCentre) letterCentre.visible = false;
    if (letterCentreBot) letterCentreBot.visible = false;
  }

  function drawSurfaceThreads() {
    var pairs = [];
    if (showCentreThreads && threadReveal > 0) {
      var j, k;
      for (j = 0; j < 12; j++) {
        if (overlayActive() && !overlaySpokeOn(j) && !overlaySpokeOn(T.oppositeSpoke(j))) continue;
        if (j !== 7 && threadReveal < 0.34) continue;
        if (j !== 7 && threadReveal < 0.34 + ((j + 1) / 12) * 0.66) continue;
        for (k = 2; k <= 12; k += 4) {
          var top = T.spokeCell(j, k);
          if (top) pairs.push([surfacePoint(top, false), surfacePoint(top, true)]);
        }
      }
    }
    setLinePositions(centreThreadLines, pairs);
    setLinePositions(threadLines, []);
  }

  function surfaceStamp() {
    return [
      surf.part, surf.sink, surf.close, surf.horn, surf.second ? 1 : 0, surf.inside ? 1 : 0,
      insideT.toFixed(3),
      selected ? selected.q + "," + selected.r : "",
      chordPitchesOn ? chordPitchesOn.join(",") : "",
      spokeOn.join(""),
      labelMode,
      numberView ? numberView.kind + ":" + (numberView.n || "") : "",
      rowOnly ? 1 : 0,
      activeRow ? activeRow.root + ":" + activeRow.quality : "",
      featuredRow ? featuredRow.root + ":" + featuredRow.quality : "",
      softRows.map(function (row) { return row.root + ":" + row.quality; }).join(",")
    ].join("|");
  }

  function drawSurface() {
    setSurfaceLights(true);
    var stamp = surfaceStamp();
    if (stamp !== surfStamp) {
      placeSurface();
      surfStamp = stamp;
    }
    hideFlatMeshes();
    drawSurfaceThreads();
    if (surf.inside) {
      camera.fov = 86;
      camera.near = 0.1;
      camera.up.set(0, 0, 1);
      camera.position.set(0, surfaceLerp(-27, -22, insideT), 0);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    } else if (surf.close >= 1) {
      viewSurface(surfEl + dragEl, surfYaw + dragYaw, surfDist, surfLook, surfFov);
    } else if (step === 8) {
      var tilt = surfaceSmooth(surfT / 0.4);
      viewSurface(surfaceLerp(90, 27, tilt), 0, surfaceLerp(132, 142, tilt), [0, 0, 0], 34);
    } else {
      var bend = surfaceSmooth(surf.close);
      viewSurface(surfaceLerp(27, 38, bend), surfaceLerp(0, 24, bend), surfaceLerp(142, 112, bend), [0, 0, 0], 34);
    }
    renderer.render(scene, camera);
    canvas.dataset.step = String(step);
    canvas.dataset.open = surf.sink.toFixed(2);
    canvas.dataset.torus = surf.close.toFixed(2);
    canvas.dataset.inside = insideT.toFixed(2);
    canvas.dataset.cam = [camera.position.x, camera.position.y, camera.position.z].map(function (n) { return n.toFixed(1); }).join(",");
    needsDraw = false;
  }

  function draw() {
    if (!webglOk) return;
    fitCanvas(false);
    if (surfaceActive()) {
      drawSurface();
      return;
    }
    setSurfaceLights(false);
    if (surfUnder) {
      surfUnder.visible = false;
      surfBody.visible = false;
      surfLit.visible = false;
      if (letterSurf) letterSurf.visible = false;
    }
    rebuildPoses();
    updateCamera();
    var useFlat = insideT > 0.35;
    topLit.visible = !useFlat;
    topFlat.visible = useFlat;
    topMesh = useFlat ? topFlat : topLit;
    bottomLit.visible = false;
    bottomFlat.visible = false;
    placeMesh(topMesh, false, false);
    placeMesh(spokeMesh, true, false);
    placeFlatLetters(letterTop, topMesh, spokeMesh, false);
    placeCentreLetter(letterCentre, false);
    var showBottom = showSecond && (openT > 0.04 || viewTilt > 0.28 || torusT > 0.001);
    bottomMesh = useFlat ? bottomFlat : bottomLit;
    bottomMesh.visible = showBottom;
    bottomSpokeMesh.visible = showBottom;
    if (showBottom) {
      placeMesh(bottomMesh, false, true);
      placeMesh(bottomSpokeMesh, true, true);
      placeFlatLetters(letterBottom, bottomMesh, bottomSpokeMesh, true);
      placeCentreLetter(letterCentreBot, true);
    } else {
      if (letterBottom) letterBottom.visible = false;
      if (letterCentreBot) letterCentreBot.visible = false;
    }
    centreMesh.visible = torusT < 0.15 && openT < 0.2;
    centreMesh.position.set(0, 0, 0.05);
    var solid = torusT > 0.78 && insideT < 0.15;
    var side = insideT > 0.15 ? THREE.DoubleSide : (solid ? THREE.FrontSide : THREE.DoubleSide);
    topLit.material.side = side;
    bottomLit.material.side = side;
    topFlat.material.side = side;
    bottomFlat.material.side = side;
    topMesh.material.side = side;
    bottomMesh.material.side = side;
    spokeMesh.material.side = side;
    bottomSpokeMesh.material.side = side;
    var spokesOnTop = foldAngle > 0.03;
    spokeMesh.material.depthTest = !spokesOnTop;
    bottomSpokeMesh.material.depthTest = !spokesOnTop;
    spokeMesh.renderOrder = spokesOnTop ? 4 : 1;
    bottomSpokeMesh.renderOrder = spokesOnTop ? 4 : 1;
    var seeThrough = false;
    topLit.material.transparent = seeThrough;
    topLit.material.opacity = 1;
    topLit.material.depthWrite = true;
    topShell.material.transparent = seeThrough;
    topShell.material.opacity = 1;
    topShell.material.depthWrite = true;
    spokeMesh.material.transparent = false;
    spokeMesh.material.opacity = 1;
    var showShell = (foldAngle > 0.02 || openT > 0.04 || (torusT > 0.02 && torusT < 0.9)) && insideT < 0.12;
    topShell.visible = showShell;
    bottomShell.visible = showShell && bottomMesh.visible;
    if (showShell) {
      updateShell(topShell, false);
      if (bottomShell.visible) updateShell(bottomShell, true);
    }
    if (scene) {
      scene.traverse(function (obj) {
        if (obj.isAmbientLight) obj.intensity = insideT > 0.2 ? 1.9 : 0.86;
      });
    }
    setSpokeLines();
    var pairs = [];
    if (showThreads && (!overlayActive() || (overlaySpokeOn(7) && overlaySpokeOn(5)))) {
      T.threadPairs().forEach(function (pair) {
        var a = cellPose(pair.fifths, false);
        var b = cellPose(pair.fourths, false);
        a.z += 0.45;
        b.z += 0.45;
        pairs.push([a, b]);
      });
    }
    setLinePositions(threadLines, pairs);
    var centrePairs = [];
    if (showCentreThreads) {
      var j, k;
      for (j = 0; j < 12; j++) {
        if (overlayActive() && !overlaySpokeOn(j) && !overlaySpokeOn(T.oppositeSpoke(j))) continue;
        for (k = 2; k <= 12; k += 4) {
          var top = T.spokeCell(j, k);
          var bottomRing = k === 12 ? 12 : 12 - k;
          var bottom = T.spokeCell(T.oppositeSpoke(j), bottomRing);
          if (top && bottom) centrePairs.push([cellPose(top, false), cellPose(bottom, true)]);
        }
      }
    }
    setLinePositions(centreThreadLines, centrePairs);
    if (showMirror && torusT < 0.2) {
      mirrorLine.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
        0, 22, 0.2, 0, -22, 0.2
      ]), 3));
      mirrorLine.visible = true;
    } else mirrorLine.visible = false;
    renderer.render(scene, camera);
    var label = selected ? cellCaption(selected) : (numbersOn() ? "12" : "D");
    canvas.setAttribute("aria-label", (numbersOn() ? "Number star. Selected " : "Note star. Selected ") + label + ". Use arrow keys to move, Enter to hear, plus and minus to zoom.");
    canvas.dataset.fold = foldAngle.toFixed(2);
    canvas.dataset.open = openT.toFixed(2);
    canvas.dataset.torus = torusT.toFixed(2);
    canvas.dataset.inside = insideT.toFixed(2);
    canvas.dataset.step = String(step);
    canvas.dataset.cam = [camera.position.x, camera.position.y, camera.position.z].map(function (n) { return n.toFixed(1); }).join(",");
    var mid = poseTop[0] || {};
    var rim = poseTop[cells.length - 1] || {};
    canvas.dataset.z = [mid.z, rim.z, (poseBot[0] || {}).z].map(function (n) { return Number(n || 0).toFixed(1); }).join(",");
    needsDraw = false;
  }

  function requestDraw() {
    needsDraw = true;
  }

  function loop() {
    tickFrame(performance.now());
    if (needsDraw) draw();
    requestAnimationFrame(loop);
  }

  function hitCell(clientX, clientY) {
    if (!webglOk) return null;
    var rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    var hits = raycaster.intersectObject(topMesh, false);
    if (!hits.length) return null;
    var cell = cells[hits[0].instanceId];
    if (!cell || cell.ring > grownRings) return null;
    return cell;
  }

  function selectCell(cell, play) {
    if (!cell) return;
    selected = cell;
    requestDraw();
    setStatus("Selected " + cellCaption(cell) + ".");
    if (play) playPitch(cell.pitch);
  }

  function setZoom(next) {
    zoom = Math.max(1, Math.min(7, next));
    if (zoom === 1) {
      panX = 0;
      panY = 0;
    }
    stage.classList.toggle("is-zoomed", zoom > 1.02 && torusT < 0.5);
    requestDraw();
    setStatus(zoom > 1.02 ? "Zoomed in. Drag to move around the star." : (closeFrame() ? "Showing the framed spokes." : "Showing the whole star."));
  }

  function lightChord(root, quality, play) {
    rowOnly = false;
    softRows = [];
    activeRow = null;
    var pitches = T.chordPitches(root, quality);
    chordPitchesOn = pitches;
    var rows = T.findChordRows(root, quality);
    featuredRow = rows.length ? rows[0] : null;
    if (featuredRow) selected = featuredRow.fifth;
    requestDraw();
    if (play) playChord(pitches);
    setStatus("Playing " + T.chordName(root, quality) + ". Every " + pitches.map(T.noteName).join(", ") + " cell is lit" + (featuredRow ? ", and one row is brighter." : "."));
  }

  function clearHighlights() {
    chordPitchesOn = null;
    featuredRow = null;
    softRows = [];
    activeRow = null;
    rowOnly = false;
    showThreads = false;
    showCentreThreads = false;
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
    setStatus(cellCaption(selected) + (numbersOn() ? " is the mirror across the 12 / 6 line." : " is the mirror of the note across the D / A-flat line."));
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
    setStatus("Spoke step: " + cellCaption(cell) + " along " + (numbersOn() ? ("line " + (walkSpoke === 0 ? 12 : walkSpoke)) : ("the " + T.SPOKES[walkSpoke].name.toLowerCase())) + ".");
  }

  function animateValue(from, to, duration, setter, done, linear) {
    var token = animToken;
    if (reduceMotion || duration <= 0) {
      setter(to);
      requestDraw();
      if (done) done();
      return;
    }
    var t0 = performance.now();
    function frame(now) {
      if (token !== animToken) return;
      var t = Math.min(1, (now - t0) / duration);
      var eased = linear ? t : smooth(t);
      setter(from + (to - from) * eased);
      requestDraw();
      if (t < 1) requestAnimationFrame(frame);
      else {
        setter(to);
        requestDraw();
        if (done) done();
      }
    }
    requestAnimationFrame(frame);
  }

  function allSpokes(on) {
    var i;
    for (i = 0; i < 12; i++) spokeOn[i] = on;
  }

  function revealPairs() {
    spokeOn = [false, false, false, false, false, true, false, true, false, false, false, false];
    if (reduceMotion) {
      allSpokes(true);
      requestDraw();
      return;
    }
    var idx = 0;
    function nextPair() {
      if (step !== 7) return;
      if (idx >= PAIR_ORDER.length) {
        allSpokes(true);
        requestDraw();
        return;
      }
      var pair = PAIR_ORDER[idx];
      spokeOn[pair[0]] = true;
      spokeOn[pair[1]] = true;
      idx += 1;
      requestDraw();
      later(nextPair, 700);
    }
    nextPair();
  }

  function playSpoke(j) {
    var k;
    for (k = 1; k <= 12; k++) playPitch(T.spokeCell(j, k).pitch, (k - 1) * 0.18, 0.3, 0.8);
  }

  function playChordRun() {
    rowOnly = true;
    chordPitchesOn = null;
    featuredRow = null;
    softRows = [];
    var majors = T.majorRows();
    var minors = T.minorRows();
    var gap = reduceMotion ? 0 : 820;
    majors.forEach(function (row, idx) {
      chordTimers.push(setTimeout(function () {
        if (step !== 5) return;
        if (activeRow) softRows.push(activeRow);
        activeRow = row;
        selected = row.fifth;
        requestDraw();
        playChord(row.pitches);
        setStatus(numbersOn()
          ? (overlayActive()
            ? "A chord row is marked on ring " + row.ring + " of line 7. " + tileSentence()
            : "A chord row lights on ring " + row.ring + " of line 7.")
          : T.chordName(row.rootPitch, "major") + " is the row on ring " + row.ring + " of the fifths.");
      }, idx * gap));
    });
    chordTimers.push(setTimeout(function () {
      if (step !== 5) return;
      setStatus(numbersOn() ? "The rows on line 7 mirror into rows along line 5." : "The major rows mirror into minor rows along the fourths.");
      minors.forEach(function (row, idx) {
        chordTimers.push(setTimeout(function () {
          if (step !== 5) return;
          if (activeRow) softRows.push(activeRow);
          activeRow = row;
          requestDraw();
          playChord(row.pitches);
          setStatus(numbersOn()
            ? (overlayActive()
              ? "A mirrored chord row is marked on line 5. " + tileSentence()
              : "A mirrored chord row lights on line 5.")
            : T.chordName(row.rootPitch, "minor") + " is the mirrored row on the fourths.");
        }, idx * gap));
      });
    }, majors.length * gap + (reduceMotion ? 0 : 400)));
  }

  function runFold() {
    spokeOn = [false, false, false, false, false, false, false, true, false, false, false, false];
    foldAngle = 0;
    requestDraw();
    setStatus(numbersOn() ? "The line 7 half turns over the mirror." : "The fifths half turns over the mirror.");
    animateValue(0, Math.PI, reduceMotion ? 0 : 2600, function (v) { foldAngle = v; }, function () {
      if (step !== 4) return;
      setStatus(numbersOn() ? "Line 7 now lies on the other side of the mirror." : "The fifths now lie on the other side of the mirror.");
      later(function () {
        if (step !== 4) return;
        setStatus("The star opens flat again.");
        animateValue(Math.PI, 0, reduceMotion ? 0 : 1800, function (v) { foldAngle = v; }, function () {
          if (step !== 4) return;
          spokeOn[5] = true;
          step4Settled = true;
          if (hintEl) hintEl.textContent = stepHint();
          requestDraw();
          setStatus(numbersOn()
            ? "Line 5 is the mirror of line 7: the two always add up to 12 or 24."
            : "The fourths spoke is the reflection of the fifths, lit in blue beside the honey fifths.");
        }, true);
      }, reduceMotion ? 0 : 600);
    }, true);
  }

  function runOpen() {
    showSecond = true;
    allSpokes(true);
    showMirror = false;
    surf = { part: 0, sink: 0, close: 0, horn: 0, second: false, inside: false };
    surfT = 0;
    dragEl = 0;
    dragYaw = 0;
    setStatus("The view tilts, and the two stars part.");
    animateValue(0, 1, reduceMotion ? 0 : 4500, function (v) {
      surfT = v;
      var tilt = surfaceSmooth(v / 0.4);
      surf.part = tilt;
      surf.sink = surfaceSmooth((v - 0.3) / 0.5);
      surf.second = tilt > 0.02;
      if (v < 0.4) setStatus("The view tilts, and the two stars part.");
      else setStatus("The centre sinks into a funnel, and the second star shows underneath.");
    }, function () {
      if (step !== 8) return;
      surfT = 1;
      surf.part = 1;
      surf.sink = 1;
      surf.second = true;
      setStatus("The centre has sunk into a funnel, and the second star is underneath.");
      requestDraw();
    }, true);
  }

  function runTorus() {
    showSecond = true;
    showMirror = false;
    surf = { part: 1, sink: 1, close: 0, horn: 0, second: true, inside: false };
    surfT = 0;
    threadReveal = 0;
    showCentreThreads = true;
    dragEl = 0;
    dragYaw = 0;
    setStatus(numbersOn() ? "Honey threads join matching " + (overlayActive() ? tileShowsPlural() : "clock numbers") + " on the two stars." : "Honey fifths threads join the same notes on the two stars.");
    requestDraw();
    animateValue(0, 1, reduceMotion ? 0 : 2500, function (v) {
      threadReveal = v;
      if (v < 0.34) setStatus(numbersOn() ? "Honey threads join matching " + (overlayActive() ? tileShowsPlural() : "clock numbers") + " on the two stars." : "Honey fifths threads join the same notes on the two stars.");
      else setStatus(numbersOn() ? "The other threads join matching " + (overlayActive() ? tileShowsPlural() : "clock numbers") + " on the two stars." : "The other threads join the same notes on the two stars.");
    }, function () {
      if (step !== 9) return;
      showCentreThreads = false;
      threadReveal = 0;
      setStatus("The two stars bend and join, at the rim and through the centre.");
      requestDraw();
      animateValue(0, 1, reduceMotion ? 0 : 5000, function (v) {
        surf.close = v;
        if (v < 0.45) setStatus("The rims of both stars curl toward each other.");
        else if (v < 0.85) setStatus("The centres draw together and the surfaces join at the rim and through the centre.");
        else setStatus("The joined surfaces are settling into a torus.");
      }, function () {
        if (step !== 9) return;
        surf.close = 1;
        surfEl = 38;
        surfYaw = 24;
        surfDist = 112;
        setStatus("The pair is a torus. Each spoke is one circle around the tube.");
        if (hintEl) hintEl.textContent = stepHint();
        requestDraw();
      }, true);
    }, true);
  }

  function runInside() {
    stayInside = false;
    if (stayBtn) stayBtn.hidden = false;
    surf = { part: 1, sink: 1, close: 1, horn: 0, second: true, inside: false };
    insideT = 0;
    surfEl = 38;
    surfYaw = 24;
    surfDist = 112;
    setStatus("The view fades, then the camera moves inside the tube.");
    if (hintEl) hintEl.textContent = "Stay inside keeps this view. Otherwise the camera comes back out.";
    requestDraw();
    fadeStage(1, reduceMotion ? 0 : 250, function () {
      if (step !== 10) return;
      surf.horn = 1;
      surf.inside = true;
      insideT = 0;
      requestDraw();
      fadeStage(0, reduceMotion ? 0 : 250, function () {
        if (step !== 10) return;
        setStatus(numbersOn()
          ? "Inside the tube. The spoke circles curve around the view, mirrored around 12."
          : "Inside the tube. The spoke circles curve around the view, mirrored around D.");
        animateValue(0, 1, reduceMotion ? 0 : 6000, function (v) { insideT = v; }, function () {
          if (step !== 10) return;
          insideT = 1;
          if (stayInside) return;
          later(function () {
            if (step !== 10 || stayInside) return;
            leaveInside();
          }, reduceMotion ? 0 : 2000);
        }, true);
      });
    });
  }

  function leaveInside() {
    if (stayBtn) stayBtn.hidden = true;
    fadeStage(1, reduceMotion ? 0 : 250, function () {
      if (step !== 10) return;
      surf.horn = 0;
      surf.inside = false;
      insideT = 0;
      surfEl = 38;
      surfYaw = 24;
      surfDist = 112;
      requestDraw();
      fadeStage(0, reduceMotion ? 0 : 250, function () {
        if (step !== 10) return;
        setStatus("Back outside the torus. Drag to turn it by hand.");
        if (hintEl) hintEl.textContent = stepHint();
      });
    });
  }

  function applyStep(next) {
    clearStepTimers();
    step = Math.max(0, Math.min(10, next));
    surfStamp = "";
    clearHighlights();
    grownRings = 12;
    showMirror = step >= 2 && step < 8;
    tintHalves = step >= 2 && step < 8;
    step4Settled = false;
    foldAngle = 0;
    viewTilt = 0;
    insideT = 0;
    if (fadeEl) fadeEl.style.opacity = "0";
    stayInside = false;
    if (stayBtn) stayBtn.hidden = true;
    showSecond = step >= 8;
    openT = step >= 9 ? 1 : 0;
    torusT = step >= 10 ? 1 : 0;
    dragEl = 0;
    dragYaw = 0;
    threadReveal = 0;
    surfT = step >= 9 ? 1 : 0;
    if (step >= 10) surf = { part: 1, sink: 1, close: 1, horn: 0, second: true, inside: false };
    else if (step === 9) surf = { part: 1, sink: 1, close: 0, horn: 0, second: true, inside: false };
    else if (step === 8) surf = { part: 0, sink: 0, close: 0, horn: 0, second: false, inside: false };
    else surf = { part: 0, sink: 0, close: 0, horn: 0, second: false, inside: false };
    if (step >= 9) {
      surfEl = step >= 10 ? 38 : 27;
      surfYaw = step >= 10 ? 24 : 0;
      surfDist = step >= 10 ? 112 : 142;
    }
    rotX = step >= 9 ? 0.95 : 0.55;
    rotY = 0.7;
    allSpokes(step === 0 || step === 1 || step === 2 || step >= 7);
    if (step === 3) spokeOn = [false, false, false, false, false, false, false, true, false, false, false, false];
    if (step === 4 || step === 6) spokeOn = [false, false, false, false, false, step !== 4, false, true, false, false, false, false];
    if (step === 5) {
      spokeOn = [false, false, false, false, false, false, false, false, false, false, false, false];
      rowOnly = true;
    }
    if (step === 6) showThreads = true;
    stage.classList.toggle("is-folded", step >= 9);
    if (foldBtn) {
      foldBtn.setAttribute("aria-pressed", step >= 9 ? "true" : "false");
      foldBtn.textContent = step >= 9 ? "Unfold star" : "Fold into a donut";
    }
    if (hintEl) hintEl.textContent = stepHint();
    setStatus(stepStatus());
    requestDraw();
    if (step === 3) playSpoke(7);
    if (step === 4) runFold();
    if (step === 5) playChordRun();
    if (step === 7) revealPairs();
    if (step === 8) runOpen();
    if (step === 9) runTorus();
    if (step === 10) runInside();
  }

  function stopPlay() {
    playing = false;
    if (playTimer) clearTimeout(playTimer);
    playTimer = 0;
    if (playBtn) playBtn.setAttribute("aria-pressed", "false");
  }

  function stepWait() {
    if (reduceMotion) return 1800;
    if (step === 1) return 5200;
    if (step === 3) return 5200;
    if (step === 4) return 5600;
    if (step === 5) return 24600;
    if (step === 7) return 7000;
    if (step === 8) return 5000;
    if (step === 9) return 8200;
    if (step === 10) return 9800;
    return 4800;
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

  function growStar() {
    grownRings = 0;
    allSpokes(true);
    requestDraw();
    var k = 0;
    function grow() {
      if (step !== 1) return;
      k += 1;
      grownRings = k;
      requestDraw();
      if (k < 12) later(grow, reduceMotion ? 0 : 140);
    }
    if (reduceMotion) {
      grownRings = 12;
      requestDraw();
    } else grow();
  }

  function goStep(next, fromPlay) {
    applyStep(next);
    if (next === 1) growStar();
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
    var html = "<p>The 3D view is not available, so the flat star is drawn here. The centre stands for D.</p>";
    html += "<canvas id=\"nc-flat-fallback\" width=\"640\" height=\"640\" aria-label=\"Flat star of musical notes\"></canvas><ol>";
    for (var j = 0; j < 12; j++) {
      var names = [];
      for (var k = 1; k <= 12; k++) names.push(T.noteName(T.spokeCell(j, k).pitch));
      html += "<li>" + T.SPOKES[j].name + ": " + names.join(" ") + "</li>";
    }
    html += "</ol>";
    fallback.innerHTML = html;
    var flat = document.getElementById("nc-flat-fallback");
    if (!flat) return;
    var ctx = flat.getContext("2d");
    if (!ctx) return;
    var size = 14;
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, 640, 640);
    ctx.save();
    ctx.translate(320, 320);
    cells.forEach(function (cell) {
      var cx = cell._x * size;
      var cy = -cell._y * size;
      ctx.beginPath();
      for (var i = 0; i < 6; i++) {
        var a = Math.PI / 180 * (60 * i);
        var x = cx + Math.cos(a) * size * 0.86;
        var y = cy + Math.sin(a) * size * 0.86;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = cell.spoke >= 0 ? SPOKE_COLOR[cell.spoke] : "#7a5630";
      ctx.fill();
    });
    ctx.restore();
  }

  function pointerList() {
    return Object.keys(pointers).map(function (id) { return pointers[id]; });
  }

  function moveSelection(dq, dr) {
    if (!selected) return;
    var next = T.cellAt(selected.q + dq, selected.r + dr);
    if (next) selectCell(next, true);
  }

  webglOk = initGL();
  if (!webglOk) {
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
  applyLabelAtlas();
  syncLegend();
  syncNumberButtons();

  if (webglOk) {
    fitCanvas(true);
    applyStep(0);
    loop();
  }

  if (webglOk) {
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
      } else if (step >= 9 && surf.close > 0.98 && !surf.inside) dragMode = "turn";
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
        dragYaw += (event.clientX - prev.x) * 0.35;
        dragEl -= (event.clientY - prev.y) * 0.25;
        dragEl = Math.max(-24, Math.min(40, dragEl));
        requestDraw();
        event.preventDefault();
        return;
      }
      if (dragMode === "pan" && moved) {
        panX += event.clientX - prev.x;
        panY += event.clientY - prev.y;
        requestDraw();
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
          setZoom(2.4);
          setStatus("Zoomed in. Tap a cell to hear it.");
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
  if (playBtn) {
    playBtn.addEventListener("click", function () {
      unlockAudio();
      playing = true;
      this.setAttribute("aria-pressed", "true");
      if (step === 0) goStep(1, true);
      else if (step >= 10) goStep(1, true);
      scheduleNext();
    });
  }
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
  if (stayBtn) {
    stayBtn.addEventListener("click", function () {
      stayInside = true;
      stayBtn.hidden = true;
      setStatus("Staying inside. The spoke circles curve around the view.");
    });
  }
  foldBtn.addEventListener("click", function () {
    unlockAudio();
    stopPlay();
    if (step >= 9) applyStep(0);
    else applyStep(9);
  });
  if (notesBtn) notesBtn.addEventListener("click", function () { setLabelMode("notes"); });
  if (numbersBtn) numbersBtn.addEventListener("click", function () { setLabelMode("numbers"); });
  document.querySelectorAll("[data-table]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setNumberView({ kind: "table", n: Number(btn.getAttribute("data-table")) });
    });
  });
  var crossBtn = document.getElementById("nc-cross");
  var primesBtn = document.getElementById("nc-primes");
  var powersBtn = document.getElementById("nc-powers");
  if (crossBtn) crossBtn.addEventListener("click", function () { setNumberView({ kind: "cross" }); });
  if (primesBtn) primesBtn.addEventListener("click", function () { setNumberView({ kind: "primes" }); });
  if (powersBtn) powersBtn.addEventListener("click", function () { setNumberView({ kind: "powers" }); });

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
      requestDraw();
      setStatus((spokeOn[j] ? "Showing " : "Hiding ") + (numbersOn() ? ("line " + (j === 0 ? 12 : j)) : T.SPOKES[j].name.toLowerCase()) + ".");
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
    if (webglOk) {
      fitCanvas(true);
      requestDraw();
    }
  });
})();
