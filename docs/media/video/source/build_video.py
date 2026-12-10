"""Render the Public Procurement Concentration Analytics portfolio video (1920x1080, 30 fps, H.264 + AAC).

Run from the repository root, after `npm run build` and `node docs/media/video/source/capture_app.mjs`:

    python docs/media/video/source/build_video.py                    # full render
    python docs/media/video/source/build_video.py --stills 5,30,60   # review frames only

This script computes every on-screen figure from the committed data, checks it against the narration
and tests/reference.json, places the narration and the word-timed subtitles, and encodes. scene.html
draws the frames and render.mjs captures them in headless Chrome.
"""

from __future__ import annotations

import argparse
import collections
import csv
import difflib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

SRC = Path(__file__).resolve().parent
OUT = SRC.parent
ROOT = SRC.parents[3]
CACHE = SRC / ".cache"
NARR = SRC / "narration"
FF = imageio_ffmpeg.get_ffmpeg_exe()
NAME = "procurement-concentration-portfolio"
FPS, W, H = 30, 1920, 1080
LEAD, TAIL, XFADE = 0.5, 1.8, 0.35

# One entry per scene: the sentences as shown in the subtitles (figures as digits) and the phrases
# that light up while they are being said. The spoken words come from narration/words.json.
SCENES = [
    ("problem", [
        ("A ministry can buy from hundreds of suppliers and still depend on a handful.",
         ["hundreds of suppliers", "a handful"]),
        ("One percentage rarely shows how.", ["One percentage"]),
    ]),
    ("data", [
        ("This project looks at three years of Brazilian Ministry of Education contracting, "
         "using 1,117 instruments of public data.",
         ["three years", "1,117 instruments", "public data"]),
    ]),
    ("method", [
        ("Suppliers are grouped by company root, then measured three ways: top shares, "
         "a Pareto curve and the Herfindahl-Hirschman Index.",
         ["company root", "top shares", "Pareto curve", "Herfindahl-Hirschman Index"]),
    ]),
    ("demo", [
        ("In the dashboard, every figure follows the filters for year, category and "
         "procurement modality.", ["filters", "year", "category", "procurement modality"]),
    ]),
    ("findings", [
        ("The index reads 938, which looks spread out.", ["938"]),
        ("Yet five supplier groups hold 60.8% of the value, and 13 of 691 reach 80%.",
         ["five supplier groups", "60.8%", "13 of 691", "80%"]),
    ]),
    ("category", [
        ("Leave out IT and telecom, and the index falls to 731.", ["IT and telecom", "731"]),
        ("In 2025, four contracts make up 71% of the value.", ["2025", "four contracts", "71%"]),
    ]),
    ("limits", [
        ("These are contracted values, not payments.", ["contracted values", "payments"]),
        ("Concentration tells a buyer where to look closer.", ["where to look closer"]),
    ]),
    ("close", [
        ("Public Procurement Concentration Analytics.",
         ["Public Procurement Concentration Analytics"]),
        ("Signal & Structure.", ["Signal & Structure"]),
    ]),
]  # fmt: skip


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9%&]", "", w.lower().replace("&", "and"))


def load_facts() -> dict:
    with open(ROOT / "data/processed/contracts_clean.csv", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    value = lambda r: float(r["contracted_value_brl"] or 0)  # noqa: E731

    def measure(part: list[dict]) -> dict:
        groups: collections.Counter = collections.Counter()
        for r in part:
            groups[r["supplier_group_id"]] += value(r)
        shares = sorted(groups.values(), reverse=True)
        total = sum(shares)
        cumulative, curve, core = 0.0, [], 0
        for i, v in enumerate(shares, 1):
            cumulative += v
            curve.append(cumulative / total)
            if not core and cumulative >= 0.8 * total - 1e-6:
                core = i
        return {
            "instruments": len(part),
            "groups": len(shares),
            "total": total,
            "top1": shares[0] / total,
            "top5": sum(shares[:5]) / total,
            "top10": sum(shares[:10]) / total,
            "hhi": sum((v / total * 100) ** 2 for v in shares),
            "core": core,
            "curve": curve,
        }

    full = measure(rows)
    no_it = measure([r for r in rows if r["category"] != "IT and telecom"])
    years = {y: sum(value(r) for r in rows if r["year"] == y) for y in ("2023", "2024", "2025")}
    big = sorted((r for r in rows if r["year"] == "2025"), key=value, reverse=True)[:4]
    short = ["Telebras", "Serpro", "Dataprev", "Valid"]
    keys = ["TELEBRAS", "PROCESSAMENTO DE DADOS", "PREVIDENCIA", "VALID"]
    for r, k in zip(big, keys, strict=True):
        if k not in r["supplier_name"].upper():
            sys.exit(f"Unexpected supplier among the four largest 2025 contracts: {r['supplier_name']}")
    f = {
        "full": full,
        "noIT": no_it,
        "years": years,
        "big": [{"name": n, "value": value(r)} for n, r in zip(short, big, strict=True)],
        "bigShare": sum(map(value, big)) / years["2025"],
        "itShare": 1 - no_it["total"] / full["total"],
    }
    ref = json.loads((ROOT / "tests/reference.json").read_text(encoding="utf-8"))
    text = json.dumps(ref)
    checks = {
        "1,117 instruments": full["instruments"] == 1117,
        "three years": sorted(years) == ["2023", "2024", "2025"],
        "HHI 938": round(full["hhi"]) == 938,
        "five groups hold 60.8%": round(full["top5"] * 100, 1) == 60.8,
        "13 of 691 reach 80%": (full["core"], full["groups"]) == (13, 691),
        "without IT and telecom, 731": round(no_it["hhi"]) == 731,
        "four contracts, 71% of 2025": round(f["bigShare"] * 100) == 71,
        "matches the independent reference": str(full["total"])[:12] in text,
    }
    bad = [k for k, ok in checks.items() if not ok]
    if bad:
        sys.exit(f"Narration no longer matches the data: {bad}")
    print(f"narration figures verified against the data ({len(checks)} checks)")
    return f


def timeline() -> tuple[list[dict], list[dict], float]:
    """Scenes and subtitle cues, timed from the words of the single narration take."""
    heard = json.loads((NARR / "words.json").read_text(encoding="utf-8"))
    heard = [w for w in (heard["words"] if isinstance(heard, dict) else heard) if w.get("type", "word") == "word"]
    shown = [(sid, n, w) for sid, sents in SCENES for n, (s, _) in enumerate(sents) for w in s.split()]
    sm = difflib.SequenceMatcher(a=[norm(w["text"]) for w in heard], b=[norm(w) for *_, w in shown], autojunk=False)
    times: list = [None] * len(shown)
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == "equal":
            for k in range(b1 - b0):
                times[b0 + k] = (heard[a0 + k]["start"], heard[a0 + k]["end"])
        elif b1 > b0:  # "938" replaces "nine hundred thirty-eight": share the same time span
            t0 = heard[min(a0, len(heard) - 1)]["start"]
            step = (heard[max(a1 - 1, 0)]["end"] - t0) / (b1 - b0)
            for k in range(b1 - b0):
                times[b0 + k] = (t0 + step * k, t0 + step * (k + 1))

    words = [{"scene": s, "sent": n, "w": w, "t0": t[0] + LEAD, "t1": t[1] + LEAD, "hot": -1}
             for (s, n, w), t in zip(shown, times, strict=True)]  # fmt: skip
    cues = []
    for sid, sents in SCENES:
        for n, (_, hot) in enumerate(sents):
            sent = [w for w in words if w["scene"] == sid and w["sent"] == n]
            keys = [norm(w["w"]) for w in sent]
            for g, phrase in enumerate(hot):
                p = [norm(x) for x in phrase.split()]
                i = next((k for k in range(len(keys)) if keys[k : k + len(p)] == p), None)
                if i is None:
                    sys.exit(f"Scene {sid}: highlight '{phrase}' is not in the caption.")
                for w in sent[i : i + len(p)]:
                    w["hot"] = g
            cues.append(sent)

    total = heard[-1]["end"] + LEAD + TAIL
    first = {sid: next(w["t0"] for w in words if w["scene"] == sid) for sid, _ in SCENES}
    last = {sid: [w["t1"] for w in words if w["scene"] == sid][-1] for sid, _ in SCENES}
    ids = [sid for sid, _ in SCENES]
    cuts = [0.0] + [(last[a] + first[b]) / 2 - XFADE / 2 for a, b in zip(ids, ids[1:])] + [total]
    scenes = [{"id": sid, "start": cuts[i], "end": cuts[i + 1], "words": [w for w in words if w["scene"] == sid]}
              for i, sid in enumerate(ids)]  # fmt: skip

    subs = []
    for sent in cues:  # at most two lines of about 46 characters
        lines: list = [[]]
        for w in sent:
            if lines[-1] and len(" ".join(x["w"] for x in [*lines[-1], w])) > 46:
                lines.append([])
            lines[-1].append(w)
        for k in range(0, len(lines), 2):
            group = lines[k : k + 2]
            subs.append({"start": group[0][0]["t0"], "end": group[-1][-1]["t1"] + 0.3, "lines": group})
    for a, b in zip(subs, subs[1:]):
        a["end"] = min(a["end"], b["start"] - 0.04)
    return scenes, subs, total


def ts(t: float, sep: str) -> str:
    ms = round(t * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02}{sep}{ms:03}"


def write_subtitles(subs: list[dict]) -> None:
    srt, vtt = [], ["WEBVTT", ""]
    for n, s in enumerate(subs, 1):
        text = [" ".join(w["w"] for w in line) for line in s["lines"]]
        srt += [str(n), f"{ts(s['start'], ',')} --> {ts(s['end'], ',')}", *text, ""]
        vtt += [f"{ts(s['start'], '.')} --> {ts(s['end'], '.')}", *text, ""]
    (OUT / f"{NAME}.en.srt").write_text("\n".join(srt), encoding="utf-8")
    (OUT / f"{NAME}.en.vtt").write_text("\n".join(vtt), encoding="utf-8")


def node(*args: object, **kw) -> subprocess.Popen:
    return subprocess.Popen(["node", str(SRC / "render.mjs"), *map(str, args)], **kw)


def render(data: Path, total: float, out: Path) -> None:
    n = int(round(total * FPS))
    tmp = out.with_suffix(".partial.mp4")
    frames = node("video", data, n, FPS, 1, stdout=subprocess.PIPE)
    audio = f"adelay={int(LEAD * 1000)},highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11,apad"
    cmd = [
        FF, "-y", "-hide_banner", "-loglevel", "error",
        "-f", "image2pipe", "-framerate", str(FPS), "-i", "-", "-i", str(NARR / "narration.mp3"),
        "-map", "0:v", "-map", "1:a",
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-af", audio,
        "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-profile:v", "high", "-level", "4.1",
        "-g", str(FPS * 2), "-bf", "2",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-t", f"{n / FPS:.3f}", "-movflags", "+faststart", str(tmp),
    ]  # fmt: skip
    enc = subprocess.run(cmd, stdin=frames.stdout)
    if frames.wait() or enc.returncode:
        sys.exit("rendering failed")
    os.replace(tmp, out)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", help="comma-separated seconds: write those frames to .cache/stills")
    a = ap.parse_args()
    CACHE.mkdir(exist_ok=True)
    facts = load_facts()
    scenes, subs, total = timeline()
    print(f"duration {total:.2f} s")
    data = CACHE / "payload.json"
    rects = json.loads((SRC / "shots/rects.json").read_text(encoding="utf-8"))
    data.write_text(
        json.dumps({"total": total, "xfade": XFADE, "scenes": scenes, "subs": subs, "facts": facts, "rects": rects}),
        encoding="utf-8",
    )
    if a.stills:
        if node("stills", data, a.stills).wait():
            sys.exit("rendering failed")
        return
    write_subtitles(subs)
    if node("thumb", data, OUT / f"{NAME}-thumbnail.png").wait():
        sys.exit("thumbnail failed")
    render(data, total, OUT / f"{NAME}.mp4")
    (OUT / f"{NAME}.render.json").write_text(
        json.dumps(
            {"duration_s": round(total, 3), "fps": FPS, "size": [W, H],
             "scenes": [{"id": s["id"], "start": round(s["start"], 3), "end": round(s["end"], 3)} for s in scenes]},
            indent=2,
        ),  # fmt: skip
        encoding="utf-8",
    )
    print("done")


if __name__ == "__main__":
    main()
