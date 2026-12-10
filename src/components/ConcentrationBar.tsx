import { groupTotals } from "../lib/metrics";
import type { Row } from "../lib/types";
import { int, pct } from "../format";

const SEG = [
  { color: "#06402B", name: "Largest group" },
  { color: "#6F857A", name: "Groups 2 to 5" },
  { color: "#8FAF9E", name: "Groups 6 to 10" },
  { color: "#E7E2D9", name: "All other groups" },
];

/** One bar = 100% of contracted value, split by how many suppliers it takes to reach it. */
export function ConcentrationBar({ rows }: { rows: Row[] }) {
  const groups = groupTotals(rows);
  const total = groups.reduce((s, g) => s + g.value, 0);
  if (!(total > 0)) return null;
  const sum = (a: number, b: number) => groups.slice(a, b).reduce((s, g) => s + g.value, 0) / total;
  const parts = [
    { ...SEG[0]!, share: sum(0, 1), label: groups[0]!.name },
    { ...SEG[1]!, share: sum(1, 5), label: `${Math.min(4, Math.max(0, groups.length - 1))} groups` },
    { ...SEG[2]!, share: sum(5, 10), label: `${Math.min(5, Math.max(0, groups.length - 5))} groups` },
    { ...SEG[3]!, share: sum(10, groups.length), label: `${int(Math.max(0, groups.length - 10))} groups` },
  ].filter((p) => p.share > 0);
  const aria = parts.map((p) => `${p.name} ${pct(p.share)}`).join(", ");
  return (
    <figure className="cbar" style={{ margin: 0 }}>
      <figcaption className="cbar-title">Who holds the contracted value</figcaption>
      <div className="cbar-track" role="img" aria-label={`Share of contracted value: ${aria}`}>
        {parts.map((p) => (
          <div key={p.name} className="cbar-seg" style={{ width: `${p.share * 100}%`, background: p.color }} title={`${p.name}: ${pct(p.share)}`} />
        ))}
        <div className="cbar-mark" style={{ left: "80%" }}><span>80%</span></div>
      </div>
      <div className="cbar-legend">
        {parts.map((p) => (
          <div key={p.name} style={{ ["--sw" as string]: p.color === "#E7E2D9" ? "#6F857A" : p.color }}>
            <b>{pct(p.share)}</b>
            <span>{p.name}{p.name === "Largest group" ? `: ${p.label}` : ` (${p.label})`}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
