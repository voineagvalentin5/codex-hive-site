/* The Study — one journal, inquiry verdict, and backward-compatible migration. */
(function (root) {
  const S = root.STUDY;
  if (!S) return;
  const keys = S.storage;

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }
  function readText(key) {
    try { return localStorage.getItem(key) || ''; }
    catch { return ''; }
  }
  function writeText(key, value) {
    try { localStorage.setItem(key, value); return true; }
    catch { return false; }
  }

  function emptyJournal() {
    return { study: 1, entries: [], migrated: { abraham: false, notes: false } };
  }

  function loadJournal() {
    const data = readJSON(keys.journal, null);
    if (data && data.study === 1 && Array.isArray(data.entries)) {
      data.migrated = data.migrated || { abraham: false, notes: false };
      return data;
    }
    return emptyJournal();
  }

  function saveJournal(journal) {
    return writeJSON(keys.journal, journal);
  }

  function deskState() {
    return readJSON(keys.desk, {}) || {};
  }

  function saveDesk(state) {
    return writeJSON(keys.desk, state);
  }

  function seenKey(entry) {
    return JSON.stringify([entry.title || '', entry.body || '', entry.source || '']);
  }

  function upsertAbraham(journal, stop, label, body) {
    const source = 'abraham:' + stop;
    const title = S.cases.abraham.title + ' · ' + label;
    const existing = journal.entries.find(e => e.source === source);
    if (!body || !String(body).trim()) {
      if (existing && !existing.body) return;
      return;
    }
    if (existing) {
      if (existing.body !== body) existing.body = body;
      existing.title = title;
      return;
    }
    journal.entries.unshift({
      title, body, source,
      date: new Date().toLocaleDateString()
    });
  }

  function migrate(state) {
    state = state || deskState();
    state.field = state.field || { solved: [], entries: [], marks: [], position: {}, volume: 3, site: 0 };
    state.field.solved = Array.isArray(state.field.solved) ? state.field.solved : [];
    state.field.entries = Array.isArray(state.field.entries) ? state.field.entries : [];
    const journal = loadJournal();

    if (state.notes && !state.field.migrated) {
      const already = state.field.entries.some(e => e.title === 'Original field notes' && e.body === state.notes);
      if (!already) state.field.entries.unshift({ title: 'Original field notes', body: state.notes, date: 'Imported' });
      state.field.migrated = true;
    }

    const seen = new Set(state.field.entries.map(seenKey));
    journal.entries.forEach(entry => {
      const key = seenKey(entry);
      if (!seen.has(key)) {
        state.field.entries.push(entry);
        seen.add(key);
      }
    });

    S.abrahamStops.forEach(([stop, label]) => {
      const note = readText(keys.abrahamNote + stop);
      if (!note.trim()) return;
      const source = 'abraham:' + stop;
      let entry = state.field.entries.find(e => e.source === source);
      if (!entry) {
        entry = {
          title: S.cases.abraham.title + ' · ' + label,
          body: note,
          source,
          date: 'Imported'
        };
        state.field.entries.unshift(entry);
      } else if (!entry.body) {
        entry.body = note;
      }
      upsertAbraham(journal, stop, label, entry.body);
    });

    journal.entries = state.field.entries.map(e => ({
      title: e.title || '',
      body: e.body || '',
      source: e.source || '',
      date: e.date || ''
    }));
    journal.migrated.abraham = true;
    journal.migrated.notes = true;
    saveJournal(journal);
    saveDesk(state);
    return state;
  }

  function syncFromDesk(state) {
    const journal = loadJournal();
    journal.entries = (state.field && state.field.entries || []).map(e => ({
      title: e.title || '',
      body: e.body || '',
      source: e.source || '',
      date: e.date || ''
    }));
    saveJournal(journal);
    (state.field && state.field.entries || []).forEach(entry => {
      if (entry.source && entry.source.indexOf('abraham:') === 0) {
        writeText(keys.abrahamNote + entry.source.slice(8), entry.body || '');
      }
    });
  }

  function abrahamNote(stop) {
    const journal = loadJournal();
    const found = journal.entries.find(e => e.source === 'abraham:' + stop);
    if (found && found.body) return found.body;
    return readText(keys.abrahamNote + stop);
  }

  function saveAbrahamNote(stop, label, body) {
    writeText(keys.abrahamNote + stop, body);
    const journal = loadJournal();
    upsertAbraham(journal, stop, label, body);
    saveJournal(journal);
    const state = deskState();
    if (state.field && Array.isArray(state.field.entries)) {
      const source = 'abraham:' + stop;
      const entry = state.field.entries.find(e => e.source === source);
      if (entry) entry.body = body;
      else if (body.trim()) {
        state.field.entries.unshift({
          title: S.cases.abraham.title + ' · ' + label,
          body, source, date: new Date().toLocaleDateString()
        });
      }
      saveDesk(state);
    }
  }

  function loadInquiry() {
    return readJSON(keys.inquiry, null);
  }
  function saveInquiry(answers) {
    writeJSON(keys.inquiry, answers);
    const state = deskState();
    state.field = state.field || {};
    state.field.inquiry = answers;
    saveDesk(state);
  }

  root.StudyStore = {
    migrate, syncFromDesk, abrahamNote, saveAbrahamNote,
    loadInquiry, saveInquiry, loadJournal, deskState, saveDesk
  };
})(typeof window !== 'undefined' ? window : globalThis);
