import * as THREE from "../honeycomb/vendor/three.module.min.js";

(function () {
  "use strict";

  var L = window.NumberCombLattice;
  if (!L) return;

  var canvas = document.getElementById("nb-canvas");
  var fallback = document.getElementById("nb-fallback");
  var fallbackCanvas = document.getElementById("nb-fallback-canvas");
  var statusEl = document.getElementById("nb-status");
  var labelsEl = document.getElementById("nb-labels");
  var flatCanvas = document.getElementById("nb-flat");
  var modeCaption = document.getElementById("nb-mode-caption");
  var lineCaption = document.getElementById("nb-line-caption");
  var laniakeaNote = document.getElementById("nb-laniakea-note");
  var playBtn = document.getElementById("nb-flow-play");
  var wSlider = document.getElementById("nb-w");
  var turnSlider = document.getElementById("nb-turn4");

  var reduceMotion = false;
  try { reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  var tiles = L.tiles();
  var tileByKey = {};
  tiles.forEach(function (tile) { tileByKey[tile.q + "," + tile.r] = tile; });

  var periods = L.periodXY();
  var lenA = Math.hypot(periods.a.x, periods.a.y);
  var lenB = Math.hypot(periods.b.x, periods.b.y);
  var MAJOR = 1.22;
  var MINOR = MAJOR * (lenB / lenA);

  var mode = "count";
  var view = "torus";
  var lineKind = "closing";
  var selected = tileByKey["0,0"];
  var sliceW = 0;
  var flowOn = false;
  var flowT = 0;
  var rot4 = 0;
  var yaw = Math.PI / 2;
  var pitch = 0.46;
  var dist = 5.85;
  var running = true;
  var visible = true;
  var needsDraw = true;
  var audioCtx = null;
  var master = null;
  var volume = 0.7;

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function modeText() {
    if (mode === "clock") return "Each hexagon shows its clock number. 0 is written as 12.";
    if (mode === "primes") return "Primes light up. There are 185 primes from 0 to 1103. Apart from 2 and 3 they sit at clock 1, 5, 7 or 11.";
    if (mode === "369") return "Tiles whose clock number is 3, 6, 9 or 12 light up.";
    if (mode === "powers") return "Each hexagon shows 2 to the clock power, modulo 13. Tiles whose value is 1, 2, 4 or 8 light up.";
    return "Each hexagon shows its count, from 0 to 1103, once each.";
  }

  function ensureAudio() {
    if (!audioCtx) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
      master = audioCtx.createGain();
      master.gain.value = volume;
      master.connect(audioCtx.destination);
    }
    return audioCtx;
  }

  function playTile(tile) {
    var ctx = ensureAudio();
    if (!ctx || !master) return;
    var start = function () {
      var t0 = ctx.currentTime;
      var pitchClass = tile.pitch;
      var midi = 12 * 5 + pitchClass;
      var freq = 440 * Math.pow(2, (midi - 69) / 12);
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
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(t0 + 0.44);
      oscB.stop(t0 + 0.44);
    };
    if (ctx.state === "suspended") ctx.resume().then(start);
    else start();
  }

  function drawFlat(target, highlightSlice) {
    if (!target) return;
    var ctx = target.getContext("2d");
    var w = target.width;
    var h = target.height;
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, w, h);
    var size = Math.min(w, h) / 28;
    var cx = w / 2;
    var cy = h / 2;
    tiles.forEach(function (tile) {
      var q = tile.q > 24 ? tile.q - 48 : tile.q;
      var r = tile.r > 11 ? tile.r - 23 : tile.r;
      if (Math.abs(q) > 8 || Math.abs(r) > 8) return;
      var xy = L.axialToXY(q, r);
      var x = cx + xy.x * size;
      var y = cy + xy.y * size;
      var lit = false;
      if (mode === "primes") lit = tile.prime;
      if (mode === "369") lit = tile.cross;
      if (mode === "powers") lit = tile.powerMatch;
      if (highlightSlice != null) lit = sliceHit(tile, highlightSlice);
      var chosen = selected && selected.q === tile.q && selected.r === tile.r;
      drawHex(ctx, x, y, size * 0.92, lit, chosen, tile.n === 0);
      ctx.fillStyle = lit || chosen || tile.n === 0 ? "#1a1200" : "#f4efe4";
      ctx.font = "600 " + Math.max(8, size * 0.72) + "px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(L.shownNumber(tile.q, tile.r, mode === "primes" ? "count" : mode)), x, y);
    });
  }

  function drawHex(ctx, x, y, size, lit, chosen, start) {
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i - 30);
      var px = x + size * Math.cos(a);
      var py = y + size * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = start ? "#F2A900" : chosen ? "#ffe08a" : lit ? "#C87600" : "#14151a";
    ctx.fill();
    ctx.strokeStyle = start || chosen ? "#ffe7a3" : "#F2A900";
    ctx.lineWidth = start || chosen ? 2 : 1;
    ctx.stroke();
  }

  function sliceHit(tile, wTarget) {
    var uv = L.uvFromAxial(tile.q, tile.r);
    var w = L.sliceW(uv.v);
    return Math.abs(w - wTarget) < 0.045;
  }

  function drawSlice(id, wTarget) {
    var c = document.getElementById(id);
    if (!c) return;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "rgba(242,169,0,.35)";
    ctx.beginPath();
    ctx.ellipse(c.width / 2, c.height / 2, 108, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(c.width / 2, c.height / 2, 46, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    tiles.forEach(function (tile) {
      if (!sliceHit(tile, wTarget)) return;
      var uv = L.uvFromAxial(tile.q, tile.r);
      var p = L.torusPoint(uv.u, uv.v, 1, 0.38);
      var x = c.width / 2 + p.x * 78;
      var y = c.height / 2 + p.z * 28 - p.y * 18;
      ctx.fillStyle = "#F2A900";
      ctx.beginPath();
      ctx.arc(x, y, 2.1, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function refreshPanels() {
    drawFlat(flatCanvas, view === "slice" ? sliceW : null);
    drawSlice("nb-slice-neg", -L.W_RADIUS);
    drawSlice("nb-slice-zero", 0);
    drawSlice("nb-slice-pos", L.W_RADIUS);
    if (modeCaption) modeCaption.textContent = modeText();
  }

  function drawFallback() {
    if (!fallbackCanvas) return;
    drawFlat(fallbackCanvas, null);
  }

  var webgl = false;
  try {
    webgl = !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch (e) { webgl = false; }

  if (!webgl) {
    canvas.hidden = true;
    if (labelsEl) labelsEl.hidden = true;
    fallback.hidden = false;
    drawFallback();
    refreshPanels();
    bindUiOnly();
    return;
  }

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x070709, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, 0.05, 40);

  var tileData = new Uint8Array(48 * 23 * 4);
  tiles.forEach(function (tile) {
    var i = (tile.r * 48 + tile.q) * 4;
    tileData[i] = tile.n & 255;
    tileData[i + 1] = tile.n >> 8;
    tileData[i + 2] = tile.clock;
    var flags = 0;
    if (tile.prime) flags |= 1;
    if (tile.cross) flags |= 2;
    if (tile.powerMatch) flags |= 4;
    tileData[i + 3] = flags;
  });
  var dataTex = new THREE.DataTexture(tileData, 48, 23, THREE.RGBAFormat);
  dataTex.magFilter = THREE.NearestFilter;
  dataTex.minFilter = THREE.NearestFilter;
  dataTex.needsUpdate = true;
  dataTex.flipY = false;

  function makeDigitAtlas() {
    var c = document.createElement("canvas");
    c.width = 512;
    c.height = 64;
    var ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fff";
    ctx.font = "700 48px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (var d = 0; d < 10; d++) ctx.fillText(String(d), d * 51.2 + 25.6, 34);
    var tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }

  var uniforms = {
    uTiles: { value: dataTex },
    uDigits: { value: makeDigitAtlas() },
    uPA: { value: new THREE.Vector2(periods.a.x, periods.a.y) },
    uPB: { value: new THREE.Vector2(periods.b.x, periods.b.y) },
    uMode: { value: 0 },
    uSelected: { value: new THREE.Vector2(0, 0) },
    uSliceOn: { value: 0 },
    uSliceW: { value: 0 },
    uFlow: { value: 0 },
    uView4: { value: 0 },
    uRot4: { value: 0 },
    uMajor: { value: MAJOR },
    uMinor: { value: MINOR },
    uFit4: { value: 0.46 }
  };

  var vertexShader = [
    "uniform float uView4;",
    "uniform float uRot4;",
    "uniform float uMajor;",
    "uniform float uMinor;",
    "uniform float uFit4;",
    "varying vec2 vUv;",
    "varying vec3 vNormalW;",
    "varying vec3 vWorld;",
    "vec3 stereo(vec4 p){",
    "  float c = cos(uRot4); float s = sin(uRot4);",
    "  float x = c * p.x - s * p.w;",
    "  float w = s * p.x + c * p.w;",
    "  float denom = 1.0 - w;",
    "  if (abs(denom) < 0.14) denom = denom < 0.0 ? -0.14 : 0.14;",
    "  vec3 q = vec3(x, p.y, p.z) / denom;",
    "  float len = length(q);",
    "  if (len > 24.0) q *= 24.0 / len;",
    "  return q * uFit4;",
    "}",
    "void main(){",
    "  vUv = uv;",
    "  vec3 pos;",
    "  if (uView4 > 0.5) {",
    "    float a = uv.x * 6.28318530718;",
    "    float b = uv.y * 6.28318530718;",
    "    float s = 0.70710678118;",
    "    pos = stereo(vec4(cos(a)*s, sin(a)*s, cos(b)*s, sin(b)*s));",
    "    vNormalW = normalize(pos);",
    "  } else {",
    "    float theta = uv.x * 6.28318530718;",
    "    float phi = uv.y * 6.28318530718;",
    "    float radial = uMajor + uMinor * cos(phi);",
    "    pos = vec3(radial * cos(theta), uMinor * sin(phi), radial * sin(theta));",
    "    vec3 n = vec3(cos(phi) * cos(theta), sin(phi), cos(phi) * sin(theta));",
    "    vNormalW = normalize(mat3(modelMatrix) * n);",
    "  }",
    "  vec4 world = modelMatrix * vec4(pos, 1.0);",
    "  vWorld = world.xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * world;",
    "}"
  ].join("\n");

  var fragmentShader = [
    "precision highp float;",
    "uniform sampler2D uTiles;",
    "uniform sampler2D uDigits;",
    "uniform vec2 uPA;",
    "uniform vec2 uPB;",
    "uniform float uMode;",
    "uniform vec2 uSelected;",
    "uniform float uSliceOn;",
    "uniform float uSliceW;",
    "uniform float uFlow;",
    "varying vec2 vUv;",
    "varying vec3 vNormalW;",
    "varying vec3 vWorld;",
    "float mmod(float x, float m){ return x - m * floor(x / m); }",
    "vec2 wrapQR(float q, float r){",
    "  float rr = mmod(r, 23.0);",
    "  float turns = (r - rr) / 23.0;",
    "  float qq = mmod(q - turns * (-8.0), 48.0);",
    "  return vec2(qq, rr);",
    "}",
    "vec3 cubeRound(float q, float r){",
    "  float s = -q - r;",
    "  float rq = floor(q + 0.5);",
    "  float rr = floor(r + 0.5);",
    "  float rs = floor(s + 0.5);",
    "  float dq = abs(rq - q);",
    "  float dr = abs(rr - r);",
    "  float ds = abs(rs - s);",
    "  if (dq > dr && dq > ds) rq = -rr - rs;",
    "  else if (dr > ds) rr = -rq - rs;",
    "  return vec3(rq, rr, -rq - rr);",
    "}",
    "float digitSample(float digit, vec2 uv){",
    "  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;",
    "  vec2 p = vec2((digit + uv.x) / 10.0, uv.y);",
    "  return texture2D(uDigits, p).r;",
    "}",
    "void main(){",
    "  vec2 xy = vUv.x * uPA + vUv.y * uPB;",
    "  float fq = (0.57735026919 * xy.x - 0.33333333333 * xy.y);",
    "  float fr = 0.66666666667 * xy.y;",
    "  vec3 rounded = cubeRound(fq, fr);",
    "  vec2 cell = wrapQR(rounded.x, rounded.y);",
    "  vec2 texUV = vec2((cell.x + 0.5) / 48.0, (cell.y + 0.5) / 23.0);",
    "  vec4 info = texture2D(uTiles, texUV);",
    "  float count = floor(info.r * 255.0 + 0.5) + floor(info.g * 255.0 + 0.5) * 256.0;",
    "  float clock = floor(info.b * 255.0 + 0.5);",
    "  float flags = floor(info.a * 255.0 + 0.5);",
    "  float shown = count;",
    "  if (uMode > 0.5 && uMode < 1.5) shown = clock < 0.5 ? 12.0 : clock;",
    "  if (uMode > 2.5 && uMode < 3.5) shown = clock < 0.5 ? 12.0 : clock;",
    "  if (uMode > 3.5) {",
    "    float p = 1.0;",
    "    for (int i = 0; i < 12; i++) { if (float(i) < clock) p = mmod(p * 2.0, 13.0); }",
    "    shown = p;",
    "  }",
    "  vec3 cube = vec3(fq, fr, -fq - fr);",
    "  vec3 rc = rounded;",
    "  float d = max(max(abs(cube.x - rc.x), abs(cube.y - rc.y)), abs(cube.z - rc.z));",
    "  float edge = smoothstep(0.472, 0.499, d);",
    "  float glow = smoothstep(0.42, 0.50, d);",
    "  bool start = cell.x < 0.5 && cell.y < 0.5;",
    "  bool chosen = abs(cell.x - uSelected.x) < 0.5 && abs(cell.y - uSelected.y) < 0.5;",
    "  bool lit = false;",
    "  if (uMode > 1.5 && uMode < 2.5) lit = mod(flags, 2.0) > 0.5;",
    "  if (uMode > 2.5 && uMode < 3.5) lit = mod(floor(flags / 2.0), 2.0) > 0.5;",
    "  if (uMode > 3.5) lit = mod(floor(flags / 4.0), 2.0) > 0.5;",
    "  float w = sin(vUv.y * 6.28318530718) * 0.70710678118;",
    "  if (uSliceOn > 0.5 && abs(w - uSliceW) < 0.05) lit = true;",
    "  vec3 fill = vec3(0.035, 0.032, 0.03);",
    "  if (start) fill = vec3(0.95, 0.66, 0.0);",
    "  else if (chosen) fill = vec3(0.42, 0.28, 0.05);",
    "  else if (lit) fill = vec3(0.28, 0.16, 0.02);",
    "  vec3 gold = vec3(0.95, 0.66, 0.0);",
    "  vec3 col = mix(fill, gold, edge);",
    "  col += gold * glow * 0.22;",
    "  float facing = dot(normalize(vNormalW), normalize(cameraPosition - vWorld));",
    "  float showNum = smoothstep(0.08, 0.38, facing);",
    "  vec2 centreXY = (rounded.x * 1.73205080757 + rounded.y * 0.86602540378, rounded.y * 1.5);",
    "  vec2 local = xy - centreXY;",
    "  float digits = shown >= 1000.0 ? 4.0 : shown >= 100.0 ? 3.0 : shown >= 10.0 ? 2.0 : 1.0;",
    "  float ink = 0.0;",
    "  float dw = digits > 3.5 ? 0.22 : 0.28;",
    "  float dh = 0.50;",
    "  for (int i = 0; i < 4; i++) {",
    "    if (float(i) >= digits) continue;",
    "    float place = digits - 1.0 - float(i);",
    "    float div = pow(10.0, place);",
    "    float digit = floor(mmod(floor(shown / div + 0.001), 10.0));",
    "    float ox = (float(i) - (digits - 1.0) * 0.5) * dw;",
    "    vec2 duv = vec2((local.x - ox) / dw + 0.5, local.y / dh + 0.5);",
    "    ink = max(ink, digitSample(digit, duv));",
    "  }",
    "  vec3 numCol = (start || chosen) ? vec3(0.12, 0.08, 0.02) : vec3(0.96, 0.94, 0.88);",
    "  col = mix(col, numCol, ink * showNum * (1.0 - edge * 0.35));",
    "  col += vec3(0.18, 0.9, 0.78) * uFlow * 0.0;",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  // Fix the invalid GLSL comma declaration by rebuilding that line after the fact if needed.
  var material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: vertexShader,
    fragmentShader: fragmentShader.replace(
      "vec2 centreXY = (rounded.x * 1.73205080757 + rounded.y * 0.86602540378, rounded.y * 1.5);",
      "vec2 centreXY = vec2(rounded.x * 1.73205080757 + rounded.y * 0.86602540378, rounded.y * 1.5);"
    ),
    side: THREE.DoubleSide
  });

  function makeTorusGeometry() {
    var segU = 160;
    var segV = 80;
    var geo = new THREE.BufferGeometry();
    var positions = [];
    var uvs = [];
    var indices = [];
    var i;
    var j;
    for (j = 0; j <= segV; j++) {
      for (i = 0; i <= segU; i++) {
        var u = i / segU;
        var v = j / segV;
        var p = L.torusPoint(u, v, MAJOR, MINOR);
        positions.push(p.x, p.y, p.z);
        uvs.push(u, v);
      }
    }
    for (j = 0; j < segV; j++) {
      for (i = 0; i < segU; i++) {
        var a = j * (segU + 1) + i;
        var b = a + segU + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  var mesh = new THREE.Mesh(makeTorusGeometry(), material);
  scene.add(mesh);

  var lineGroup = new THREE.Group();
  scene.add(lineGroup);
  var flowHeads = [];

  function pointOnSurface(u, v) {
    if (view === "slice") {
      var c = L.cliffordPoint(u - Math.floor(u), v - Math.floor(v));
      var r = L.rotate4(c, rot4);
      var projected = L.stereoProject(r);
      var fit = uniforms.uFit4.value;
      return { x: projected.x * fit, y: projected.y * fit, z: projected.z * fit };
    }
    var uu = u - Math.floor(u);
    var vv = v - Math.floor(v);
    var p = L.torusPoint(uu, vv, MAJOR, MINOR);
    var n = L.torusPoint(uu, vv, MAJOR, MINOR + 0.02);
    return { x: n.x, y: n.y, z: n.z, base: p };
  }

  function rebuildLines() {
    while (lineGroup.children.length) {
      var child = lineGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }
    flowHeads = [];
    var colors = [0x2ee6c7, 0xc084fc, 0xf2a900];
    var phases = [0.02, 0.31, 0.62];
    phases.forEach(function (phase, idx) {
      var line = L.flowLine(lineKind, phase, lineKind === "closing" ? 360 : 900);
      var segments = [[]];
      var prev = null;
      line.points.forEach(function (pt) {
        var u = pt.u - Math.floor(pt.u);
        var v = pt.v - Math.floor(pt.v);
        if (prev) {
          var du = Math.abs(u - prev.u);
          var dv = Math.abs(v - prev.v);
          if (du > 0.5 || dv > 0.5) segments.push([]);
        }
        var pos = pointOnSurface(pt.u, pt.v);
        segments[segments.length - 1].push(new THREE.Vector3(pos.x, pos.y, pos.z));
        prev = { u: u, v: v };
      });
      var mat = new THREE.MeshBasicMaterial({ color: colors[idx], transparent: true, opacity: 0.95 });
      var obj = new THREE.Group();
      segments.forEach(function (pts) {
        if (pts.length < 2) return;
        var closedSeg = line.closed && segments.length === 1;
        var curve = new THREE.CatmullRomCurve3(pts, closedSeg, "catmullrom", 0.0);
        var geo = new THREE.TubeGeometry(curve, Math.min(240, Math.max(8, pts.length)), 0.016, 5, closedSeg);
        obj.add(new THREE.Mesh(geo, mat));
      });
      obj.userData.points = line.points;
      lineGroup.add(obj);
      var head = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 10, 10),
        new THREE.MeshBasicMaterial({ color: colors[idx] })
      );
      head.visible = flowOn;
      lineGroup.add(head);
      flowHeads.push({ mesh: head, points: line.points, closed: line.closed });
    });
  }

  var laniakea = null;
  function ensureLaniakea() {
    if (laniakea) return;
    var count = 420;
    var positions = new Float32Array(count * 3);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    var mat = new THREE.PointsMaterial({ color: 0x9be7ff, size: 0.035, transparent: true, opacity: 0.85 });
    laniakea = new THREE.Points(geo, mat);
    laniakea.userData.seeds = [];
    for (var i = 0; i < count; i++) {
      laniakea.userData.seeds.push({
        a: Math.random() * Math.PI * 2,
        r: 2.2 + Math.random() * 1.6,
        y: (Math.random() - 0.5) * 2.4,
        s: 0.15 + Math.random() * 0.35,
        t: Math.random()
      });
    }
    scene.add(laniakea);
  }

  function updateLaniakea(dt) {
    if (!laniakea) return;
    laniakea.visible = view === "laniakea";
    if (!laniakea.visible) return;
    var pos = laniakea.geometry.attributes.position;
    laniakea.userData.seeds.forEach(function (seed, i) {
      if (!reduceMotion) seed.t += dt * seed.s;
      var t = seed.t % 1;
      var radius = seed.r * (1 - t) + 0.08;
      var y = seed.y * (1 - t);
      pos.setXYZ(i, Math.cos(seed.a) * radius, y, Math.sin(seed.a) * radius);
    });
    pos.needsUpdate = true;
  }

  function resize() {
    var stage = document.getElementById("nb-stage");
    var w = Math.max(280, stage.clientWidth);
    var h = Math.max(260, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsDraw = true;
  }

  function placeCamera() {
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(0, 0, 0);
  }

  function updateLabels() {
    if (!labelsEl || window.innerWidth <= 900) return;
    labelsEl.innerHTML = "";
    var items = [
      { text: "Start tile 0", sub: "Lit gold at the front", q: 0, r: 0 },
      { text: "2-torus", sub: "Closed honeycomb, no seam", q: 12, r: 4 },
      { text: "Flow lines", sub: lineKind === "closing" ? "3 to 2, closes" : "Golden ratio, open", q: 30, r: 8 }
    ];
    var rect = canvas.getBoundingClientRect();
    items.forEach(function (item) {
      var uv = L.uvFromAxial(item.q, item.r);
      var p = pointOnSurface(uv.u, uv.v);
      var v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
      if (v.z > 1) return;
      var x = (v.x * 0.5 + 0.5) * rect.width;
      var y = (-v.y * 0.5 + 0.5) * rect.height;
      var left = x > rect.width * 0.5;
      var el = document.createElement("div");
      el.className = "nb-label";
      var lx = left ? rect.width - 158 : 8;
      var ly = Math.max(10, Math.min(rect.height - 54, y));
      el.style.left = lx + "px";
      el.style.top = ly + "px";
      el.innerHTML = "<strong>" + item.text + "</strong>" + item.sub;
      labelsEl.appendChild(el);
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "nb-label");
      svg.style.left = "0";
      svg.style.top = "0";
      svg.style.width = "100%";
      svg.style.height = "100%";
      var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(left ? rect.width - 158 : 120));
      line.setAttribute("y1", String(ly + 16));
      line.setAttribute("x2", String(x));
      line.setAttribute("y2", String(y));
      line.setAttribute("stroke", "rgba(242,169,0,.7)");
      line.setAttribute("stroke-width", "1");
      svg.appendChild(line);
      labelsEl.appendChild(svg);
    });
  }

  function selectTile(tile, hear) {
    selected = tileByKey[tile.q + "," + tile.r] || tile;
    uniforms.uSelected.value.set(selected.q, selected.r);
    var shown = L.shownNumber(selected.q, selected.r, mode === "primes" ? "count" : mode);
    setStatus("Tile " + shown + ". Clock " + selected.clockShown + ". Tap another hexagon to hear it.");
    if (hear) playTile(selected);
    refreshPanels();
    needsDraw = true;
  }

  function pickAt(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    var ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(mesh, false);
    if (!hits.length) return null;
    var uv = hits[0].uv;
    return L.pickFromUV(uv.x, uv.y);
  }

  var pointers = {};
  var drag = null;
  canvas.addEventListener("pointerdown", function (ev) {
    canvas.setPointerCapture(ev.pointerId);
    pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    drag = { x: ev.clientX, y: ev.clientY, moved: false, pinch: 0 };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var a = pointers[ids[0]];
      var b = pointers[ids[1]];
      drag.pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  canvas.addEventListener("pointermove", function (ev) {
    if (!pointers[ev.pointerId] || !drag) return;
    pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      var a = pointers[ids[0]];
      var b = pointers[ids[1]];
      var pinch = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag.pinch) dist = Math.min(7.2, Math.max(2.4, dist * (drag.pinch / pinch)));
      drag.pinch = pinch;
      drag.moved = true;
      needsDraw = true;
      return;
    }
    var dx = ev.clientX - drag.x;
    var dy = ev.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (view === "slice") {
      rot4 += dx * 0.008;
      if (turnSlider) turnSlider.value = String(Math.round(((rot4 * 180 / Math.PI) % 360 + 360) % 360));
    } else {
      yaw += dx * 0.008;
      pitch = Math.max(-0.2, Math.min(1.25, pitch + dy * 0.008));
    }
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    needsDraw = true;
  });
  function endPointer(ev) {
    var was = drag;
    delete pointers[ev.pointerId];
    if (was && !was.moved) {
      var tile = pickAt(ev.clientX, ev.clientY);
      if (tile) selectTile(tile, true);
    }
    if (!Object.keys(pointers).length) drag = null;
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    dist = Math.min(7.2, Math.max(2.4, dist + ev.deltaY * 0.002));
    needsDraw = true;
  }, { passive: false });
  canvas.addEventListener("keydown", function (ev) {
    if (ev.key === "ArrowLeft") { yaw -= 0.08; needsDraw = true; ev.preventDefault(); }
    if (ev.key === "ArrowRight") { yaw += 0.08; needsDraw = true; ev.preventDefault(); }
    if (ev.key === "ArrowUp") { pitch = Math.min(1.25, pitch + 0.06); needsDraw = true; ev.preventDefault(); }
    if (ev.key === "ArrowDown") { pitch = Math.max(-0.2, pitch - 0.06); needsDraw = true; ev.preventDefault(); }
    if (ev.key === "+" || ev.key === "=") { dist = Math.max(2.4, dist - 0.2); needsDraw = true; }
    if (ev.key === "-" || ev.key === "_") { dist = Math.min(7.2, dist + 0.2); needsDraw = true; }
    if (ev.key === "Enter" && selected) playTile(selected);
  });

  function setView(next) {
    view = next;
    document.getElementById("nb-view-torus").setAttribute("aria-pressed", next === "torus" ? "true" : "false");
    document.getElementById("nb-view-slice").setAttribute("aria-pressed", next === "slice" ? "true" : "false");
    document.getElementById("nb-view-laniakea").setAttribute("aria-pressed", next === "laniakea" ? "true" : "false");
    uniforms.uView4.value = next === "slice" ? 1 : 0;
    uniforms.uSliceOn.value = next === "slice" ? 1 : 0;
    if (laniakeaNote) laniakeaNote.hidden = next !== "laniakea";
    if (next === "laniakea") ensureLaniakea();
    if (next === "slice") {
      yaw = 0.15;
      pitch = 0.85;
      dist = 5.1;
      setStatus("Dimensional slice. Drag or use Turn in 4D. The w slider lights a slice.");
    } else if (next === "laniakea") {
      yaw = Math.PI / 2;
      pitch = 0.46;
      dist = 5.85;
      setStatus("Laniakea Flow. Artwork inspired by Laniakea and the Great Attractor.");
    } else {
      yaw = Math.PI / 2;
      pitch = 0.46;
      dist = 5.85;
      setStatus("Torus view. Drag to turn. Tap a hexagon to hear it.");
    }
    rebuildLines();
    refreshPanels();
    needsDraw = true;
  }

  function setMode(next) {
    mode = next;
    var map = { count: 0, clock: 1, primes: 2, "369": 3, powers: 4 };
    uniforms.uMode.value = map[next];
    document.querySelectorAll("[data-mode]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-mode") === next ? "true" : "false");
    });
    refreshPanels();
    setStatus(modeText());
    needsDraw = true;
  }

  function setLine(kind) {
    lineKind = kind;
    document.getElementById("nb-line-close").setAttribute("aria-pressed", kind === "closing" ? "true" : "false");
    document.getElementById("nb-line-open").setAttribute("aria-pressed", kind === "golden" ? "true" : "false");
    if (lineCaption) {
      lineCaption.textContent = kind === "closing"
        ? "A 3 to 2 line closes: after 2 turns one way and 3 turns the other, it meets itself."
        : "A line whose slope is the golden ratio never repeats, so the drawn strand stays open.";
    }
    rebuildLines();
    needsDraw = true;
  }

  function bindUiOnly() {
    document.querySelectorAll("[data-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-mode");
        refreshPanels();
      });
    });
  }

  document.getElementById("nb-view-torus").addEventListener("click", function () { setView("torus"); });
  document.getElementById("nb-view-slice").addEventListener("click", function () { setView("slice"); });
  document.getElementById("nb-view-laniakea").addEventListener("click", function () { setView("laniakea"); });
  document.getElementById("nb-zoom-in").addEventListener("click", function () { dist = Math.max(2.4, dist - 0.28); needsDraw = true; });
  document.getElementById("nb-zoom-out").addEventListener("click", function () { dist = Math.min(7.2, dist + 0.28); needsDraw = true; });
  document.querySelectorAll("[data-mode]").forEach(function (btn) {
    btn.addEventListener("click", function () { setMode(btn.getAttribute("data-mode")); });
  });
  document.getElementById("nb-line-close").addEventListener("click", function () { setLine("closing"); });
  document.getElementById("nb-line-open").addEventListener("click", function () { setLine("golden"); });
  playBtn.addEventListener("click", function () {
    flowOn = !flowOn;
    playBtn.setAttribute("aria-pressed", flowOn ? "true" : "false");
    playBtn.textContent = flowOn ? "Pause" : "Start Flow Simulation";
    flowHeads.forEach(function (head) { head.mesh.visible = flowOn; });
    setStatus(flowOn ? "Light is travelling along the flow lines." : "Flow paused.");
    needsDraw = true;
  });
  if (wSlider) wSlider.addEventListener("input", function () {
    sliceW = (Number(wSlider.value) / 100) * L.W_RADIUS;
    uniforms.uSliceW.value = sliceW;
    uniforms.uSliceOn.value = 1;
    refreshPanels();
    needsDraw = true;
  });
  if (turnSlider) turnSlider.addEventListener("input", function () {
    rot4 = Number(turnSlider.value) * Math.PI / 180;
    uniforms.uRot4.value = rot4;
    rebuildLines();
    needsDraw = true;
  });

  function flatTileAt(ev) {
    var rect = flatCanvas.getBoundingClientRect();
    var x = (ev.clientX - rect.left) * (flatCanvas.width / rect.width);
    var y = (ev.clientY - rect.top) * (flatCanvas.height / rect.height);
    var size = Math.min(flatCanvas.width, flatCanvas.height) / 28;
    var lx = (x - flatCanvas.width / 2) / size;
    var ly = (y - flatCanvas.height / 2) / size;
    var axial = L.xyToAxial(lx, ly);
    var rounded = L.cubeRound(axial.q, axial.r);
    var wrapped = L.wrap(rounded.q, rounded.r);
    return tileByKey[wrapped.q + "," + wrapped.r];
  }
  flatCanvas.addEventListener("click", function (ev) {
    var tile = flatTileAt(ev);
    if (tile) selectTile(tile, true);
  });
  flatCanvas.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" && selected) playTile(selected);
  });

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!running || !visible) return;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    var moving = flowOn || view === "laniakea" || (view === "slice" && !reduceMotion);
    if (!needsDraw && !moving) return;
    if (view === "slice") {
      var maxR = 0.001;
      for (var si = 0; si < 24; si++) {
        for (var sj = 0; sj < 16; sj++) {
          var cp = L.stereoProject(L.rotate4(L.cliffordPoint(si / 24, sj / 16), rot4));
          maxR = Math.max(maxR, Math.hypot(cp.x, cp.y, cp.z));
        }
      }
      var nextFit = Math.min(0.55, 1.35 / maxR);
      if (Math.abs(nextFit - uniforms.uFit4.value) > 0.01) {
        uniforms.uFit4.value = nextFit;
        rebuildLines();
      } else {
        uniforms.uFit4.value = nextFit;
      }
    }
    if (view === "slice" && !reduceMotion && !drag) {
      rot4 += dt * 0.18;
      uniforms.uRot4.value = rot4;
      if (turnSlider && document.activeElement !== turnSlider) {
        turnSlider.value = String(Math.round(((rot4 * 180 / Math.PI) % 360 + 360) % 360));
      }
    }
    if (flowOn && !reduceMotion) flowT = (flowT + dt * 0.18) % 1;
    flowHeads.forEach(function (head) {
      head.mesh.visible = flowOn;
      if (!flowOn) return;
      var pts = head.points;
      var idx = Math.min(pts.length - 1, Math.floor(flowT * (pts.length - 1)));
      var p = pointOnSurface(pts[idx].u, pts[idx].v);
      head.mesh.position.set(p.x, p.y, p.z);
    });
    updateLaniakea(dt);
    placeCamera();
    renderer.render(scene, camera);
    updateLabels();
    needsDraw = moving;
  }

  function onResize() { resize(); }
  window.addEventListener("resize", onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(document.getElementById("nb-stage"));
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      visible = entries[0] && entries[0].isIntersecting;
      if (visible) needsDraw = true;
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", function () {
    running = document.visibilityState !== "hidden";
  });

  resize();
  rebuildLines();
  refreshPanels();
  selectTile(selected, false);
  requestAnimationFrame(frame);

  window.NumberCombDebug = {
    rendererName: function () {
      var gl = renderer.getContext();
      var ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    },
    pickUV: function (u, v) { return L.pickFromUV(u, v); },
    selected: function () { return selected; },
    fit4: function () { return uniforms.uFit4.value; },
    rot4: function () { return rot4; }
  };
})();
