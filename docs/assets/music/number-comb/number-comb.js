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
  var radii = L.torusRadii();
  var MAJOR = radii.major;
  var MINOR = radii.minor;

  var mode = "count";
  var view = "torus";
  var lineKind = "closing";
  var selected = tileByKey["0,0"];
  var sliceW = 0;
  var flowOn = false;
  var flowT = 0;
  var rot4 = 0;
  var yaw = Math.PI / 2;
  var pitch = 0.30;
  var dist = 6.35;
  var homeDist = 6.35;
  var hold4 = false;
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
    var sliceKeys = {};
    if (highlightSlice != null) {
      L.sliceBand(highlightSlice).forEach(function (tile) { sliceKeys[tile.q + "," + tile.r] = true; });
    }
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
      if (highlightSlice != null) lit = !!sliceKeys[tile.q + "," + tile.r];
      var chosen = selected && selected.q === tile.q && selected.r === tile.r;
      drawHex(ctx, x, y, size * 0.98, lit, chosen, tile.n === 0);
      ctx.fillStyle = lit || chosen || tile.n === 0 ? "#1a1200" : "#f7f1e4";
      ctx.font = "700 " + Math.max(8, size * 0.78) + "px Inter, sans-serif";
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
    ctx.fillStyle = start ? "#F2A900" : chosen ? "#ffe08a" : lit ? "#f0b429" : "#121318";
    ctx.fill();
    ctx.strokeStyle = start || chosen || lit ? "#ffe7a3" : "#F2A900";
    ctx.lineWidth = start || chosen ? 1.6 : 1;
    ctx.stroke();
  }

  function drawSlice(id, wTarget) {
    var c = document.getElementById(id);
    if (!c) return;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#070709";
    ctx.fillRect(0, 0, c.width, c.height);
    var outer = MAJOR + MINOR;
    var scale = Math.min((c.width - 20) / (2 * outer), (c.height - 20) / (2 * outer));
    var cx = c.width / 2;
    var cy = c.height / 2;
    var targets = L.sliceTargets(wTarget);
    ctx.strokeStyle = "rgba(242,169,0,.28)";
    ctx.lineWidth = 1;
    targets.forEach(function (v) {
      var radius = (MAJOR + MINOR * Math.cos(v * Math.PI * 2)) * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    });
    L.sliceBand(wTarget).forEach(function (tile) {
      var uv = L.uvFromAxial(tile.q, tile.r);
      var p = L.torusPoint(uv.u, uv.v, MAJOR, MINOR);
      var x = cx + p.x * scale;
      var y = cy + p.z * scale;
      ctx.fillStyle = "#F2A900";
      ctx.beginPath();
      ctx.arc(x, y, 2.15, 0, Math.PI * 2);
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

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: window.innerWidth >= 500, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 500 ? 1 : 1.7));

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(36, 1, 0.05, 40);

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
    c.width = 640;
    c.height = 80;
    var ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fff6e4";
    ctx.font = "700 58px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (var d = 0; d < 10; d++) ctx.fillText(String(d), d * 64 + 32, 42);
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
    uView4: { value: 0 },
    uRot4: { value: 0 },
    uMajor: { value: MAJOR },
    uMinor: { value: MINOR },
    uFit4: { value: 0.46 },
    uLaniakea: { value: 0 }
  };

  var surfaceGLSL = [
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
    "vec3 surfacePoint(vec2 uv){",
    "  if (uView4 > 0.5) {",
    "    float a = uv.x * 6.28318530718;",
    "    float b = uv.y * 6.28318530718;",
    "    float s = 0.70710678118;",
    "    return stereo(vec4(cos(a)*s, sin(a)*s, cos(b)*s, sin(b)*s));",
    "  }",
    "  float theta = uv.x * 6.28318530718;",
    "  float phi = uv.y * 6.28318530718;",
    "  float radial = uMajor + uMinor * cos(phi);",
    "  return vec3(radial * cos(theta), uMinor * sin(phi), radial * sin(theta));",
    "}",
    "vec3 surfaceNormal(vec2 uv){",
    "  if (uView4 > 0.5) return normalize(surfacePoint(uv));",
    "  float theta = uv.x * 6.28318530718;",
    "  float phi = uv.y * 6.28318530718;",
    "  return normalize(vec3(cos(phi) * cos(theta), sin(phi), cos(phi) * sin(theta)));",
    "}"
  ].join("\n");

  var vertexShader = [
    "uniform float uView4;",
    "uniform float uRot4;",
    "uniform float uMajor;",
    "uniform float uMinor;",
    "uniform float uFit4;",
    "varying vec2 vUv;",
    "varying vec3 vNormalW;",
    "varying vec3 vWorld;",
    surfaceGLSL,
    "void main(){",
    "  vUv = uv;",
    "  vec3 pos = surfacePoint(uv);",
    "  vNormalW = normalize(mat3(modelMatrix) * surfaceNormal(uv));",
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
    "uniform float uLaniakea;",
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
    "  float dq = cube.x - rc.x;",
    "  float dr = cube.y - rc.y;",
    "  float ds = cube.z - rc.z;",
    "  float d = max(max(abs(dq - dr), abs(dr - ds)), abs(ds - dq));",
    "  float edge = smoothstep(0.972, 0.996, d);",
    "  float glow = smoothstep(0.90, 1.0, d);",
    "  bool start = cell.x < 0.5 && cell.y < 0.5;",
    "  bool chosen = abs(cell.x - uSelected.x) < 0.5 && abs(cell.y - uSelected.y) < 0.5;",
    "  bool lit = false;",
    "  if (uMode > 1.5 && uMode < 2.5) lit = mod(flags, 2.0) > 0.5;",
    "  if (uMode > 2.5 && uMode < 3.5) lit = mod(floor(flags / 2.0), 2.0) > 0.5;",
    "  if (uMode > 3.5) lit = mod(floor(flags / 4.0), 2.0) > 0.5;",
    "  float w = sin(vUv.y * 6.28318530718) * 0.70710678118;",
    "  if (uSliceOn > 0.5 && abs(w - uSliceW) < 0.045) lit = true;",
    "  vec3 fill = vec3(0.018, 0.016, 0.014);",
    "  if (start) fill = vec3(0.98, 0.70, 0.05);",
    "  else if (chosen) fill = vec3(0.55, 0.36, 0.06);",
    "  else if (lit) fill = vec3(0.78, 0.48, 0.04);",
    "  vec3 gold = vec3(1.0, 0.74, 0.16);",
    "  vec3 col = mix(fill, gold, edge);",
    "  col += gold * glow * (lit || start ? 0.42 : 0.16);",
    "  float facing = dot(normalize(vNormalW), normalize(cameraPosition - vWorld));",
    "  float rim = pow(1.0 - abs(facing), 2.2);",
    "  col += gold * rim * 0.32;",
    "  float showNum = smoothstep(0.02, 0.28, facing);",
    "  float ink = 0.0;",
    "  if (showNum > 0.01) {",
    "    vec2 centreXY = vec2(rounded.x * 1.73205080757 + rounded.y * 0.86602540378, rounded.y * 1.5);",
    "    vec2 local = xy - centreXY;",
    "    local.x = -local.x;",
    "    float digits = shown >= 1000.0 ? 4.0 : shown >= 100.0 ? 3.0 : shown >= 10.0 ? 2.0 : 1.0;",
    "    float dw = digits > 3.5 ? 0.30 : 0.36;",
    "    float dh = 0.78;",
    "    for (int i = 0; i < 4; i++) {",
    "      if (float(i) >= digits) continue;",
    "      float place = digits - 1.0 - float(i);",
    "      float div = pow(10.0, place);",
    "      float digit = floor(mmod(floor(shown / div + 0.001), 10.0));",
    "      float ox = (float(i) - (digits - 1.0) * 0.5) * dw;",
    "      vec2 duv = vec2((local.x - ox) / dw + 0.5, 0.5 - local.y / dh);",
    "      ink = max(ink, digitSample(digit, duv));",
    "    }",
    "  }",
    "  vec3 numCol = (start || chosen || lit) ? vec3(0.12, 0.07, 0.01) : vec3(1.0, 0.95, 0.84);",
    "  col = mix(col, numCol, ink * showNum * (1.0 - edge * 0.2));",
    "  if (uLaniakea > 0.5) col *= 0.82;",
    "  float alpha = (start || lit || chosen) ? 0.96 : 0.78;",
    "  alpha = mix(alpha, 0.98, edge);",
    "  gl_FragColor = vec4(col, alpha);",
    "}"
  ].join("\n");

  var material = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: vertexShader,
    fragmentShader: fragmentShader,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true
  });

  function makeTorusGeometry() {
    var segU = window.innerWidth < 500 ? 120 : 160;
    var segV = window.innerWidth < 500 ? 60 : 80;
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
  var flowLights = null;

  var lineVertex = [
    "uniform float uView4;",
    "uniform float uRot4;",
    "uniform float uMajor;",
    "uniform float uMinor;",
    "uniform float uFit4;",
    "attribute float aSide;",
    "attribute float aFade;",
    "attribute vec2 aNext;",
    "varying float vFade;",
    "varying float vSide;",
    surfaceGLSL,
    "void main(){",
    "  vFade = aFade;",
    "  vSide = aSide;",
    "  vec3 p = surfacePoint(uv);",
    "  vec3 p2 = surfacePoint(aNext);",
    "  vec3 n = surfaceNormal(uv);",
    "  vec3 tangent = p2 - p;",
    "  if (length(tangent) < 0.00001) tangent = vec3(0.0, 1.0, 0.0);",
    "  tangent = normalize(tangent);",
    "  vec3 side = cross(tangent, n);",
    "  if (length(side) < 0.00001) side = vec3(1.0, 0.0, 0.0);",
    "  side = normalize(side);",
    "  vec3 pos = p + n * 0.008 + side * aSide * 0.0065;",
    "  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(pos, 1.0);",
    "}"
  ].join("\n");

  var lineFragment = [
    "precision highp float;",
    "uniform vec3 uColor;",
    "varying float vFade;",
    "varying float vSide;",
    "void main(){",
    "  float core = 1.0 - smoothstep(0.15, 1.0, abs(vSide));",
    "  float glow = 1.0 - smoothstep(0.0, 1.0, abs(vSide));",
    "  float alpha = (core * 0.95 + glow * 0.35) * vFade;",
    "  if (alpha < 0.02) discard;",
    "  gl_FragColor = vec4(uColor * (0.75 + core * 0.55), alpha);",
    "}"
  ].join("\n");

  function strandGeometry(points, closed, fadeEnds) {
    var geo = new THREE.BufferGeometry();
    var uv = [];
    var next = [];
    var side = [];
    var fade = [];
    var index = [];
    var n = points.length;
    var i;
    for (i = 0; i < n; i++) {
      var pt = points[i];
      var nxt = points[Math.min(n - 1, i + 1)];
      if (closed && i === n - 1) nxt = points[1] || points[0];
      var f = 1;
      if (fadeEnds) {
        var edge = Math.min(pt.t, 1 - pt.t);
        f = Math.max(0, Math.min(1, edge / 0.28));
      }
      uv.push(pt.u, pt.v, pt.u, pt.v);
      next.push(nxt.u, nxt.v, nxt.u, nxt.v);
      side.push(-1, 1);
      fade.push(f, f);
    }
    for (i = 0; i < n - 1; i++) {
      var a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("aNext", new THREE.Float32BufferAttribute(next, 2));
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
    geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
    geo.setAttribute("aFade", new THREE.Float32BufferAttribute(fade, 1));
    geo.setIndex(index);
    return geo;
  }

  function rebuildLines() {
    while (lineGroup.children.length) {
      var child = lineGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }
    if (flowLights) {
      scene.remove(flowLights);
      flowLights.geometry.dispose();
      flowLights.material.dispose();
      flowLights = null;
    }
    var colors = [0x2ee6c7, 0xc084fc, 0xf2a900];
    var phases = [0.02, 0.31, 0.62];
    var shifts = lineKind === "closing" ? [-0.012, 0, 0.012] : [0];
    var lightUV = [];
    var lightT = [];
    var lightPhase = [];
    var lightPhases = [0.04, 0.28, 0.52, 0.76];
    phases.forEach(function (phase, idx) {
      shifts.forEach(function (shift, strand) {
        var line = L.flowLine(lineKind, phase + shift, lineKind === "closing" ? 420 : 980);
        var geo = strandGeometry(line.points, line.closed, !line.closed);
        var mat = new THREE.ShaderMaterial({
          uniforms: {
            uView4: uniforms.uView4,
            uRot4: uniforms.uRot4,
            uMajor: uniforms.uMajor,
            uMinor: uniforms.uMinor,
            uFit4: uniforms.uFit4,
            uColor: { value: new THREE.Color(colors[idx]) }
          },
          vertexShader: lineVertex,
          fragmentShader: lineFragment,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        var meshLine = new THREE.Mesh(geo, mat);
        meshLine.frustumCulled = false;
        meshLine.renderOrder = 2;
        lineGroup.add(meshLine);
        if (strand === (lineKind === "closing" ? 1 : 0)) {
          line.points.forEach(function (pt, pi) {
            if (pi % 6 !== 0) return;
            lightUV.push(pt.u, pt.v);
            lightT.push(pt.t);
            lightPhase.push(lightPhases[idx]);
          });
        }
      });
    });
    lightPhases.forEach(function (phase, idx) {
      if (idx < phases.length) return;
      var line = L.flowLine(lineKind, phases[idx % phases.length], lineKind === "closing" ? 420 : 980);
      line.points.forEach(function (pt, pi) {
        if (pi % 6 !== 0) return;
        lightUV.push(pt.u, pt.v);
        lightT.push(pt.t);
        lightPhase.push(phase);
      });
    });
    var lightGeo = new THREE.BufferGeometry();
    lightGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(lightUV.length / 2 * 3), 3));
    lightGeo.setAttribute("uv", new THREE.Float32BufferAttribute(lightUV, 2));
    lightGeo.setAttribute("aT", new THREE.Float32BufferAttribute(lightT, 1));
    lightGeo.setAttribute("aPhase", new THREE.Float32BufferAttribute(lightPhase, 1));
    var lightMat = new THREE.ShaderMaterial({
      uniforms: {
        uView4: uniforms.uView4,
        uRot4: uniforms.uRot4,
        uMajor: uniforms.uMajor,
        uMinor: uniforms.uMinor,
        uFit4: uniforms.uFit4,
        uFlowT: { value: 0 },
        uOn: { value: 0 }
      },
      vertexShader: [
        "uniform float uView4;",
        "uniform float uRot4;",
        "uniform float uMajor;",
        "uniform float uMinor;",
        "uniform float uFit4;",
        "uniform float uFlowT;",
        "uniform float uOn;",
        "attribute float aT;",
        "attribute float aPhase;",
        "varying float vGlow;",
        surfaceGLSL,
        "void main(){",
        "  float d = abs(fract(aT - uFlowT - aPhase + 1.0));",
        "  d = min(d, 1.0 - d);",
        "  vGlow = uOn * (1.0 - smoothstep(0.0, 0.07, d));",
        "  vec3 p = surfacePoint(uv) + surfaceNormal(uv) * 0.012;",
        "  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);",
        "  gl_Position = projectionMatrix * mv;",
        "  gl_PointSize = vGlow > 0.04 ? 13.0 : 0.0;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "precision highp float;",
        "varying float vGlow;",
        "void main(){",
        "  vec2 c = gl_PointCoord - vec2(0.5);",
        "  float r = length(c);",
        "  if (r > 0.5 || vGlow < 0.05) discard;",
        "  float a = (1.0 - smoothstep(0.08, 0.5, r)) * min(1.0, vGlow * 1.35);",
        "  gl_FragColor = vec4(1.0, 0.96, 0.82, a);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending
    });
    flowLights = new THREE.Points(lightGeo, lightMat);
    flowLights.frustumCulled = false;
    flowLights.renderOrder = 3;
    scene.add(flowLights);
  }

  var laniakea = null;
  function ensureLaniakea() {
    if (laniakea) return;
    laniakea = new THREE.Group();
    var dustCount = 700;
    var dustPos = new Float32Array(dustCount * 3);
    var i;
    for (i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 9;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 5.5;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 7;
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    laniakea.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xd7c39a, size: 0.025, transparent: true, opacity: 0.7, depthWrite: false
    })));

    var filPos = [];
    for (i = 0; i < 46; i++) {
      var ax = (Math.random() - 0.5) * 8;
      var ay = (Math.random() - 0.5) * 4.2;
      var az = (Math.random() - 0.5) * 6;
      filPos.push(ax, ay, az, ax + (Math.random() - 0.5) * 1.8, ay + (Math.random() - 0.5) * 1.2, az + (Math.random() - 0.5) * 1.6);
    }
    var filGeo = new THREE.BufferGeometry();
    filGeo.setAttribute("position", new THREE.Float32BufferAttribute(filPos, 3));
    laniakea.add(new THREE.LineSegments(filGeo, new THREE.LineBasicMaterial({
      color: 0x9eb4cc, transparent: true, opacity: 0.38, depthWrite: false
    })));

    var streamCount = 520;
    var streamPos = new Float32Array(streamCount * 3);
    var streamGeo = new THREE.BufferGeometry();
    streamGeo.setAttribute("position", new THREE.BufferAttribute(streamPos, 3));
    var streams = new THREE.Points(streamGeo, new THREE.PointsMaterial({
      color: 0xb8f4ff, size: 0.07, transparent: true, opacity: 1, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending
    }));
    streams.userData.seeds = [];
    for (i = 0; i < streamCount; i++) {
      streams.userData.seeds.push({
        a: Math.random() * Math.PI * 2,
        r: 3.1 + Math.random() * 1.8,
        y: 0.8 + Math.random() * 1.8,
        s: 0.12 + Math.random() * 0.28,
        t: Math.random(),
        bend: 0.4 + Math.random() * 0.8
      });
    }
    laniakea.add(streams);
    laniakea.userData.streams = streams;

    var strandPos = [];
    for (i = 0; i < 22; i++) {
      var ang = (i / 22) * Math.PI * 2;
      var prev = null;
      for (var k = 0; k <= 28; k++) {
        var t = k / 28;
        var radius = t < 0.62 ? 5.2 - t * 7.6 : 0.18;
        var y = t < 0.62 ? 2.15 - t * 2.4 : 0.66 - (t - 0.62) * 7.2;
        var bend = Math.sin(Math.min(1, t / 0.58) * Math.PI) * 0.85;
        var p = {
          x: Math.cos(ang) * radius + Math.cos(ang + 1.2) * bend * (1 - t),
          y: y,
          z: Math.sin(ang) * radius + Math.sin(ang + 1.2) * bend * (1 - t)
        };
        if (prev) strandPos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
      }
    }
    var strandGeo = new THREE.BufferGeometry();
    strandGeo.setAttribute("position", new THREE.Float32BufferAttribute(strandPos, 3));
    laniakea.add(new THREE.LineSegments(strandGeo, new THREE.LineBasicMaterial({
      color: 0x9af0ff, transparent: true, opacity: 0.9, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending
    })));

    laniakea.visible = false;
    scene.add(laniakea);
  }

  function updateLaniakea(dt) {
    if (!laniakea) return;
    laniakea.visible = view === "laniakea";
    if (!laniakea.visible) return;
    var streams = laniakea.userData.streams;
    var pos = streams.geometry.attributes.position;
    streams.userData.seeds.forEach(function (seed, i) {
      if (!reduceMotion) seed.t += dt * seed.s;
      var t = seed.t % 1;
      var radius = t < 0.62 ? seed.r * (1 - t / 0.62) + 0.22 : 0.16;
      var y = t < 0.62 ? seed.y * (1 - t * 0.55) + 0.35 : 0.7 - (t - 0.62) * 7.0;
      var bend = Math.sin(Math.min(1, t / 0.62) * Math.PI) * seed.bend;
      pos.setXYZ(
        i,
        Math.cos(seed.a) * radius + Math.cos(seed.a + 1.1) * bend,
        y,
        Math.sin(seed.a) * radius + Math.sin(seed.a + 1.1) * bend
      );
    });
    pos.needsUpdate = true;
  }

  function addStarDust() {
    var count = 180;
    var positions = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    var stars = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xf0e2c4, size: 0.018, transparent: true, opacity: 0.45, depthWrite: false
    }));
    scene.add(stars);
  }
  addStarDust();

  function fitDistance() {
    var stage = document.getElementById("nb-stage");
    var aspect = Math.max(0.55, stage.clientWidth / Math.max(1, stage.clientHeight));
    var base = view === "slice" ? 5.35 : (view === "laniakea" ? 7.35 : 6.35);
    if (aspect >= 1.2) return base;
    var radius = view === "slice" ? 2.05 : (MAJOR + MINOR + 0.28);
    var vHalf = Math.tan(camera.fov * Math.PI / 360);
    var needH = radius / (vHalf * aspect);
    return Math.min(9.2, Math.max(base, needH * 1.22));
  }

  function resize() {
    var stage = document.getElementById("nb-stage");
    var w = Math.max(280, stage.clientWidth);
    var h = Math.max(240, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (Math.abs(dist - homeDist) < 0.08) {
      homeDist = fitDistance();
      dist = homeDist;
    }
    needsDraw = true;
  }

  function placeCamera() {
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(0, view === "laniakea" ? -0.06 : -0.18, 0);
  }

  function projectPoint(p, rect) {
    var v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height,
      z: v.z
    };
  }

  function donutBounds(rect) {
    var minX = rect.width;
    var maxX = 0;
    var minY = rect.height;
    var maxY = 0;
    var i;
    for (i = 0; i < 48; i++) {
      var u = i / 48;
      [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].forEach(function (v) {
        var p = L.projectSurface(u, v, view === "slice", rot4, uniforms.uFit4.value, MAJOR, MINOR);
        var s = projectPoint(p, rect);
        if (s.z > 1) return;
        minX = Math.min(minX, s.x);
        maxX = Math.max(maxX, s.x);
        minY = Math.min(minY, s.y);
        maxY = Math.max(maxY, s.y);
      });
    }
    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
  }

  function tileHidden(u, v, rect) {
    var fit = uniforms.uFit4.value;
    var view4 = view === "slice";
    var p = L.projectSurface(u, v, view4, rot4, fit, MAJOR, MINOR);
    var s = projectPoint(p, rect);
    var i;
    var j;
    for (i = 0; i < 48; i++) {
      for (j = 0; j < 24; j++) {
        var q = L.projectSurface(i / 48, j / 24, view4, rot4, fit, MAJOR, MINOR);
        var t = projectPoint(q, rect);
        if (Math.hypot(t.x - s.x, t.y - s.y) > 22) continue;
        if (t.z < s.z - 0.0015) return true;
      }
    }
    return false;
  }

  function labelTarget(item, rect) {
    var p;
    if (item.flow) {
      var line = L.flowLine(lineKind, 0.31, 240);
      var best = null;
      var cam = camera.position;
      line.points.forEach(function (pt) {
        var pos = L.projectSurface(pt.u, pt.v, view === "slice", rot4, uniforms.uFit4.value, MAJOR, MINOR);
        var s = projectPoint(pos, rect);
        if (s.z > 1 || s.z < -1) return;
        var dx = pos.x - cam.x;
        var dy = pos.y - cam.y;
        var dz = pos.z - cam.z;
        var d = dx * dx + dy * dy + dz * dz;
        if (!best || d < best.d) best = { x: s.x, y: s.y, z: s.z, d: d };
      });
      return best;
    }
    var uv = L.uvFromAxial(item.q, item.r);
    p = L.projectSurface(uv.u, uv.v, view === "slice", rot4, uniforms.uFit4.value, MAJOR, MINOR);
    return projectPoint(p, rect);
  }

  function updateLabels() {
    if (!labelsEl || window.innerWidth <= 900) return;
    labelsEl.innerHTML = "";
    if (dist < homeDist * 0.86 || view === "laniakea") return;
    var startUV = L.uvFromAxial(0, 0);
    var startHidden = tileHidden(startUV.u, startUV.v, canvas.getBoundingClientRect());
    var items = [
      { text: "Start tile 0", sub: startHidden ? "On the far side of this turn" : "Lit gold at the front", q: 0, r: 0, side: "left" },
      { text: "2-torus", sub: "Closed honeycomb, no seam", q: 6, r: 2, side: "left" },
      { text: "Flow lines", sub: lineKind === "closing" ? "3 to 2, closes" : "Golden ratio, open", flow: true, side: "right" }
    ];
    var rect = canvas.getBoundingClientRect();
    var bounds = donutBounds(rect);
    var placed = [];
    items.forEach(function (item) {
      var target = labelTarget(item, rect);
      if (!target || target.z > 1) return;
      if (item.q === 0 && item.r === 0 && startHidden) target = null;
      var lx = item.side === "right" ? Math.max(10, rect.width - 158) : 10;
      var ly = item.side === "right" ? 10 : 10 + placed.length * 48;
      if (lx < bounds.maxX && lx + 148 > bounds.minX) {
        ly = Math.max(8, Math.min(ly, bounds.minY - 50));
        if (ly + 42 > bounds.minY) ly = 8;
      }
      var clash = placed.some(function (box) {
        return Math.abs(box.y - ly) < 42 && Math.abs(box.x - lx) < 150;
      });
      if (clash) ly = Math.min(rect.height - 48, ly + 46);
      if (ly + 40 > bounds.minY && lx + 148 > bounds.minX && lx < bounds.maxX) {
        lx = item.side === "right" ? Math.max(bounds.maxX + 8, rect.width - 158) : 8;
      }
      placed.push({ x: lx, y: ly });
      var el = document.createElement("div");
      el.className = "nb-label";
      el.style.left = lx + "px";
      el.style.top = ly + "px";
      el.innerHTML = "<strong>" + item.text + "</strong>" + item.sub;
      labelsEl.appendChild(el);
      if (!target) return;
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "nb-label");
      svg.setAttribute("viewBox", "0 0 " + rect.width + " " + rect.height);
      svg.setAttribute("width", String(rect.width));
      svg.setAttribute("height", String(rect.height));
      svg.style.left = "0";
      svg.style.top = "0";
      svg.style.width = rect.width + "px";
      svg.style.height = rect.height + "px";
      var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      var x1 = item.side === "right" ? lx : lx + 148;
      var y1 = ly + 16;
      var dx = target.x - x1;
      var dy = target.y - y1;
      var len = Math.hypot(dx, dy) || 1;
      var pull = Math.min(12, len * 0.08);
      line.setAttribute("x1", String(x1));
      line.setAttribute("y1", String(y1));
      line.setAttribute("x2", String(target.x - dx / len * pull));
      line.setAttribute("y2", String(target.y - dy / len * pull));
      line.setAttribute("stroke", "rgba(242,169,0,.8)");
      line.setAttribute("stroke-width", "1.2");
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
    hold4 = true;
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
      if (drag.pinch) dist = Math.min(10.2, Math.max(3.3, dist * (drag.pinch / pinch)));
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
      pitch = Math.max(-0.15, Math.min(1.2, pitch + dy * 0.008));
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
    dist = Math.min(10.2, Math.max(3.3, dist + ev.deltaY * 0.002));
    needsDraw = true;
  }, { passive: false });
  canvas.addEventListener("keydown", function (ev) {
    if (ev.key === "ArrowLeft") { yaw -= 0.08; needsDraw = true; ev.preventDefault(); }
    if (ev.key === "ArrowRight") { yaw += 0.08; needsDraw = true; ev.preventDefault(); }
    if (ev.key === "ArrowUp") { pitch = Math.min(1.2, pitch + 0.06); needsDraw = true; ev.preventDefault(); }
    if (ev.key === "ArrowDown") { pitch = Math.max(-0.15, pitch - 0.06); needsDraw = true; ev.preventDefault(); }
    if (ev.key === "+" || ev.key === "=") { dist = Math.max(3.3, dist - 0.2); needsDraw = true; }
    if (ev.key === "-" || ev.key === "_") { dist = Math.min(10.2, dist + 0.2); needsDraw = true; }
    if (ev.key === "Enter" && selected) playTile(selected);
  });

  function setView(next) {
    view = next;
    document.getElementById("nb-view-torus").setAttribute("aria-pressed", next === "torus" ? "true" : "false");
    document.getElementById("nb-view-slice").setAttribute("aria-pressed", next === "slice" ? "true" : "false");
    document.getElementById("nb-view-laniakea").setAttribute("aria-pressed", next === "laniakea" ? "true" : "false");
    uniforms.uView4.value = next === "slice" ? 1 : 0;
    uniforms.uSliceOn.value = next === "slice" ? 1 : 0;
    uniforms.uLaniakea.value = next === "laniakea" ? 1 : 0;
    lineGroup.visible = next !== "laniakea";
    if (flowLights) flowLights.visible = next !== "laniakea";
    if (laniakeaNote) laniakeaNote.hidden = next !== "laniakea";
    if (next === "laniakea") ensureLaniakea();
    if (next === "slice") {
      yaw = 0.2;
      pitch = 0.62;
      homeDist = 5.35;
      dist = homeDist;
      setStatus("Dimensional slice. Drag or use Turn in 4D. The w slider lights a slice.");
    } else if (next === "laniakea") {
      yaw = Math.PI / 2;
      pitch = 0.36;
      homeDist = 6.15;
      dist = homeDist;
      setStatus("Laniakea Flow. Artwork inspired by Laniakea and the Great Attractor.");
    } else {
      yaw = Math.PI / 2;
      pitch = 0.30;
      homeDist = 6.35;
      dist = homeDist;
      setStatus("Torus view. Drag to turn. Tap a hexagon to hear it.");
    }
    hold4 = true;
    homeDist = fitDistance();
    dist = homeDist;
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
  document.getElementById("nb-zoom-in").addEventListener("click", function () { dist = Math.max(3.3, dist - 0.28); needsDraw = true; });
  document.getElementById("nb-zoom-out").addEventListener("click", function () { dist = Math.min(10.2, dist + 0.28); needsDraw = true; });
  document.querySelectorAll("[data-mode]").forEach(function (btn) {
    btn.addEventListener("click", function () { setMode(btn.getAttribute("data-mode")); });
  });
  document.getElementById("nb-line-close").addEventListener("click", function () { setLine("closing"); });
  document.getElementById("nb-line-open").addEventListener("click", function () { setLine("golden"); });
  playBtn.addEventListener("click", function () {
    flowOn = !flowOn;
    playBtn.setAttribute("aria-pressed", flowOn ? "true" : "false");
    playBtn.textContent = flowOn ? "Pause flow" : "Start Flow Simulation";
    if (flowLights) flowLights.material.uniforms.uOn.value = flowOn ? 1 : 0;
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
    hold4 = true;
    uniforms.uRot4.value = rot4;
    uniforms.uFit4.value = L.fit4(rot4);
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
      uniforms.uFit4.value = L.fit4(rot4);
      uniforms.uRot4.value = rot4;
    }
    if (view === "slice" && !reduceMotion && !drag && !hold4) {
      rot4 += dt * 0.18;
      uniforms.uRot4.value = rot4;
      uniforms.uFit4.value = L.fit4(rot4);
      if (turnSlider && document.activeElement !== turnSlider) {
        turnSlider.value = String(Math.round(((rot4 * 180 / Math.PI) % 360 + 360) % 360));
      }
    }
    if (flowOn && !reduceMotion) flowT = (flowT + dt * 0.18) % 1;
    if (flowLights) {
      flowLights.visible = flowOn && view !== "laniakea";
      flowLights.material.uniforms.uFlowT.value = flowT;
      flowLights.material.uniforms.uOn.value = flowOn ? 1 : 0;
    }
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
  homeDist = fitDistance();
  dist = homeDist;
  rebuildLines();
  refreshPanels();
  selectTile(selected, false);
  setStatus("Torus view. Drag to turn. Tap a hexagon to hear it.");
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
    rot4: function () { return rot4; },
    radii: function () { return { major: MAJOR, minor: MINOR, ratio: MAJOR / MINOR }; },
    view: function () { return view; }
  };
})();
