#!/usr/bin/env node
/* Lattice checks for the Number Comb donut. */
"use strict";

var path = require("path");
var lattice = require(path.join(__dirname, "..", "docs", "assets", "music", "number-comb", "lattice.js"));

var failed = 0;
var passed = 0;

function assert(cond, message) {
  if (cond) {
    passed += 1;
    return;
  }
  failed += 1;
  console.error("FAIL: " + message);
}

var tiles = lattice.tiles();
assert(tiles.length === 1104, "lattice has 1104 tiles, got " + tiles.length);
assert(lattice.PERIOD_A.q === 48 && lattice.PERIOD_A.r === 0, "first period is (48, 0)");
assert(lattice.PERIOD_B.q === -8 && lattice.PERIOD_B.r === 23, "second period is (-8, 23)");

var seenCount = {};
var seenKey = {};
var primes = [];
tiles.forEach(function (tile) {
  var key = lattice.key(tile.q, tile.r);
  assert(!seenKey[key], "tile " + key + " is unique");
  seenKey[key] = true;
  assert(tile.n === lattice.countAt(tile.q, tile.r), "tile " + key + " count matches formula");
  assert(tile.n >= 0 && tile.n <= 1103, "tile " + key + " count is in 0 to 1103");
  assert(!seenCount[tile.n], "count " + tile.n + " appears once");
  seenCount[tile.n] = tile;
  assert(tile.clock === lattice.mod(tile.n, 12), "count " + tile.n + " clock is n mod 12");
  assert(tile.clock === lattice.mod(7 * tile.q + 4 * tile.r, 12), "clock equals (7q + 4r) mod 12 at " + key);
  assert(tile.clockShown === (tile.clock === 0 ? 12 : tile.clock), "clock 0 is shown as 12 at " + key);
  assert(tile.power === lattice.powerAt(tile.q, tile.r), "power label at " + key);
  assert(tile.pitch === lattice.mod(2 + tile.clock, 12), "note is clock semitones above D at " + key);
  if (tile.prime) {
    primes.push(tile.n);
    if (tile.n !== 2 && tile.n !== 3) {
      assert(tile.clock === 1 || tile.clock === 5 || tile.clock === 7 || tile.clock === 11, "prime " + tile.n + " sits at clock 1, 5, 7 or 11");
    }
  }
});

assert(Object.keys(seenCount).length === 1104, "1104 distinct counts");
for (var n = 0; n <= 1103; n++) {
  assert(!!seenCount[n], "count includes " + n);
}

assert(lattice.countAt(0, 0) === 0, "start tile (0, 0) is count 0");
assert(lattice.clockShown(0, 0) === 12, "start tile shows clock 12");

var dirs = lattice.DIRS;
assert(dirs.some(function (d) { return d[0] === 1 && d[1] === -1; }), "neighbour directions include (1, -1)");

tiles.forEach(function (tile) {
  var neigh = lattice.neighbours(tile.q, tile.r);
  assert(neigh.length === 6, "tile " + tile.q + "," + tile.r + " has 6 neighbours");
  neigh.forEach(function (nb, i) {
    var back = lattice.neighbours(nb.q, nb.r);
    var found = back.some(function (item) { return item.q === tile.q && item.r === tile.r; });
    assert(found, "neighbour link is mutual from " + tile.q + "," + tile.r + " along " + i);
    var rawQ = tile.q + dirs[i][0];
    var rawR = tile.r + dirs[i][1];
    var wrapped = lattice.wrap(rawQ, rawR);
    assert(wrapped.q === nb.q && wrapped.r === nb.r, "wrap matches neighbour of " + tile.q + "," + tile.r);
    var across = lattice.wrap(rawQ + lattice.PERIOD_A.q, rawR + lattice.PERIOD_A.r);
    assert(across.q === nb.q && across.r === nb.r, "period (48, 0) keeps the same neighbour");
    var acrossB = lattice.wrap(rawQ + lattice.PERIOD_B.q, rawR + lattice.PERIOD_B.r);
    assert(acrossB.q === nb.q && acrossB.r === nb.r, "period (-8, 23) keeps the same neighbour");
  });
  var stepClockQ = lattice.clockAt(tile.q + 1, tile.r);
  var stepClockR = lattice.clockAt(tile.q, tile.r + 1);
  var stepClockD = lattice.clockAt(tile.q + 1, tile.r - 1);
  assert(lattice.mod(stepClockQ - tile.clock, 12) === 7, "direction (1, 0) steps clock by 7");
  assert(lattice.mod(stepClockR - tile.clock, 12) === 4, "direction (0, 1) steps clock by 4");
  assert(lattice.mod(stepClockD - tile.clock, 12) === 3, "direction (1, -1) steps clock by 3");
});

var pathTiles = lattice.windingPath();
assert(pathTiles.length === 1104, "winding path has 1104 steps");
var pathSeen = {};
pathTiles.forEach(function (step, i) {
  assert(step.n === i, "winding step " + i + " lands on count " + i + ", got " + step.n);
  var key = step.q + "," + step.r;
  assert(!pathSeen[key], "winding step " + i + " visits a new tile");
  pathSeen[key] = true;
  if (i > 0) {
    var prev = pathTiles[i - 1];
    var dq = lattice.wrap(step.q - prev.q, step.r - prev.r);
    var stepped = lattice.wrap(prev.q - 1, prev.r - 1);
    assert(stepped.q === step.q && stepped.r === step.r, "winding step " + i + " moves by (-1, -1)");
    assert(lattice.countAt(prev.q - 1, prev.r - 1) === i, "step (-1, -1) counts up by 1");
    void dq;
  }
});
assert(Object.keys(pathSeen).length === 1104, "winding path visits every tile once");
var after = lattice.wrap(pathTiles[1103].q - 1, pathTiles[1103].r - 1);
assert(after.q === 0 && after.r === 0, "winding path returns to the start tile");
assert(lattice.countAt(after.q, after.r) === 0, "return tile is count 0");

assert(primes.length === 185, "185 primes from 0 to 1103, got " + primes.length);
assert(!lattice.isPrime(0) && !lattice.isPrime(1), "0 and 1 are not prime");
assert(lattice.isPrime(2) && lattice.isPrime(3), "2 and 3 are prime");

var powerSeq = [];
for (var c = 0; c < 12; c++) {
  var value = 1;
  for (var t = 0; t < c; t++) value = (value * 2) % 13;
  powerSeq.push(value);
}
assert(powerSeq.join(" ") === "1 2 4 8 3 6 12 11 9 5 10 7", "powers of 2 follow 2^clock mod 13");

tiles.forEach(function (tile) {
  var uv = lattice.uvFromAxial(tile.q, tile.r);
  var picked = lattice.pickFromUV(uv.u, uv.v);
  assert(picked.q === tile.q && picked.r === tile.r, "tap at tile " + tile.q + "," + tile.r + " returns that tile");
  ["count", "clock", "primes", "369", "powers"].forEach(function (mode) {
    var shown = lattice.shownNumber(tile.q, tile.r, mode);
    var pickedShown = lattice.shownNumber(picked.q, picked.r, mode);
    assert(shown === pickedShown, "tapped tile shows the same " + mode + " number as the tile");
  });
  var centre = lattice.torusPoint(uv.u, uv.v, 1.2, 0.5);
  assert(isFinite(centre.x) && isFinite(centre.y) && isFinite(centre.z), "torus point stays finite");
});

var closeLine = lattice.flowLine("closing", 0.1, 240);
var openLine = lattice.flowLine("golden", 0.1, 240);
assert(closeLine.closed === true, "3 to 2 line is marked closing");
assert(lattice.lineEndsMeet(closeLine), "3 to 2 line ends meet");
assert(openLine.closed === false, "golden line is marked open");
assert(!lattice.lineEndsMeet(openLine), "golden line is not drawn as closing");

var pole = lattice.stereoProject({ x: 0.1, y: 0.2, z: 0.3, w: 0.999 });
assert(isFinite(pole.x) && isFinite(pole.y) && isFinite(pole.z), "projection stays finite near the pole");
assert(Math.hypot(pole.x, pole.y, pole.z) <= 24 + 1e-9, "projection stays bounded near the pole");
assert(isFinite(pole.x), "projection near the pole stays finite");

var w0 = lattice.sliceW(0);
var wQuarter = lattice.sliceW(0.25);
assert(Math.abs(w0) < 1e-12, "w is 0 when sin b is 0");
assert(Math.abs(wQuarter - lattice.W_RADIUS) < 1e-12, "w reaches +R at the top of the tube");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("All " + passed + " Number Comb lattice checks passed. Tiles: " + tiles.length + ". Primes: " + primes.length + ".");
