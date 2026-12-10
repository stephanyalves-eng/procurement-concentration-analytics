# Case study: Public Procurement Concentration Analytics

An independent portfolio project. It measures supplier concentration in the Brazilian Ministry of Education's
contracting from public data. It is not tied to any employer, and nothing here describes professional
experience or an official finding.

## The question

A buyer's spend can look healthy on one number and concentrated on another. How concentrated is the
Ministry of Education's contracted value across suppliers, and which measure shows it best?

## Data

- Compras.gov.br open data, contracts module, órgão 26000, initial term start 2023 to 2025.
- Pulled 2026-12-09: 1,143 records, equal to what the API reported for each year.
- Cleaned to 1,117 instruments: 6 revenue instruments, 18 exact duplicates, 1 without a supplier ID and 1
  internal government unit recorded as a supplier were removed. Every removal is logged.
- The analysis uses recorded contracted value (`valorGlobal`), in nominal reais.
- Suppliers are grouped by CNPJ root: 691 groups.

## Method

Concentration was measured with Top 5 and Top 10 shares, the number of groups that reach 80% of value, the
Pareto curve and HHI (10,000 x sum of squared shares). HHI is shown as a relative measure and as an
equivalent number of equally sized suppliers. The antitrust bands used in merger review were deliberately
not applied, because they describe market competition, not one buyer's spend.

Quality controls: hand-computed test datasets (for example four equal suppliers must give HHI 2,500), an
independent Python recount with exact fractions on 74 filter combinations, data-integrity tests, and UI
tests that tie every KPI card to the chart data. 44 automated tests pass. The QA report lists what was not
tested.

## What the data shows

All figures below are from the cleaned dataset.

1. **One number understates it.** Overall HHI is 938, about 10.7 equally sized suppliers. Yet the top 5
   groups hold 60.8% of value, the top 10 hold 76.1%, and 13 of 691 groups (1.9%) reach 80%. Many small
   suppliers lower HHI while a few very large ones carry most of the value.
2. **A handful of 2025 contracts drive it.** Four contracts, all from 2025, hold 832.9 mn of the 1,168.1 mn
   contracted that year (71.3%): Telebras (251.6 mn), Serpro (249.9 mn), Dataprev (208.7 mn) and Valid
   (122.7 mn). Annual contracted value is 138.4 mn (2023), 265.4 mn (2024) and 1,168.1 mn (2025).
3. **Category views differ from the total.** IT and telecom is 55.6% of value from 51 instruments, with an
   HHI of 2,567. Without IT and telecom the HHI is 731 and the top 5 hold 52.7%. Serpro, Telebras and
   Dataprev hold 33.9%, 28.8% and 23.9% of the category.
4. **Concentration moves year to year.** Top 5 share is 79.4% (2023), 62.6% (2024) and 77.9% (2025); HHI
   is 1,611, 1,107 and 1,448. Each year is measured on its own, using contracts that started that year.
5. **Modality is a different cut.** Direct award (dispensa) carries 51.5% of value and reverse auction
   (pregão) 41.1%; sole source (inexigibilidade) is 4.0%. The value of the three largest groups was contracted
   by direct award (for Serpro, all but R$ 2,072 of it). This is descriptive: direct award and sole source are legally defined routes, and the data
   does not say whether any use was appropriate.
6. **Counts mislead too.** 847 of 1,117 instruments are commitment notes (empenhos), yet they hold 0.9% of
   value; 270 contracts hold 99.1%.

Outside the dataset: Serpro, Dataprev and Telebras are federal state-owned technology and telecom
companies. That is public background knowledge and is not a field in the data.

## What it cannot tell you

- Payments, price, quality, delivery or legality. Contracted value is not payment.
- Whether concentration is a problem. Specialized IT services or framework arrangements can explain it.
- Ownership links beyond a shared CNPJ root. Consolidating commonly owned suppliers can raise HHI and Top N shares and reduce the group count.
- Anything about other ministries or years, or contracts not published to Compras.gov.br.
- Small categories (Works n=3) and modalities (Competitive bidding n=2) have unstable HHI.

## The dashboard

Four pages (executive overview, concentration analytics, procurement governance, about the data), with
filters for year, category and modality, tooltips, text alternatives for charts, empty states and responsive
layouts. Built in React and TypeScript with the SA Design System 2.0, bundled as one HTML file with the data
embedded, so it runs without a server or paid service.

## Decisions worth noting

- Commitment notes and contracts are both kept as "instruments" because both are in the source, with the
  split shown on the governance page.
- Zero-value instruments are kept; they add instruments and groups but no value, and shares become
  "Unavailable" when total value is zero, never 0.
- No risk thresholds are drawn. HHI comes with its plain-language reading instead.

## What I would do next

Add payment data to compare contracted and paid value; extend to other ministries for a comparison; test
other supplier-grouping rules; run the accessibility checks that are still open (screen readers and an
automated scanner).
