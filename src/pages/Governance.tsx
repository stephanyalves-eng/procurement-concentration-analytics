import { Panel, DataTable, InlineEmpty } from "../components/ui";
import { HBar, VBar } from "../components/charts";
import { C } from "../colors";
import { breakdown, concentrationBy, valueBands } from "../lib/metrics";
import type { Concentration, Row } from "../lib/types";
import { brl, int, mn, pct } from "../format";
import { META } from "../data";

const NONCOMP = ["Direct award (Dispensa)", "Sole source (Inexigibilidade)"];

export function Governance({ rows, c }: { rows: Row[]; c: Concentration }) {
  const mods = breakdown(rows, "modality");
  const bands = valueBands(rows);
  const byMod = concentrationBy(rows, "modality").filter((x) => !x.c.isEmpty).sort((a, b) => b.c.hhi - a.c.hhi);
  const types = breakdown(rows, "instrument_type");
  const zero = rows.filter((r) => r.value_missing_or_zero === 1).length;
  const foreign = rows.filter((r) => !/^\d{8}$/.test(r.supplier_group_id));
  const nonComp = mods.filter((m) => NONCOMP.includes(m.key)).reduce((s, m) => s + m.share, 0);
  const complete = (f: (r: Row) => unknown) => rows.filter((r) => f(r) !== "" && f(r) != null).length;
  const log = META.cleaningLog;
  return (
    <>
      <div className="page-head">
        
        <h1>How is the value procured, and how reliable is the data?</h1>
        <p>Descriptive views of procurement modality and contract size, with the data-quality indicators behind them. A modality share is not a compliance finding.</p>
      </div>

      <div className="grid two">
        <Panel title="Contracted value by modality"
          takeaway={c.total > 0 ? `Direct award and sole source together carry ${pct(nonComp)} of contracted value in this selection.` : undefined}
          source="Modality as recorded in the source. Sole source (inexigibilidade) and direct award (dispensa) are legally defined routes; their share here is descriptive, not a finding of irregularity.">
          {c.total > 0 ? <>
            <HBar ariaLabel={`Contracted value by modality: ${mods.map((m) => `${m.key} ${pct(m.share)}`).join(", ")}`} labelWidth={190}
              data={mods.map((m) => ({ name: m.key, value: m.value, label: `${mn(m.value)} · ${pct(m.share)}`, extra: `${int(m.instruments)} instruments (${pct(m.instruments / c.instruments)})` }))}
              axisFmt={(v) => int(v / 1e6)} />
            <p className="caption">Bars show BRL millions.</p>
            <DataTable caption="Contracted value by modality" columns={[{ label: "Modality" }, { label: "Value (BRL mn)", numeric: true }, { label: "Value share", numeric: true }, { label: "Instruments", numeric: true }]}
              rows={mods.map((m) => [m.key, mn(m.value), pct(m.share), int(m.instruments)])} />
          </> : <InlineEmpty>No contracted value in this selection.</InlineEmpty>}
        </Panel>

        <Panel title="Instruments by contracted value band"
          takeaway="Most instruments are small; a few large ones carry most of the value."
          source="Count of instruments per band, in BRL. Zero-value instruments have their own band.">
          <VBar color={C.forest} ariaLabel={`Instruments by value band: ${bands.map((b) => `${b.label} ${b.instruments}`).join(", ")}`}
            data={bands.map((b) => ({ name: b.label, value: b.instruments, label: `${int(b.instruments)} instruments`, extra: `${brl(b.value)} in total` }))} axisFmt={(v) => int(v)} />
          <DataTable caption="Instruments by value band" columns={[{ label: "Band (BRL)" }, { label: "Instruments", numeric: true }, { label: "Value (BRL mn)", numeric: true }]}
            rows={bands.map((b) => [b.label, int(b.instruments), mn(b.value)])} />
        </Panel>
      </div>

      <div className="grid two">
        <Panel title="HHI by modality"
          source="HHI within each modality. n is the number of instruments; small n makes HHI unstable.">
          {byMod.length ? <>
            <HBar ariaLabel={`HHI by modality: ${byMod.map((x) => `${x.key} ${Math.round(x.c.hhi)}`).join(", ")}`} labelWidth={200}
              data={byMod.map((x) => ({ name: `${x.key} (n=${x.c.instruments})`, value: x.c.hhi, label: int(Math.round(x.c.hhi)), extra: `${int(x.c.groups)} groups` }))} axisFmt={(v) => int(v)} />
            <DataTable caption="HHI by modality" columns={[{ label: "Modality" }, { label: "HHI", numeric: true }, { label: "Instruments", numeric: true }]}
              rows={byMod.map((x) => [x.key, int(Math.round(x.c.hhi)), int(x.c.instruments)])} />
          </> : <InlineEmpty>No contracted value in this selection.</InlineEmpty>}
        </Panel>

        <Panel title="Data completeness and quality">
          <div className="tablewrap"><table>
            <caption className="sr-only">Quality indicators for the current selection</caption>
            <thead><tr><th scope="col">Indicator</th><th scope="col" className="n">Value</th><th scope="col">Status</th></tr></thead>
            <tbody>
              <tr><td>Required fields filled (year, category, modality, supplier group, value)</td>
                <td className="n">{pct(Math.min(complete((r) => r.year), complete((r) => r.category), complete((r) => r.modality), complete((r) => r.supplier_group_id), complete((r) => r.contracted_value_brl)) / rows.length)}</td>
                <td><span className="tag">✓ Enforced by cleaning</span></td></tr>
              <tr><td>Instruments with zero contracted value</td><td className="n">{int(zero)} ({pct(zero / rows.length)})</td>
                <td>{zero ? <span className="tag warn">▲ Kept, adds R$ 0</span> : <span className="tag">✓ None</span>}</td></tr>
              <tr><td>Foreign or non-CNPJ supplier groups</td><td className="n">{int(new Set(foreign.map((r) => r.supplier_group_id)).size)}</td>
                <td><span className="tag">ℹ Kept under full ID</span></td></tr>
              <tr><td>Contracts vs commitment notes (instruments)</td>
                <td className="n">{types.map((t) => `${int(t.instruments)}`).join(" / ")}</td><td><span className="tag">ℹ {types.map((t) => t.key.split(" ")[0]).join(" / ")}</span></td></tr>
            </tbody></table></div>
          <p className="caption">Source-level completeness, before cleaning ({int(META.rawTotal)} records):</p>
          <div className="tablewrap"><table>
            <caption className="sr-only">Missing values in the raw source</caption>
            <thead><tr><th scope="col">Source field</th><th scope="col" className="n">Missing</th><th scope="col" className="n">Share</th></tr></thead>
            <tbody>{META.rawMissing.map((m) => <tr key={m.field}><td>{m.label} <span className="caption">({m.field})</span></td><td className="n">{int(m.missing)}</td><td className="n">{pct(m.missing / m.of)}</td></tr>)}</tbody>
          </table></div>
          <p className="caption">Cleaning removed {int(Number(log.removed_duplicates_kept_latest_inclusion))} exact duplicates, {int(Number(log.removed_revenue_instruments))} revenue instruments, {int(Number(log.removed_missing_supplier_id) + Number(log.removed_internal_unit_as_supplier))} records without a usable supplier. These counts describe the full dataset, not the current filters.</p>
        </Panel>
      </div>

      <Panel title="What these figures cannot tell you">
        <div className="prose"><ul>
          <li><b>Recorded contracted value.</b> The dataset reports <i>valorGlobal</i>. It provides no payment, cancellation or partial-execution history.</li>
          <li><b>Commitment notes and contracts are mixed.</b> Most records are commitment notes (empenhos), which can be small and recurring. Instrument counts therefore are not a count of separate sourcing events.</li>
          <li><b>Supplier grouping uses the CNPJ root.</b> A common owner may control companies with separate roots. Consolidation could raise HHI and Top N shares and reduce the group count.</li>
          <li><b>Year means term start.</b> Each multi-year contract contributes its full recorded value once, in its start year.</li>
          <li><b>HHI thresholds do not transfer.</b> The 1,000 and 1,800 bands in the U.S. Merger Guidelines concern competition in a market. They are not procurement risk limits, and this dashboard does not apply them.</li>
          <li><b>Scope.</b> One ministry, 2023 to 2025, as published. Other agencies, and contracts not published to Compras.gov.br, are out of scope.</li>
          <li><b>Concentration is not a finding.</b> A concentrated supplier base can reflect specialized needs or framework arrangements. It signals where to look, not what is wrong.</li>
        </ul></div>
      </Panel>
    </>
  );
}
