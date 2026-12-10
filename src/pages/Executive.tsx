import { Kpi, Panel, DataTable, InlineEmpty } from "../components/ui";
import { HBar, VBar } from "../components/charts";
import { ConcentrationBar } from "../components/ConcentrationBar";
import { breakdown, effectiveSuppliers } from "../lib/metrics";
import type { Concentration, Row } from "../lib/types";
import { brl, dec1, int, mn, pct } from "../format";
import { summarize } from "../insights";

function headline(c: Concentration, filtered: boolean): string {
  const lead = filtered ? "In this selection, " : "";
  if (c.isEmpty) return "No contracted value in this selection";
  if (c.groups === 1) return `${lead}one supplier group holds all contracted value`;
  const text = `${int(c.coreCount)} of ${int(c.groups)} supplier groups hold 80% of contracted value`;
  return filtered ? `${lead}${text}` : text.charAt(0).toUpperCase() + text.slice(1);
}

export function Executive({ rows, c, filtered = false }: { rows: Row[]; c: Concentration; filtered?: boolean }) {
  const years = breakdown(rows, "year").sort((a, b) => Number(a.key) - Number(b.key));
  const cats = breakdown(rows, "category");
  const na = c.isEmpty;
  const bullets = summarize(rows, c);
  const peak = years.length > 1 ? years.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  return (
    <>
      <section className="hero" aria-label="Headline finding">
        <div className="hero-top">
          <div>
            <h1>{headline(c, filtered)}</h1>
            {!na && <p className="lede">The five largest groups hold {pct(c.top5Share)} of the value. HHI is {int(Math.round(c.hhi))}, which equals about {dec1(effectiveSuppliers(c.hhi))} equally sized suppliers.</p>}
          </div>
          <p className="callout"><b>Contracted value is not payments.</b> It is the amount agreed at signature, in nominal reais. Payments are not in this dataset.</p>
        </div>
        {!na && <ConcentrationBar rows={rows} />}
      </section>

      <div className="kpis">
        <Kpi lead label="Contracted value" value={brl(c.total)} note={`${int(c.instruments)} instruments, signed value`} />
        <Kpi label="Procurement instruments" value={int(c.instruments)} note="Contracts and commitment notes" />
        <Kpi label="Supplier groups" value={int(c.groups)} note="Grouped by CNPJ root" />
        <Kpi label="Core of 80% of value" value={int(c.coreCount)} unit={c.coreCount === 1 ? "group" : "groups"} unavailable={na} note={`${pct(c.corePctOfGroups)} of all supplier groups`} />
        <Kpi label="Top 5 groups" value={pct(c.top5Share)} unavailable={na} note="Share of contracted value" />
        <Kpi label="Top 10 groups" value={pct(c.top10Share)} unavailable={na} note="Share of contracted value" />
        <Kpi label="HHI" value={int(Math.round(c.hhi))} unavailable={na} note={na ? "Needs positive contracted value" : `About ${dec1(effectiveSuppliers(c.hhi))} equally sized suppliers`} />
      </div>

      <div className="grid two">
        <Panel title="Contracted value by year"
          takeaway={peak ? `${peak.key} has the highest contracted value, at ${brl(peak.value)}.` : undefined}
          source="Year of initial term start. Nominal BRL, not inflation-adjusted. Axis starts at zero, in BRL millions.">
          {c.total > 0 ? <>
            <VBar ariaLabel={`Contracted value by year: ${years.map((y) => `${y.key} ${brl(y.value)}`).join(", ")}`}
              data={years.map((y) => ({ name: y.key, value: y.value, label: brl(y.value), extra: `${int(y.instruments)} instruments, ${pct(y.share)} of selection` }))}
              axisFmt={(v) => int(v / 1e6)} />
            <DataTable caption="Contracted value by year" columns={[{ label: "Year" }, { label: "Value (BRL mn)", numeric: true }, { label: "Instruments", numeric: true }, { label: "Share", numeric: true }]}
              rows={years.map((y) => [y.key, mn(y.value), int(y.instruments), pct(y.share)])} />
          </> : <InlineEmpty>No contracted value in this selection.</InlineEmpty>}
        </Panel>

        <Panel title="Contracted value by category"
          takeaway={cats[0] && c.total > 0 ? `${cats[0].key} accounts for ${pct(cats[0].share)} of contracted value.` : undefined}
          source="Category as recorded in the source. Values in BRL millions.">
          {c.total > 0 ? <>
            <HBar ariaLabel={`Contracted value by category: ${cats.map((x) => `${x.key} ${pct(x.share)}`).join(", ")}`}
              data={cats.map((x) => ({ name: x.key, value: x.value, label: `${mn(x.value)} · ${pct(x.share)}`, extra: `${int(x.instruments)} instruments` }))}
              axisFmt={(v) => int(v / 1e6)} />
            <DataTable caption="Contracted value by category" columns={[{ label: "Category" }, { label: "Value (BRL mn)", numeric: true }, { label: "Instruments", numeric: true }, { label: "Share", numeric: true }]}
              rows={cats.map((x) => [x.key, mn(x.value), int(x.instruments), pct(x.share)])} />
          </> : <InlineEmpty>No contracted value in this selection.</InlineEmpty>}
        </Panel>
      </div>

      <section className="reading" aria-label="Summary and definitions">
        <div>
          <h3>What this selection says</h3>
          <ul>{bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
          <p className="caption" style={{ marginTop: 16, maxWidth: "64ch" }}>Descriptive only. Concentration is not evidence of an irregularity, and these figures say nothing about price or quality.</p>
        </div>
        <div>
          <h3>How to read the measures</h3>
          <dl>
            <div><dt>Top 5 and Top 10</dt><dd>Share of contracted value held by the largest supplier groups.</dd></div>
            <div><dt>Core of 80%</dt><dd>The smallest number of groups that together reach 80% of value.</dd></div>
            <div><dt>HHI</dt><dd>10,000 × the sum of squared group shares. Near 0 means many small suppliers; 10,000 means one. U.S. antitrust bands describe market competition, not one buyer's spend, so they are not applied here.</dd></div>
          </dl>
        </div>
      </section>
    </>
  );
}
