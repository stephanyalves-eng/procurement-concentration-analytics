import { Panel } from "../components/ui";
import { META, ROWS } from "../data";
import { int, brlFull } from "../format";
import { totalValue } from "../lib/metrics";

const DICT: [string, string, string][] = [
  ["instrument_id", "text", "Managing unit code | contract number | instrument type. Unique after cleaning."],
  ["year", "integer", "Year of the initial term start (dataVigenciaInicial). Basis for all annual views."],
  ["instrument_type", "text", "Contract (Contrato) or commitment note (Empenho)."],
  ["modality", "text", "Procurement modality, English label with the Portuguese term."],
  ["category", "text", "Spend category, English label for the source field nomeCategoria."],
  ["supplier_group_id", "text", "First 8 digits of the CNPJ (company root). Foreign registrations keep their full identifier."],
  ["supplier_group_name", "text", "Name of the group member with the largest contracted value."],
  ["contracted_value_brl", "decimal", "Recorded contracted value (valorGlobal), in nominal BRL."],
  ["value_missing_or_zero", "0/1", "1 when the source value is zero or missing. Counted as an instrument, adds 0 to value."],
];

export function About() {
  const log = META.cleaningLog;
  const n = (k: string) => int(Number(log[k]));
  return (
    <>
      <div className="page-head">
        
        <h1>Where the data comes from and how it is measured</h1>
        <p>Everything here can be reproduced from the public API with the scripts in the project repository.</p>
      </div>

      <Panel title="Source and scope">
        <div className="prose">
          <ul>
            <li><b>Source:</b> Compras.gov.br open data API, contracts module (<code>modulo-contratos/1_consultarContratos</code>).</li>
            <li><b>Real data, not synthetic.</b> Retrieved from the public API. Free-text fields are removed and CPF numbers inside business names are masked.</li>
            <li><b>Extraction:</b> {META.extractedAtUtc.slice(0, 10)} (UTC {META.extractedAtUtc.slice(11, 19)}).</li>
            <li><b>Scope:</b> Ministry of Education (órgão 26000), instruments with initial term start from 2023-01-01 to 2025-12-31. The API limits each request to 365 days, so each year was pulled separately.</li>
            <li><b>Pulled:</b> {META.windows.map((w) => `${w.year}: ${int(w.downloaded)} of ${int(w.reported_total)} reported`).join("; ")}. Total {int(META.rawTotal)} records.</li>
            <li><b>After cleaning:</b> {int(ROWS.length)} instruments, {brlFull(totalValue(ROWS))} contracted value.</li>
            <li><b>Currency:</b> Brazilian reais (BRL), nominal. No inflation adjustment or conversion.</li>
          </ul>
        </div>
      </Panel>

      <Panel title="Definitions and formulas">
        <div className="prose">
          <p><b>Recorded contracted value</b> is the total contract value reported in <i>valorGlobal</i>, in nominal BRL. Payment data is outside the dataset. The analysis excludes <i>valorAcumulado</i>, which is missing in most source records.</p>
          <p><b>Supplier group</b>: first 8 digits of the CNPJ. Branches of one company merge into one group.</p>
          <div className="formula">share_i = value_i / Σ value<br />HHI = 10,000 × Σ share_i²<br />Top N share = Σ of the N largest share_i<br />Core of 80% = smallest k with Σ of the k largest share_i ≥ 0.80<br />Pareto point k = cumulative share of the k largest groups<br />Equivalent suppliers = 10,000 / HHI</div>
          <p>Instrument-level values are summed by group before shares are computed. Ties in value are ordered by group ID so results are repeatable. When total value is zero, shares and HHI are reported as unavailable instead of 0.</p>
          <p><b>HHI interpretation.</b> HHI is shown as a relative measure and as an equivalent number of equally sized suppliers. The 1,000 and 1,800 bands of the U.S. Merger Guidelines are antitrust thresholds for market competition and are not applied as procurement risk limits.</p>
        </div>
      </Panel>

      <Panel title="Cleaning rules applied, in order">
        <div className="tablewrap"><table>
          <caption className="sr-only">Cleaning steps and record counts</caption>
          <thead><tr><th scope="col">Rule</th><th scope="col" className="n">Records</th></tr></thead>
          <tbody>
            <tr><td>Raw records pulled</td><td className="n">{n("raw_records")}</td></tr>
            <tr><td>Removed: flagged as deleted</td><td className="n">{n("removed_deleted_records")}</td></tr>
            <tr><td>Removed: revenue instruments (receitaDespesa ≠ D), including cooperation and assignment instruments</td><td className="n">{n("removed_revenue_instruments")}</td></tr>
            <tr><td>Removed: exact duplicates on unit, number and type (latest inclusion kept)</td><td className="n">{n("removed_duplicates_kept_latest_inclusion")}</td></tr>
            <tr><td>Removed: no supplier identifier</td><td className="n">{n("removed_missing_supplier_id")}</td></tr>
            <tr><td>Removed: internal government unit recorded as supplier</td><td className="n">{n("removed_internal_unit_as_supplier")}</td></tr>
            <tr><td><b>Instruments after cleaning</b></td><td className="n"><b>{n("after_cleaning")}</b></td></tr>
            <tr><td>Kept: zero-value instruments (counted, add no value)</td><td className="n">{n("zero_value_records_kept")}</td></tr>
          </tbody></table></div>
        <p className="caption">Individuals (CPF) would be anonymized as PF-001 and up; none appeared in this pull. Every removed record is listed in <code>data/processed/removed_records.csv</code>.</p>
      </Panel>

      <Panel title="Fields used by this dashboard">
        <div className="tablewrap"><table>
          <caption className="sr-only">Data dictionary</caption>
          <thead><tr><th scope="col">Field</th><th scope="col">Type</th><th scope="col">Description</th></tr></thead>
          <tbody>{DICT.map(([f, t, d]) => <tr key={f}><td><code>{f}</code></td><td>{t}</td><td>{d}</td></tr>)}</tbody>
        </table></div>
        <p className="caption">The full dictionary is in <code>docs/data-dictionary.md</code>.</p>
      </Panel>

      <Panel title="References">
        <div className="prose"><ul>
          <li>Compras.gov.br, Open Data portal (dadosabertos.compras.gov.br), contracts module.</li>
          <li>Brazil, Lei nº 14.133/2021 (New Public Procurement and Contracting Law), defining the procurement modalities.</li>
          <li>U.S. Department of Justice and Federal Trade Commission, Merger Guidelines (2023), for the HHI definition and its antitrust thresholds.</li>
          <li>Herfindahl (1950) and Hirschman (1945), origin of the concentration index.</li>
        </ul>
        <p><b>Assumptions.</b> The source is taken as published. Grouping by CNPJ root is a proxy for common ownership. Nothing in this dashboard is an audit, a legal opinion or an official publication.</p></div>
      </Panel>
    </>
  );
}
