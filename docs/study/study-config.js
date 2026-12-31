/* The Study — shared names, numbering, era style and links.
   Change labels here; desk, inquiry, Abraham and the journal all read this file. */
(function (root) {
  const STUDY = {
    section: 'The Study',
    brand: { carbon: '#100e0c', honey: '#F2A900', amber: '#C87600', text: '#FFFFFF' },
    era: { ad: 'AD', bc: 'BC', circa: 'c.' },
    storage: {
      desk: 'yeshuaDesk',
      journal: 'studyJournal',
      inquiry: 'studyInquiry',
      abrahamNote: 'study-abraham-',
      abrahamDiscover: 'study-abraham-discover-v1'
    },
    atlasAbraham: 'https://atlas.codex-hive.com/#journey-abraham',
    cases: {
      yeshua: {
        id: '01',
        stamp: 'CASE FILE 01',
        title: 'Case File 01 · Yeshua',
        short: 'Yeshua',
        intro: 'Follow the evidence from a Roman cross to a worldwide claim, then decide for yourself who he was.',
        question: 'What can the evidence establish?',
        dateRange: 'AD 30–33',
        partA: 'Part A · The eight sources',
        partB: 'Part B · The six investigations',
        archive: 'Research archive',
        path: './',
        inquiryPath: 'inquiry.html'
      },
      abraham: {
        id: '02',
        stamp: 'CASE FILE 02',
        title: "Case File 02 · Abraham's Journey",
        short: "Abraham's Journey",
        intro: 'Walk with Abraham from Ur to Moriah, through a promise that took a lifetime to keep.',
        scope: 'Genesis 11–22',
        period: 'c. 2000 BC, traditional dating',
        path: './abraham/',
        closing: "Isaac's question on the way up is answered on the mountain. Abraham names the place The Lord Will Provide.",
        onward: 'Looking for the lamb? Open Case File 01 · Yeshua.'
      }
    },
    steps: [
      { n: 1, name: 'The Record', subtitle: 'Extra-Biblical & Early Witnesses' },
      { n: 2, name: 'The Text', subtitle: 'Textual Criticism' },
      { n: 3, name: 'The Trial', subtitle: 'Trial & Chronology Forensics' },
      { n: 4, name: 'The Empty Tomb', subtitle: 'Interactive Elimination Matrix' },
      { n: 5, name: 'The Claim', subtitle: 'Early High Christology' },
      { n: 6, name: 'The Verdict', subtitle: 'Fair Test & Cumulative Verdict' }
    ],
    abrahamStops: [
      ['ur', 'Ur'], ['call', 'The call'], ['egypt', 'Egypt'], ['stars', 'The stars'],
      ['hagar', 'Hagar'], ['names', 'New names'], ['isaac', 'Isaac'], ['moriah', 'Moriah']
    ]
  };

  STUDY.pad = n => String(n).padStart(2, '0');
  STUDY.stepLabel = i => {
    const s = STUDY.steps[i];
    return s ? 'Step ' + STUDY.pad(s.n) + ' · ' + s.name : '';
  };
  STUDY.clueLabel = n => STUDY.pad(n) + ' / 08';
  STUDY.join = function () {
    return Array.prototype.filter.call(arguments, s => String(s || '').trim()).join(' · ');
  };

  root.STUDY = STUDY;
})(typeof window !== 'undefined' ? window : globalThis);
