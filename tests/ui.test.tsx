// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Executive } from "../src/pages/Executive";
import { Concentration } from "../src/pages/Concentration";
import { Governance } from "../src/pages/Governance";
import { concentration } from "../src/lib/metrics";
import { parseCsv } from "../src/lib/csv";
import { brl, int, pct } from "../src/format";
import type { Row } from "../src/lib/types";

beforeAll(() => {
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(cleanup);

const mk = (g: string, v: number): Row => ({
  instrument_id: g + v, year: 2024, instrument_type: "Contract (Contrato)", modality: "Reverse auction (Pregão)",
  category: "Goods", supplier_group_id: g, supplier_group_name: g, contracted_value_brl: v, value_missing_or_zero: v === 0 ? 1 : 0,
});
const kpi = (label: string) => within(screen.getByRole("group", { name: label })).getByText((_, el) => el?.className === "value" || el?.classList.contains("value") === true);

describe("zero contracted value", () => {
  const rows = [mk("A", 0), mk("B", 0)];
  const c = concentration(rows);
  it("Executive shows value as R$ 0, counts instruments, and says Unavailable for shares and HHI", () => {
    render(<Executive rows={rows} c={c} />);
    expect(kpi("Contracted value").textContent).toBe("R$ 0");
    expect(kpi("Procurement instruments").textContent).toBe("2");
    for (const l of ["Top 5 groups", "Top 10 groups", "HHI", "Core of 80% of value"]) expect(kpi(l).textContent, l).toBe("Unavailable");
    expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
  });
  it("Concentration page explains that measures are undefined", () => {
    render(<Concentration rows={rows} c={c} />);
    expect(screen.getByRole("status").textContent).toMatch(/zero in this selection/);
    expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
  });
  it("Governance renders without NaN and reports the zero-value instruments", () => {
    render(<Governance rows={rows} c={c} />);
    expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
    expect(document.body.textContent).toMatch(/2 \(100\.0%\)/);
  });
});

describe("single instrument", () => {
  it("HHI is 10,000 and the core is one group", () => {
    const rows = [mk("A", 500)];
    render(<Executive rows={rows} c={concentration(rows)} />);
    expect(kpi("HHI").textContent).toBe("10,000");
    expect(kpi("Core of 80% of value").textContent).toBe("1group");
    expect(kpi("Top 5 groups").textContent).toBe("100.0%");
  });
});

describe("KPI cards equal the library on the real dataset", () => {
  const raw = parseCsv(readFileSync("data/processed/contracts_clean.csv", "utf-8"));
  const rows: Row[] = raw.map((r) => ({ ...(r as any), year: Number(r.year), contracted_value_brl: Number(r.contracted_value_brl), value_missing_or_zero: Number(r.value_missing_or_zero) }));
  const c = concentration(rows);
  it("every KPI string is the formatted library value", () => {
    render(<Executive rows={rows} c={c} />);
    expect(kpi("Contracted value").textContent).toBe(brl(c.total));
    expect(kpi("Procurement instruments").textContent).toBe(int(c.instruments));
    expect(kpi("Supplier groups").textContent).toBe(int(c.groups));
    expect(kpi("Top 5 groups").textContent).toBe(pct(c.top5Share));
    expect(kpi("Top 10 groups").textContent).toBe(pct(c.top10Share));
    expect(kpi("HHI").textContent).toBe(int(Math.round(c.hhi)));
    expect(kpi("Core of 80% of value").textContent).toBe(`${c.coreCount}groups`);
  });
  it("annual data table sums to the KPI total and the summary quotes the same numbers", () => {
    render(<Executive rows={rows} c={c} />);
    const t = screen.getByRole("table", { name: "Contracted value by year", hidden: true });
    const sum = within(t).getAllByRole("row", { hidden: true }).slice(1).reduce((s, r) => s + Number(within(r).getAllByRole("cell", { hidden: true })[1]!.textContent!.replace(/,/g, "")), 0);
    expect(sum).toBeCloseTo(c.total / 1e6, 0);
    expect(document.body.textContent).toContain(`${int(c.coreCount)} groups (${pct(c.corePctOfGroups)} of all groups)`);
    expect(document.body.textContent).toContain(`HHI is ${int(Math.round(c.hhi))}`);
  });
  it("Pareto checkpoint table ends at 100% and the core row reaches at least 80%", () => {
    render(<Concentration rows={rows} c={c} />);
    const t = screen.getByRole("table", { name: "Pareto checkpoints", hidden: true });
    const cells = within(t).getAllByRole("row", { hidden: true }).slice(1).map((r) => within(r).getAllByRole("cell", { hidden: true }).map((x) => x.textContent!));
    expect(cells.at(-1)![1]).toBe("100.0%");
    const core = cells.find((x) => x[0] === String(c.coreCount))!;
    expect(parseFloat(core[1]!)).toBeGreaterThanOrEqual(80);
    const before = cells.find((x) => x[0] === String(c.coreCount - 1));
    if (before) expect(parseFloat(before[1]!)).toBeLessThan(80);
  });
});
