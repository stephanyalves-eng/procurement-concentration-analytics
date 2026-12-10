import { useEffect, useId, useRef, useState } from "react";
import type { Filters } from "../lib/types";
import { int } from "../format";

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className="chip" aria-pressed={on} onClick={onClick}>
      {on && <span aria-hidden="true">✓</span>}{children}
    </button>
  );
}

function Menu({ label, options, selected, onToggle }: { label: string; options: string[]; selected: string[]; onToggle: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div className="menu" ref={wrap}>
      <button ref={btn} className="fbtn" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {label}{selected.length > 0 && <span className="badge" aria-label={`${selected.length} selected`}>{selected.length}</span>}<span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id={id} className="popover" role="group" aria-label={label}>
          <div className="chips">{options.map((o) => <Chip key={o} on={selected.includes(o)} onClick={() => onToggle(o)}>{o}</Chip>)}</div>
        </div>
      )}
    </div>
  );
}

export function FilterBar({ filters, setFilters, years, categories, modalities, shown, total }: {
  filters: Filters; setFilters: (f: (p: Filters) => Filters) => void; years: number[]; categories: string[]; modalities: string[]; shown: number; total: number;
}) {
  const active = filters.years.length + filters.categories.length + filters.modalities.length;
  const tags = [
    ...filters.years.map((v) => ({ k: "years" as const, v, text: String(v) })),
    ...filters.categories.map((v) => ({ k: "categories" as const, v, text: v })),
    ...filters.modalities.map((v) => ({ k: "modalities" as const, v, text: v })),
  ];
  return (
    <div className="toolbar" role="region" aria-label="Filters">
      <div className="container">
        <div className="toolbar-row">
          <div className="fgroup year">
            <span className="flabel" id="year-l">Year</span>
            <div className="chips" role="group" aria-labelledby="year-l">
              {years.map((y) => <Chip key={y} on={filters.years.includes(y)} onClick={() => setFilters((f) => ({ ...f, years: toggle(f.years, y) }))}>{String(y)}</Chip>)}
            </div>
          </div>
          <Menu label="Category" options={categories} selected={filters.categories} onToggle={(v) => setFilters((f) => ({ ...f, categories: toggle(f.categories, v) }))} />
          <Menu label="Modality" options={modalities} selected={filters.modalities} onToggle={(v) => setFilters((f) => ({ ...f, modalities: toggle(f.modalities, v) }))} />
          <button className="btn secondary" onClick={() => setFilters(() => ({ years: [], categories: [], modalities: [] }))} disabled={active === 0}>Reset filters</button>
          <span className="count" aria-live="polite">{int(shown)} of {int(total)} instruments selected</span>
        </div>
        {tags.length > 0 && (
          <div className="active-tags">
            {tags.map((t) => (
              <button key={`${t.k}-${t.v}`} className="tagbtn" aria-label={`Remove filter ${t.text}`}
                onClick={() => setFilters((f) => ({ ...f, [t.k]: (f[t.k] as (string | number)[]).filter((x) => x !== t.v) }))}>
                {t.text}<span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
