import type { Concentration, Filters, GroupTotal, ParetoPoint, Row } from "./types";

const CORE_THRESHOLD = 0.8;
const EPS = 1e-12;

export function filterRows(rows: Row[], f: Filters): Row[] {
  return rows.filter(
    (r) =>
      (f.years.length === 0 || f.years.includes(r.year)) &&
      (f.categories.length === 0 || f.categories.includes(r.category)) &&
      (f.modalities.length === 0 || f.modalities.includes(r.modality)),
  );
}

/** Total contracted value per supplier group, sorted by value desc, then id asc (deterministic ties). */
export function groupTotals(rows: Row[]): GroupTotal[] {
  const m = new Map<string, { name: string; value: number }>();
  for (const r of rows) {
    const g = m.get(r.supplier_group_id);
    if (!g) {
      m.set(r.supplier_group_id, { name: r.supplier_group_name, value: r.contracted_value_brl });
    } else {
      g.value += r.contracted_value_brl;
    }
  }
  return [...m.entries()]
    .map(([id, g]) => ({ id, name: g.name, value: g.value }))
    .sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : 1));
}

export function totalValue(rows: Row[]): number {
  return rows.reduce((s, r) => s + r.contracted_value_brl, 0);
}

/** HHI = 10,000 x sum of squared value shares. Returns 0 when the total is not positive. */
export function hhi(groups: GroupTotal[]): number {
  const total = groups.reduce((s, g) => s + g.value, 0);
  if (!(total > 0)) return 0;
  return 10000 * groups.reduce((s, g) => s + (g.value / total) ** 2, 0);
}

export function topShare(groups: GroupTotal[], n: number): number {
  const total = groups.reduce((s, g) => s + g.value, 0);
  if (!(total > 0)) return 0;
  return groups.slice(0, n).reduce((s, g) => s + g.value, 0) / total;
}

/** Smallest k such that the k largest groups reach at least 80% of total value. */
export function coreCount(groups: GroupTotal[]): number {
  const total = groups.reduce((s, g) => s + g.value, 0);
  if (!(total > 0)) return 0;
  let cum = 0;
  for (let i = 0; i < groups.length; i++) {
    cum += groups[i]!.value;
    if (cum / total >= CORE_THRESHOLD - EPS) return i + 1;
  }
  return groups.length;
}

export function pareto(groups: GroupTotal[]): ParetoPoint[] {
  const total = groups.reduce((s, g) => s + g.value, 0);
  if (!(total > 0)) return [];
  let cum = 0;
  return groups.map((g, i) => {
    cum += g.value;
    return { rank: i + 1, cumulativeShare: cum / total, groupId: g.id, name: g.name };
  });
}

export function concentration(rows: Row[]): Concentration {
  const groups = groupTotals(rows);
  const total = totalValue(rows);
  const isEmpty = rows.length === 0 || !(total > 0);
  const k = coreCount(groups);
  return {
    total,
    instruments: rows.length,
    groups: groups.length,
    top5Share: topShare(groups, 5),
    top10Share: topShare(groups, 10),
    hhi: hhi(groups),
    coreCount: k,
    corePctOfGroups: groups.length ? k / groups.length : 0,
    isEmpty,
  };
}

export type Dim = "year" | "category" | "modality" | "instrument_type";

/** Contracted value and instrument count per dimension value. Sorted by value desc. */
export function breakdown(rows: Row[], dim: Dim): { key: string; value: number; instruments: number; share: number }[] {
  const m = new Map<string, { value: number; instruments: number }>();
  for (const r of rows) {
    const k = String(r[dim]);
    const e = m.get(k) ?? { value: 0, instruments: 0 };
    e.value += r.contracted_value_brl;
    e.instruments += 1;
    m.set(k, e);
  }
  const total = totalValue(rows);
  return [...m.entries()]
    .map(([key, e]) => ({ key, ...e, share: total > 0 ? e.value / total : 0 }))
    .sort((a, b) => b.value - a.value || (a.key < b.key ? -1 : 1));
}

/** Concentration metrics computed separately within each value of a dimension. */
export function concentrationBy(rows: Row[], dim: Dim): { key: string; c: Concentration }[] {
  const m = new Map<string, Row[]>();
  for (const r of rows) {
    const k = String(r[dim]);
    (m.get(k) ?? m.set(k, []).get(k)!).push(r);
  }
  return [...m.entries()].map(([key, rs]) => ({ key, c: concentration(rs) })).sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** Instruments per contracted-value band (BRL). Zero-value instruments get their own band. */
export const VALUE_BANDS: { label: string; min: number; max: number }[] = [
  { label: "Zero", min: 0, max: 0 },
  { label: "Up to 10k", min: 0, max: 1e4 },
  { label: "10k to 100k", min: 1e4, max: 1e5 },
  { label: "100k to 1M", min: 1e5, max: 1e6 },
  { label: "1M to 10M", min: 1e6, max: 1e7 },
  { label: "Over 10M", min: 1e7, max: Infinity },
];

export function valueBands(rows: Row[]): { label: string; instruments: number; value: number }[] {
  return VALUE_BANDS.map((b) => {
    const rs = rows.filter((r) =>
      b.label === "Zero" ? r.contracted_value_brl === 0 : r.contracted_value_brl > b.min && r.contracted_value_brl <= b.max,
    );
    return { label: b.label, instruments: rs.length, value: totalValue(rs) };
  });
}

/** Equivalent number of equally sized suppliers: 10,000 / HHI. Returns 0 when HHI is 0. */
export function effectiveSuppliers(hhiValue: number): number {
  return hhiValue > 0 ? 10000 / hhiValue : 0;
}

/** Number of supplier groups per total-contracted-value band (group level, not instrument level). */
export function groupBands(groups: GroupTotal[]): { label: string; groups: number; value: number }[] {
  return VALUE_BANDS.map((b) => {
    const gs = groups.filter((g) => (b.label === "Zero" ? g.value === 0 : g.value > b.min && g.value <= b.max));
    return { label: b.label, groups: gs.length, value: gs.reduce((s, g) => s + g.value, 0) };
  });
}
