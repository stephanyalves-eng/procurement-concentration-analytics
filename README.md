# Public Procurement Concentration Analytics

An interactive dashboard that measures how concentrated the Brazilian Ministry of Education's contracting
is across supplier groups, 2023 to 2025. It uses real public data from Compras.gov.br, transparent
formulas, and tests against an independent reference calculation.

![Supplier concentration: HHI, Pareto analysis and top shares on Ministry of Education contracts](docs/media/medium-cover.png)

**[Open the live dashboard](https://claude.ai/artifact/4FFz3DME5ecEG8ZxBqFVH3)**

- **Data:** Compras.gov.br open data API, contracts module, órgão 26000 (Ministry of Education).
  1,143 records pulled on 2026-12-09, 1,117 instruments after cleaning, R$ 1.57 billion contracted value.
  Real data, not synthetic.
- **Value measured:** contracted value at signature (`valorGlobal`). **Not payments.**
- **Design:** SA Design System 2.0 (official monogram, color tokens, Newsreader / IBM Plex).
- **Language:** American English.

## The project in 20 seconds

[![Animated summary: 691 supplier groups, five hold 60.8% of the value, HHI 938, 731 without IT and telecom](docs/media/summary-20s.gif)](docs/media/summary-20s.mp4)

Silent, with captions. [Open the MP4](docs/media/summary-20s.mp4).

## What the dashboard shows

| Page | Contents |
|---|---|
| Executive overview | KPI cards, annual contracted value, category mix, generated summary |
| Concentration analytics | Pareto curve, HHI by category, concentration by year, supplier-size distribution, Top 10 |
| Procurement governance | Modality mix, instrument sizes, HHI by modality, data-quality indicators, limitations |
| About the data | Provenance, cleaning counts, dictionary, formulas, references |

Filters: year, category, modality (multi-select), with reset. Every KPI and chart follows the filters.

## Headline results (full dataset)

These numbers come from `tests/reference.json` and the dashboard; they match.

| Metric | Value |
|---|---|
| Instruments | 1,117 |
| Supplier groups (CNPJ root) | 691 |
| Contracted value | R$ 1,571,924,801.16 |
| Top 5 / Top 10 groups | 60.8% / 76.1% |
| HHI (10,000 x sum of squared shares) | 938 |
| Groups reaching 80% of value | 13 (1.9% of groups) |

## My role

I defined the project and made the decisions that shaped it:

- Wrote the brief: the business question, the four dashboard pages, the filters, the deliverables, and the
  rule that no finding or test result could be invented.
- Provided the brand identity (SA Design System 2.0 and monogram).
- Chose the Ministry of Education as the buyer to analyze.
- Approved the work phase by phase, including how the data would be scoped and duplicates handled.
- Reviewed the interface and asked for changes, such as the layout redesign and removing a repeated header.
- Decided what to publish and under which license.

## How AI was used

I built this project with Claude (Anthropic), working as a coding assistant under my direction. Claude wrote
the data pipeline, the metric library, the dashboard, the tests, the documentation, and the cover images and
GIFs, and it proposed the cleaning rules and design changes that I approved.

AI output can be wrong, so the project includes checks that anyone can rerun: a separate Python script
recalculates the metrics with exact fractions and the dashboard library is tested against it, and the
44 automated tests cover metrics, data invariants and the interface. Claude also wrote those checks, so they
are not an independent human audit. The reference script reads the same cleaned file, so it does not validate
the cleaning rules or the source data. The [QA report](docs/qa-report.md) lists what was not tested.

## Repository layout

```
scripts/pull_compras.py        pull raw records from the API (data/raw)
scripts/clean.py               cleaning rules -> data/processed (clean CSV, log, removed records)
scripts/reference_metrics.py   independent Python reference (exact fractions) -> tests/reference.json
scripts/build_data.mjs         embeds the cleaned data into src/data/dataset.json
src/lib/                       pure metric functions (metrics.ts), CSV parser, types
src/components, src/pages      React UI
tests/                         Vitest: metrics, data invariants, UI
docs/                          data dictionary, methodology, QA report, case study
assets/brand/                  official SA monogram (unmodified)
```

## Reproduce

Developed with Node 26 (the `data:embed` step uses `--experimental-strip-types`, so it needs a recent Node) and Python 3 using only the standard library. Other versions were not tested.

```powershell
npm install
npm run data:pull        # optional: re-pull from the API (results will differ if the source changed)
npm run data:clean
npm run data:reference
npm run data:embed
npm run test             # 44 tests
npm run typecheck
npm run build            # dist/index.html, one self-contained file
npm run dev              # local dev server
```

The committed `data/raw` and `data/processed` files are the exact inputs behind every number here.

## Documentation

- [Data dictionary](docs/data-dictionary.md)
- [Methodology](docs/methodology.md)
- [QA and validation report](docs/qa-report.md)
- [Portfolio case study](docs/case-study.md)

## Limits to keep in mind

Contracted value is not payment. Contracts and commitment notes are both included. Supplier groups use the
CNPJ root, so concentration is a lower bound. HHI antitrust thresholds are not procurement risk limits and
are not applied. One ministry and three years only. See [methodology](docs/methodology.md) and the
[QA report](docs/qa-report.md), which also lists what was not tested.

## The dashboard in motion

![Filtering the dashboard by year](docs/media/dashboard-filters.gif)

![Concentration figures with IT and telecom left out](docs/media/dashboard-without-it.gif)

![Pareto curve and concentration charts](docs/media/dashboard-pareto.gif)

## License

Code and documentation are released under the [MIT License](LICENSE). Two exceptions: the SA monogram in
`assets/brand/` is a personal brand mark and is not covered, and the source data is public information
published by the Brazilian government on Compras.gov.br.
