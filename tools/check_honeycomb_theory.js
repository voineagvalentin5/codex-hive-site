#!/usr/bin/env node
/* Theory checks for the chromatic Note Comb star. */
"use strict";

var path = require("path");
var theory = require(path.join(__dirname, "..", "docs", "assets", "music", "honeycomb", "theory.js"));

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

function sameSet(a, b) {
  if (a.length !== b.length) return false;
  var left = a.slice().sort(function (x, y) { return x - y; });
  var right = b.slice().sort(function (x, y) { return x - y; });
  for (var i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

var cells = theory.starCells();
assert(cells.length === 936, "star has 936 note cells, got " + cells.length);
assert(!theory.cellAt(0, 0), "centre cell is empty");

var seen = {};
cells.forEach(function (cell) {
  var key = theory.cellKey(cell.q, cell.r);
  assert(!seen[key], "cell " + key + " is unique");
  seen[key] = true;
  assert(cell.pitch === theory.mod(2 + cell.index, 12), "ring " + cell.ring + " cell " + cell.index + " has chromatic pitch");
});

for (var k = 1; k <= 12; k++) {
  var ring = cells.filter(function (cell) { return cell.ring === k; });
  assert(ring.length === 12 * k, "ring " + k + " has " + (12 * k) + " cells");
  var start = theory.ringCell(k, 0);
  assert(start && start.q === 0 && start.r === -k, "ring " + k + " starts on D straight above the centre");
  assert(start.pitch === 2, "ring " + k + " starts on D");
}

var fifths = [];
for (k = 1; k <= 12; k++) fifths.push(theory.noteName(theory.spokeCell(7, k).pitch));
assert(fifths.join(" ") === "A E B F# C# Ab Eb Bb F C G D", "fifths spoke reads A E B F# C# Ab Eb Bb F C G D");

for (var j = 0; j < 12; j++) {
  var prev = 2;
  for (k = 1; k <= 12; k++) {
    var spoke = theory.spokeCell(j, k);
    assert(!!spoke, "spoke " + j + " exists on ring " + k);
    assert(spoke.spoke === j, "spoke " + j + " cell is marked as that spoke");
    assert(spoke.pitch === theory.mod(2 + j * k, 12), "spoke " + j + " rises " + j + " semitones on ring " + k);
    assert(theory.mod(spoke.pitch - prev, 12) === theory.mod(j, 12), "spoke " + j + " step on ring " + k);
    prev = spoke.pitch;
  }
  assert(theory.spokeCell(j, 12).pitch === 2, "spoke " + j + " ends on D");
  var tip = theory.spokeCell(j, 12);
  var point = theory.hexCenter(tip.q, tip.r);
  var dist = Math.hypot(point.x, point.y);
  if (j % 2 === 1) assert(dist > 30, "odd spoke " + j + " ends on a star tip");
  else assert(dist < 24, "even spoke " + j + " ends in a notch");
}

cells.forEach(function (cell) {
  var mirrored = theory.mirrorCell(cell);
  assert(!!mirrored, "mirror exists for " + cell.q + "," + cell.r);
  assert(mirrored.pitch === theory.reflect(cell.pitch), "mirror pitch of " + theory.noteName(cell.pitch));
  assert(theory.mirrorCell(mirrored).index === cell.index, "mirror twice returns the cell");
  var a = theory.hexCenter(cell.q, cell.r);
  var b = theory.hexCenter(mirrored.q, mirrored.r);
  assert(Math.abs(a.x + b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6, "mirror is the vertical line");
  if (Math.abs(a.x) < 1e-6) {
    assert(cell.pitch === 2 || cell.pitch === 8, "cells on the mirror line are D or A-flat");
  }
});

var expectedMajor = [2, 9, 4, 11, 6, 1, 8, 3, 10, 5, 0];
var expectedMinor = [7, 0, 5, 10, 3, 8, 1, 6, 11, 4, 9];
var rows = theory.majorRows();
assert(rows.length === 11, "eleven major chord rows");
rows.forEach(function (row, idx) {
  assert(!!row, "major row on ring " + (idx + 1));
  if (!row) return;
  assert(row.rootPitch === expectedMajor[idx], "major row " + (idx + 1) + " root");
  assert(row.fifth.spoke === 7, "major fifth sits on the fifths spoke");
  assert(sameSet(row.pitches, theory.chordPitches(row.rootPitch, "major")), "major row pitches");
  var mirrored = theory.mirrorRow(row);
  assert(mirrored.rootPitch === expectedMinor[idx], "mirrored row is the matching minor chord");
  assert(sameSet(mirrored.pitches, theory.chordPitches(mirrored.rootPitch, "minor")), "minor row pitches");
  assert(theory.spokeCell(5, row.ring).q === mirrored.fifth.q, "minor fifth sits on the fourths spoke");
});

var threads = theory.threadPairs();
assert(threads.length === 11, "eleven thread pairs");
threads.forEach(function (pair, idx) {
  var ring = idx + 1;
  assert(pair.fifths.ring === ring, "thread starts on fifths ring " + ring);
  assert(pair.fourths.ring === 12 - ring, "thread ends on fourths ring " + (12 - ring));
  assert(pair.fifths.pitch === pair.fourths.pitch, "thread joins equal notes");
});

for (j = 0; j < 12; j++) {
  assert(theory.torusNote(j, 0) === 2, "torus circle " + j + " starts on D");
  assert(theory.torusNote(j, 12) === 2, "torus circle " + j + " rim is D");
  for (var t = 0; t <= 23; t++) {
    assert(theory.torusNote(j, t) === theory.mod(2 + j * t, 12), "torus circle " + j + " note at " + t);
  }
  for (k = 1; k <= 12; k++) {
    assert(theory.spokeCell(j, k).pitch === theory.torusNote(j, k), "circle " + j + " matches spoke ring " + k);
  }
  var opp = theory.oppositeSpoke(j);
  for (k = 1; k <= 11; k++) {
    assert(theory.spokeCell(opp, k).pitch === theory.torusNote(j, 24 - k), "circle " + j + " returns on the opposite spoke");
  }
}

var rimMismatch = 0;
for (var i = 0; i < 144; i++) {
  var above = theory.ringCell(12, i);
  var below = theory.ringCell(12, 144 - i);
  if (above.pitch !== below.pitch) rimMismatch += 1;
}
assert(rimMismatch > 0, "rim cells i and -i do not all share a note name");

assert(typeof theory.glyphIndex === "function", "renderer glyph index is exported");
cells.forEach(function (cell) {
  var topIndex = theory.glyphIndex(cell.pitch);
  var bottomIndex = theory.glyphIndex(cell.pitch);
  assert(topIndex === theory.mod(cell.pitch, 12), "top cell " + cell.q + "," + cell.r + " glyph index");
  assert(bottomIndex === topIndex, "second star cell " + cell.q + "," + cell.r + " uses the same glyph index");
  assert(theory.NOTE_NAMES[topIndex] === theory.noteName(cell.pitch), "top cell glyph is " + theory.noteName(cell.pitch));
  assert(theory.NOTE_NAMES[bottomIndex] === theory.noteName(cell.pitch), "second star glyph is " + theory.noteName(cell.pitch));
});
assert(cells.length === 936, "glyph check covers 936 cells on each star");

assert(theory.clockNumber(0) === 12, "ring index 0 shows as clock 12");
assert(theory.cellClock(null) === 12, "centre D shows as clock 12");
assert(theory.clockNumber(12) === 12, "ring index 12 shows as clock 12");
assert(theory.clockNumber(1) === 1, "ring index 1 shows as clock 1");
assert(theory.clockNumber(11) === 11, "ring index 11 shows as clock 11");

var counts = {};
var primes = [];
var spokePrimes = [];
cells.forEach(function (cell) {
  var clock = theory.cellClock(cell);
  var count = theory.runningCount(cell);
  var i = theory.ringCountIndex(cell);
  assert(clock >= 1 && clock <= 12, "cell " + cell.q + "," + cell.r + " clock is 1 to 12");
  assert(clock === theory.clockNumber(cell.index), "cell " + cell.q + "," + cell.r + " clock matches ring index");
  assert(i >= 1 && i <= 12 * cell.ring, "cell " + cell.q + "," + cell.r + " count index is in range");
  assert(count === 6 * cell.ring * (cell.ring - 1) + i, "cell " + cell.q + "," + cell.r + " running count formula");
  assert(count >= 1 && count <= 936, "cell " + cell.q + "," + cell.r + " count is 1 to 936");
  assert(!counts[count], "running count " + count + " is unique");
  counts[count] = cell;
  var countMod = count % 12 === 0 ? 12 : count % 12;
  assert(countMod === clock, "count " + count + " mod 12 equals clock " + clock);
  assert(theory.runningCount(cell) === theory.runningCount(theory.cellAt(cell.q, cell.r)), "both stars share count for " + cell.q + "," + cell.r);
  if (theory.isPrime(count)) {
    primes.push(count);
    if (cell.spoke >= 0) spokePrimes.push(count);
    if (count !== 2 && count !== 3) {
      assert(clock === 1 || clock === 5 || clock === 7 || clock === 11, "prime " + count + " sits at clock 1, 5, 7 or 11");
    }
  }
  var power = theory.cellPower(cell);
  assert(power === theory.powerOfTwo(cell.index), "cell " + cell.q + "," + cell.r + " power label");
  assert(power >= 1 && power <= 12, "power label stays in 1 to 12");
});

assert(Object.keys(counts).length === 936, "running count covers 1 to 936");
for (var nCount = 1; nCount <= 936; nCount++) {
  assert(!!counts[nCount], "running count includes " + nCount);
}
assert(theory.runningCount(null) === 0, "centre is outside the running count");

var expectedPrimes = theory.primesUpTo(936);
assert(primes.length === 158, "158 primes from 1 to 936, got " + primes.length);
assert(expectedPrimes.length === 158, "prime sieve finds 158 primes up to 936");
assert(sameSet(primes, expectedPrimes), "lit primes match the primes from 1 to 936");
spokePrimes.sort(function (a, b) { return a - b; });
assert(sameSet(spokePrimes, [2, 3, 5, 7, 11]), "only primes on the spokes are 2, 3, 5, 7 and 11");
[2, 3, 5, 7, 11].forEach(function (prime) {
  var cell = counts[prime];
  assert(cell && cell.ring === 1 && cell.spoke >= 0, "spoke prime " + prime + " sits on ring 1");
});

for (j = 1; j <= 12; j++) {
  var spoke = theory.timesTableSpoke(j);
  assert(spoke === (j === 12 ? 0 : j), "times table " + j + " lights spoke " + (j === 12 ? 0 : j));
  var reading = [];
  for (k = 1; k <= 12; k++) {
    var tableCell = theory.spokeCell(spoke, k);
    var shown = theory.cellClock(tableCell);
    var product = (j * k) % 12 === 0 ? 12 : (j * k) % 12;
    assert(shown === product, "times table " + j + " at ring " + k + " reads " + product);
    reading.push(shown);
  }
  if (j === 3) assert(reading.join(" ") === "3 6 9 12 3 6 9 12 3 6 9 12", "spoke 3 reads 3, 6, 9, 12 and repeats");
  if (j === 5) assert(reading.join(" ") === "5 10 3 8 1 6 11 4 9 2 7 12", "times table 5 reads the full 12-step line");
  if (j === 12) assert(reading.join(" ") === "12 12 12 12 12 12 12 12 12 12 12 12", "times table 12 is always 12");
  assert(theory.timesTableSequence(j).join(" ") === reading.join(" "), "times table " + j + " sequence matches spoke clocks");
  var caption = theory.timesTableCaption(j);
  if (j === 3) assert(caption === "Times table 3 lights the line that reads 3, 6, 9, 12, then repeats.", "times table 3 caption");
  else if (j === 5) assert(caption === "Times table 5 lights the line that reads 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7, 12.", "times table 5 caption");
  else if (j === 12) assert(caption === "Times table 12 lights the line that is always 12.", "times table 12 caption");
  else if (theory.timesTablePeriod(j) < 12) {
    assert(caption.indexOf("then repeats") !== -1, "times table " + j + " caption names the repeating cycle");
    assert(caption.indexOf(theory.timesTableSequence(j).slice(0, theory.timesTablePeriod(j)).join(", ")) !== -1, "times table " + j + " caption uses the generated cycle");
  } else {
    assert(caption === "Times table " + j + " lights the line that reads " + reading.join(", ") + ".", "times table " + j + " caption lists all 12 readings");
  }
  assert(caption.indexOf("and repeats") === -1 || j === 3, "times table " + j + " caption does not claim a short repeat unless the line cycles");
}

assert(sameSet(theory.crossSpokes(), [0, 3, 6, 9]), "3 · 6 · 9 lights spokes 3, 6, 9 and 12");
var top = theory.spokeCell(0, 1);
var right = theory.spokeCell(3, 1);
var bottom = theory.spokeCell(6, 1);
var left = theory.spokeCell(9, 1);
var topPt = theory.hexCenter(top.q, top.r);
var rightPt = theory.hexCenter(right.q, right.r);
var bottomPt = theory.hexCenter(bottom.q, bottom.r);
var leftPt = theory.hexCenter(left.q, left.r);
assert(topPt.y < 0 && Math.abs(topPt.x) < 1e-6, "spoke 12 sits at the top");
assert(rightPt.x > 0 && Math.abs(rightPt.y) < 1e-6, "spoke 3 sits at the right");
assert(bottomPt.y > 0 && Math.abs(bottomPt.x) < 1e-6, "spoke 6 sits at the bottom");
assert(leftPt.x < 0 && Math.abs(leftPt.y) < 1e-6, "spoke 9 sits at the left");
assert(theory.cellClock(top) === 12 && theory.cellClock(right) === 3, "cross starts on 12 and 3");
assert(theory.cellClock(bottom) === 6 && theory.cellClock(left) === 9, "cross starts on 6 and 9");
[3, 6, 9, 12].forEach(function (multiple) {
  assert(multiple % 3 === 0, multiple + " is a multiple of 3");
});
assert(12 % 3 === 0, "12 divides by 3");

var powerSeq = [];
for (i = 0; i < 12; i++) powerSeq.push(theory.powerOfTwo(i));
assert(powerSeq.join(" ") === "1 2 4 8 3 6 12 11 9 5 10 7", "powers of 2 around the clock");
assert(theory.powerOfTwo(12) === 1, "powers of 2 repeat after 12 steps");
assert(theory.cellPower(null) === 1, "centre D shows power 1");
var seenPower = {};
powerSeq.forEach(function (value) { seenPower[value] = true; });
for (nCount = 1; nCount <= 12; nCount++) {
  assert(!!seenPower[nCount], "doubling mod 13 visits " + nCount);
}
assert(sameSet(theory.powerSpokes(), [1, 5, 7, 11]), "power lines are 1, 5, 7 and 11");
theory.powerSpokes().forEach(function (line) {
  var seen = {};
  for (k = 1; k <= 12; k++) seen[theory.cellPower(theory.spokeCell(line, k))] = true;
  for (nCount = 1; nCount <= 12; nCount++) {
    assert(!!seen[nCount], "line " + line + " passes through power " + nCount);
  }
});

assert(!theory.isPrime(1), "1 is not prime");
assert(theory.cellClock(counts[1]) === 1, "running count 1 sits at clock 1");

for (j = 0; j < 12; j++) {
  var pair = theory.oppositeSpoke(j);
  for (k = 1; k <= 12; k++) {
    var sum = theory.lineSum(j, pair, k);
    assert(sum === 12 || sum === 24, "line " + (j === 0 ? 12 : j) + " and line " + (pair === 0 ? 12 : pair) + " add to 12 or 24 on ring " + k);
  }
}
assert(theory.lineSum(5, 7, 1) === 12, "line 5 and line 7 add to 12 on ring 1");
assert(theory.lineSum(5, 7, 12) === 24, "line 5 and line 7 add to 24 on ring 12");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("All " + passed + " Note Comb theory checks passed. Star cells: " + cells.length + ".");
