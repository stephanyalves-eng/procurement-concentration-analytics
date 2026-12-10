# Methodology

## 1. Question

How is the Ministry of Education's contracted value distributed across supplier groups, and how does that
change by year, category and procurement modality?

## 2. Data

- Source: Compras.gov.br open data API, `modulo-contratos/1_consultarContratos`, `codigoOrgao=26000`.
- Filter field: `dataVigenciaInicial` (initial term start) from 2023-01-01 to 2025-12-31. The API rejects
  spans longer than 365 days, so each year is pulled separately.
- Extraction: 2026-12-09. Pulled 326 (2023), 294 (2024) and 523 (2025) records, equal to the totals the
  API reported for each year. Raw records are in `data/raw/`, unchanged except for a privacy redaction: free-text fields are blanked and CPF numbers inside sole-proprietor names are masked (`scripts/redact.py`).
- Real public data. No synthetic data is used.

## 3. Definitions

| Term | Definition |
|---|---|
| Procurement instrument | One row: a contract (Contrato) or a commitment note (Empenho) |
| Recorded contracted value | `valorGlobal`, the total contract value reported by Compras.gov.br, in nominal BRL |
| Year | Year of the initial term start. A multi-year contract counts once, in its start year, at full value |
| Supplier group | First 8 digits of the CNPJ (company root). Foreign registrations keep their full identifier. CPF holders would be anonymized as PF-001 and up (none appeared) |
| Category, modality | As recorded in the source, labeled in English |

The [Compras.gov.br API manual](https://www.gov.br/compras/pt-br/acesso-a-informacao/manuais/manual-dados-abertos/manual-api-compras.pdf#page=124) defines `valorGlobal` as total contract value. The snapshot does not establish when that value was first set. `valorAcumulado` is excluded from the analysis and is missing in 65% of the raw pull.

## 4. Cleaning rules (applied in this order)

| Rule | Records |
|---|---|
| Deleted records | 0 |
| Revenue instruments (`receitaDespesa` other than D), including cooperation, adhesion and assignment | 6 |
| Exact duplicates on unit, number and type (latest inclusion kept) | 18 |
| Missing supplier identifier | 1 |
| Internal government unit recorded as supplier (6-digit code) | 1 |
| **Result** | **1,117 of 1,143** |

Zero-value instruments (6) are kept: they count as instruments and groups and add no value. Every removed
record is in `data/processed/removed_records.csv`.

## 5. Metrics

```
group_value_g = sum of contracted_value over instruments of group g
share_g       = group_value_g / sum over groups of group_value
HHI           = 10,000 x sum over groups of share_g^2
Top N share   = sum of the N largest share_g
Core of 80%   = smallest k such that the k largest shares sum to at least 0.80
Pareto point k = cumulative share of the k largest groups
Equivalent suppliers = 10,000 / HHI
```

Rules: instruments are summed within a group before squaring; ties are ordered by group ID; the 80% test
uses a 1e-12 tolerance so exact boundaries and floating point do not change the count; when total value is
zero or there are no rows, shares and HHI are undefined and shown as "Unavailable".

## 6. Interpretation of HHI

HHI is reported as a relative measure and as an equivalent number of equally sized suppliers. The 1,000 and
1,800 bands in the U.S. DOJ/FTC Merger Guidelines concern competition inside a market. They do not describe
risk in one buyer's spend, so the dashboard does not draw them. HHI should be read next to Top N shares and
the Pareto curve: a low overall HHI can coexist with a small group of suppliers holding most of the value.

## 7. Validation

See the [QA report](qa-report.md). In short: hand-computed datasets, 74 filter cases against an independent
Python reference using exact fractions, data invariants, UI tests that tie KPI cards to chart tables, and
browser checks. Items not tested are listed there.

## 8. Limitations

1. Contracted value is not payment. Cancellations, partial execution and timing are not observed.
2. Contracts and commitment notes are mixed. By count, 847 of 1,117 instruments are commitment notes but
   they hold 0.9% of the value; 270 contracts hold 99.1%. Instrument counts are not sourcing events.
3. CNPJ-root grouping can count companies under common ownership separately. Consolidation could raise HHI and Top N shares and reduce the supplier-group count.
4. Year is the term start year, not the signing, execution or payment year.
5. One ministry, three years. Results do not generalize to other agencies or periods.
6. Small categories and modalities (for example Works n=3, Competitive bidding n=2) give unstable HHI.
   The dashboard labels n.
7. Source data is taken as published. Records can be revised after extraction.
8. Concentration is descriptive. It does not show irregularity, price or quality.
