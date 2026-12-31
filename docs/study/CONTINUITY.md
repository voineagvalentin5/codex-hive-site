# The Study — continuity sheet

Canonical names, numbering, era style and the pre-publish checklist for `/study/`. Update this file in the same change as any case file. Shared labels live in `study-config.js`.

## Canonical names

| Use | Notes |
| --- | --- |
| The Study | The whole section at `/study/` |
| Case File 01 · Yeshua | Desk, six investigations and research archive together |
| Case File 02 · Abraham's Journey | Eight scenes, Genesis 11–22 |
| Part A · The eight sources | Witnesses and exhibits, numbered 01–08 in guided order |
| Part B · The six investigations | Step 01 · The Record through Step 06 · The Verdict |
| Research archive | 18 modules and `study.pdf` |
| Math & Science Lab | Not a case file |

Use **Yeshua** in titles and headings. **Jesus** / **Jesus of Nazareth** is fine in body text.

## Numbering

- Case files: two digits, visit order. 01 Yeshua, 02 Abraham's Journey.
- Inside a file: parts as letters, items as `01 / 08`.
- Guided clue order: Pilate Stone, Tacitus, Josephus, P52, Caiaphas ossuary, crucifixion nail, Pliny, 1 Corinthians 15:3–8.
- Desk tags, case index and clue cards use that same order. The nail is clue 06, not Exhibit 04.
- Folder stamp is the file number (`CASE FILE 01`). The date range is shown separately (`AD 30–33`).
- Six investigations, one list everywhere: Step 01 · The Record, Step 02 · The Text, Step 03 · The Trial, Step 04 · The Empty Tomb, Step 05 · The Claim, Step 06 · The Verdict.

## Era style

Visitor-facing dates in The Study use **AD** and **BC**. Keep **c.** for approximate dates (`c. AD 116`). Abraham's period, when shown: `c. 2000 BC, traditional dating`.

## Case-file template

```
Case File NN · <Name>
Question: <one question the file answers>
Scope: <books and verses> · <period, AD/BC>
Parts: Part A · <name> (NN items) · Part B · <name> (NN items)
Items: NN / NN · <title> · <Witness | Exhibit | Scene> · <reference>
Each item: what it is · what it can establish · what it cannot · compare with · journal prompt
Finding: <prompt for the visitor's own conclusion>
Next: Case File NN+1 · <Name> ›   |   See also: <Atlas / Scribe / Academy link>
Back: ‹ The Study
```

## Pre-publish checklist

- [ ] The file has the next free case number, and the number appears in its title, header and desk label
- [ ] Names match the canonical list (Yeshua, Abraham's Journey, The Study)
- [ ] Item numbering matches the guided order on desk, index and clue cards
- [ ] Scripture references use full book names and en dashes; era style matches the rest of The Study
- [ ] The file links back to The Study, and on to the next file or a See also link
- [ ] Notes go to the shared Study journal
- [ ] Checked on desktop 1280 and phone 390: nothing cut off, no console errors, no missing files
- [ ] Duplicates elsewhere (Atlas, Academy, Scribe) link to this file instead of repeating it
- [ ] Continuity sheet updated
- [ ] Preview shared with Valentin; published only after his yes

Desk map and field journal use the complete images in `objects/`. On the desk each has a small “AI art” tag; the open view and `exhibits/CREDITS.md` use the full label “AI illustration”. The open map also shows the public-domain 1912 Kent map credited in `exhibits/CREDITS.md`.

Automated check: `python3 tools/study_check.py` (serves `docs/` and drives headless Chrome). The check fails if the desk map or journal is still a `desk.jpg` crop, if the desk tag is not a small “AI art” mark, if a desk label overlaps a neighbouring object, or if the open view does not load the whole object.
