import { breakdown, effectiveSuppliers, groupTotals } from "./lib/metrics";
import type { Concentration, Row } from "./lib/types";
import { brl, dec1, int, pct } from "./format";

/** Executive summary bullets. Every number is computed from the current selection; nothing is hard-coded. */
export function summarize(rows: Row[], c: Concentration): string[] {
  if (rows.length === 0) return [];
  const out: string[] = [];
  out.push(`The selection contains ${int(c.instruments)} procurement instruments with ${brl(c.total)} in contracted value, spread across ${int(c.groups)} supplier groups.`);
  if (c.isEmpty) {
    out.push("Contracted value is zero in this selection, so shares and concentration measures are not defined.");
    return out;
  }
  const top = groupTotals(rows)[0]!;
  out.push(`The ${int(Math.min(5, c.groups))} largest groups hold ${pct(c.top5Share)} of value and the ${int(Math.min(10, c.groups))} largest hold ${pct(c.top10Share)}. The largest group, ${top.name}, holds ${pct(top.value / c.total)}.`);
  out.push(`${int(c.coreCount)} groups (${pct(c.corePctOfGroups)} of all groups) account for 80% of contracted value.`);
  out.push(`HHI is ${int(Math.round(c.hhi))}, which corresponds to about ${dec1(effectiveSuppliers(c.hhi))} equally sized suppliers. HHI is a relative measure here, not a procurement risk threshold.`);
  const cats = breakdown(rows, "category");
  if (cats.length > 1) out.push(`${cats[0]!.key} is the largest category at ${pct(cats[0]!.share)} of value.`);
  const mods = breakdown(rows, "modality");
  if (mods.length > 0) out.push(`${mods[0]!.key} carries ${pct(mods[0]!.share)} of value and ${pct(mods[0]!.instruments / c.instruments)} of instruments.`);
  return out;
}
