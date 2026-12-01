"""Build the Firm AI Adoption tab's figure CSVs from the JOLTS & BTOS data.

Reads the JOLTS & BTOS source CSVs (scripts/source-data/jolts-btos/ by default;
the standalone jolts-btos tool they came from was removed in Dec 2026)
and writes one tracker-format data.csv per figure under
data/firm-ai-adoption/<figure>/. Run it whenever the JOLTS & BTOS data are
refreshed, then rebuild the manifest:

    python scripts/build-firm-ai-adoption.py [path/to/source/csvs]
    python scripts/build-firm-ai-adoption.py && python scripts/build-manifest.py

Each figure has a title-inline dropdown whose id is also a CSV column
(`sector` or `empsize`). The tracker's selectors filter rows to one column
value, so every dropdown option gets its own copy of the rows it shows:
  - "all": the overall line plus every sector / size class;
  - a sector or size code: the overall line plus that one sector / class.
Series keys are the source codes (overall = "10"); config.md maps them to
labels and colors.

Line charts: time (YYYYQ#), series, value, <dropdown column>.
Scatter charts: time (YYYYQ#), series, x (share using AI), value (hires or
layoffs rate), sector.
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TAB_DIR = HERE.parent / "data" / "firm-ai-adoption"
DEFAULT_SRC = HERE / "source-data" / "jolts-btos"

NATIONAL = "10"
BTOS_EXCLUDE = {"XX"}  # multi-sector firms: no JOLTS crosswalk, not shown


def read(src: Path, name: str) -> list[dict]:
    with (src / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def quarter(date: str) -> str:
    """'2025-01-01' -> '2025Q1' (dates are quarter starts)."""
    y, m, _ = date.split("-")
    return f"{y}Q{(int(m) - 1) // 3 + 1}"


def write(fig: str, header: list[str], rows: list[list]) -> None:
    # The source marks missing values "NA"; the tracker expects blanks.
    rows = [["" if v == "NA" else v for v in r] for r in rows]
    out = TAB_DIR / fig / "data.csv"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)
    print(f"wrote {out.relative_to(HERE.parent)} ({len(rows)} rows)")


def by_view(points: list[tuple], codes: list[str]) -> list[list]:
    """points: (code, *cols). Returns rows tagged with each view they belong
    to: 'all' (every code) and each code's own view (overall + that code)."""
    out = []
    keep = set(codes) | {NATIONAL}
    for view in ["all", *codes]:
        for p in points:
            code = p[0]
            if code not in keep:
                continue
            if view == "all" or code in (view, NATIONAL):
                out.append([*p[1:], view])
    return out


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC

    btos_codes = [r["Sector"] for r in read(src, "btos_sector_map.csv")
                  if r["Sector"] != NATIONAL and r["Sector"] not in BTOS_EXCLUDE]
    jolts_codes = [r["Industry code"] for r in read(src, "jolts_sector_map.csv")
                   if r["Industry code"] != NATIONAL]
    empsize_codes = [r["Empsize"] for r in read(src, "btos_empsize_map.csv")
                     if r["Empsize"] != NATIONAL]

    btos = read(src, "btos_sector_figure_data.csv")
    write("ai-adoption-by-industry", ["time", "series", "value", "sector"],
          by_view([(r["sector"], quarter(r["date"]), r["sector"], r["adoption"])
                   for r in btos], btos_codes))

    emp = read(src, "btos_empsize_figure_data.csv")
    write("ai-adoption-by-firm-size", ["time", "series", "value", "empsize"],
          by_view([(r["empsize"], quarter(r["date"]), r["empsize"], r["adoption"])
                   for r in emp], empsize_codes))

    jolts = read(src, "jolts_fig_data.csv")
    for fig, col in (("hire-rate-by-industry", "hires_rate"),
                     ("layoff-rate-by-industry", "fires_rate")):
        write(fig, ["time", "series", "value", "sector"],
              by_view([(r["sector"], quarter(r["date"]), r["sector"], r[col])
                       for r in jolts], jolts_codes))

    # Scatter: no "all" view (the dropdown always shows one sector vs. overall).
    scatter = read(src, "scatter_data.csv")
    for fig, col in (("hires-vs-ai-adoption", "hires_rate"),
                     ("layoffs-vs-ai-adoption", "fires_rate")):
        rows = []
        for view in jolts_codes:
            for r in scatter:
                if r["jolts_code"] in (view, NATIONAL):
                    rows.append([r["quarter"].replace(" ", ""), r["jolts_code"],
                                 r["using"], r[col], view])
        write(fig, ["time", "series", "x", "value", "sector"], rows)


if __name__ == "__main__":
    main()
