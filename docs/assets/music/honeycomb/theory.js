/* Note Comb theory — chromatic star rings.
   Pitch classes: C=0 … B=11. The empty centre stands for D.
   Flat-top hexes. Ring k winds the chromatic scale clockwise and starts on D. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NoteCombTheory = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var RINGS = 12;
  var SQRT3 = Math.sqrt(3);
  var NOTE_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  var NOTE_SPOKEN = [
    "C", "C-sharp", "D", "E-flat", "E", "F", "F-sharp", "G", "A-flat", "A", "B-flat", "B"
  ];
  /* Clockwise from straight up on a flat-top grid. */
  var DIRS = [
    [0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]
  ];
  var SPOKES = [
    { j: 0, name: "Octave", short: "Octave", pair: 0, step: 0 },
    { j: 1, name: "Chromatic", short: "Semitone", pair: 11, step: 1 },
    { j: 2, name: "Whole tones", short: "Whole tone", pair: 10, step: 2 },
    { j: 3, name: "Minor thirds", short: "Minor third", pair: 9, step: 3 },
    { j: 4, name: "Major thirds", short: "Major third", pair: 8, step: 4 },
    { j: 5, name: "Fourths", short: "Fourth", pair: 7, step: 5 },
    { j: 6, name: "Tritone", short: "Tritone", pair: 6, step: 6 },
    { j: 7, name: "Fifths", short: "Fifth", pair: 5, step: 7 },
    { j: 8, name: "Major thirds, other way", short: "Major third", pair: 4, step: 8 },
    { j: 9, name: "Minor thirds, other way", short: "Minor third", pair: 3, step: 9 },
    { j: 10, name: "Whole tones, other way", short: "Whole tone", pair: 2, step: 10 },
    { j: 11, name: "Chromatic, other way", short: "Semitone", pair: 1, step: 11 }
  ];

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function noteName(n) {
    return NOTE_NAMES[mod(n, 12)];
  }

  function glyphIndex(pitch) {
    return mod(pitch, 12);
  }

  function noteSpoken(n) {
    return NOTE_SPOKEN[mod(n, 12)];
  }

  function reflect(n) {
    return mod(4 - n, 12);
  }

  function cellKey(q, r) {
    return q + "," + r;
  }

  function hexCenter(q, r, size) {
    var s = size == null ? 1 : size;
    return {
      x: s * 1.5 * q,
      y: s * SQRT3 * (r + q / 2)
    };
  }

  function add(a, b, scale) {
    var k = scale == null ? 1 : scale;
    return { q: a.q + b[0] * k, r: a.r + b[1] * k };
  }

  function ringWalk(k) {
    var cells = [];
    var s;
    for (s = 0; s < 6; s++) {
      var start = { q: DIRS[s][0] * k, r: DIRS[s][1] * k };
      var midDir = DIRS[(s + 1) % 6];
      var end = { q: DIRS[(s + 1) % 6][0] * k, r: DIRS[(s + 1) % 6][1] * k };
      var step;
      var q = start.q;
      var r = start.r;
      for (step = 0; step < k; step++) {
        cells.push({ q: q, r: r });
        q += midDir[0];
        r += midDir[1];
      }
      var back = DIRS[(s + 5) % 6];
      /* From the tip k*(e_s + e_{s+1}) to k*e_{s+1} is k steps of -e_s. */
      var tipQ = k * (DIRS[s][0] + DIRS[(s + 1) % 6][0]);
      var tipR = k * (DIRS[s][1] + DIRS[(s + 1) % 6][1]);
      q = tipQ;
      r = tipR;
      for (step = 0; step < k; step++) {
        cells.push({ q: q, r: r });
        q -= DIRS[s][0];
        r -= DIRS[s][1];
      }
      if (q !== end.q || r !== end.r) {
        throw new Error("ring walk missed the next corner");
      }
    }
    return cells;
  }

  var starCache = null;
  var byKey = null;
  var byRingIndex = null;

  function buildStar() {
    if (starCache) return starCache;
    var cells = [];
    byKey = {};
    byRingIndex = {};
    var k;
    for (k = 1; k <= RINGS; k++) {
      var walk = ringWalk(k);
      var i;
      for (i = 0; i < walk.length; i++) {
        var cell = {
          q: walk[i].q,
          r: walk[i].r,
          ring: k,
          index: i,
          pitch: mod(2 + i, 12),
          spoke: i % k === 0 ? i / k : -1
        };
        cells.push(cell);
        byKey[cellKey(cell.q, cell.r)] = cell;
        byRingIndex[k + ":" + i] = cell;
      }
    }
    starCache = cells;
    return cells;
  }

  function starCells() {
    return buildStar();
  }

  function cellAt(q, r) {
    buildStar();
    return byKey[cellKey(q, r)] || null;
  }

  function ringCell(k, i) {
    buildStar();
    var n = 12 * k;
    return byRingIndex[k + ":" + mod(i, n)] || null;
  }

  function spokeCell(j, k) {
    if (k < 1 || k > RINGS) return null;
    return ringCell(k, j * k);
  }

  function mirrorCell(cell) {
    if (!cell) return null;
    var n = 12 * cell.ring;
    return ringCell(cell.ring, n - cell.index);
  }

  function pitchAt(q, r) {
    var cell = cellAt(q, r);
    return cell ? cell.pitch : null;
  }

  function chordPitches(root, quality) {
    var r = mod(root, 12);
    if (quality === "minor") return [r, mod(r + 3, 12), mod(r + 7, 12)];
    return [r, mod(r + 4, 12), mod(r + 7, 12)];
  }

  function chordName(root, quality) {
    return noteName(root) + (quality === "minor" ? " minor" : " major");
  }

  function neighbors(q, r) {
    var out = [];
    var i;
    for (i = 0; i < 6; i++) {
      var cell = cellAt(q + DIRS[i][0], r + DIRS[i][1]);
      if (cell) out.push(cell);
    }
    return out;
  }

  function majorRowAt(k) {
    var fifth = spokeCell(7, k);
    if (!fifth) return null;
    var nbs = neighbors(fifth.q, fifth.r);
    var i;
    for (i = 0; i < nbs.length; i++) {
      var a = nbs[i];
      var b = null;
      var n;
      for (n = 0; n < nbs.length; n++) {
        if (nbs[n].q === fifth.q - (a.q - fifth.q) && nbs[n].r === fifth.r - (a.r - fifth.r)) {
          b = nbs[n];
          break;
        }
      }
      if (!b) continue;
      var rootPitch = mod(fifth.pitch - 7, 12);
      var thirdPitch = mod(rootPitch + 4, 12);
      var root = null;
      var third = null;
      if (a.pitch === rootPitch && b.pitch === thirdPitch) {
        root = a;
        third = b;
      } else if (b.pitch === rootPitch && a.pitch === thirdPitch) {
        root = b;
        third = a;
      }
      if (!root) continue;
      var spoke6 = spokeCell(6, k);
      var towardSix = spoke6
        ? Math.hypot(root.q - spoke6.q, root.r - spoke6.r) <= Math.hypot(third.q - spoke6.q, third.r - spoke6.r)
        : true;
      if (!towardSix) continue;
      return {
        ring: k,
        root: root,
        fifth: fifth,
        third: third,
        quality: "major",
        rootPitch: root.pitch,
        pitches: [root.pitch, third.pitch, fifth.pitch]
      };
    }
    return null;
  }

  function mirrorRow(row) {
    if (!row) return null;
    var root = mirrorCell(row.root);
    var fifth = mirrorCell(row.fifth);
    var third = mirrorCell(row.third);
    return {
      ring: row.ring,
      root: root,
      fifth: fifth,
      third: third,
      quality: "minor",
      rootPitch: reflect(row.fifth.pitch),
      pitches: [root.pitch, third.pitch, fifth.pitch],
      fromMajor: row.rootPitch
    };
  }

  function majorRows() {
    var rows = [];
    var k;
    for (k = 1; k < RINGS; k++) rows.push(majorRowAt(k));
    return rows;
  }

  function minorRows() {
    return majorRows().map(mirrorRow);
  }

  function threadPairs() {
    var pairs = [];
    var k;
    for (k = 1; k < RINGS; k++) {
      var left = spokeCell(7, k);
      var right = spokeCell(5, RINGS - k);
      pairs.push({
        fifths: left,
        fourths: right,
        pitch: left.pitch
      });
    }
    return pairs;
  }

  function cellsWithPitch(pitch) {
    var want = mod(pitch, 12);
    return starCells().filter(function (cell) { return cell.pitch === want; });
  }

  function findChordRows(root, quality) {
    var rows = quality === "minor" ? minorRows() : majorRows();
    return rows.filter(function (row) { return row && row.rootPitch === mod(root, 12); });
  }

  function torusNote(j, t) {
    return mod(2 + j * t, 12);
  }

  function oppositeSpoke(j) {
    return mod(12 - j, 12);
  }

  function midiForPitch(pitch, octave) {
    var oct = octave == null ? 4 : octave;
    return 12 * (oct + 1) + mod(pitch, 12);
  }

  function freqForPitch(pitch, octave) {
    return 440 * Math.pow(2, (midiForPitch(pitch, octave) - 69) / 12);
  }

  function starTips() {
    var tips = [];
    var j;
    for (j = 1; j < 12; j += 2) tips.push(spokeCell(j, RINGS));
    return tips;
  }

  /* Clock number is the ring index mod 12, shown 1 to 12. Index 0 and the centre D read as 12. */
  function clockNumber(index) {
    var n = mod(index, 12);
    return n === 0 ? 12 : n;
  }

  function cellClock(cell) {
    if (!cell) return 12;
    return clockNumber(cell.index);
  }

  /* Running count n = 6k(k-1) + i, with i = 1..12k and index 0 counted as 12k. Centre is outside the count. */
  function ringCountIndex(cell) {
    var span = 12 * cell.ring;
    return cell.index === 0 ? span : cell.index;
  }

  function runningCount(cell) {
    if (!cell) return 0;
    return 6 * cell.ring * (cell.ring - 1) + ringCountIndex(cell);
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

  function primesUpTo(limit) {
    var out = [];
    var n;
    for (n = 2; n <= limit; n++) {
      if (isPrime(n)) out.push(n);
    }
    return out;
  }

  /* Powers of 2: tile label = 2^i mod 13, i = ring index mod 12. D and index 0 read as 1. */
  function powerOfTwo(index) {
    var i = mod(index, 12);
    var value = 1;
    var t;
    for (t = 0; t < i; t++) value = (value * 2) % 13;
    return value;
  }

  function cellPower(cell) {
    if (!cell) return 1;
    return powerOfTwo(cell.index);
  }

  function timesTableSpoke(n) {
    var table = Math.floor(Number(n));
    if (table === 12) return 0;
    if (table >= 1 && table <= 11) return table;
    return -1;
  }

  function crossSpokes() {
    return [3, 6, 9, 0];
  }

  function powerSpokes() {
    return [1, 5, 7, 11];
  }

  function spokeClock(j, k) {
    return clockNumber(j * k);
  }

  function timesTableSequence(n) {
    var spoke = timesTableSpoke(n);
    var seq = [];
    var k;
    if (spoke < 0) return seq;
    for (k = 1; k <= 12; k++) seq.push(spokeClock(spoke, k));
    return seq;
  }

  function timesTablePeriod(n) {
    var seq = timesTableSequence(n);
    var p;
    var i;
    if (!seq.length) return 0;
    for (p = 1; p <= 12; p++) {
      if (12 % p !== 0) continue;
      var ok = true;
      for (i = 0; i < 12; i++) {
        if (seq[i] !== seq[i % p]) ok = false;
      }
      if (ok) return p;
    }
    return 12;
  }

  function timesTableCaption(n) {
    var table = Math.floor(Number(n));
    var seq = timesTableSequence(table);
    var period = timesTablePeriod(table);
    if (table === 12) return "Times table 12 lights the line that is always 12.";
    if (period > 0 && period < 12) {
      return "Times table " + table + " lights the line that reads " + seq.slice(0, period).join(", ") + ", then repeats.";
    }
    return "Times table " + table + " lights the line that reads " + seq.join(", ") + ".";
  }

  function lineSum(a, b, k) {
    return spokeClock(a, k) + spokeClock(b, k);
  }

  return {
    RINGS: RINGS,
    DIRS: DIRS,
    SPOKES: SPOKES,
    NOTE_NAMES: NOTE_NAMES,
    NOTE_SPOKEN: NOTE_SPOKEN,
    mod: mod,
    noteName: noteName,
    glyphIndex: glyphIndex,
    noteSpoken: noteSpoken,
    reflect: reflect,
    cellKey: cellKey,
    hexCenter: hexCenter,
    ringWalk: ringWalk,
    starCells: starCells,
    cellAt: cellAt,
    ringCell: ringCell,
    spokeCell: spokeCell,
    mirrorCell: mirrorCell,
    pitchAt: pitchAt,
    chordPitches: chordPitches,
    chordName: chordName,
    neighbors: neighbors,
    majorRowAt: majorRowAt,
    mirrorRow: mirrorRow,
    majorRows: majorRows,
    minorRows: minorRows,
    threadPairs: threadPairs,
    cellsWithPitch: cellsWithPitch,
    findChordRows: findChordRows,
    torusNote: torusNote,
    oppositeSpoke: oppositeSpoke,
    midiForPitch: midiForPitch,
    freqForPitch: freqForPitch,
    starTips: starTips,
    clockNumber: clockNumber,
    cellClock: cellClock,
    ringCountIndex: ringCountIndex,
    runningCount: runningCount,
    isPrime: isPrime,
    primesUpTo: primesUpTo,
    powerOfTwo: powerOfTwo,
    cellPower: cellPower,
    timesTableSpoke: timesTableSpoke,
    crossSpokes: crossSpokes,
    powerSpokes: powerSpokes,
    spokeClock: spokeClock,
    timesTableSequence: timesTableSequence,
    timesTablePeriod: timesTablePeriod,
    timesTableCaption: timesTableCaption,
    lineSum: lineSum
  };
});
