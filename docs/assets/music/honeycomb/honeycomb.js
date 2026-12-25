import * as THREE from "./vendor/three.module.min.js";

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
    "The centre sinks into a funnel, and a second star shows underneath with its spokes reversed.",
    "Threads join the same notes on the two stars. Then both surfaces bend into a torus.",
    "Inside the torus, the spoke circles curve around the view, mirrored around D."
  ];

  var PAIR_ORDER = [[1, 11], [2, 10], [3, 9], [4, 8], [6, 0]];

  var TORUS_R = 11.2;
  var TORUS_TUBE = 3.85;
  var STAR_RIM = 36.2;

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
  var tubeMesh = null;
  var threadLines = null;
  var centreThreadLines = null;
  var insideLight = null;
  var mirrorLine = null;
  var topShell = null;
  var bottomShell = null;
  var shellIndex = null;
  var labelCanvas = null;
  var labelCtx = null;
  var raycaster = new THREE.Raycaster();
  var pointerNdc = new THREE.Vector2();
  var dummy = new THREE.Object3D();
  var color = new THREE.Color();
  var webglOk = false;

  function hexGeometry() {
    var shape = new THREE.Shape();
    var i;
    for (i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i);
      var x = Math.cos(a) * 0.9;
      var y = Math.sin(a) * 0.9;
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
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch (err) {
      renderer = null;
    }
    if (!renderer || !renderer.getContext()) return false;
    renderer.setClearColor(0x070709, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 800);
    scene.add(new THREE.AmbientLight(0xfff6ea, 0.86));
    var key = new THREE.DirectionalLight(0xffffff, 1.05);
    key.position.set(6, 10, 14);
    scene.add(key);
    var fill = new THREE.DirectionalLight(0x9ec4ff, 0.28);
    fill.position.set(-8, -4, 6);
    scene.add(fill);
    var under = new THREE.DirectionalLight(0xffe2b0, 0.55);
    under.position.set(2, -6, -10);
    scene.add(under);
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
    tubeMesh = new THREE.Mesh(
      new THREE.TorusGeometry(TORUS_R, TORUS_TUBE * 0.955, 48, 128),
      new THREE.MeshLambertMaterial({ color: 0x8d5a2c, side: THREE.FrontSide })
    );
    tubeMesh.material.polygonOffset = true;
    tubeMesh.material.polygonOffsetFactor = 1;
    tubeMesh.material.polygonOffsetUnits = 1;
    tubeMesh.visible = false;
    scene.add(tubeMesh);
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
    labelCanvas = document.createElement("canvas");
    labelCanvas.className = "nc-labels";
    labelCanvas.setAttribute("aria-hidden", "true");
    stage.appendChild(labelCanvas);
    labelCtx = labelCanvas.getContext("2d");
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
    if (labelCanvas) {
      labelCanvas.style.width = size.cssW + "px";
      labelCanvas.style.height = size.cssH + "px";
      labelCanvas.width = Math.round(size.cssW * dpr);
      labelCanvas.height = Math.round(size.cssH * dpr);
    }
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
    var joinFade = 1 - smooth(Math.min(1, torusT / 0.42));
    if (second && (openT > 0 || viewTilt > 0 || showSecond)) {
      y -= 40 * Math.max(openT, viewTilt * 0.9, showSecond ? 0.45 : 0) * joinFade;
    }
    if (!second && foldAngle > 0 && cell._x < -0.001) {
      var turn = Math.min(Math.PI, foldAngle);
      var c = Math.cos(turn);
      var s = Math.sin(turn);
      x = cell._x * c;
      z = -cell._x * s;
      z += 14 * s;
      z += 2.4 * (1 - c);
    }
    if (openT > 0 || viewTilt > 0 || (second && showSecond)) {
      var rho = Math.hypot(cell._x, cell._y);
      var u = Math.max(0, Math.min(1, rho / STAR_RIM));
      var bowl = (1 - u) * (1 - u);
      if (!second) {
        z = -openT * 42 * bowl;
      } else {
        z = -50 - openT * 4 - openT * 10 * bowl;
      }
    }
    return { x: x, y: y, z: z };
  }

  function funnelNormal(cell, second, flat) {
    var face = second ? -1 : 1;
    if (openT <= 0.001) return { nx: 0, ny: 0, nz: face };
    var rho = Math.hypot(flat.x, flat.y);
    if (rho < 0.2) return { nx: 0, ny: 0, nz: face };
    var u = Math.max(0, Math.min(1, rho / STAR_RIM));
    var dzdrho = second
      ? -openT * 24 * (1 - u) / STAR_RIM
      : openT * 84 * (1 - u) / STAR_RIM;
    var nx = -dzdrho * flat.x / rho;
    var ny = -dzdrho * flat.y / rho;
    var nz = face;
    var len = Math.hypot(nx, ny, nz) || 1;
    return { nx: nx / len, ny: ny / len, nz: nz / len };
  }

  function torusAngles(cell, second) {
    var x = second ? -cell._x : cell._x;
    var theta = Math.atan2(cell._y, x);
    var phi = second
      ? Math.PI + Math.PI * (cell.ring / 12)
      : Math.PI * ((12 - cell.ring) / 12);
    return { theta: theta, phi: phi, t: cell.ring };
  }

  function torusPoint(theta, phi, tube) {
    var rad = tube == null ? TORUS_TUBE : tube;
    var ring = TORUS_R + rad * Math.cos(phi);
    return {
      x: ring * Math.cos(theta),
      y: ring * Math.sin(theta),
      z: rad * Math.sin(phi)
    };
  }

  function torusNormal(theta, phi) {
    return {
      x: Math.cos(phi) * Math.cos(theta),
      y: Math.cos(phi) * Math.sin(theta),
      z: Math.sin(phi)
    };
  }

  function torusTile(cell, second) {
    var ang = torusAngles(cell, second);
    var ringR = Math.max(1.6, TORUS_R + TORUS_TUBE * Math.cos(ang.phi));
    var aroundCount = Math.max(12, 12 * Math.max(1, cell.ring));
    var around = (Math.PI * 2 * ringR) / aroundCount;
    var across = TORUS_TUBE * (Math.PI / 12);
    var cover = insideT > 0.2 ? 1.08 : 1.34;
    var sx = Math.max(0.62, Math.min(1.55, (around * cover) / 1.42));
    var sy = Math.max(0.62, Math.min(1.48, (across * cover) / 1.48));
    return { ang: ang, sx: sx, sy: sy };
  }

  function funnelPose(cell, second) {
    var flat = starPoint(cell, second);
    var fn = funnelNormal(cell, second, flat);
    if (!second && foldAngle > 0 && cell._x < -0.001) {
      var turn = Math.min(Math.PI, foldAngle);
      fn = { nx: Math.sin(turn), ny: 0, nz: Math.cos(turn) };
    }
    return {
      x: flat.x, y: flat.y, z: flat.z,
      nx: fn.nx, ny: fn.ny, nz: fn.nz,
      tx: 1, ty: 0, tz: 0,
      scale: 1, sx: 1, sy: 1,
      theta: Math.atan2(flat.y, flat.x || 0.0001),
      torusBlend: 0,
      refined: 0,
      foldT: (!second && foldAngle > 0 && cell._x < -0.001) ? 1 : 0
    };
  }

  function closedPose(cell, second) {
    var ang = torusAngles(cell, second);
    var tube = insideT > 0.02 ? TORUS_TUBE * (1 - 0.04 * insideT) : TORUS_TUBE * 1.004;
    var tor = torusPoint(ang.theta, ang.phi, tube);
    var n = torusNormal(ang.theta, ang.phi);
    if (insideT > 0.02) {
      n.x = -n.x;
      n.y = -n.y;
      n.z = -n.z;
    }
    var tile = torusTile(cell, second);
    return {
      x: tor.x, y: tor.y, z: tor.z,
      nx: n.x, ny: n.y, nz: n.z,
      tx: -Math.sin(ang.theta),
      ty: Math.cos(ang.theta),
      tz: 0,
      scale: 1,
      sx: tile.sx,
      sy: tile.sy,
      theta: ang.theta,
      phi: ang.phi,
      torusBlend: 1,
      refined: 0,
      foldT: 0
    };
  }

  function angleDelta(from, to) {
    var d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function rawPose(cell, second) {
    var start = funnelPose(cell, second);
    var t = Math.max(0, Math.min(1, torusT));
    if (t <= 0) return start;
    var end = closedPose(cell, second);
    var ang = torusAngles(cell, second);
    var curl = smooth(Math.min(1, t / 0.58));
    var close = smooth(Math.max(0, (t - 0.5) / 0.5));
    var rho0 = Math.hypot(start.x, start.y);
    var theta0 = Math.atan2(start.y, start.x || 0.0001);
    var rim = Math.min(1, rho0 / STAR_RIM);
    var toward = second ? 1 : -1;
    var zCurl = start.z + toward * 18 * curl * rim * rim;
    zCurl += (-24 - zCurl) * curl * (1 - rim) * 0.55;
    var rhoCurl = rho0 * (1 - 0.08 * curl * rim);
    var rho1 = Math.hypot(end.x, end.y);
    var rho = rhoCurl + (rho1 - rhoCurl) * close;
    var z = zCurl + (end.z - zCurl) * close;
    var theta = theta0 + angleDelta(theta0, ang.theta) * close;
    var phi0 = second ? Math.PI : 0;
    var phi = phi0 + angleDelta(phi0, ang.phi) * close;
    var n = torusNormal(theta, phi);
    var blendN = Math.max(curl * 0.55, close);
    var nx = start.nx * (1 - blendN) + n.x * blendN;
    var ny = start.ny * (1 - blendN) + n.y * blendN;
    var nz = start.nz * (1 - blendN) + n.z * blendN;
    var nlen = Math.hypot(nx, ny, nz) || 1;
    return {
      x: Math.cos(theta) * rho,
      y: Math.sin(theta) * rho,
      z: z,
      nx: nx / nlen,
      ny: ny / nlen,
      nz: nz / nlen,
      tx: -Math.sin(theta),
      ty: Math.cos(theta),
      tz: 0,
      scale: 1,
      sx: (1 + 0.28 * Math.sin(Math.PI * t)) * (1 + ((end.sx || 1) - 1) * close),
      sy: (1 + 0.28 * Math.sin(Math.PI * t)) * (1 + ((end.sy || 1) - 1) * close),
      theta: theta,
      phi: phi,
      torusBlend: Math.max(curl, close),
      refined: 0,
      foldT: 0
    };
  }

  function poseOf(cell, second) {
    var slot = cellSlot[cell.q + ":" + cell.r];
    var cached = second ? poseBot[slot] : poseTop[slot];
    return cached || rawPose(cell, second);
  }

  function neighborPose(cell, second, dq, dr) {
    var other = T.cellAt(cell.q + dq, cell.r + dr);
    if (!other || other.ring > grownRings) return null;
    return poseOf(other, second);
  }

  function refinePose(cell, second, pose) {
    if (pose.foldT) return pose;
    var a = null;
    var b = null;
    var i;
    for (i = 0; i < 6; i++) {
      var next = neighborPose(cell, second, T.DIRS[i][0], T.DIRS[i][1]);
      if (!next) continue;
      if (!a) a = next;
      else {
        b = next;
        break;
      }
    }
    if (!a || !b) return pose;
    var ax = a.x - pose.x;
    var ay = a.y - pose.y;
    var az = a.z - pose.z;
    var bx = b.x - pose.x;
    var by = b.y - pose.y;
    var bz = b.z - pose.z;
    var nx = ay * bz - az * by;
    var ny = az * bx - ax * bz;
    var nz = ax * by - ay * bx;
    var len = Math.hypot(nx, ny, nz);
    if (len < 1e-5) return pose;
    nx /= len;
    ny /= len;
    nz /= len;
    if (torusT > 0.55) {
      var outward = pose.nx * nx + pose.ny * ny + pose.nz * nz;
      if (outward < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    } else {
      var face = second ? -1 : 1;
      if (nz * face < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }
    pose.nx = nx;
    pose.ny = ny;
    pose.nz = nz;
    pose.tx = ax;
    pose.ty = ay;
    pose.tz = az;
    if (torusT < 0.08) {
      pose.sx = 1;
      pose.sy = 1;
    }
    pose.refined = 1;
    return pose;
  }

  function rebuildPoses() {
    var i;
    for (i = 0; i < cells.length; i++) {
      poseTop[i] = rawPose(cells[i], false);
      poseBot[i] = rawPose(cells[i], true);
    }
    if (foldAngle < 0.02 && torusT > 0.55 && torusT < 0.98) {
      for (i = 0; i < cells.length; i++) {
        refinePose(cells[i], false, poseTop[i]);
        refinePose(cells[i], true, poseBot[i]);
      }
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
      fill = cell._x < -0.05 ? "#3d5270" : cell._x > 0.05 ? "#7a5630" : "#5a5348";
    }
    if (!second && foldAngle > 0.08 && cell._x < -0.001 && torusT < 0.05) fill = "#c4893c";
    return fill;
  }

  function spokeLit(cell, second) {
    if (rowOnly) return false;
    return cell.spoke >= 0 && spokeOn[cell.spoke] && cell.ring <= grownRings;
  }

  function spokeHue(cell, second) {
    return SPOKE_COLOR[second ? T.oppositeSpoke(cell.spoke) : cell.spoke];
  }

  function cellColor(cell, second) {
    var fill = bodyColor(cell, second);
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
      if (glow && glowHex && torusT > 0.7) sc *= 1.04;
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
        if (!spokeOn[j]) continue;
        var hue = SPOKE_COLOR[second ? T.oppositeSpoke(j) : j];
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

  function funnelCamera(tilt) {
    var flatDist = fitDistance(38.2 / zoom);
    var flatCam = new THREE.Vector3(-panX * 0.02 / zoom, panY * 0.02 / zoom, flatDist);
    var bowlDist = fitDistance(70);
    var bowlCam = new THREE.Vector3(bowlDist * 0.1, bowlDist * 0.22, bowlDist * 0.96);
    var pos = new THREE.Vector3().lerpVectors(flatCam, bowlCam, smooth(tilt));
    var look = new THREE.Vector3(0, -24 * tilt, -18 * tilt);
    return { pos: pos, look: look };
  }

  function updateCamera() {
    var tiltNow = Math.max(viewTilt, openT) * (1 - smooth(Math.min(1, torusT / 0.82)));
    var tilt = tiltNow;
    camera.fov = 32 + 8 * tiltNow;
    camera.up.set(0, 1, 0);
    camera.near = 0.1;
    camera.updateProjectionMatrix();
    var flatDist = fitDistance(38.2 / zoom);
    var torusHalf = TORUS_R + TORUS_TUBE + 1.8;
    var torusDist = fitDistance(torusHalf);
    if (insideT > 0.001 && torusT > 0.75) {
      var outside = new THREE.Vector3(
        Math.sin(0.62 + rotY * 0.2) * torusDist * 0.7,
        Math.sin(0.78 + rotX * 0.12) * torusDist * 0.86,
        Math.cos(0.7) * torusDist * 0.78
      );
      var mix = smooth(insideT);
      var holePos = new THREE.Vector3(0, 0, 5.4);
      var holeLook = new THREE.Vector3(0, 0, -6.5);
      var pos = outside.clone().lerp(holePos, mix);
      var look = new THREE.Vector3(0, 0, 0).lerp(holeLook, mix);
      camera.position.copy(pos);
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      camera.fov = 36 + 48 * mix;
      camera.near = 0.08;
      camera.updateProjectionMatrix();
      if (insideLight) {
        insideLight.intensity = 3.2 * mix;
        insideLight.distance = 28;
        insideLight.position.copy(camera.position);
      }
      return;
    }
    if (insideLight) insideLight.intensity = 0;
    if (foldAngle > 0.001) {
      var foldDist = fitDistance(44 / zoom);
      var swing = Math.sin(Math.min(foldAngle, Math.PI));
      camera.fov = 34;
      camera.up.set(0, 1, 0);
      camera.updateProjectionMatrix();
      camera.position.set(
        -foldDist * (0.08 + 0.58 * swing),
        foldDist * (0.16 + 0.22 * swing),
        foldDist * (0.96 - 0.22 * swing)
      );
      camera.lookAt(-2 * swing, 0, 7 * swing);
      return;
    }
    var funnel = funnelCamera(Math.max(tilt, torusT > 0.001 ? openT : 0));
    if (showCentreThreads && torusT < 0.02) {
      var threadCam = funnelCamera(1);
      camera.fov = 40;
      camera.updateProjectionMatrix();
      camera.position.copy(threadCam.pos);
      camera.lookAt(threadCam.look);
      return;
    }
    if (torusT > 0.001) {
      var bend = torusT;
      var yaw = 0.58 + rotY * 0.28;
      var elev = 0.72 + rotX * 0.14;
      var torusCam = new THREE.Vector3(
        Math.sin(yaw) * torusDist * 0.72,
        Math.sin(elev) * torusDist * 0.9,
        Math.cos(elev) * torusDist * 0.86
      );
      var leave = smooth(bend);
      var camTarget = new THREE.Vector3().lerpVectors(funnel.pos, torusCam, leave);
      camera.fov = 38;
      camera.updateProjectionMatrix();
      camera.position.copy(camTarget);
      camera.lookAt(new THREE.Vector3().lerpVectors(funnel.look, new THREE.Vector3(0, 0, 0), leave));
      return;
    }
    if (tilt > 0.001) {
      camera.position.copy(funnel.pos);
      camera.lookAt(funnel.look);
      return;
    }
    camera.position.set(-panX * 0.02 / zoom, panY * 0.02 / zoom, flatDist);
    camera.lookAt(-panX * 0.02 / zoom, panY * 0.02 / zoom, 0);
  }

  function projectLabel(pose) {
    var v = new THREE.Vector3(pose.x, pose.y, pose.z).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * viewW,
      y: (-v.y * 0.5 + 0.5) * viewH,
      z: v.z,
      visible: v.z < 1
    };
  }

  function drawLabels() {
    if (!labelCtx) return;
    var dpr = viewDpr || 1;
    labelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    labelCtx.clearRect(0, 0, viewW, viewH);
    var show = (zoom > 1.18 && torusT < 0.25 && openT < 0.2) || insideT > 0.55;
    if (!show) return;
    labelCtx.textAlign = "center";
    labelCtx.textBaseline = "middle";
    var placed = [];
    function paint(cell, second, p, fontPx) {
      var name = T.noteName(cell.pitch);
      labelCtx.font = "700 " + fontPx + "px Inter, sans-serif";
      var tw = labelCtx.measureText(name).width;
      labelCtx.fillStyle = "rgba(7,7,9,0.78)";
      labelCtx.beginPath();
      if (labelCtx.roundRect) labelCtx.roundRect(p.x - tw / 2 - 4, p.y - fontPx * 0.62, tw + 8, fontPx * 1.24, 5);
      else labelCtx.rect(p.x - tw / 2 - 4, p.y - fontPx * 0.62, tw + 8, fontPx * 1.24);
      labelCtx.fill();
      labelCtx.lineWidth = 3;
      labelCtx.strokeStyle = "#070709";
      labelCtx.strokeText(name, p.x, p.y);
      labelCtx.fillStyle = "#fffaf2";
      labelCtx.fillText(name, p.x, p.y);
    }
    if (insideT > 0.55) {
      var picks = [];
      cells.forEach(function (cell) {
        if (cell.ring > grownRings) return;
        [false, true].forEach(function (second) {
          var pose = cellPose(cell, second);
          var p = projectLabel(pose);
          if (!p.visible) return;
          var distCam = Math.hypot(pose.x - camera.position.x, pose.y - camera.position.y, pose.z - camera.position.z);
          if (cell.spoke < 0) return;
          if (!p.visible) return;
          var facing = pose.nx * (camera.position.x - pose.x) + pose.ny * (camera.position.y - pose.y) + pose.nz * (camera.position.z - pose.z);
          if (facing < -0.35) return;
          if (distCam > 14 || distCam < 1.2) return;
          if (p.x < 18 || p.y < 16 || p.x > viewW - 18 || p.y > viewH - 16) return;
          picks.push({ cell: cell, p: p, dist: distCam, second: second });
        });
      });
      picks.sort(function (a, b) { return a.dist - b.dist; });
      var kept = 0;
      picks.forEach(function (item) {
        if (kept >= 18) return;
        var n;
        for (n = 0; n < placed.length; n++) {
          if (Math.hypot(placed[n].x - item.p.x, placed[n].y - item.p.y) < 26) return;
        }
        placed.push(item.p);
        paint(item.cell, item.second, item.p, 16);
        kept += 1;
      });
      return;
    }
    var fontPx = Math.max(11, Math.min(15, Math.round(8 + zoom * 1.6)));
    var gap = Math.max(22, fontPx * 1.85);
    cells.forEach(function (cell) {
      if (cell.ring > grownRings || zoom < 1.18) return;
      var pose = cellPose(cell, false);
      var p = projectLabel(pose);
      if (!p.visible) return;
      if (p.x < 8 || p.y < 8 || p.x > viewW - 8 || p.y > viewH - 8) return;
      var n;
      for (n = 0; n < placed.length; n++) {
        if (Math.hypot(placed[n].x - p.x, placed[n].y - p.y) < gap) return;
      }
      placed.push(p);
      paint(cell, false, p, fontPx);
    });
  }

  function draw() {
    if (!webglOk) return;
    fitCanvas(false);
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
    var showBottom = showSecond && (openT > 0.04 || viewTilt > 0.28 || torusT > 0.001);
    bottomMesh = useFlat ? bottomFlat : bottomLit;
    bottomMesh.visible = showBottom;
    bottomSpokeMesh.visible = showBottom;
    if (showBottom) {
      placeMesh(bottomMesh, false, true);
      placeMesh(bottomSpokeMesh, true, true);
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
    tubeMesh.visible = torusT > 0.92 || insideT > 0.15;
    tubeMesh.material.side = insideT > 0.2 ? THREE.BackSide : THREE.FrontSide;
    tubeMesh.scale.setScalar(insideT > 0.2 ? 1.02 : 0.978);
    if (tubeMesh.material) tubeMesh.material.color.set(insideT > 0.2 ? 0xc4924e : 0x6a4220);
    if (scene) {
      scene.traverse(function (obj) {
        if (obj.isAmbientLight) obj.intensity = insideT > 0.2 ? 1.9 : 0.86;
      });
    }
    setSpokeLines();
    var pairs = [];
    if (showThreads) {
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
    drawLabels();
    var label = selected ? T.noteSpoken(selected.pitch) : "D";
    canvas.setAttribute("aria-label", "Note star. Selected " + label + ". Use arrow keys to move, Enter to hear, plus and minus to zoom.");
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
    requestDraw();
    setStatus(zoom > 1.02 ? "Zoomed in. Drag to move around the star." : "Showing the whole star.");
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
        setStatus(T.chordName(row.rootPitch, "major") + " is the row on ring " + row.ring + " of the fifths.");
      }, idx * gap));
    });
    chordTimers.push(setTimeout(function () {
      if (step !== 5) return;
      setStatus("The major rows mirror into minor rows along the fourths.");
      minors.forEach(function (row, idx) {
        chordTimers.push(setTimeout(function () {
          if (step !== 5) return;
          if (activeRow) softRows.push(activeRow);
          activeRow = row;
          requestDraw();
          playChord(row.pitches);
          setStatus(T.chordName(row.rootPitch, "minor") + " is the mirrored row on the fourths.");
        }, idx * gap));
      });
    }, majors.length * gap + (reduceMotion ? 0 : 400)));
  }

  function runFold() {
    spokeOn = [false, false, false, false, false, false, false, true, false, false, false, false];
    foldAngle = 0;
    requestDraw();
    setStatus("The fifths half turns over the mirror.");
    animateValue(0, Math.PI, reduceMotion ? 0 : 6400, function (v) { foldAngle = v; }, function () {
      if (step !== 4) return;
      setStatus("The fifths now lie on the other side of the mirror.");
      later(function () {
        if (step !== 4) return;
        setStatus("The star opens flat again.");
        animateValue(Math.PI, 0, reduceMotion ? 0 : 2800, function (v) { foldAngle = v; }, function () {
          if (step !== 4) return;
          spokeOn[5] = true;
          requestDraw();
          setStatus("The fourths spoke is the reflection of the fifths, lit in blue beside the honey fifths.");
        }, true);
      }, reduceMotion ? 0 : 500);
    }, true);
  }

  function runOpen() {
    showSecond = true;
    allSpokes(true);
    setStatus("The view tilts into 3D.");
    animateValue(0, 1, reduceMotion ? 0 : 1400, function (v) { viewTilt = v; }, function () {
      if (step !== 8) return;
      setStatus("The centre sinks into a funnel, and a second star shows underneath with its spokes reversed.");
      animateValue(0, 1, reduceMotion ? 0 : 3800, function (v) { openT = v; });
    }, true);
  }

  function runTorus() {
    showSecond = true;
    openT = 1;
    showCentreThreads = true;
    torusT = 0;
    setStatus("Threads join the same notes on the two stars.");
    requestDraw();
    later(function () {
      if (step !== 9) return;
      showCentreThreads = false;
      setStatus("The two stars bend and join, at the rim and through the centre.");
      requestDraw();
      animateValue(0, 1, reduceMotion ? 0 : 6000, function (v) {
        torusT = v;
        if (v < 0.34) setStatus("The rims of both stars curl toward each other.");
        else if (v < 0.72) setStatus("The centres draw together and the surfaces join at the rim and through the centre.");
        else setStatus("The joined surfaces are settling into a torus.");
      }, function () {
        if (step !== 9) return;
        showCentreThreads = false;
        torusT = 1;
        setStatus("The pair is a torus. Each spoke is one circle around the tube.");
        if (hintEl) hintEl.textContent = "Drag to turn the torus. The spokes match where the stars meet. Cells between the spokes generally do not.";
        requestDraw();
      }, true);
      if (hintEl) hintEl.textContent = "The two star surfaces are bending and joining, at the rim and through the centre.";
    }, reduceMotion ? 0 : 2400);
  }

  function runInside() {
    stayInside = false;
    if (stayBtn) stayBtn.hidden = false;
    setStatus(STEP_COPY[10]);
    if (hintEl) hintEl.textContent = "The camera is moving into the hole. Stay inside keeps this view.";
    setStatus("The camera is moving into the hole, looking at the spoke circles.");
    animateValue(0, 1, reduceMotion ? 0 : 1800, function (v) { insideT = v; }, function () {
      if (step !== 10) return;
      setStatus("Inside the hole. The spoke circles curve around the view, mirrored around D.");
      if (hintEl) hintEl.textContent = "Stay inside keeps this view. Otherwise the camera comes back out.";
      if (stayInside) return;
      later(function () {
        if (step !== 10 || stayInside) return;
        leaveInside();
      }, reduceMotion ? 0 : 7200);
    });
  }

  function leaveInside() {
    if (stayBtn) stayBtn.hidden = true;
    animateValue(insideT, 0, reduceMotion ? 0 : 1800, function (v) { insideT = v; }, function () {
      if (step !== 10) return;
      setStatus("Back outside the torus. Drag to turn it by hand.");
      if (hintEl) hintEl.textContent = "Drag to turn the torus. The spokes match where the stars meet. Cells between the spokes generally do not.";
    });
  }

  function applyStep(next) {
    clearStepTimers();
    step = Math.max(0, Math.min(10, next));
    clearHighlights();
    grownRings = 12;
    showMirror = step >= 2 && step < 8;
    tintHalves = step === 2;
    foldAngle = 0;
    viewTilt = 0;
    insideT = 0;
    stayInside = false;
    if (stayBtn) stayBtn.hidden = true;
    showSecond = step >= 8;
    openT = step >= 9 ? 1 : 0;
    torusT = step >= 10 ? 1 : 0;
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
    if (hintEl) {
      if (step === 10) hintEl.textContent = "The view is moving inside the tube. Stay inside keeps this view. Then it comes back out.";
      else if (step === 9) hintEl.textContent = "Threads join the same notes first. Then both surfaces bend into the torus.";
      else if (step === 8) hintEl.textContent = "The view tilts, the centre sinks, and the second star shows underneath.";
      else if (step >= 9) hintEl.textContent = "Drag to turn the torus. The spokes match where the stars meet. Cells between the spokes generally do not.";
      else hintEl.textContent = "The whole star is in view. Zoom in to read the letters and tap a cell. Page scrolling still works.";
    }
    setStatus(step === 8 ? "The view tilts into 3D." : STEP_COPY[step]);
    requestDraw();
    if (step === 3) playSpoke(7);
    if (step === 4) runFold();
    if (step === 5) playChordRun();
    if (step === 7) revealPairs();
    if (step === 8) runOpen();
    if (step === 9) runTorus();
    if (step === 10) {
      torusT = 1;
      openT = 1;
      showSecond = true;
      runInside();
    }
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
    if (step === 4) return 16800;
    if (step === 5) return 24600;
    if (step === 7) return 7000;
    if (step === 8) return 8600;
    if (step === 9) return 13200;
    if (step === 10) return 14200;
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
      } else if (torusT > 0.5 && insideT < 0.5) dragMode = "turn";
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
        rotX = Math.max(-1.1, Math.min(1.1, rotX));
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
    if (webglOk) {
      fitCanvas(true);
      requestDraw();
    }
  });
})();
