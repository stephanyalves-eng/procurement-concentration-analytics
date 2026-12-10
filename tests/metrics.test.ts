import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseCsv } from "../src/lib/csv";
import { breakdown, concentration, coreCount, effectiveSuppliers, filterRows, groupBands, groupTotals, hhi, pareto, valueBands } from "../src/lib/metrics";
import type { Row } from "../src/lib/types";

const mk = (g: string, v: number, o: Partial<Row> = {}): Row => ({
  instrument_id: Math.random().toString(36), year: 2024, instrument_type: "Contract (Contrato)",
  modality: "Reverse auction (Pregão)", category: "Goods", supplier_group_id: g, supplier_group_name: g,
  contracted_value_brl: v, value_missing_or_zero: v === 0 ? 1 : 0, ...o,
});

describe("controlled datasets (hand-computed)", () => {
  it("one supplier: HHI 10,000", () => expect(concentration([mk("A", 100)]).hhi).toBeCloseTo(10000, 9));
  it("four equal suppliers: HHI 2,500", () =>
    expect(concentration(["A", "B", "C", "D"].map((g) => mk(g, 50))).hhi).toBeCloseTo(2500, 9));
  it("ten equal suppliers: HHI 1,000", () =>
    expect(concentration("ABCDEFGHIJ".split("").map((g) => mk(g, 7))).hhi).toBeCloseTo(1000, 9));
  it("50/30/20 split: HHI 3,800", () =>
    expect(concentration([mk("A", 50), mk("B", 30), mk("C", 20)]).hhi).toBeCloseTo(3800, 9));
  it("sums several instruments of one group before squaring", () => {
    // A = 20+30 = 50, B = 50 -> HHI 5,000, not computed per instrument
    const c = concentration([mk("A", 20), mk("A", 30), mk("B", 50)]);
    expect(c.hhi).toBeCloseTo(5000, 9);
    expect(c.groups).toBe(2);
    expect(c.instruments).toBe(3);
  });
  it("top 5 and top 10 shares", () => {
    const rs = Array.from({ length: 12 }, (_, i) => mk("G" + i, 12 - i)); // 12..1, total 78
    const c = concentration(rs);
    expect(c.top5Share).toBeCloseTo((12 + 11 + 10 + 9 + 8) / 78, 12);
    expect(c.top10Share).toBeCloseTo(75 / 78, 12);
  });
  it("fewer than 5 groups: top 5 share is 1", () => expect(concentration([mk("A", 1), mk("B", 2)]).top5Share).toBeCloseTo(1, 12));
  it("80% core: exact boundary counts the group that reaches 80%", () => {
    // 40,40,10,10: cumulative 40,80 -> exactly 80% at k=2
    expect(coreCount(groupTotals([mk("A", 40), mk("B", 40), mk("C", 10), mk("D", 10)]))).toBe(2);
    // 30,30,30,10: 30,60,90 -> k=3
    expect(coreCount(groupTotals([mk("A", 30), mk("B", 30), mk("C", 30), mk("D", 10)]))).toBe(3);
  });
  it("core with floating point shares (0.1 steps) does not overshoot", () => {
    const rs = Array.from({ length: 10 }, (_, i) => mk("G" + i, 0.1));
    expect(coreCount(groupTotals(rs))).toBe(8);
  });
  it("pareto is monotone, ends at 1 and matches hand values", () => {
    const p = pareto(groupTotals([mk("A", 50), mk("B", 30), mk("C", 20)]));
    expect(p.map((x) => x.cumulativeShare)).toEqual([0.5, 0.8, 1].map((x) => expect.closeTo(x, 12)));
    expect(p.map((x) => x.rank)).toEqual([1, 2, 3]);
  });
  it("ties are ordered deterministically by group id", () => {
    expect(groupTotals([mk("B", 5), mk("A", 5)]).map((g) => g.id)).toEqual(["A", "B"]);
  });
});

describe("effective suppliers and group bands", () => {
  it("four equal suppliers are equivalent to 4 suppliers", () => expect(effectiveSuppliers(2500)).toBeCloseTo(4, 12));
  it("HHI 0 gives 0", () => expect(effectiveSuppliers(0)).toBe(0));
  it("group bands count every group once and sum to total value", () => {
    const gs = groupTotals([mk("A", 0), mk("B", 5e3), mk("C", 5e3), mk("D", 2e7), mk("E", 1e4)]);
    const b = groupBands(gs);
    expect(b.reduce((s, x) => s + x.groups, 0)).toBe(5);
    expect(b.reduce((s, x) => s + x.value, 0)).toBe(2e7 + 2e4);
    expect(b.find((x) => x.label === "Up to 10k")!.groups).toBe(3); // 5k, 5k and exactly 10k
  });
});

describe("empty and zero-value inputs", () => {
  it("no rows", () => {
    const c = concentration([]);
    expect(c).toMatchObject({ total: 0, instruments: 0, groups: 0, hhi: 0, top5Share: 0, top10Share: 0, coreCount: 0, isEmpty: true });
    expect(pareto([])).toEqual([]);
    expect(Number.isNaN(c.hhi)).toBe(false);
  });
  it("all rows have zero value: no NaN, flagged empty, still counts instruments and groups", () => {
    const c = concentration([mk("A", 0), mk("B", 0)]);
    expect(c).toMatchObject({ total: 0, instruments: 2, groups: 2, hhi: 0, top5Share: 0, coreCount: 0, isEmpty: true });
  });
  it("zero-value rows add instruments and groups but no value", () => {
    const c = concentration([mk("A", 100), mk("B", 0)]);
    expect(c.hhi).toBeCloseTo(10000, 9);
    expect(c.groups).toBe(2);
    expect(c.coreCount).toBe(1);
    expect(c.isEmpty).toBe(false);
  });
  it("hhi of an empty group list is 0", () => expect(hhi([])).toBe(0));
});

describe("filters and breakdowns", () => {
  const rs = [
    mk("A", 10, { year: 2023, category: "Goods" }),
    mk("B", 20, { year: 2024, category: "Services", modality: "Direct award (Dispensa)" }),
    mk("C", 30, { year: 2025, category: "Goods" }),
  ];
  it("empty filter arrays mean no restriction", () =>
    expect(filterRows(rs, { years: [], categories: [], modalities: [] })).toHaveLength(3));
  it("filters combine with AND, values within a filter with OR", () => {
    expect(filterRows(rs, { years: [2023, 2025], categories: ["Goods"], modalities: [] })).toHaveLength(2);
    expect(filterRows(rs, { years: [2023], categories: ["Services"], modalities: [] })).toHaveLength(0);
  });
  it("breakdown shares sum to 1 and equal total", () => {
    const b = breakdown(rs, "category");
    expect(b.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 12);
    expect(b.reduce((s, x) => s + x.value, 0)).toBe(60);
  });
  it("value bands cover every instrument exactly once", () => {
    const all = [...rs, mk("Z", 0), mk("Y", 1e4), mk("X", 2e7)];
    expect(valueBands(all).reduce((s, b) => s + b.instruments, 0)).toBe(all.length);
  });
});

describe("real dataset vs independent Python reference (exact Fractions)", () => {
  const raw = parseCsv(readFileSync("data/processed/contracts_clean.csv", "utf-8"));
  const rows: Row[] = raw.map((r) => ({
    instrument_id: r.instrument_id!, year: Number(r.year), instrument_type: r.instrument_type!, modality: r.modality!,
    category: r.category!, supplier_group_id: r.supplier_group_id!, supplier_group_name: r.supplier_group_name!,
    contracted_value_brl: Number(r.contracted_value_brl), value_missing_or_zero: Number(r.value_missing_or_zero),
  }));
  const ref = JSON.parse(readFileSync("tests/reference.json", "utf-8"));

  it("parses all 1,117 rows", () => expect(rows).toHaveLength(1117));
  it(`matches ${ref.cases.length} filter combinations`, () => {
    for (const { filters, expected } of ref.cases) {
      const c = concentration(filterRows(rows, filters));
      const tag = JSON.stringify(filters);
      expect(c.instruments, tag).toBe(expected.instruments);
      expect(c.groups, tag).toBe(expected.groups);
      expect(c.coreCount, tag).toBe(expected.coreCount);
      expect(c.total, tag).toBeCloseTo(expected.total, 2);
      expect(c.top5Share, tag).toBeCloseTo(expected.top5Share, 10);
      expect(c.top10Share, tag).toBeCloseTo(expected.top10Share, 10);
      expect(c.hhi, tag).toBeCloseTo(expected.hhi, 6);
    }
  });
  it("pareto matches reference at every rank and ends at 100%", () => {
    const p = pareto(groupTotals(rows));
    expect(p).toHaveLength(ref.pareto_full.length);
    p.forEach((pt, i) => expect(pt.cumulativeShare).toBeCloseTo(ref.pareto_full[i], 10));
    expect(p.at(-1)!.cumulativeShare).toBeCloseTo(1, 12);
    for (let i = 1; i < p.length; i++) expect(p[i]!.cumulativeShare).toBeGreaterThanOrEqual(p[i - 1]!.cumulativeShare);
  });
  it("KPI inputs agree with chart inputs for every dimension", () => {
    const c = concentration(rows);
    for (const dim of ["year", "category", "modality", "instrument_type"] as const) {
      const b = breakdown(rows, dim);
      expect(b.reduce((s, x) => s + x.value, 0)).toBeCloseTo(c.total, 2);
      expect(b.reduce((s, x) => s + x.instruments, 0)).toBe(c.instruments);
    }
    expect(valueBands(rows).reduce((s, x) => s + x.instruments, 0)).toBe(c.instruments);
  });
});
