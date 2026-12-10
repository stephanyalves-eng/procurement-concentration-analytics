# QA and validation report

Project: Public Procurement Concentration Analytics (MEC, órgão 26000, 2023 to 2025).
Run date: 2026-12-09. Everything below was executed in this project; items not run are listed under
"Not tested".

## 1. Automated checks (all executed)

| Command | Result |
|---|---|
| `npm run typecheck` | No errors |
| `npx vitest run` | 3 files, 44 tests, 44 passed |
| `python scripts/reference_metrics.py` | 74 filter cases written to `tests/reference.json` |
| `npm run build` | `dist/index.html` 1,071 kB (254 kB gzip) |

### Test inventory

| File | Tests | What it checks |
|---|---|---|
| `tests/metrics.test.ts` | 26 | Hand-computed controlled datasets, boundaries, empty and zero input, filters, breakdowns, comparison with the Python reference |
| `tests/data.test.ts` | 11 | Raw pull completeness, cleaning reconciliation, dataset invariants |
| `tests/ui.test.tsx` | 7 | Zero value, single instrument, KPI cards vs library, tables vs KPIs |

### Controlled HHI datasets (hand-computed expected values)

| Dataset | Expected HHI | Result |
|---|---|---|
| 1 supplier | 10,000 | Pass |
| 4 equal suppliers | 2,500 | Pass |
| 10 equal suppliers | 1,000 | Pass |
| Shares 50/30/20 | 3,800 | Pass |
| Group with 2 instruments (20+30) and another with 50 | 5,000 (summed before squaring) | Pass |

### Independent reference comparison

`scripts/reference_metrics.py` recomputes instruments, groups, total value, Top 5, Top 10, HHI and the
80% core in Python with exact `Fraction` arithmetic and shares no code with the TypeScript library.
Compared on **74 filter combinations**: full dataset, each year, each category, each modality,
year x category, category x modality, and two multi-select cases. All 74 match (counts exactly; shares to
10 decimals; HHI to 6 decimals). Pareto cumulative share matches the reference at all 691 ranks, is
monotone non-decreasing, and ends at 1.

Limit of this check: the reference reads the same cleaned CSV as the app, so it validates the
metric calculations, not the cleaning rules or the source data.

### Pareto and 80% core

- Boundary: cumulative exactly 80% (40/40/10/10) counts k = 2; 30/30/30/10 gives k = 3.
- Floating point: ten groups of 0.1 give k = 8, not 9.
- Real data: the UI Pareto checkpoint table ends at 100.0%; the row at the core count is at least
  80%; the row before it is below 80%.
- Mutation check: changing the core rule to a strict `>` made 2 tests fail, as intended; reverted.

### KPI cards vs charts

- Every KPI string equals the formatted library value (7 KPIs, tested on the full dataset).
- Value and instrument totals of the year, category, modality and instrument-type breakdowns equal the
  KPI totals; value bands cover every instrument once.
- The annual data table sums to the KPI total; the generated summary quotes the same core count,
  core percentage and HHI as the KPI cards.
- Mutation check: swapping the Top 5 KPI to the Top 10 value made the UI test fail; reverted.

### Missing values, zero value and empty input

- No rows: all measures 0, flagged empty, no NaN.
- All rows zero value: value R$ 0, instruments and groups still counted, shares and HHI shown as
  "Unavailable" in the UI (not as 0), no NaN or Infinity on the Executive, Concentration or
  Governance pages.
- Zero-value rows mixed with positive ones: add instruments and groups, add no value.
- Raw missing values are profiled per field on the Governance page (from the raw pull).

### Data checks

Raw pull downloaded every record the API reported for each year (326, 294, 523). All raw rows are
órgão 26000 and start in 2023 to 2025. Raw minus removals equals 1,117 cleaned rows; removals file has
the same row count; cleaned total equals the logged total. Instrument IDs are unique; years match start
dates; no negative values; required fields never empty; group IDs are 8-digit CNPJ roots or foreign
registrations; one display name per group.

## 2. Browser checks (executed in the built-in browser pane, Chrome engine)

| Check | Result |
|---|---|
| Filter combinations driven through the UI (2024 + Goods; IT and telecom; 2025 + Works) | KPIs equal the Python reference values |
| Keyboard-only filtering (Tab to chip, Enter) | Chip toggles, aria-pressed true, count updates (292 of 1,117 for 2024, equals the reference), focus kept |
| Tab list with arrow keys | Moves and wraps between pages, selection follows focus |
| Reset filters | Returns to 1,117 of 1,117, no chip pressed |
| Empty selection (Goods + Competitive bidding) | Empty state with reset button on all three filtered pages |
| Horizontal overflow at 375 px, 768 px | None on any of the 4 pages |
| Console errors | None |
| Control height | Chips, tabs and buttons all at least 44 px tall |

### Contrast (computed ratios, WCAG formula)

| Pair | Ratio |
|---|---|
| Graphite on Ivory 2 (body) | 12.89 |
| Text Muted on Ivory 2 | 6.26 |
| Text Muted on Warm Ivory (cards) | 5.93 |
| Forest on Warm Ivory / Ivory 2 | 10.64 / 11.24 |
| Ivory on Forest (pressed chip) | 11.24 |
| Bronze Text on Ivory 2 (80% label) | 6.49 |
| Warning on Ivory 2 | 6.54 |
| Border Strong vs Ivory 2 (control borders) | 3.76 |
| Chart fills Forest / Blue / Plum vs Ivory 2 | 11.24 / 5.41 / 6.19 |

All text pairs are at least 4.5:1; graphical objects at least 3:1. Sage and Mist are never used for
text. This is a computed check of the colors used, not a full audit of rendered text.

## 3. Defects found during QA and fixed

1. Filter toggles used a stale copy of state, so two rapid clicks could drop the first. Now uses
   functional state updates. Found by driving the UI with scripted clicks; re-run passed.
2. On a 375 px screen the horizontal bar charts left about 30 px for the bars. Labels now shorten and
   the label column narrows below 520 px; the full amount stays in the tooltip and data table.
3. Pareto line drawn as steps; now a straight line between the computed points.
4. Chart axes showed decimals (0.0, 300.0); now whole millions.
5. Filter bar was sticky and took most of a short viewport; now scrolls with the page.

## 4. Not tested

- Screen readers (NVDA, VoiceOver). Chart text alternatives and data tables exist but were not
  listened to.
- An automated accessibility scanner (axe or similar) was not run.
- Browsers other than the Chromium-based pane; real touch devices; the 1024 px width; print.
- The published Claude Artifact itself (not published yet). Google Fonts loading inside the artifact
  sandbox is unverified; system fonts are the fallback.
- Chart tooltips: only the Pareto tooltip was checked by hovering (rank, group name and cumulative share appeared). The other charts' tooltips were not hovered, and no automated test covers tooltips.
- Cleaning rules were checked for consistency, not against an outside source of truth.

## 5. Known limitations of the results

- Several categories and modalities have very few instruments (Works n=3, Competitive bidding n=2),
  so their HHI is mechanically high. The charts label n; no conclusions should be drawn from them.
- Contracted value is not payment; commitment notes and contracts are mixed (see methodology).

## 6. Design revision (layout and UX pass)

Changes: headline finding first (dynamic, follows filters); one-row sticky filter toolbar with Category and
Modality menus and removable filter tags; a concentration bar (largest group, groups 2 to 5, groups 6 to 10,
all others, with an 80% marker); a Deep Forest lead KPI card; panels that lead with their finding; the largest
value highlighted in Deep Forest and the rest in Border Strong; Pareto drawn as an area with the 80% point
labeled. "Value per instrument" was removed as a weak KPI. Palette, typography and monogram are unchanged.

Re-run after the revision (executed): typecheck clean; 44 of 44 tests pass; build succeeds. In the browser:
filter menus open, select, show tags, count 1,004 for Goods plus Services (716 + 288, equal to the data);
Escape closes a menu and returns focus to its button; Reset clears filters and tags; no horizontal overflow
at 375 px on all four pages. New contrast ratios: Dark Muted on Deep Forest 7.63, Ivory on Deep Forest 11.24,
Forest on Warm Ivory 10.64, Border Strong bars 3.76 against the page background.

Still not tested in that revision: screen readers, an automated accessibility scanner, other browsers,
the 768 and 1,024 px widths, and the published Artifact rendering.

## 7. Public Artifact check (2026-12-10)

- Opened the [published Artifact](https://claude.ai/artifact/4FFz3DME5ecEG8ZxBqFVH3) in Chrome while signed out. The dashboard displayed all 1,117 instruments and an HHI of 938.
- The 2024 filter returned 292 instruments. Reset restored all 1,117 instruments.
- The IT and telecom filter returned 51 instruments and an HHI of 2,567, matching the rounded reference.
- This check covered the currently published version at desktop width. The copy corrections in this repository require a separate update to the Artifact. Mobile rendering on the public link has not been verified.
