/* ===========================================================================
 * JOLTS / BTOS — bootstrap.
 *
 * No tabs/manifest system: three fixed figures (BTOS AI adoption rate, JOLTS
 * hire rate, JOLTS fire rate), each fetching its own data + sector-label map,
 * then handed to charts.js's mountFigure(). Sector colors are assigned once,
 * up front, from a shared canonical map (data/jolts_btos_crosswalk.csv) so
 * the same sector is the same color in all three figures.
 * =========================================================================== */

import { mountFigure, mountScatterFigure, buildSectorColorMap, computeFixedYAxis } from "./charts.js";

const DATA_BASE = "./data/";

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
  const res = await fetch(DATA_BASE + name);
  if (!res.ok) throw new Error(`Failed to load ${name}: ${res.status}`);
  return parseCsv(await res.text());
}

const NATIONAL_CODE = "10";
const BTOS_EXCLUDE = new Set(["XX"]); // multi-sector firms — no JOLTS crosswalk

function setLoading(el) {
  el.innerHTML = '<div class="figure-loading">Loading&hellip;</div>';
}

function setError(el, err) {
  console.error(err);
  el.innerHTML = `<div class="figure-error">Could not load: ${String(err.message || err)}</div>`;
}

async function boot() {
  const mounts = {
    "btos-adoption": document.getElementById("fig-btos-adoption"),
    "jolts-hires": document.getElementById("fig-jolts-hires"),
    "jolts-fires": document.getElementById("fig-jolts-fires"),
    "hires-scatter": document.getElementById("fig-hires-scatter"),
    "fires-scatter": document.getElementById("fig-fires-scatter"),
  };
  Object.values(mounts).forEach(setLoading);

  let btosRows, joltsRows, btosMap, joltsMap, crosswalkRows, scatterRows;
  try {
    [btosRows, joltsRows, btosMap, joltsMap, crosswalkRows, scatterRows] = await Promise.all([
      fetchCsv("btos_fig_data.csv"),
      fetchCsv("jolts_fig_data.csv"),
      fetchCsv("btos_sector_map.csv"),
      fetchCsv("jolts_sector_map.csv"),
      fetchCsv("jolts_btos_crosswalk.csv"),
      fetchCsv("scatter_data.csv"),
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

  mounts["btos-adoption"].replaceChildren();
  mountFigure(mounts["btos-adoption"], {
    title: "BTOS AI adoption rate",
    source: "U.S. Census Bureau, Business Trends and Outlook Survey (BTOS).",
    rows: btosNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: btosSectorOptions,
    colorForSector: code => colorForSector(code, "btos"),
    yAxisPolicy: btosYAxis,
    seriesLabels: btosSeriesLabels,
  });

  mounts["jolts-hires"].replaceChildren();
  mountFigure(mounts["jolts-hires"], {
    title: "JOLTS hire rate",
    source: "U.S. Bureau of Labor Statistics, Job Openings and Labor Turnover Survey (JOLTS).",
    rows: joltsHiresNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    yAxisPolicy: joltsHiresYAxis,
    seriesLabels: joltsSeriesLabels,
  });

  mounts["jolts-fires"].replaceChildren();
  mountFigure(mounts["jolts-fires"], {
    title: "JOLTS fire rate",
    source: "U.S. Bureau of Labor Statistics, Job Openings and Labor Turnover Survey (JOLTS).",
    rows: joltsFiresNormalized,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    yAxisPolicy: joltsFiresYAxis,
    seriesLabels: joltsSeriesLabels,
  });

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

  const scatterSource = "U.S. Census Bureau, Business Trends and Outlook Survey (BTOS); U.S. Bureau of Labor Statistics, Job Openings and Labor Turnover Survey (JOLTS).";
  const xLabel = "BTOS: share using (quarterly mean)";

  mounts["hires-scatter"].replaceChildren();
  mountScatterFigure(mounts["hires-scatter"], {
    title: "Hires rate vs. AI adoption",
    source: scatterSource,
    rows: hiresScatterRows,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    xAxisPolicy: scatterXAxis,
    yAxisPolicy: hiresScatterYAxis,
    xLabel,
    yLabel: "JOLTS: hires rate (quarterly mean)",
  });

  mounts["fires-scatter"].replaceChildren();
  mountScatterFigure(mounts["fires-scatter"], {
    title: "Fires rate vs. AI adoption",
    source: scatterSource,
    rows: firesScatterRows,
    nationalCode: NATIONAL_CODE,
    sectorOptions: joltsSectorOptions,
    colorForSector: code => colorForSector(code, "jolts"),
    xAxisPolicy: scatterXAxis,
    yAxisPolicy: firesScatterYAxis,
    xLabel,
    yLabel: "JOLTS: fires rate (quarterly mean)",
  });
}

boot();
