"""Clean raw MEC contracts. Reads data/raw, writes data/processed/contracts_clean.csv and
data/processed/cleaning_log.json. Every removed record is listed in removed_records.csv."""
import csv, json, collections as C
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
raw = json.loads((ROOT / "data/raw/mec_contratos_raw.json").read_text(encoding="utf-8"))
meta = json.loads((ROOT / "data/raw/pull_meta.json").read_text(encoding="utf-8"))

MODALITY = {"Pregão": "Reverse auction (Pregão)", "Dispensa": "Direct award (Dispensa)",
            "Inexigibilidade": "Sole source (Inexigibilidade)", "Concorrência": "Competitive bidding (Concorrência)",
            "Tomada de Preços": "Price quotation (Tomada de Preços)", "Não se Aplica": "Not applicable"}
CATEGORY = {"Compras": "Goods", "Serviços": "Services", "Informática (TIC)": "IT and telecom",
            "Mão de Obra": "Dedicated labor", "Serviços de Engenharia": "Engineering services",
            "Serviços de Saúde": "Health services", "Obras": "Works", "Cessão": "Assignment"}
TYPE = {"Empenho": "Commitment note (Empenho)", "Contrato": "Contract (Contrato)"}

log, removed = C.OrderedDict(), []
log["raw_records"] = len(raw)
rows = list(raw)

def drop(pred, reason):
    global rows
    keep = []
    n = 0
    for x in rows:
        if pred(x):
            n += 1
            removed.append({"reason": reason, "ug": x["codigoUnidadeGestora"], "number": x["numeroContrato"],
                            "type": x["nomeTipo"], "value": x["valorGlobal"], "supplier": x["nomeRazaoSocialFornecedor"]})
        else:
            keep.append(x)
    rows = keep
    log[reason] = n

drop(lambda x: x["contratoExcluido"] or x["dataHoraExclusao"], "removed_deleted_records")
drop(lambda x: x["receitaDespesa"] != "D", "removed_revenue_instruments")
drop(lambda x: x["nomeTipo"] not in TYPE, "removed_other_instrument_types")
drop(lambda x: x["nomeCategoria"] == "Cessão", "removed_assignment_category")
# exact duplicates: same unit, number, type, supplier, value, start date, inclusion timestamp
seen, dups = {}, 0
key = lambda x: (x["codigoUnidadeGestora"], x["numeroContrato"], x["nomeTipo"])
for x in rows:
    k = key(x)
    if k in seen:
        prev = seen[k]
        if x["dataHoraInclusao"] > prev["dataHoraInclusao"]:
            seen[k] = x
        dups += 1
    else:
        seen[k] = x
for x in rows:
    pass
dup_removed = [x for x in rows if seen[key(x)] is not x]
ids = {id(x) for x in dup_removed}
drop(lambda x: id(x) in ids, "removed_duplicates_kept_latest_inclusion")
drop(lambda x: not (x["niFornecedor"] or "").strip(), "removed_missing_supplier_id")
# internal government unit paid through an empenho (6-digit UG code, not a supplier)
drop(lambda x: (x["niFornecedor"] or "").isdigit() and len(x["niFornecedor"]) == 6, "removed_internal_unit_as_supplier")
log["after_cleaning"] = len(rows)

def group_id(ni):
    ni = ni.strip()
    if ni.isdigit() and len(ni) == 14:
        return ni[:8]          # CNPJ root
    if ni.isdigit() and len(ni) == 11:
        return None            # CPF: anonymized below
    return ni                  # foreign registrations keep their full identifier

cpfs = {}
out = []
for x in rows:
    ni = x["niFornecedor"].strip()
    gid = group_id(ni)
    if gid is None:
        gid = "PF-%03d" % cpfs.setdefault(ni, len(cpfs) + 1)
        name = gid
    else:
        name = x["nomeRazaoSocialFornecedor"]
    out.append({
        "instrument_id": "|".join(key(x)), "year": int(x["dataVigenciaInicial"][:4]),
        "start_date": x["dataVigenciaInicial"][:10], "end_date": (x["dataVigenciaFinal"] or "")[:10],
        "managing_unit_code": x["codigoUnidadeGestora"], "managing_unit_name": x["nomeUnidadeGestora"],
        "instrument_type": TYPE[x["nomeTipo"]], "modality": MODALITY[x["nomeModalidadeCompra"]],
        "category": CATEGORY[x["nomeCategoria"]],
        "supplier_group_id": gid, "supplier_name": name,
        "contracted_value_brl": round(x["valorGlobal"] or 0, 2),
        "value_missing_or_zero": int(not x["valorGlobal"]),
    })

# supplier group display name: name of the member with the largest contracted value
best = {}
tot = C.defaultdict(float)
for r in out:
    tot[(r["supplier_group_id"], r["supplier_name"])] += r["contracted_value_brl"]
for (g, n), v in tot.items():
    if g not in best or v > best[g][0]:
        best[g] = (v, n)
for r in out:
    r["supplier_group_name"] = best[r["supplier_group_id"]][1]

cols = list(out[0].keys())
with open(ROOT / "data/processed/contracts_clean.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, cols)
    w.writeheader()
    w.writerows(out)
with open(ROOT / "data/processed/removed_records.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, ["reason", "ug", "number", "type", "value", "supplier"])
    w.writeheader()
    w.writerows(removed)
log["zero_value_records_kept"] = sum(r["value_missing_or_zero"] for r in out)
log["supplier_groups"] = len(best)
log["foreign_or_non_cnpj_groups"] = sum(1 for g in best if not (g.isdigit() and len(g) == 8))
log["cpf_individuals_anonymized"] = len(cpfs)
log["extracted_at_utc"] = meta["extracted_at_utc"]
log["total_value_brl"] = round(sum(r["contracted_value_brl"] for r in out), 2)
(ROOT / "data/processed/cleaning_log.json").write_text(json.dumps(log, indent=2, ensure_ascii=False), encoding="utf-8")
print(json.dumps(log, indent=2, ensure_ascii=False))
