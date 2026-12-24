/* Note Comb theory — original Tonnetz helpers for the honeycomb page.
   Pitch classes: C=0 … B=11. Lattice: pitch(q, r) = (7q + 4r) mod 12. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NoteCombTheory = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var COLS = 12;
  var ROWS = 6;
  var NOTE_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  var NOTE_SPOKEN = [
    "C", "C-sharp", "D", "E-flat", "E", "F", "F-sharp", "G", "A-flat", "A", "B-flat", "B"
  ];
  var HEX_DIRS = [
    [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]
  ];
  var PATHS = {
    fifth: { dq: 1, dr: 0, step: 7, label: "Fifths" },
    majorThird: { dq: 0, dr: 1, step: 4, label: "Major thirds" },
    minorThird: { dq: 1, dr: -1, step: 3, label: "Minor thirds" }
  };

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function pitchAt(q, r) {
    return mod(7 * q + 4 * r, 12);
  }

  function wrapCoord(q, r) {
    return { q: mod(q, COLS), r: mod(r, ROWS) };
  }

  function reflect(n) {
    return mod(4 - n, 12);
  }

  function noteName(n) {
    return NOTE_NAMES[mod(n, 12)];
  }

  function noteSpoken(n) {
    return NOTE_SPOKEN[mod(n, 12)];
  }

  function cellId(q, r) {
    return q + "," + r;
  }

  function parseId(id) {
    var parts = String(id).split(",");
    return { q: Number(parts[0]), r: Number(parts[1]) };
  }

  function neighbors(q, r, wrap) {
    var out = [];
    for (var i = 0; i < HEX_DIRS.length; i++) {
      var nq = q + HEX_DIRS[i][0];
      var nr = r + HEX_DIRS[i][1];
      if (wrap) {
        var w = wrapCoord(nq, nr);
        out.push(w);
      } else if (nq >= 0 && nq < COLS && nr >= 0 && nr < ROWS) {
        out.push({ q: nq, r: nr });
      }
    }
    return out;
  }

  function touches(a, b, wrap) {
    var list = neighbors(a.q, a.r, wrap);
    for (var i = 0; i < list.length; i++) {
      if (list[i].q === b.q && list[i].r === b.r) return true;
    }
    return false;
  }

  function mutuallyTouching(cells, wrap) {
    if (!cells || cells.length !== 3) return false;
    return (
      touches(cells[0], cells[1], wrap) &&
      touches(cells[1], cells[2], wrap) &&
      touches(cells[2], cells[0], wrap)
    );
  }

  function chordPitches(root, quality) {
    var r = mod(root, 12);
    if (quality === "minor") return [r, mod(r + 3, 12), mod(r + 7, 12)];
    return [r, mod(r + 4, 12), mod(r + 7, 12)];
  }

  function chordName(root, quality) {
    return noteName(root) + (quality === "minor" ? " minor" : " major");
  }

  function allCells() {
    var cells = [];
    for (var r = 0; r < ROWS; r++) {
      for (var q = 0; q < COLS; q++) {
        cells.push({ q: q, r: r, pitch: pitchAt(q, r) });
      }
    }
    return cells;
  }

  function findChordCells(root, quality, wrap) {
    var wanted = chordPitches(root, quality);
    var cells = allCells();
    var best = null;
    var bestScore = Infinity;
    var cq = (COLS - 1) / 2;
    var cr = (ROWS - 1) / 2;

    for (var i = 0; i < cells.length; i++) {
      if (cells[i].pitch !== wanted[0]) continue;
      var nbs = neighbors(cells[i].q, cells[i].r, wrap);
      for (var a = 0; a < nbs.length; a++) {
        if (pitchAt(nbs[a].q, nbs[a].r) !== wanted[1]) continue;
        for (var b = 0; b < nbs.length; b++) {
          if (a === b) continue;
          if (pitchAt(nbs[b].q, nbs[b].r) !== wanted[2]) continue;
          var trio = [
            { q: cells[i].q, r: cells[i].r },
            { q: nbs[a].q, r: nbs[a].r },
            { q: nbs[b].q, r: nbs[b].r }
          ];
          if (!mutuallyTouching(trio, wrap)) continue;
          var score = 0;
          for (var t = 0; t < 3; t++) {
            score += Math.abs(trio[t].q - cq) + Math.abs(trio[t].r - cr);
          }
          if (score < bestScore) {
            bestScore = score;
            best = trio;
          }
        }
      }
    }
    return best;
  }

  function stepFrom(q, r, pathKey, dir, wrap) {
    var path = PATHS[pathKey];
    if (!path) return null;
    var nq = q + path.dq * dir;
    var nr = r + path.dr * dir;
    if (wrap) return wrapCoord(nq, nr);
    if (nq < 0 || nq >= COLS || nr < 0 || nr >= ROWS) return null;
    return { q: nq, r: nr };
  }

  function torusJoinsMatch() {
    var q;
    var r;
    for (r = 0; r < ROWS; r++) {
      if (pitchAt(0, r) !== pitchAt(COLS, r)) return false;
    }
    for (q = 0; q < COLS; q++) {
      if (pitchAt(q, 0) !== pitchAt(q, ROWS)) return false;
    }
    return true;
  }

  function allNotesPresent() {
    var seen = {};
    var cells = allCells();
    for (var i = 0; i < cells.length; i++) seen[cells[i].pitch] = true;
    for (var n = 0; n < 12; n++) {
      if (!seen[n]) return false;
    }
    return true;
  }

  function midiForPitch(pitch, octave) {
    var oct = octave == null ? 4 : octave;
    return 12 * (oct + 1) + mod(pitch, 12);
  }

  function freqForPitch(pitch, octave) {
    var midi = midiForPitch(pitch, octave);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  return {
    COLS: COLS,
    ROWS: ROWS,
    NOTE_NAMES: NOTE_NAMES,
    NOTE_SPOKEN: NOTE_SPOKEN,
    HEX_DIRS: HEX_DIRS,
    PATHS: PATHS,
    mod: mod,
    pitchAt: pitchAt,
    wrapCoord: wrapCoord,
    reflect: reflect,
    noteName: noteName,
    noteSpoken: noteSpoken,
    cellId: cellId,
    parseId: parseId,
    neighbors: neighbors,
    touches: touches,
    mutuallyTouching: mutuallyTouching,
    chordPitches: chordPitches,
    chordName: chordName,
    allCells: allCells,
    findChordCells: findChordCells,
    stepFrom: stepFrom,
    torusJoinsMatch: torusJoinsMatch,
    allNotesPresent: allNotesPresent,
    midiForPitch: midiForPitch,
    freqForPitch: freqForPitch
  };
});
