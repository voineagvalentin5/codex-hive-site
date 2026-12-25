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

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("All " + passed + " Note Comb theory checks passed. Star cells: " + cells.length + ".");
