"""Pull MEC (orgao 26000) contracts from the Compras.gov.br open data API.

Records are saved with the extraction timestamp to data/raw/, after the privacy redaction in redact.py.
Usage: python scripts/pull_compras.py
"""
import json, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

from redact import redact

BASE = "https://dadosabertos.compras.gov.br/modulo-contratos/1_consultarContratos"
ORGAO = "26000"
PAGE_SIZE = 500
WINDOWS = [(y, f"{y}-01-01", f"{y}-12-31") for y in (2023, 2024, 2025)]  # API max span: 365 days
OUT = Path(__file__).resolve().parent.parent / "data" / "raw"


def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError) as e:
            if i == tries - 1:
                raise
            time.sleep(2 * (i + 1))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    records, meta = [], {"windows": []}
    meta["extracted_at_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for year, lo, hi in WINDOWS:
        page, got, total = 1, 0, None
        while True:
            url = (f"{BASE}?pagina={page}&tamanhoPagina={PAGE_SIZE}&dataVigenciaInicialMin={lo}"
                   f"&dataVigenciaInicialMax={hi}&codigoOrgao={ORGAO}")
            d = get(url)
            total = d["totalRegistros"]
            records.extend(redact(x) for x in d["resultado"])
            got += len(d["resultado"])
            if page >= d["totalPaginas"] or not d["resultado"]:
                break
            page += 1
        print(year, "reported", total, "downloaded", got)
        meta["windows"].append({"year": year, "reported_total": total, "downloaded": got})
    meta["endpoint"] = BASE
    meta["params"] = {"codigoOrgao": ORGAO, "date_field": "dataVigenciaInicial", "page_size": PAGE_SIZE}
    meta["total_downloaded"] = len(records)
    (OUT / "mec_contratos_raw.json").write_text(json.dumps(records, ensure_ascii=False), encoding="utf-8")
    (OUT / "pull_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print("total", len(records))


if __name__ == "__main__":
    sys.exit(main())
