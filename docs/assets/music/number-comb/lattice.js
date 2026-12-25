/* Number Comb lattice.
   Axial hexes (q, r). Neighbours include (1, -1).
   The sheet wraps on the periods (48, 0) and (-8, 23): 1104 tiles, no seam. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NumberCombLattice = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var PERIOD_A = { q: 48, r: 0 };
  var PERIOD_B = { q: -8, r: 23 };
  var TILES = 1104;
  var COUNT_Q = 391;
  var COUNT_R = 712;
  var SQRT3 = Math.sqrt(3);
  var DIRS = [
    [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]
  ];
  var PHI = (1 + Math.sqrt(5)) / 2;
  var W_RADIUS = 1 / Math.sqrt(2);

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function wrap(q, r) {
    var rr = mod(r, PERIOD_B.r);
    var turns = (r - rr) / PERIOD_B.r;
    var qq = mod(q - turns * PERIOD_B.q, PERIOD_A.q);
    return { q: qq, r: rr };
  }

  function key(q, r) {
    var w = wrap(q, r);
    return w.q + "," + w.r;
  }

  function axialToXY(q, r) {
    return {
      x: SQRT3 * (q + r / 2),
      y: 1.5 * r
    };
  }

  function xyToAxial(x, y) {
    return {
      q: (SQRT3 / 3) * x - y / 3,
      r: (2 / 3) * y
    };
  }

  function cubeRound(q, r) {
    var s = -q - r;
    var rq = Math.round(q);
    var rr = Math.round(r);
    var rs = Math.round(s);
    var dq = Math.abs(rq - q);
    var dr = Math.abs(rr - r);
    var ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    return { q: rq, r: rr };
  }

  function periodXY() {
    return {
      a: axialToXY(PERIOD_A.q, PERIOD_A.r),
      b: axialToXY(PERIOD_B.q, PERIOD_B.r)
    };
  }

  function uvFromAxial(q, r) {
    var p = periodXY();
    var xy = axialToXY(q, r);
    var det = p.a.x * p.b.y - p.a.y * p.b.x;
    return {
      u: (xy.x * p.b.y - xy.y * p.b.x) / det,
      v: (p.a.x * xy.y - p.a.y * xy.x) / det
    };
  }

  function axialFromUV(u, v) {
    var p = periodXY();
    var x = u * p.a.x + v * p.b.x;
    var y = u * p.a.y + v * p.b.y;
    return xyToAxial(x, y);
  }

  function countAt(q, r) {
    return mod(COUNT_Q * q + COUNT_R * r, TILES);
  }

  function clockAt(q, r) {
    return mod(countAt(q, r), 12);
  }

  function clockShown(q, r) {
    var c = clockAt(q, r);
    return c === 0 ? 12 : c;
  }

  function powerAt(q, r) {
    var clock = clockAt(q, r);
    var value = 1;
    var i;
    for (i = 0; i < clock; i++) value = (value * 2) % 13;
    return value;
  }

  function isPrime(n) {
    var x = Math.floor(Number(n));
    if (x < 2) return false;
    if (x === 2 || x === 3) return true;
    if (x % 2 === 0 || x % 3 === 0) return false;
    var d;
    for (d = 5; d * d <= x; d += 6) {
      if (x % d === 0 || x % (d + 2) === 0) return false;
    }
    return true;
  }

  function is369(q, r) {
    var c = clockShown(q, r);
    return c === 3 || c === 6 || c === 9 || c === 12;
  }

  function isPowerMatch(q, r) {
    var p = powerAt(q, r);
    return p === 1 || p === 2 || p === 4 || p === 8;
  }

  function pitchForTile(q, r) {
    return mod(2 + clockAt(q, r), 12);
  }

  function shownNumber(q, r, mode) {
    if (mode === "clock" || mode === "369") return clockShown(q, r);
    if (mode === "powers") return powerAt(q, r);
    return countAt(q, r);
  }

  function tiles() {
    var out = [];
    var r;
    var q;
    for (r = 0; r < PERIOD_B.r; r++) {
      for (q = 0; q < PERIOD_A.q; q++) {
        out.push({
          q: q,
          r: r,
          n: countAt(q, r),
          clock: clockAt(q, r),
          clockShown: clockShown(q, r),
          power: powerAt(q, r),
          prime: isPrime(countAt(q, r)),
          cross: is369(q, r),
          powerMatch: isPowerMatch(q, r),
          pitch: pitchForTile(q, r)
        });
      }
    }
    return out;
  }

  function neighbours(q, r) {
    return DIRS.map(function (d) {
      return wrap(q + d[0], r + d[1]);
    });
  }

  function windingPath() {
    var path = [];
    var q = 0;
    var r = 0;
    var i;
    for (i = 0; i < TILES; i++) {
      var w = wrap(q, r);
      path.push({ q: w.q, r: w.r, n: countAt(w.q, w.r), step: i });
      q -= 1;
      r -= 1;
    }
    return path;
  }

  function torusPoint(u, v, major, minor) {
    var theta = u * Math.PI * 2;
    var phi = v * Math.PI * 2;
    var radial = major + minor * Math.cos(phi);
    return {
      x: radial * Math.cos(theta),
      y: minor * Math.sin(phi),
      z: radial * Math.sin(theta)
    };
  }

  function cliffordPoint(u, v) {
    var a = u * Math.PI * 2;
    var b = v * Math.PI * 2;
    var s = Math.SQRT1_2;
    return {
      x: Math.cos(a) * s,
      y: Math.sin(a) * s,
      z: Math.cos(b) * s,
      w: Math.sin(b) * s
    };
  }

  function rotate4(p, angle) {
    var c = Math.cos(angle);
    var s = Math.sin(angle);
    return {
      x: c * p.x - s * p.w,
      y: p.y,
      z: p.z,
      w: s * p.x + c * p.w
    };
  }

  function stereoProject(p) {
    var denom = 1 - p.w;
    if (Math.abs(denom) < 0.14) denom = denom < 0 ? -0.14 : 0.14;
    var x = p.x / denom;
    var y = p.y / denom;
    var z = p.z / denom;
    var len = Math.hypot(x, y, z);
    var limit = 24;
    if (len > limit) {
      var k = limit / len;
      x *= k;
      y *= k;
      z *= k;
    }
    return { x: x, y: y, z: z };
  }

  function sliceW(v) {
    return Math.sin(v * Math.PI * 2) * W_RADIUS;
  }

  function pickFromUV(u, v) {
    var axial = axialFromUV(u, v);
    var rounded = cubeRound(axial.q, axial.r);
    var tile = wrap(rounded.q, rounded.r);
    tile.n = countAt(tile.q, tile.r);
    return tile;
  }

  function flowLine(kind, phase, samples) {
    var pts = [];
    var n = samples || 720;
    var i;
    var closed = kind === "closing";
    var du;
    var dv;
    if (closed) {
      du = 2;
      dv = 3;
    } else {
      du = 1;
      dv = PHI;
    }
    var span = closed ? 1 : 7.5;
    for (i = 0; i <= n; i++) {
      var t = (i / n) * span;
      var u = phase + t * du;
      var v = phase * 0.37 + t * dv;
      if (closed) {
        u = u - Math.floor(u);
        v = v - Math.floor(v);
      }
      pts.push({ u: u, v: v, t: i / n });
    }
    if (closed) {
      pts[pts.length - 1] = { u: pts[0].u, v: pts[0].v, t: 1 };
    }
    return { closed: closed, points: pts };
  }

  function lineEndsMeet(line) {
    var a = line.points[0];
    var b = line.points[line.points.length - 1];
    var du = Math.abs(a.u - b.u);
    var dv = Math.abs(a.v - b.v);
    du = du - Math.floor(du);
    dv = dv - Math.floor(dv);
    du = Math.min(du, 1 - du);
    dv = Math.min(dv, 1 - dv);
    return du < 1e-6 && dv < 1e-6;
  }

  return {
    PERIOD_A: PERIOD_A,
    PERIOD_B: PERIOD_B,
    TILES: TILES,
    DIRS: DIRS,
    PHI: PHI,
    W_RADIUS: W_RADIUS,
    mod: mod,
    wrap: wrap,
    key: key,
    axialToXY: axialToXY,
    xyToAxial: xyToAxial,
    cubeRound: cubeRound,
    periodXY: periodXY,
    uvFromAxial: uvFromAxial,
    axialFromUV: axialFromUV,
    countAt: countAt,
    clockAt: clockAt,
    clockShown: clockShown,
    powerAt: powerAt,
    isPrime: isPrime,
    is369: is369,
    isPowerMatch: isPowerMatch,
    pitchForTile: pitchForTile,
    shownNumber: shownNumber,
    tiles: tiles,
    neighbours: neighbours,
    windingPath: windingPath,
    torusPoint: torusPoint,
    cliffordPoint: cliffordPoint,
    rotate4: rotate4,
    stereoProject: stereoProject,
    sliceW: sliceW,
    pickFromUV: pickFromUV,
    flowLine: flowLine,
    lineEndsMeet: lineEndsMeet
  };
});
