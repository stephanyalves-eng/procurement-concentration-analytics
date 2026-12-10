// Builds src/data/dataset.json (slim rows + provenance metadata) from the cleaned CSV and raw pull.
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "../src/lib/csv.ts";

const raw = JSON.parse(readFileSync("data/raw/mec_contratos_raw.json", "utf-8"));
const meta = JSON.parse(readFileSync("data/raw/pull_meta.json", "utf-8"));
const log = JSON.parse(readFileSync("data/processed/cleaning_log.json", "utf-8"));
const rows = parseCsv(readFileSync("data/processed/contracts_clean.csv", "utf-8")).map((r) => ({
  instrument_id: r.instrument_id, year: Number(r.year), instrument_type: r.instrument_type, modality: r.modality,
  category: r.category, supplier_group_id: r.supplier_group_id, supplier_group_name: r.supplier_group_name,
  contracted_value_brl: Number(r.contracted_value_brl), value_missing_or_zero: Number(r.value_missing_or_zero),
}));
const fields = { niFornecedor: "Supplier ID", valorGlobal: "Contracted value", nomeCategoria: "Category",
  nomeModalidadeCompra: "Modality", dataVigenciaInicial: "Term start", dataVigenciaFinal: "Term end",
  valorAcumulado: "Accumulated value", nomeSubcategoria: "Subcategory", numeroControlePncpContrato: "PNCP contract control no." };
const rawMissing = Object.entries(fields).map(([k, label]) => ({
  field: k, label, missing: raw.filter((x) => x[k] === null || x[k] === undefined || x[k] === "").length, of: raw.length }));
writeFileSync("src/data/dataset.json", JSON.stringify({ rows, meta: { extractedAtUtc: meta.extracted_at_utc, endpoint: meta.endpoint,
  windows: meta.windows, rawTotal: raw.length, cleaningLog: log, rawMissing } }));
console.log("rows", rows.length);
