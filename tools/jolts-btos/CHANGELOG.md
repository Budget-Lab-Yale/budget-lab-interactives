# JOLTS &amp; BTOS — Changelog

Tool-specific change history. Embed-loader and shared-asset changes are tracked in the [root CHANGELOG](../../CHANGELOG.md).

## 2026-11-30

- Numbered figure titles: "Figure 1. BTOS adoption rate overall and by industry", "Figure 2. JOLTS hire rate overall and by industry", "Figure 3. JOLTS layoff rate overall and by industry", "Figure 4. Hires rate vs. AI adoption", "Figure 5. Layoffs rate vs. AI adoption". The gray variants share the titles of their colored figures. The sector dropdowns are unchanged.
- Figures 1–3 (`btos-adoption`, `jolts-hires`, `jolts-fires`, and the full tool page) now draw only the gray version: no sector dropdown, sectors in light gray behind the bold black overall line. The `-gray` slugs still work and show the same chart.
- The line-chart hover box labels the quarter as "Q1 2025" instead of a month. This also fixes a bug: the hover code read the first-of-quarter dates (e.g. `2025-01-01`) as UTC midnight, which is the day before in US time zones, so hovering on 2025 Q1 showed "Dec 2024". Dates are now read as local dates, as the chart already did. The CSVs are unchanged.
- The two scatter figures have a subtitle explaining the axes and points. `charts.js` `mountScatterFigure` has a new optional `subtitle` setting.

## 2026-11-17

- Label changes on all figures. "BTOS" and "JOLTS" are gone from figure titles and scatter axis labels. The scatter x-axis now reads "Share using AI (quarterly mean)". "Fire(s)" is now "layoff(s)" in titles, axis labels and the fire-rate embed page titles. Embed slugs (`jolts-fires`, `fires-scatter`, …) are unchanged. The all-sector BTOS line is labeled "Overall" instead of "National", and the size figure's line "Overall (employment-weighted)", in legends, tooltips and notes. The JOLTS "Total private" label is unchanged. Every figure that shows the BTOS adoption rate has "Authors' calculations" added to its source line.

## 2026-11-16

- New embed-only gray versions of the three sector line charts: `btos-adoption-gray/`, `jolts-hires-gray/`, `jolts-fires-gray/`. Each has the same data, axis, note and source as its colored figure, but no dropdown. Every sector is drawn in one light gray behind the bold black national (BTOS) or total private (JOLTS) line, and the legend has just those two entries. They are drawn by a new `charts.js` `mountGrayFigure`. The full tool page and the existing embeds are unchanged.

## 2026-11-13

- New figure: **BTOS AI adoption rate by firm size** (`data/btos_empsize_figure_data.csv`), placed after Figure 1 and embeddable as `btos-adoption-size/`. It has one line per BTOS employment size class (1–4 through 250+ employees), drawn in a one-hue light-to-dark blue ramp because the classes are ordered, plus a bold black national line that is **employment-weighted** using QCEW Q1 private employment. The dropdown offers "All size classes" or a single class.
- Figure 1 and the new size figure have a dashed vertical "Question change" marker at 2025 Q4, the first quarter with November 2025 data. Their notes explain the change in BTOS question wording ("Super Intelligence … in any of its business functions" replaced "AI … in producing goods or services").
- `data/btos_fig_data.csv` was renamed to `data/btos_sector_figure_data.csv`. Its contents are unchanged.
- `charts.js` `mountFigure` has three new optional settings: `note`, `vlines` and `allLabel`.

## 2026-10-27

- Per-figure embed pages, so an article can place each figure on its own: `btos-adoption/`, `jolts-hires/`, `jolts-fires/`, `hires-scatter/`, `fires-scatter/` (embed with `data-tool="jolts-btos/<figure>"`). Each page holds one figure with its sector dropdown and no page header. The full tool page is unchanged.

## 2026-09-21

- Initial release.
- Figures 1–3 — BTOS AI adoption rate, JOLTS hire rate, JOLTS fire rate — each a quarterly line chart (axis labeled "YYYY QN") with a title-inline dropdown, positioned above the chart, to isolate a single sector against the national/total line. Sectors are individually colored from a shared palette keyed through the JOLTS↔BTOS sector crosswalk, so a given sector is the same color across all five figures.
- Figures 4–5 — Hires rate vs. AI adoption, Fires rate vs. AI adoption — quarterly scatter plots (from `data/scatter_data.csv`) comparing a selected sector against the national trend, with the same sector dropdown/color convention as figures 1–3.
- Snapshot preserved at [`versions/2026-09-21/`](versions/2026-09-21/) for citation pinning.
