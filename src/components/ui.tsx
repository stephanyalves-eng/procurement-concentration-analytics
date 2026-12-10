import type { ReactNode } from "react";

export function Kpi({ label, value, unit, note, unavailable, lead }: { label: string; value: string; unit?: string; note: string; unavailable?: boolean; lead?: boolean }) {
  return (
    <div className={`kpi${lead ? " lead" : ""}`} role="group" aria-label={label}>
      <div className="label">{label}</div>
      {unavailable ? <div className="value" style={{ fontSize: 24 }}>Unavailable</div> :
        <div className="value">{value}{unit && <small>{unit}</small>}</div>}
      <div className="note">{note}</div>
    </div>
  );
}

/** A panel leads with its finding (takeaway) in the serif headline; the chart name is the small caption under it. */
export function Panel({ title, takeaway, children, source, quiet }: { title: string; takeaway?: string; children: ReactNode; source?: string; quiet?: boolean }) {
  return (
    <section className={`panel${quiet ? " quiet" : ""}`} aria-label={title}>
      <header>
        <h3>{takeaway ?? title}</h3>
        {takeaway && <p className="chartname">{title}</p>}
      </header>
      {children}
      {source && <p className="caption">{source}</p>}
    </section>
  );
}

export function EmptyState({ title, body, onReset }: { title: string; body: string; onReset?: () => void }) {
  return (
    <div className="empty" role="status">
      <h3>{title}</h3>
      <p>{body}</p>
      {onReset && <button className="btn" onClick={onReset}>Reset filters</button>}
    </div>
  );
}

export function InlineEmpty({ children }: { children: ReactNode }) {
  return <div className="inline-empty" role="status">{children}</div>;
}

export function ChartTooltip({ active, payload, label, render }: { active?: boolean; payload?: any[]; label?: any; render: (p: any, label: any) => ReactNode }) {
  if (!active || !payload || payload.length === 0) return null;
  return <div className="tooltip">{render(payload[0].payload, label)}</div>;
}

/** Text alternative for a chart: the same numbers as a table. */
export function DataTable({ caption, columns, rows }: { caption: string; columns: { label: string; numeric?: boolean }[]; rows: (string | number)[][] }) {
  return (
    <details className="data">
      <summary>View data table</summary>
      <div className="tablewrap">
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead><tr>{columns.map((c) => <th key={c.label} scope="col" className={c.numeric ? "n" : ""}>{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={columns[j]?.numeric ? "n" : ""}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}
