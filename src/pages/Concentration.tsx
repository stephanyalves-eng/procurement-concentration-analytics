import { Panel, DataTable, InlineEmpty } from "../components/ui";
import { Lines, ParetoChart, HBar, VBar } from "../components/charts";
import { C } from "../colors";
import { concentrationBy, effectiveSuppliers, groupBands, groupTotals, pareto } from "../lib/metrics";
import type { Concentration as Conc, Row } from "../lib/types";
import { brl, dec1, int, mn, pct } from "../format";

export function Concentration({ rows, c }: { rows: Row[]; c: Conc }) {
  if (c.isEmpty) {
    return (
      <>
        <div className="page-head"><h1>Concentration analytics</h1></div>
        <InlineEmpty>Contracted value is zero in this selection, so concentration measures are not defined. Change the filters.</InlineEmpty>
      </>
    );
  }
  const groups = groupTotals(rows);
  const par = pareto(groups).map((p) => ({ rank: p.rank, cum: p.cumulativeShare, name: p.name }));
  const byCat = concentrationBy(rows, "category").filter((x) => !x.c.isEmpty).sort((a, b) => b.c.hhi - a.c.hhi);
  const byYear = concentrationBy(rows, "year");
  const bands = groupBands(groups).filter((b) => b.groups > 0);
  const top = groups.slice(0, 10);
  return (
    <>
      <div className="page-head">
        
        <h1>Who holds the contracted value?</h1>
        <p>Branches sharing a CNPJ root count as one supplier group. Companies under common ownership can have separate roots. Consolidating them could raise HHI and Top N shares and reduce the group count.</p>
      </div>

      <Panel title="Cumulative share of contracted value by supplier group"
        takeaway={`${int(c.coreCount)} of ${int(c.groups)} groups (${pct(c.corePctOfGroups)}) reach 80% of value; the top 10 reach ${pct(c.top10Share)}.`}
        source="Groups ranked from largest to smallest. Horizontal axis on a log scale so the leading groups stay readable. Dot marks the 80% crossing.">
        <ParetoChart data={par} coreCount={c.coreCount}
          ariaLabel={`Pareto curve for ${int(c.groups)} supplier groups. Top 10 reach ${pct(c.top10Share)}; ${int(c.coreCount)} groups reach 80%.`} />
        <DataTable caption="Pareto checkpoints" columns={[{ label: "Rank" }, { label: "Cumulative share", numeric: true }]}
          rows={[1, 5, 10, 25, 50, 100, c.coreCount, c.groups].filter((r, i, a) => r <= c.groups && a.indexOf(r) === i).sort((a, b) => a - b).map((r) => [int(r), pct(par[r - 1]!.cum)])} />
      </Panel>

      <div className="grid two">
        <Panel title="HHI by category"
          takeaway={`Overall HHI is ${int(Math.round(c.hhi))}, about ${dec1(effectiveSuppliers(c.hhi))} equally sized suppliers.`}
          source="HHI = 10,000 × Σ share² within each category. n is the number of instruments; small n makes HHI unstable. No antitrust threshold is drawn: those bands describe market competition, not one buyer's spend.">
          <HBar ariaLabel={`HHI by category: ${byCat.map((x) => `${x.key} ${Math.round(x.c.hhi)}`).join(", ")}`} labelWidth={170}
            data={byCat.map((x) => ({ name: `${x.key} (n=${x.c.instruments})`, value: x.c.hhi, label: int(Math.round(x.c.hhi)), extra: `${int(x.c.groups)} groups · top 5 hold ${pct(x.c.top5Share)}` }))}
            axisFmt={(v) => int(v)} />
          <DataTable caption="HHI by category" columns={[{ label: "Category" }, { label: "HHI", numeric: true }, { label: "Instruments", numeric: true }, { label: "Groups", numeric: true }]}
            rows={byCat.map((x) => [x.key, int(Math.round(x.c.hhi)), int(x.c.instruments), int(x.c.groups)])} />
        </Panel>

        <Panel title="Concentration evolution"
          takeaway={byYear.length > 1 ? undefined : "Select two or more years to see change over time."}
          source="Each year is measured on its own, using instruments whose term started that year. A multi-year contract appears once, in its start year.">
          <div className="legend"><span><i style={{ background: C.forest }} />Top 5 share</span><span><i style={{ background: C.blue }} />Top 10 share</span></div>
          <Lines ariaLabel={`Top 5 and top 10 share by year: ${byYear.map((y) => `${y.key} top 5 ${pct(y.c.top5Share)}, top 10 ${pct(y.c.top10Share)}`).join("; ")}`}
            data={byYear.map((y) => ({ name: y.key, top5: y.c.top5Share, top10: y.c.top10Share }))}
            series={[{ key: "top5", label: "Top 5 share", color: C.forest }, { key: "top10", label: "Top 10 share", color: C.blue }]}
            fmt={(v) => `${Math.round(v * 100)}%`} domain={[0, 1]} height={200} />
          <div className="legend"><span><i style={{ background: C.plum }} />HHI</span></div>
          <Lines ariaLabel={`HHI by year: ${byYear.map((y) => `${y.key} ${Math.round(y.c.hhi)}`).join(", ")}`}
            data={byYear.map((y) => ({ name: y.key, hhi: y.c.hhi }))}
            series={[{ key: "hhi", label: "HHI", color: C.plum }]} fmt={(v) => int(Math.round(v))} height={200} />
          <DataTable caption="Concentration by year" columns={[{ label: "Year" }, { label: "Top 5", numeric: true }, { label: "Top 10", numeric: true }, { label: "HHI", numeric: true }, { label: "Groups", numeric: true }]}
            rows={byYear.map((y) => [y.key, pct(y.c.top5Share), pct(y.c.top10Share), int(Math.round(y.c.hhi)), int(y.c.groups)])} />
        </Panel>
      </div>

      <div className="grid two">
        <Panel title="Supplier groups by total contracted value"
          takeaway={`${int(bands.filter((b) => b.label === "Up to 10k" || b.label === "Zero").reduce((s, b) => s + b.groups, 0))} groups hold R$ 10k or less each.`}
          source="Each bar counts supplier groups by their total contracted value in the selection.">
          <VBar ariaLabel={`Supplier groups by value band: ${bands.map((b) => `${b.label} ${b.groups}`).join(", ")}`} color={C.forest}
            data={bands.map((b) => ({ name: b.label, value: b.groups, label: `${int(b.groups)} groups`, extra: `${brl(b.value)} in total` }))} axisFmt={(v) => int(v)} />
          <DataTable caption="Supplier groups by value band" columns={[{ label: "Band (BRL)" }, { label: "Groups", numeric: true }, { label: "Value (BRL mn)", numeric: true }]}
            rows={bands.map((b) => [b.label, int(b.groups), mn(b.value)])} />
        </Panel>

        <Panel title="Top 10 supplier groups">
          <div className="tablewrap">
            <table>
              <caption className="sr-only">Top 10 supplier groups by contracted value</caption>
              <thead><tr><th scope="col">#</th><th scope="col">Supplier group</th><th scope="col" className="n">Value</th><th scope="col" className="n">Share</th><th scope="col" className="n">Cumulative</th></tr></thead>
              <tbody>
                {top.map((g, i) => {
                  const cum = par[i]!.cum;
                  return <tr key={g.id}><td>{i + 1}</td><td>{g.name}</td><td className="n">{brl(g.value)}</td><td className="n">{pct(g.value / c.total)}</td><td className="n">{pct(cum)}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
          <p className="caption">Names are the registered name of the largest member of each CNPJ root.</p>
        </Panel>
      </div>
    </>
  );
}
