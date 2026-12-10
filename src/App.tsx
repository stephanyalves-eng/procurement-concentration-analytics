import { useMemo, useRef, useState } from "react";
import mono from "../assets/brand/sa-monogram-c2-forest.svg";
import { META, ROWS } from "./data";
import { breakdown, concentration, filterRows } from "./lib/metrics";
import type { Filters } from "./lib/types";
import { EmptyState } from "./components/ui";
import { FilterBar } from "./components/FilterBar";
import { Executive } from "./pages/Executive";
import { Concentration } from "./pages/Concentration";
import { Governance } from "./pages/Governance";
import { About } from "./pages/About";

const PAGES = [
  { id: "executive", label: "Executive overview" },
  { id: "concentration", label: "Concentration analytics" },
  { id: "governance", label: "Procurement governance" },
  { id: "about", label: "About the data" },
] as const;
type PageId = (typeof PAGES)[number]["id"];

const NONE: Filters = { years: [], categories: [], modalities: [] };
const YEARS = [...new Set(ROWS.map((r) => r.year))].sort();
const CATEGORIES = breakdown(ROWS, "category").map((b) => b.key);
const MODALITIES = breakdown(ROWS, "modality").map((b) => b.key);

export function App() {
  const [page, setPage] = useState<PageId>("executive");
  const [filters, setFilters] = useState<Filters>(NONE);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const rows = useMemo(() => filterRows(ROWS, filters), [filters]);
  const c = useMemo(() => concentration(rows), [rows]);
  const active = filters.years.length + filters.categories.length + filters.modalities.length;
  const reset = () => setFilters(NONE);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = PAGES.length;
    const next = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next >= 0) { e.preventDefault(); setPage(PAGES[next]!.id); tabRefs.current[next]?.focus(); }
  };

  const showFilters = page !== "about";
  const empty = rows.length === 0;

  return (
    <>
      <header className="brand">
        <div className="container">
          <div className="brand-row">
            <div className="brand-id">
              <img src={mono} alt="SA monogram" width={40} height={40} />
              <div>
                <strong>Public Procurement Concentration Analytics</strong>
                <span>Ministry of Education, 2023 to 2025. Real public data from Compras.gov.br</span>
              </div>
            </div>
            <div className="tabs" role="tablist" aria-label="Dashboard pages">
              {PAGES.map((p, i) => (
                <button key={p.id} ref={(el) => { tabRefs.current[i] = el; }} role="tab" id={`tab-${p.id}`} aria-selected={page === p.id}
                  aria-controls="panel" tabIndex={page === p.id ? 0 : -1} className="tab" onClick={() => setPage(p.id)} onKeyDown={(e) => onTabKey(e, i)}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {showFilters && <FilterBar filters={filters} setFilters={setFilters} years={YEARS} categories={CATEGORIES} modalities={MODALITIES} shown={rows.length} total={ROWS.length} />}

      <main className="container" id="panel" role="tabpanel" aria-labelledby={`tab-${page}`}>
        {showFilters && empty ? (
          <EmptyState title="No instruments match these filters" body="Change the year, category or modality selection, or reset the filters to see the full dataset." onReset={reset} />
        ) : page === "executive" ? <Executive rows={rows} c={c} filtered={active > 0} />
          : page === "concentration" ? <Concentration rows={rows} c={c} />
          : page === "governance" ? <Governance rows={rows} c={c} />
          : <About />}
      </main>

      <footer>
        <div className="container">
          <div><b>Source</b>Compras.gov.br open data, contracts module, órgão 26000. Extracted {META.extractedAtUtc.slice(0, 10)}.</div>
          <div><b>What is measured</b>Recorded contracted value from Compras.gov.br in nominal reais. Payment data is outside the dataset.</div>
          <div><b>About this analysis</b>Independent portfolio work. Not an official publication or an audit.</div>
        </div>
      </footer>
    </>
  );
}
