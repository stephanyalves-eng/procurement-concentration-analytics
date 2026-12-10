"""Independent reference calculations (Python, exact Fractions, no code shared with the TypeScript library).
Writes tests/reference.json: metrics for the full dataset and for a grid of filter combinations."""
import csv, json, itertools
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
rows = list(csv.DictReader(open(ROOT / "data/processed/contracts_clean.csv", encoding="utf-8")))
for r in rows:
    r["year"] = int(r["year"])
    r["v"] = Fraction(r["contracted_value_brl"])


def metrics(rs):
    tot = sum((r["v"] for r in rs), Fraction(0))
    g = {}
    for r in rs:
        g[r["supplier_group_id"]] = g.get(r["supplier_group_id"], Fraction(0)) + r["v"]
    vals = sorted(g.values(), reverse=True)
    out = {"instruments": len(rs), "groups": len(g), "total": float(tot)}
    if tot > 0:
        out["top5Share"] = float(sum(vals[:5]) / tot)
        out["top10Share"] = float(sum(vals[:10]) / tot)
        out["hhi"] = float(10000 * sum((v / tot) ** 2 for v in vals))
        run, k = Fraction(0), 0
        for v in vals:
            run += v
            k += 1
            if run >= Fraction(4, 5) * tot:
                break
        out["coreCount"] = k
    else:
        out.update(top5Share=0.0, top10Share=0.0, hhi=0.0, coreCount=0)
    return out


years = sorted({r["year"] for r in rows})
cats = sorted({r["category"] for r in rows})
mods = sorted({r["modality"] for r in rows})
cases = [{"years": [], "categories": [], "modalities": []}]
for y in years: cases.append({"years": [y], "categories": [], "modalities": []})
for c in cats: cases.append({"years": [], "categories": [c], "modalities": []})
for m in mods: cases.append({"years": [], "categories": [], "modalities": [m]})
for y, c in itertools.product(years, cats): cases.append({"years": [y], "categories": [c], "modalities": []})
for c, m in itertools.product(cats, mods): cases.append({"years": [], "categories": [c], "modalities": [m]})
cases.append({"years": [2023, 2025], "categories": [], "modalities": []})
cases.append({"years": [2024], "categories": ["Goods", "Services"], "modalities": [mods[0], mods[1]]})

res = []
for f in cases:
    rs = [r for r in rows if (not f["years"] or r["year"] in f["years"])
          and (not f["categories"] or r["category"] in f["categories"])
          and (not f["modalities"] or r["modality"] in f["modalities"])]
    res.append({"filters": f, "expected": metrics(rs)})

# Pareto reference for the full dataset
g = {}
for r in rows: g[r["supplier_group_id"]] = g.get(r["supplier_group_id"], Fraction(0)) + r["v"]
vals = sorted(g.values(), reverse=True); tot = sum(vals)
cum, par = Fraction(0), []
for v in vals:
    cum += v; par.append(float(cum / tot))
(ROOT / "tests/reference.json").write_text(json.dumps({"cases": res, "pareto_full": par}), encoding="utf-8")
print(len(res), "cases; full:", res[0]["expected"])
