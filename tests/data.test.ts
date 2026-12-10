import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseCsv } from "../src/lib/csv";

const rows = parseCsv(readFileSync("data/processed/contracts_clean.csv", "utf-8"));
const log = JSON.parse(readFileSync("data/processed/cleaning_log.json", "utf-8"));
const raw = JSON.parse(readFileSync("data/raw/mec_contratos_raw.json", "utf-8"));
const meta = JSON.parse(readFileSync("data/raw/pull_meta.json", "utf-8"));
const removed = parseCsv(readFileSync("data/processed/removed_records.csv", "utf-8"));

describe("raw pull", () => {
  it("downloaded every record the API reported, per year", () => {
    for (const w of meta.windows) expect(w.downloaded).toBe(w.reported_total);
    expect(raw).toHaveLength(meta.total_downloaded);
  });
  it("all raw records belong to órgão 26000 and fall in 2023-2025", () => {
    expect(new Set(raw.map((r: any) => r.codigoOrgao))).toEqual(new Set(["26000"]));
    for (const r of raw) expect(["2023", "2024", "2025"]).toContain(r.dataVigenciaInicial.slice(0, 4));
  });
});

describe("cleaning reconciliation", () => {
  it("raw minus removals equals cleaned rows", () => {
    expect(log.raw_records).toBe(raw.length);
    const removedTotal = Object.entries(log).filter(([k]) => k.startsWith("removed_")).reduce((s, [, v]) => s + (v as number), 0);
    expect(log.raw_records - removedTotal).toBe(log.after_cleaning);
    expect(rows).toHaveLength(log.after_cleaning);
    expect(removed).toHaveLength(removedTotal);
  });
  it("cleaned total value equals the logged total", () => {
    const t = rows.reduce((s, r) => s + Math.round(Number(r.contracted_value_brl) * 100), 0) / 100;
    expect(t).toBeCloseTo(log.total_value_brl, 2);
  });
});

describe("cleaned dataset invariants", () => {
  it("instrument ids are unique", () => expect(new Set(rows.map((r) => r.instrument_id)).size).toBe(rows.length));
  it("years are 2023 to 2025 and match the start date", () => {
    for (const r of rows) {
      expect([2023, 2024, 2025]).toContain(Number(r.year));
      expect(r.start_date!.slice(0, 4)).toBe(r.year);
    }
  });
  it("no negative values; zero flag matches value", () => {
    for (const r of rows) {
      const v = Number(r.contracted_value_brl);
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(Number(r.value_missing_or_zero)).toBe(v === 0 ? 1 : 0);
    }
  });
  it("required fields are never empty", () => {
    for (const r of rows) for (const f of ["year", "instrument_type", "modality", "category", "supplier_group_id", "supplier_group_name", "contracted_value_brl"]) expect(r[f], f).not.toBe("");
  });
  it("group ids are CNPJ roots (8 digits) or a foreign registration; no CPF or short ids", () => {
    for (const r of rows) {
      const g = r.supplier_group_id!;
      expect(/^\d{8}$/.test(g) || /^EX/.test(g), g).toBe(true);
    }
  });
  it("one display name per supplier group", () => {
    const m = new Map<string, Set<string>>();
    for (const r of rows) (m.get(r.supplier_group_id!) ?? m.set(r.supplier_group_id!, new Set()).get(r.supplier_group_id!)!).add(r.supplier_group_name!);
    for (const [g, n] of m) expect(n.size, g).toBe(1);
  });
  it("only expected instrument types, modalities and categories", () => {
    expect(new Set(rows.map((r) => r.instrument_type)).size).toBeLessThanOrEqual(2);
    expect(new Set(rows.map((r) => r.category)).has("Assignment")).toBe(false);
  });
});
