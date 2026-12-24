#!/usr/bin/env node
/* Automated theory checks for the Note Comb honeycomb page. */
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

assert(theory.pitchAt(0, 0) === 0, "origin is C");
assert(theory.reflect(0) === 4, "C reflects to E");
assert(theory.reflect(2) === 2, "D stays put");
assert(theory.reflect(8) === 8, "A-flat stays put");

for (var n = 0; n < 12; n++) {
  assert(theory.reflect(theory.reflect(n)) === n, "reflecting twice returns " + theory.noteName(n));
}

function reflectedChord(root, quality) {
  return theory.chordPitches(root, quality).map(theory.reflect);
}

assert(sameSet(reflectedChord(0, "major"), theory.chordPitches(9, "minor")), "C major becomes A minor");
assert(sameSet(reflectedChord(7, "major"), theory.chordPitches(2, "minor")), "G major becomes D minor");
assert(sameSet(reflectedChord(5, "major"), theory.chordPitches(4, "minor")), "F major becomes E minor");

["major", "minor"].forEach(function (quality) {
  for (var root = 0; root < 12; root++) {
    var flat = theory.findChordCells(root, quality, false);
    var wrapped = theory.findChordCells(root, quality, true);
    assert(!!flat, theory.chordName(root, quality) + " has a flat triangle");
    assert(!!wrapped, theory.chordName(root, quality) + " has a wrapped triangle");
    if (flat) {
      assert(theory.mutuallyTouching(flat, false), theory.chordName(root, quality) + " flat cells touch");
      var pitches = flat.map(function (c) { return theory.pitchAt(c.q, c.r); });
      assert(sameSet(pitches, theory.chordPitches(root, quality)), theory.chordName(root, quality) + " flat pitches match");
    }
    if (wrapped) {
      assert(theory.mutuallyTouching(wrapped, true), theory.chordName(root, quality) + " wrapped cells touch");
    }
  }
});

assert(theory.torusJoinsMatch(), "torus edges join cells with the same note name");
assert(theory.allNotesPresent(), "all 12 notes are present");

for (var r = 0; r < theory.ROWS; r++) {
  assert(theory.pitchAt(0, r) === theory.pitchAt(theory.COLS, r), "left/right join at row " + r);
}
for (var q = 0; q < theory.COLS; q++) {
  assert(theory.pitchAt(q, 0) === theory.pitchAt(q, theory.ROWS), "top/bottom join at column " + q);
}

var fifth = theory.stepFrom(0, 0, "fifth", 1, false);
assert(fifth && theory.pitchAt(fifth.q, fifth.r) === 7, "fifth step from C is G");
var maj = theory.stepFrom(0, 0, "majorThird", 1, false);
assert(maj && theory.pitchAt(maj.q, maj.r) === 4, "major-third step from C is E");
var min = theory.stepFrom(0, 1, "minorThird", 1, false);
assert(min && theory.pitchAt(0, 1) === 4 && theory.pitchAt(min.q, min.r) === 7, "minor-third step from E is G");
var minWrap = theory.stepFrom(0, 0, "minorThird", 1, true);
assert(minWrap && theory.pitchAt(minWrap.q, minWrap.r) === 3, "wrapped minor-third step from C is Eb");

if (failed) {
  console.error(failed + " failed, " + passed + " passed");
  process.exit(1);
}
console.log("All " + passed + " Note Comb theory checks passed.");
