/* ===========================================================================
 * JOLTS / BTOS — bootstrap.
 *
 * No tabs/manifest system: six fixed figures (plus embed-only gray variants
 * of the BTOS-by-sector and JOLTS line charts) (BTOS AI adoption rate by sector
 * and by employment size class, JOLTS hire rate, JOLTS fire rate, and the
 * hires/fires-vs-adoption scatters), each
 * handed to charts.js's mountFigure()/mountScatterFigure(). Only figures whose
 * mount element is on the page are drawn, so the per-figure embed pages
 * (<figure-id>/index.html) reuse this module with a single mount each.
 * Sector colors are assigned once,
 * up front, from a shared canonical map (data/jolts_btos_crosswalk.csv) so
 * the same sector is the same color in all three figures.
 * =========================================================================== */

import { mountFigure, mountGrayFigure, mountScatterFigure, buildSectorColorMap, computeFixedYAxis } from "./charts.js";

// Resolved against this module, not the page, so the per-figure subpages one
// level down read the same data/ folder.
const DATA_BASE = new URL("./data/", import.meta.url);

// Split one CSV line, honoring double-quoted fields that may contain commas
// (e.g. "Arts, entertainment, and recreation") and escaped quotes ("").
function parseCsvLine(line) {
  const out = [];
  let cur = "", inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      out.push(cur); cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map(line => {
    const cells = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cells[i] ?? ""; });
    return obj;
  });
}

async function fetchCsv(name) {
  const res = await fetch(new URL(name, DATA_BASE));
  if (!res.ok) throw new Error(`Failed to load ${name}: ${res.status}`);
  return parseCsv(await res.text());
}

const NATIONAL_CODE = "10";
const BTOS_EXCLUDE = new Set(["XX"]); // multi-sector firms — no JOLTS crosswalk

// Size classes A (1–4 employees) … G (250+) are ordered, so they get a
// one-hue ramp, light (smallest) to dark (largest), in the brand blue's hue
// (OKLCH L 0.76 → 0.34). Checked with the dataviz ordinal validator: one
// hue, monotone lightness, adjacent ΔL >= 0.06, light end >= 2:1 on surface.
const EMPSIZE_RAMP = ["#64B9FC", "#49A3E6", "#308DCF", "#0F77B8", "#0062A1", "#004E8B", "#003A75"];

// BTOS AI-question wording changed with the first post-shutdown data
// (November 2025). Quarterly points are dated at quarter start, and 2025 Q4
// (Nov + Dec only) is the first quarter on the new wording, so the marker sits
// on the 2025 Q4 tick, separating it from 2025 Q3 (old wording).
const BTOS_QUESTION_CHANGE = [{ date: "2025-10-01", label: "Question change" }];
const BTOS_QUESTION_NOTE =
  "Dashed line: BTOS question text change. Starting with November 2025 data, Census asks whether the " +
  "business used \u201cSuper Intelligence or SI (formerly referred to as Artificial Intelligence or AI) " +
  "in any of its business functions\u201d; earlier surveys asked about using AI \u201cin producing goods " +
  "or services.\u201d Part of the increase in 2025 Q4 reflects the new wording. 2025 Q4 covers November " +
  "and December only (no data were collected during the October 2025 shutdown). Adoption = Yes / (Yes + No).";
// Note for the AI adoption rate figure (btos-adoption and its gray variant).
const BTOS_ADOPTION_NOTE =
  "Respondents indicating that they don\u2019t know whether they have used AI are omitted from the " +
  "calculation. The vertical dashed line denotes a change in questionnaire wording that increased " +
  "measured adoption.";

function setLoading(el) {
  el.innerHTML = '<div class="figure-loading">Loading&hellip;</div>';
}

function setError(el, err) {
  console.error(err);
  el.innerHTML = `<div class="figure-error">Could not load: ${String(err.message || err)}</div>`;
}

async function boot() {
  const mounts = {};
  for (const id of [
    "btos-adoption", "btos-adoption-size", "jolts-hires", "jolts-fires", "hires-scatter", "fires-scatter",
    "btos-adoption-gray", "jolts-hires-gray", "jolts-fires-gray",
  ]) {
    const el = document.getElementById(`fig-${id}`);
    if (el) mounts[id] = el;
  }
  Object.values(mounts).forEach(setLoading);

  // Mount one figure if its element is on this page.
  const mount = (id, mountFn, opts) => {
    const el = mounts[id];
    if (!el) return;
    el.replaceChildren();
    mountFn(el, opts);
  };

  let btosRows, joltsRows, btosMap, joltsMap, crosswalkRows, scatterRows, empsizeRows, empsizeMap;
  try {
    [btosRows, joltsRows, btosMap, joltsMap, crosswalkRows, scatterRows, empsizeRows, empsizeMap] = await Promise.all([
      fetchCsv("btos_sector_figure_data.csv"),
      fetchCsv("jolts_fig_data.csv"),
      fetchCsv("btos_sector_map.csv"),
      fetchCsv("jolts_sector_map.csv"),
      fetchCsv("jolts_btos_crosswalk.csv"),
      fetchCsv("scatter_data.csv"),
      fetchCsv("btos_empsize_figure_data.csv"),
      fetchCsv("btos_empsize_map.csv"),
    ]);
  } catch (err) {
    Object.values(mounts).forEach(el => setError(el, err));
    return;
  }

  // Canonical sector order/colors: BTOS's own sector list is the superset
  // (it has sectors — agriculture, utilities, management, admin/waste — with
  // no JOLTS counterpart), so BTOS codes are the canonical key.
  const canonicalBtosCodes = btosMap
    .map(r => r.Sector)
    .filter(code => code !== NATIONAL_CODE && !BTOS_EXCLUDE.has(code));
  const crosswalk = new Map(crosswalkRows.map(r => [r.jolts_code, r.btos_code]));
  const colorForSector = buildSectorColorMap(canonicalBtosCodes, crosswalk);

  const btosSeriesLabels = Object.fromEntries(btosMap.map(r => [r.Sector, r["Sector title"]]));
  // Display "Overall" rather than Census's "National" for the all-sector line.
  btosSeriesLabels[NATIONAL_CODE] = "Overall";
  const joltsSeriesLabels = Object.fromEntries(joltsMap.map(r => [r["Industry code"], r.Industry]));

  const btosSectorOptions = btosMap
    .filter(r => r.Sector !== NATIONAL_CODE && !BTOS_EXCLUDE.has(r.Sector))
    .map(r => ({ id: r.Sector, label: r["Sector title"] }));
  const joltsSectorOptions = joltsMap
    .filter(r => r["Industry code"] !== NATIONAL_CODE)
    .map(r => ({ id: r["Industry code"], label: r.Industry }));

  const btosNormalized = btosRows.map(r => ({ sector: r.sector, time: r.date, value: r.adoption }));
  const joltsHiresNormalized = joltsRows.map(r => ({ sector: r.sector, time: r.date, value: r.hires_rate }));
  const joltsFiresNormalized = joltsRows.map(r => ({ sector: r.sector, time: r.date, value: r.fires_rate }));

  // Fixed y-axis domains computed from the full (all-sectors) row set, so
  // the axis doesn't rescale as the sector dropdown changes — only rows for
  // sectors actually eligible to render (national + non-excluded sectors)
  // count toward the domain.
  const inScope = (normalized, sectorOptions) => {
    const ids = new Set([NATIONAL_CODE, ...sectorOptions.map(o => o.id)]);
    return normalized.filter(r => ids.has(r.sector));
  };
  const btosYAxis = computeFixedYAxis(inScope(btosNormalized, btosSectorOptions), { includeZero: true });
  const joltsHiresYAxis = computeFixedYAxis(inScope(joltsHiresNormalized, joltsSectorOptions), { includeZero: false });
  const joltsFiresYAxis = computeFixedYAxis(inScope(joltsFiresNormalized, joltsSectorOptions), { includeZero: true });

  const btosAdoptionOpts = {
    title: "Figure 1. BTOS adoption rate overall and by industry",
    source: "U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); Authors' calculations.",
    rows: btosNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: btosSectorOptions,
    colorForSector: code => colorForSector(code, "btos"),
    yAxisPolicy: btosYAxis,
    seriesLabels: btosSeriesLabels,
    vlines: BTOS_QUESTION_CHANGE,
    note: BTOS_ADOPTION_NOTE,
  };
  // Figures 1-3 are drawn only in the gray "context" style: no dropdown,
  // sectors in one gray behind the black national/total line. The -gray
  // slugs are kept as aliases so existing embeds keep working.
  mount("btos-adoption", mountGrayFigure, btosAdoptionOpts);
  mount("btos-adoption-gray", mountGrayFigure, btosAdoptionOpts);

  // Figure 1b: BTOS AI adoption by employment size class. The national line
  // here is employment-weighted across size classes (QCEW Q1 private
  // employment), not Census's firm-weighted national used in Figure 1.
  const empsizeOptions = empsizeMap
    .filter(r => r.Empsize !== NATIONAL_CODE)
    .map(r => ({ id: r.Empsize, label: r["Empsize title"] }));
  const empsizeColor = new Map(empsizeOptions.map((o, i) => [o.id, EMPSIZE_RAMP[i]]));
  const empsizeNormalized = empsizeRows.map(r => ({ sector: r.empsize, time: r.date, value: r.adoption }));
  const empsizeSeriesLabels = Object.fromEntries(empsizeMap.map(r => [r.Empsize, r["Empsize title"]]));
  empsizeSeriesLabels[NATIONAL_CODE] = "Overall (employment-weighted)";

  mount("btos-adoption-size", mountFigure, {
    title: "AI adoption rate by firm size",
    source: "U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); U.S. Bureau of Labor Statistics, Quarterly Census of Employment and Wages (QCEW); Authors' calculations.",
    rows: empsizeNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: empsizeOptions,
    allLabel: "All size classes",
    colorForSector: code => empsizeColor.get(code),
    yAxisPolicy: computeFixedYAxis(empsizeNormalized, { includeZero: true }),
    seriesLabels: empsizeSeriesLabels,
    vlines: BTOS_QUESTION_CHANGE,
    note: BTOS_QUESTION_NOTE + " Overall is an employment-weighted average of the size-class rates, " +
      "weighted by QCEW first-quarter private employment by establishment size; size classes are by " +
      "number of employees at the firm.",
  });

  const joltsHiresOpts = {
    title: "Figure 2. JOLTS hire rate overall and by industry",
    source: "U.S. Bureau of Labor Statistics, Job Openings and Labor Turnover Survey (JOLTS).",
    rows: joltsHiresNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    yAxisPolicy: joltsHiresYAxis,
    xTickFormat: "year",   // 2021 Q4 onward: per-quarter labels would overlap
    seriesLabels: joltsSeriesLabels,
  };
  mount("jolts-hires", mountGrayFigure, { ...joltsHiresOpts, nationalLabel: joltsSeriesLabels[NATIONAL_CODE] });
  mount("jolts-hires-gray", mountGrayFigure, { ...joltsHiresOpts, nationalLabel: joltsSeriesLabels[NATIONAL_CODE] });

  const joltsFiresOpts = {
    title: "Figure 3. JOLTS layoff rate overall and by industry",
    source: "U.S. Bureau of Labor Statistics, Job Openings and Labor Turnover Survey (JOLTS).",
    rows: joltsFiresNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    yAxisPolicy: joltsFiresYAxis,
    xTickFormat: "year",   // 2021 Q4 onward: per-quarter labels would overlap
    seriesLabels: joltsSeriesLabels,
  };
  mount("jolts-fires", mountGrayFigure, { ...joltsFiresOpts, nationalLabel: joltsSeriesLabels[NATIONAL_CODE] });
  mount("jolts-fires-gray", mountGrayFigure, { ...joltsFiresOpts, nationalLabel: joltsSeriesLabels[NATIONAL_CODE] });

  // Figures 4 & 5: sector vs. national scatter, one dot per quarter, from
  // scatter_data.csv (jolts_code, Industry, quarter, hires_rate, fires_rate,
  // using — "using" is BTOS AI-usage share, quarterly-averaged and matched
  // to each JOLTS sector via the crosswalk). Same jolts sector codes/labels/
  // colors as figures 2 & 3, so a sector's dot color matches its line color.
  const hiresScatterRows = scatterRows.map(r => ({ sector: r.jolts_code, quarter: r.quarter, x: r.using, y: r.hires_rate }));
  const firesScatterRows = scatterRows.map(r => ({ sector: r.jolts_code, quarter: r.quarter, x: r.using, y: r.fires_rate }));

  const scatterXAxis = computeFixedYAxis(scatterRows.map(r => ({ value: r.using })), { includeZero: true });
  const hiresScatterYAxis = computeFixedYAxis(scatterRows.map(r => ({ value: r.hires_rate })), { includeZero: false });
  const firesScatterYAxis = computeFixedYAxis(scatterRows.map(r => ({ value: r.fires_rate })), { includeZero: true });

  const scatterSource = "U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); U.S. Bureau of Labor Statistics, Job Openings and Labor Turnover Survey (JOLTS); Authors' calculations.";
  const xLabel = "Share using AI (quarterly mean)";

  mount("hires-scatter", mountScatterFigure, {
    title: "Figure 4. Hires rate vs. AI adoption",
    subtitle: "Vertical is hiring rate (level) and horizontal is AI adoption, each point is an industry-quarter",
    source: scatterSource,
    rows: hiresScatterRows,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    xAxisPolicy: scatterXAxis,
    yAxisPolicy: hiresScatterYAxis,
    xLabel,
    yLabel: "Hires rate (quarterly mean)",
  });

  mount("fires-scatter", mountScatterFigure, {
    title: "Figure 5. Layoffs rate vs. AI adoption",
    subtitle: "Vertical is layoffs rate (level) and horizontal is AI adoption, each point is an industry-quarter",
    source: scatterSource,
    rows: firesScatterRows,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    xAxisPolicy: scatterXAxis,
    yAxisPolicy: firesScatterYAxis,
    xLabel,
    yLabel: "Layoffs rate (quarterly mean)",
  });
}

boot();
