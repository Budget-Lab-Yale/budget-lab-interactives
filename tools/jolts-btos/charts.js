/* ===========================================================================
 * JOLTS / BTOS — chart builder.
 *
 * Trimmed, single-purpose sibling of ai-labor-market-tracker/charts.js: three
 * fixed figures, each a monthly line chart with one line per sector plus a
 * bold black national/total line, and a title-inline dropdown that either
 * shows every sector (colored individually) or isolates one sector against
 * the national line. No tabs/manifest/toggle system — each figure owns its
 * own dropdown state independently.
 *
 * Built on the same low-level helpers as the tracker (tbl-chart.js): palette,
 * axis/gridline builders, legend, crosshair tooltip, source line.
 * =========================================================================== */

import {
  Plot, d3, TBL, TBL_COLORS, TBL_MARGIN_LEFT,
  tblPlotDefaults, gridAndYLabels,
  computeYAxis, makeTickFormatter, resolveColor,
  renderSourceLine, attachCrosshair, renderLegend,
} from "./tbl-chart.js";

function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  return new Date(s);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

// ---------------------------------------------------------------------------
// Sector color map — extended categorical palette. The base 7 TBL brand
// colors come first (matches every other Budget Lab chart's palette), then
// additional hues generated at golden-angle spacing (137.508°) around the
// hue wheel at matching saturation/lightness, since 19 canonical sectors
// need more distinguishable colors than the brand's 7-color / 14-slot
// (7 base + 7 light-tier) scale provides without repeats.

const GOLDEN_ANGLE = 137.508;

export function extendedSectorPalette(n) {
  const base = [
    TBL_COLORS.blue, TBL_COLORS.amber, TBL_COLORS.violet, TBL_COLORS.green,
    TBL_COLORS.red, TBL_COLORS.rose, TBL_COLORS.russet,
  ];
  const out = base.slice(0, n);
  let i = out.length;
  while (out.length < n) {
    const hue = (i * GOLDEN_ANGLE) % 360;
    out.push(d3.hsl(hue, 0.55, 0.45).formatHex());
    i++;
  }
  return out;
}

// canonicalCodes: ordered array of BTOS sector codes (the superset), excludes
// national + any excluded codes (e.g. "XX"). crosswalk: Map<joltsCode,
// btosCode>. Returns a lookup fn (code, dataset) => hex, where dataset is
// "btos" or "jolts".
export function buildSectorColorMap(canonicalCodes, crosswalk) {
  const palette = extendedSectorPalette(canonicalCodes.length);
  const byBtosCode = new Map(canonicalCodes.map((code, i) => [code, palette[i]]));
  return function colorForSector(code, dataset) {
    const btosCode = dataset === "jolts" ? (crosswalk.get(code) || code) : code;
    return byBtosCode.get(btosCode) || TBL.color.muted;
  };
}

// ---------------------------------------------------------------------------
// Card scaffold (trimmed: no supertitle, no description, no download tray).

function buildCard(parent) {
  const card = document.createElement("div");
  card.className = "figure-card";

  const legendSlot = document.createElement("div");
  legendSlot.className = "figure-legend-slot";
  card.appendChild(legendSlot);

  const canvasScroll = document.createElement("div");
  canvasScroll.className = "figure-canvas-scroll";
  card.appendChild(canvasScroll);

  const canvas = document.createElement("div");
  canvas.className = "figure-canvas";
  canvasScroll.appendChild(canvas);

  parent.appendChild(card);
  return { card, canvas, canvasScroll, legendSlot };
}

// Sticky y-axis overlay — see ai-labor-market-tracker/charts.js for the full
// rationale; behavior here is unchanged.
function attachYAxisOverlay(canvasScroll, svg) {
  const textEls = Array.from(svg.querySelectorAll('g.tbl-y-tick-label text'));
  if (!textEls.length) return null;

  const overlay = document.createElement("div");
  overlay.className = "figure-y-axis-overlay";
  const pairs = textEls.map(textEl => {
    const span = document.createElement("span");
    span.textContent = textEl.textContent;
    overlay.appendChild(span);
    return { textEl, span };
  });
  textEls.forEach(el => { el.style.visibility = "hidden"; });
  canvasScroll.appendChild(overlay);

  const reposition = () => {
    const svgRect = svg.getBoundingClientRect();
    const scrollRect = canvasScroll.getBoundingClientRect();
    if (!svgRect.height) return;
    overlay.style.height = `${svgRect.height}px`;
    for (const { textEl, span } of pairs) {
      const r = textEl.getBoundingClientRect();
      span.style.top = `${r.top - scrollRect.top}px`;
    }
  };
  reposition();
  const ro = new ResizeObserver(reposition);
  ro.observe(svg);
  overlay._ro = ro;
  return overlay;
}

function appendXAxisTitle(canvas, axisTitle) {
  if (!axisTitle) return;
  const el = document.createElement("div");
  el.className = "figure-x-axis-title";
  (canvas.parentElement || canvas).appendChild(el);
  el.textContent = axisTitle;
}

function canvasError(canvas, err) {
  console.error(err);
  canvas.innerHTML = `<div class="figure-error">Could not render: ${escapeHtml(err.message)}</div>`;
}

// ---------------------------------------------------------------------------
// Inline-title sector selector (title-inline dropdown).

function buildInlineSelect(items, activeId, onChange) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "inline-select";
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");

  const labelEl = document.createElement("span");
  labelEl.className = "inline-select-label";
  const caret = document.createElement("span");
  caret.className = "inline-select-caret";
  caret.textContent = "▾";
  caret.setAttribute("aria-hidden", "true");
  btn.appendChild(labelEl);
  btn.appendChild(caret);

  const popover = document.createElement("ul");
  popover.className = "inline-select-popover";
  popover.setAttribute("role", "listbox");
  popover.hidden = true;

  const itemById = new Map();
  for (const item of items) {
    const li = document.createElement("li");
    li.setAttribute("role", "option");
    li.dataset.id = item.id;
    li.textContent = item.label;
    li.tabIndex = 0;
    li.addEventListener("click", () => { onChange(item.id); closePopover(); });
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onChange(item.id);
        closePopover();
      }
    });
    popover.appendChild(li);
    itemById.set(item.id, li);
  }

  function refresh() {
    const active = items.find(i => i.id === activeId) || items[0];
    labelEl.textContent = active.label;
    labelEl.style.color = resolveColor(active.color) || "";
    for (const [id, li] of itemById) {
      li.setAttribute("aria-selected", String(id === active.id));
      li.classList.toggle("is-active", id === active.id);
    }
  }
  refresh();

  let typeAheadBuffer = "";
  let typeAheadTimer = null;
  function focusItem(li) { if (li) li.focus(); }

  function openPopover() {
    popover.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    setTimeout(() => document.addEventListener("click", clickAway), 0);
    setTimeout(() => {
      const activeLi = itemById.get(activeId) || popover.firstElementChild;
      focusItem(activeLi);
    }, 0);
  }
  function closePopover() {
    popover.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("click", clickAway);
    typeAheadBuffer = "";
    clearTimeout(typeAheadTimer);
    btn.focus();
  }
  function clickAway(e) {
    if (!btn.contains(e.target) && !popover.contains(e.target)) closePopover();
  }

  function keyHandler(e) {
    if (e.key === "Escape") { e.preventDefault(); closePopover(); return; }
    if (e.key === "Enter" || e.key === " ") {
      const focused = document.activeElement;
      if (focused && focused.parentElement === popover) {
        e.preventDefault();
        focused.click();
      }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const lis = Array.from(popover.children);
      const idx = lis.indexOf(document.activeElement);
      const next = e.key === "ArrowDown"
        ? lis[(idx + 1) % lis.length]
        : lis[(idx - 1 + lis.length) % lis.length];
      focusItem(next);
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      typeAheadBuffer += e.key.toLowerCase();
      clearTimeout(typeAheadTimer);
      typeAheadTimer = setTimeout(() => { typeAheadBuffer = ""; }, 600);
      const match = items.find(i => i.label.toLowerCase().startsWith(typeAheadBuffer));
      if (match) {
        e.preventDefault();
        focusItem(itemById.get(match.id));
      }
    }
  }

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    popover.hidden ? openPopover() : closePopover();
  });

  const wrap = document.createElement("span");
  wrap.className = "inline-select-wrap";
  wrap.appendChild(btn);
  wrap.appendChild(popover);
  wrap.addEventListener("keydown", keyHandler);
  wrap.refresh = (newActiveId) => { activeId = newActiveId; refresh(); };
  return wrap;
}

function buildInlineTitleH3(titleTemplate, options, activeId, placeholderKey, onChange) {
  const h = document.createElement("h3");
  h.className = "figure-title";
  const token = `{${placeholderKey}}`;
  const parts = (titleTemplate || "").split(token);
  h.appendChild(document.createTextNode(parts[0] || ""));
  const select = buildInlineSelect(options, activeId, onChange);
  h.appendChild(select);
  if (parts.length > 1) {
    h.appendChild(document.createTextNode(parts[1] || ""));
  }
  h._select = select;
  return h;
}

// ---------------------------------------------------------------------------
// buildLineChart — temporal-only (all three datasets are quarterly). Adds a
// `bold` series-style (alongside `dashed`) so the national/total line can
// render thicker than sector lines.

function uniqueSeries(rows) {
  const seen = new Set(), out = [];
  for (const r of rows) if (!seen.has(r.series)) { seen.add(r.series); out.push(r.series); }
  return out;
}

// Quarterly x-axis — one tick per quarter (Jan/Apr/Jul/Oct), labeled
// "YYYY QN" on a single line (e.g. "2024 Q2"), matching the data's own
// quarterly cadence instead of a month/year calendar axis.
function quarterOf(d) { return Math.floor(d.getMonth() / 3) + 1; }
function formatQuarterLabel(d) { return `${d.getFullYear()} Q${quarterOf(d)}`; }

function quarterTicks(xDomain) {
  const [start, end] = xDomain;
  let t = new Date(start.getFullYear(), Math.floor(start.getMonth() / 3) * 3, 1);
  const ticks = [];
  while (t <= end) {
    ticks.push(new Date(t));
    t = new Date(t.getFullYear(), t.getMonth() + 3, 1);
  }
  return ticks;
}

// xTickFormat "year": label only Q1 ticks, as "YYYY" — for long series
// (e.g. JOLTS from 2021 Q4) where per-quarter labels would overlap.
function quarterlyXAxis(xDomain, xTickFormat = "quarter") {
  const yearOnly = xTickFormat === "year";
  const ticks = quarterTicks(xDomain).filter(d => !yearOnly || d.getMonth() === 0);
  return [
    Plot.text(ticks, {
      x: d => d,
      text: yearOnly ? (d => String(d.getFullYear())) : formatQuarterLabel,
      frameAnchor: "bottom",
      dy: 12,
      textAnchor: "middle",
      fill: TBL.color.axis,
      fontSize: TBL.size.axis,
      fontWeight: 500,
    }),
  ];
}

export function buildLineChart(rows, chart, { width, height, marginRight } = {}) {
  const data = rows
    .map(r => ({
      series: r[chart.series_field || "series"],
      time: r.time,
      _y: r.value === "" || r.value == null ? null : +r.value,
      _xd: parseDate(r.time),
    }))
    .filter(r => r._xd && !Number.isNaN(+r._xd));

  if (!data.length) throw new Error("No data.");

  const seriesNames = chart.series_order && chart.series_order.length
    ? chart.series_order.filter(s => data.some(r => r.series === s))
    : uniqueSeries(data);
  const seriesSet = new Set(seriesNames);
  const dataInScope = data.filter(r => seriesSet.has(r.series));

  const colors = new Map();
  seriesNames.forEach(s => colors.set(s, resolveColor(chart.series_colors?.[s]) || TBL.color.muted));

  const policy = chart.yAxisPolicy || {};
  const yForAxis = dataInScope.map(d => d._y);
  const hardDomain = (policy.min != null && policy.max != null) ? [policy.min, policy.max] : null;
  const tickCount = policy.tickCount ?? 5;
  const { domain: yDomain, ticks: yTicks } = computeYAxis(yForAxis, {
    includeZero: policy.includeZero === true,
    domain: hardDomain,
    tickCount,
  });

  const xs = dataInScope.map(r => +r._xd);
  const xDomain = [new Date(d3.min(xs)), new Date(d3.max(xs))];
  const marginBottom = 24; // single-line "YYYY QN" axis
  const units = chart.units ?? "";

  const marks = [];
  // "YYYY QN" tick labels are wider than the short labels TBL_MARGIN_RIGHT
  // was tuned for, and the rightmost tick sits centered on the last data
  // point (flush with the plot's right edge), so it needs more headroom to
  // avoid clipping.
  const effMarginRight = marginRight ?? 32;
  marks.push(...gridAndYLabels(yTicks, {
    yTickFormat: makeTickFormatter(yTicks, units),
    marginRight: effMarginRight,
  }));
  marks.push(...quarterlyXAxis(xDomain, chart.xTickFormat));

  // Event markers: dashed vertical rules (drawn under the data lines) with a
  // short label at the top of the plot, e.g. a survey question change.
  // chart.vlines: [{ date: "YYYY-MM-DD", label }]
  const vlines = (chart.vlines || [])
    .map(v => ({ ...v, _xd: parseDate(v.date) }))
    .filter(v => v._xd >= xDomain[0] && v._xd <= xDomain[1]);
  if (vlines.length) {
    marks.push(Plot.ruleX(vlines, {
      x: "_xd",
      stroke: TBL.color.axisStroke,
      strokeWidth: 1.5,
      strokeDasharray: TBL.dashArray,
    }));
    marks.push(Plot.text(vlines.filter(v => v.label), {
      x: "_xd",
      text: "label",
      frameAnchor: "top",
      textAnchor: "end",
      dx: -5,
      dy: 2,
      fill: TBL.color.muted,
      fontSize: TBL.size.annotation,
    }));
  }

  marks.push(Plot.ruleY([0], {
    stroke: TBL.color.axisStroke,
    strokeWidth: 1,
    insetLeft: -TBL_MARGIN_LEFT,
    insetRight: -effMarginRight,
    clip: false,
  }));

  const dashedNames = new Set();
  const boldNames = new Set();
  for (const [s, st] of Object.entries(chart.series_styles || {})) {
    if (st?.dashed) dashedNames.add(s);
    if (st?.bold) boldNames.add(s);
  }
  const dashedData = dataInScope.filter(r => dashedNames.has(r.series));
  const boldData = dataInScope.filter(r => boldNames.has(r.series) && !dashedNames.has(r.series));
  const solidData = dataInScope.filter(r => !dashedNames.has(r.series) && !boldNames.has(r.series));

  if (dashedData.length) {
    marks.push(Plot.line(dashedData, {
      x: "_xd", y: "_y", z: "series", stroke: "series",
      strokeWidth: TBL.strokeWidth.dashed,
      strokeDasharray: TBL.dashArray,
      defined: r => Number.isFinite(r._y),
    }));
  }
  if (solidData.length) {
    marks.push(Plot.line(solidData, {
      x: "_xd", y: "_y", z: "series", stroke: "series",
      strokeWidth: TBL.strokeWidth.solid,
      defined: r => Number.isFinite(r._y),
    }));
  }
  if (boldData.length) {
    marks.push(Plot.line(boldData, {
      x: "_xd", y: "_y", z: "series", stroke: "series",
      strokeWidth: 3,
      defined: r => Number.isFinite(r._y),
    }));
  }

  const plotOpts = {
    ...tblPlotDefaults({
      marginBottom,
      marginRight: effMarginRight,
      ...(height != null ? { height } : {}),
    }),
    ...(width ? { width } : {}),
    y: { label: null, axis: null, grid: false, domain: yDomain },
    color: { domain: seriesNames, range: seriesNames.map(s => colors.get(s)) },
    marks,
  };

  const svg = Plot.plot(plotOpts);
  svg.dataset.marginLeft = plotOpts.marginLeft ?? 0;
  svg.dataset.marginRight = plotOpts.marginRight ?? 8;
  svg.dataset.marginTop = plotOpts.marginTop ?? 18;
  svg.dataset.marginBottom = plotOpts.marginBottom ?? 28;

  // Tag <path data-series=…> for legend hover-dim, in the same paint order
  // the marks were pushed (dashed, solid, bold).
  const encounterOrder = (rs) => {
    const seen = new Set(), out = [];
    for (const r of rs) if (!seen.has(r.series)) { seen.add(r.series); out.push(r.series); }
    return out;
  };
  const groupOrders = [];
  if (dashedData.length) groupOrders.push(encounterOrder(dashedData));
  if (solidData.length) groupOrders.push(encounterOrder(solidData));
  if (boldData.length) groupOrders.push(encounterOrder(boldData));
  svg.querySelectorAll('g[aria-label="line"]').forEach((g, gi) => {
    const order = groupOrders[gi];
    if (!order) return;
    g.querySelectorAll("path").forEach((p, pi) => {
      if (pi < order.length) p.setAttribute("data-series", order[pi]);
    });
  });

  const seriesLabels = chart.series_labels || {};
  const labelFor = name => seriesLabels[name] || name;
  const legendItems = seriesNames.length > 1
    ? seriesNames.map(name => ({
        series: name,
        label: labelFor(name),
        color: colors.get(name),
        dashed: dashedNames.has(name),
      }))
    : null;

  return {
    svg,
    legendItems,
    seriesLabels,
    seriesOrder: seriesNames,
    dashedNames,
    colors,
    units,
    xAxisTitle: chart.x_axis_title || null,
    dataInScope,
  };
}

// ---------------------------------------------------------------------------
// Chart sizing / responsive controller (trimmed: no PNG export, no download
// buttons).

// Every chart here has up to 13 "YYYY QN" x-axis ticks (vs. the tracker's
// sparser month/year axis), which need more room before they start
// overlapping — so the floor before horizontal scroll kicks in is higher
// than the tracker's 390px.
const MIN_CHART_WIDTH = 650;
const FIXED_CHART_HEIGHT = 400;

function createChartController({ canvas, canvasScroll, legendSlot, rows, chart }) {
  let lastWidth = -1;
  let currentOverlay = null;
  let xTitleAdded = false;

  const draw = (availWidth) => {
    const target = Math.max(MIN_CHART_WIDTH, Math.round(availWidth));
    if (target === lastWidth) return;
    lastWidth = target;

    let built;
    try {
      built = buildLineChart(rows, chart, { width: target, height: FIXED_CHART_HEIGHT });
    } catch (e) {
      canvasError(canvas, e);
      return;
    }
    const { svg, legendItems, seriesLabels, seriesOrder, dashedNames, colors, units,
            xAxisTitle, dataInScope } = built;

    canvas.replaceChildren(svg);
    if (!xTitleAdded) { appendXAxisTitle(canvas, xAxisTitle); xTitleAdded = true; }

    legendSlot.replaceChildren();
    if (legendItems) renderLegend(legendSlot, legendItems, { svg });

    attachCrosshair(svg, {
      rows: dataInScope.map(r => ({ time: r.time, series: r.series, value: r._y })),
      xField: "time", yField: "value", seriesField: "series",
      // Parse "YYYY-MM-DD" as a local date (like the chart itself). The
      // crosshair's default, new Date("YYYY-MM-DD"), reads it as UTC
      // midnight, which is the previous day in US time zones, so a
      // first-of-quarter date was labeled with the prior month/quarter.
      xParse: v => +parseDate(v),
      xFormat: v => { const d = new Date(v); return `Q${quarterOf(d)} ${d.getFullYear()}`; },
      yFormat: v => Number.isFinite(v) ? `${v.toFixed(2)}${units}` : "—",
      colors,
      dashedSeries: dashedNames,
      seriesLabels,
      seriesOrder,
    });

    currentOverlay?._ro?.disconnect();
    currentOverlay?.remove();
    currentOverlay = attachYAxisOverlay(canvasScroll, svg);
  };

  draw(canvasScroll.clientWidth || MIN_CHART_WIDTH);

  let scrollRaf = null;
  const onScroll = () => {
    if (scrollRaf !== null) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = null;
      if (currentOverlay) currentOverlay.style.transform = `translateX(${canvasScroll.scrollLeft}px)`;
    });
  };
  canvasScroll.addEventListener("scroll", onScroll);

  let resizeRaf = null;
  const ro = new ResizeObserver(() => {
    if (resizeRaf !== null) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      draw(canvasScroll.clientWidth);
    });
  });
  ro.observe(canvasScroll);

  return () => {
    ro.disconnect();
    if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
    if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
    canvasScroll.removeEventListener("scroll", onScroll);
    currentOverlay?._ro?.disconnect();
  };
}

// Fixed y-axis domain, computed once from the full (all-sectors) row set so
// the axis doesn't jump around as the sector dropdown changes selection —
// same "locked domain" convention tbl-chart.js's callers use elsewhere
// (e.g. a tab's yAxisPolicy pinned across its figures).
export function computeFixedYAxis(rows, { includeZero = false, tickCount = 5 } = {}) {
  const vals = rows.map(r => +r.value).filter(Number.isFinite);
  const { domain } = computeYAxis(vals, { includeZero, tickCount });
  return { min: domain[0], max: domain[1], tickCount, includeZero };
}

// ---------------------------------------------------------------------------
// Public API — one figure: title-inline sector dropdown + chart + source line.
//
// opts: {
//   title, source, note (optional text above the source line),
//   rows (normalized {sector,time,value}[]),
//   nationalCode, sectorOptions ([{id,label}], no "all"),
//   allLabel (dropdown's show-everything item; default "All sectors"),
//   colorForSector (code => hex), yAxisPolicy, seriesLabels ({code: label},
//   should include the national code's own label),
//   vlines ([{date, label}] dashed event markers; optional),
//   xTickFormat ("quarter" = "YYYY QN" every quarter [default]; "year" = "YYYY" at Q1),
// }

export function mountFigure(container, opts) {
  const {
    title, source, note, rows, nationalCode,
    sectorOptions, colorForSector, yAxisPolicy, seriesLabels,
    allLabel = "All sectors", vlines = [], xTickFormat,
  } = opts;

  const { card, canvas, canvasScroll, legendSlot } = buildCard(container);

  const allSeriesColors = { [nationalCode]: "black" };
  for (const o of sectorOptions) allSeriesColors[o.id] = colorForSector(o.id);

  const dropdownItems = [
    { id: "all", label: allLabel },
    ...sectorOptions.map(o => ({ ...o, color: colorForSector(o.id) })),
  ];

  let selected = "all";
  let teardown = null;

  function activeChartConfig() {
    const seriesOrder = selected === "all"
      ? [nationalCode, ...sectorOptions.map(o => o.id)]
      : [nationalCode, selected];
    return {
      series_field: "sector",
      series_order: seriesOrder,
      series_colors: allSeriesColors,
      series_styles: { [nationalCode]: { bold: true } },
      series_labels: seriesLabels,
      yAxisPolicy,
      units: "%",
      vlines,
      xTickFormat,
    };
  }

  function draw() {
    if (teardown) teardown();
    teardown = createChartController({
      canvas, canvasScroll, legendSlot, rows, chart: activeChartConfig(),
    });
  }

  const titleH = buildInlineTitleH3(
    `${title} — {sector}`,
    dropdownItems,
    selected,
    "sector",
    (newId) => { selected = newId; titleH._select.refresh(newId); draw(); },
  );
  card.insertBefore(titleH, card.firstChild);

  draw();
  renderSourceLine(card, { note, source });
}

// ---------------------------------------------------------------------------
// Static "context" variant of mountFigure: no dropdown, every sector in one
// light gray, and the national/total line bold black on top. Sector lines
// are background context rather than individually identifiable, so the
// legend is two static items instead of one per sector.
//
// opts: same as mountFigure (allLabel/colorForSector ignored), plus
//   nationalLabel (legend text for the black line; default "Overall"),
//   sectorsLabel  (legend text for the gray lines; default "Individual sectors").

const CONTEXT_GRAY = "#C4C4C4";

export function mountGrayFigure(container, opts) {
  const {
    title, source, note, rows, nationalCode, sectorOptions, yAxisPolicy,
    seriesLabels, vlines = [], xTickFormat,
    nationalLabel = "Overall", sectorsLabel = "Individual sectors",
  } = opts;

  const { card, canvas, canvasScroll, legendSlot } = buildCard(container);

  const seriesColors = { [nationalCode]: "black" };
  for (const o of sectorOptions) seriesColors[o.id] = CONTEXT_GRAY;

  // The controller re-renders its per-series hover legend on every resize;
  // hand it a detached slot so it never replaces the static legend below.
  createChartController({
    canvas, canvasScroll, legendSlot: document.createElement("div"), rows,
    chart: {
      series_field: "sector",
      series_order: [nationalCode, ...sectorOptions.map(o => o.id)],
      series_colors: seriesColors,
      series_styles: { [nationalCode]: { bold: true } },
      series_labels: seriesLabels,
      yAxisPolicy,
      units: "%",
      vlines,
      xTickFormat,
    },
  });

  const legend = document.createElement("div");
  legend.className = "tbl-legend";
  for (const [label, color] of [[nationalLabel, "black"], [sectorsLabel, CONTEXT_GRAY]]) {
    const item = document.createElement("span");
    item.className = "tbl-legend-item is-static";
    const swatch = document.createElement("span");
    swatch.className = "tbl-legend-swatch";
    swatch.style.background = color;
    const text = document.createElement("span");
    text.textContent = label;
    item.append(swatch, text);
    legend.appendChild(item);
  }
  legendSlot.replaceChildren(legend);

  const h = document.createElement("h3");
  h.className = "figure-title";
  h.textContent = title;
  card.insertBefore(h, card.firstChild);

  renderSourceLine(card, { note, source });
}

// ---------------------------------------------------------------------------
// Scatter figures (4 & 5) — sector vs. national, one dot per quarter. A
// numeric x/y axis (not temporal), a required single-sector dropdown (no
// "all sectors" overlay — matches the reference examples, which are always
// exactly two series), and a static two-item legend instead of the
// hover-to-dim line legend.

function buildScatterCard(parent, { yLabel } = {}) {
  const card = document.createElement("div");
  card.className = "figure-card";

  const legendSlot = document.createElement("div");
  legendSlot.className = "figure-legend-slot";
  card.appendChild(legendSlot);

  const body = document.createElement("div");
  body.className = "figure-scatter-body";
  card.appendChild(body);

  const yAxisTitleEl = document.createElement("div");
  yAxisTitleEl.className = "figure-y-axis-title";
  yAxisTitleEl.textContent = yLabel || "";
  body.appendChild(yAxisTitleEl);

  const canvasScroll = document.createElement("div");
  canvasScroll.className = "figure-canvas-scroll";
  body.appendChild(canvasScroll);

  const canvas = document.createElement("div");
  canvas.className = "figure-canvas";
  canvasScroll.appendChild(canvas);

  parent.appendChild(card);
  return { card, canvas, canvasScroll, legendSlot };
}

// Static two-item legend (round swatches, matching the dots — no
// hover-to-dim/pin wiring since there are always exactly two series).
function buildDotLegend(items) {
  const legend = document.createElement("div");
  legend.className = "tbl-legend";
  for (const { label, color } of items) {
    const item = document.createElement("span");
    item.className = "tbl-legend-item is-static";
    const swatch = document.createElement("span");
    swatch.className = "tbl-legend-swatch is-dot";
    swatch.style.background = color;
    const text = document.createElement("span");
    text.textContent = label;
    item.appendChild(swatch);
    item.appendChild(text);
    legend.appendChild(item);
  }
  return legend;
}

// chart: { series_order: [nationalCode, selectedCode], series_colors,
//          xAxisPolicy, yAxisPolicy, units }
// rows: [{sector, quarter, x, y}]
export function buildScatterChart(rows, chart, { width, height } = {}) {
  const seriesNames = chart.series_order;
  const seriesSet = new Set(seriesNames);
  const dataInScope = rows
    .filter(r => seriesSet.has(r.sector))
    .map(r => ({ sector: r.sector, quarter: r.quarter, x: +r.x, y: +r.y }))
    .filter(r => Number.isFinite(r.x) && Number.isFinite(r.y));

  if (!dataInScope.length) throw new Error("No data.");

  const colors = new Map();
  seriesNames.forEach(s => colors.set(s, resolveColor(chart.series_colors?.[s]) || TBL.color.muted));

  const units = chart.units ?? "";
  const xPolicy = chart.xAxisPolicy || {};
  const yPolicy = chart.yAxisPolicy || {};
  const xHardDomain = (xPolicy.min != null && xPolicy.max != null) ? [xPolicy.min, xPolicy.max] : null;
  const yHardDomain = (yPolicy.min != null && yPolicy.max != null) ? [yPolicy.min, yPolicy.max] : null;
  const { domain: xDomain, ticks: xTicks } = computeYAxis(dataInScope.map(r => r.x), {
    includeZero: xPolicy.includeZero === true, domain: xHardDomain, tickCount: xPolicy.tickCount ?? 5,
  });
  const { domain: yDomain, ticks: yTicks } = computeYAxis(dataInScope.map(r => r.y), {
    includeZero: yPolicy.includeZero === true, domain: yHardDomain, tickCount: yPolicy.tickCount ?? 5,
  });

  const marginBottom = 30;
  const marginRight = 16;
  const marks = [];
  marks.push(...gridAndYLabels(yTicks, {
    yTickFormat: makeTickFormatter(yTicks, units),
    marginRight,
  }));
  marks.push(Plot.gridX(xTicks, { stroke: TBL.color.gridline, strokeWidth: 1 }));
  marks.push(Plot.text(xTicks, {
    x: d => d,
    text: makeTickFormatter(xTicks, units),
    frameAnchor: "bottom",
    dy: 12,
    textAnchor: "middle",
    fill: TBL.color.axis,
    fontSize: TBL.size.axis,
    fontWeight: 500,
  }));

  for (const s of seriesNames) {
    const sRows = dataInScope.filter(r => r.sector === s);
    marks.push(Plot.dot(sRows, {
      x: "x", y: "y", r: 5.5,
      fill: colors.get(s), fillOpacity: 0.85, stroke: "none",
      title: r => `${r.quarter}\n${makeTickFormatter(xTicks, units)(r.x)} / ${makeTickFormatter(yTicks, units)(r.y)}`,
    }));
  }

  const plotOpts = {
    ...tblPlotDefaults({
      marginBottom, marginRight,
      ...(height != null ? { height } : {}),
    }),
    ...(width ? { width } : {}),
    x: { label: null, axis: null, domain: xDomain },
    y: { label: null, axis: null, grid: false, domain: yDomain },
    marks,
  };

  const svg = Plot.plot(plotOpts);
  svg.dataset.marginLeft = plotOpts.marginLeft ?? 0;
  svg.dataset.marginRight = plotOpts.marginRight ?? 8;
  svg.dataset.marginTop = plotOpts.marginTop ?? 18;
  svg.dataset.marginBottom = plotOpts.marginBottom ?? 28;

  return { svg, dataInScope };
}

const SCATTER_MIN_WIDTH = 480;

function createScatterController({ canvas, canvasScroll, rows, chart }) {
  let lastWidth = -1;

  const draw = (availWidth) => {
    const target = Math.max(SCATTER_MIN_WIDTH, Math.round(availWidth));
    if (target === lastWidth) return;
    lastWidth = target;

    let built;
    try {
      built = buildScatterChart(rows, chart, { width: target, height: FIXED_CHART_HEIGHT });
    } catch (e) {
      canvasError(canvas, e);
      return;
    }
    canvas.replaceChildren(built.svg);
  };

  draw(canvasScroll.clientWidth || SCATTER_MIN_WIDTH);

  let resizeRaf = null;
  const ro = new ResizeObserver(() => {
    if (resizeRaf !== null) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      draw(canvasScroll.clientWidth);
    });
  });
  ro.observe(canvasScroll);

  return () => {
    ro.disconnect();
    if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
  };
}

// opts: {
//   title, source, rows ({sector,quarter,x,y}[], all sectors + national),
//   nationalCode, sectorOptions ([{id,label}], no "all" — required single
//   selection, defaults to the first option), colorForSector (code => hex),
//   xAxisPolicy, yAxisPolicy (fixed domains, computed once from the full row
//   set), xLabel, yLabel (axis captions),
//   subtitle (optional line under the title).
// }
export function mountScatterFigure(container, opts) {
  const {
    title, subtitle, source, rows, nationalCode,
    sectorOptions, colorForSector, xAxisPolicy, yAxisPolicy, xLabel, yLabel,
  } = opts;

  const { card, canvas, canvasScroll, legendSlot } = buildScatterCard(container, { yLabel });

  const dropdownItems = sectorOptions.map(o => ({ ...o, color: colorForSector(o.id) }));
  let selected = dropdownItems[0].id;
  let teardown = null;

  function activeChartConfig() {
    return {
      series_order: [nationalCode, selected],
      series_colors: { [nationalCode]: "black", [selected]: colorForSector(selected) },
      xAxisPolicy,
      yAxisPolicy,
      units: "%",
    };
  }

  function draw() {
    if (teardown) teardown();
    teardown = createScatterController({ canvas, canvasScroll, rows, chart: activeChartConfig() });
    legendSlot.replaceChildren(buildDotLegend([
      { label: dropdownItems.find(o => o.id === selected)?.label || selected, color: colorForSector(selected) },
      { label: "Overall", color: "black" },
    ]));
  }

  const titleH = buildInlineTitleH3(
    `${title} — {sector}`,
    dropdownItems,
    selected,
    "sector",
    (newId) => { selected = newId; titleH._select.refresh(newId); draw(); },
  );
  card.insertBefore(titleH, card.firstChild);
  if (subtitle) {
    const sub = document.createElement("p");
    sub.className = "figure-subtitle";
    sub.textContent = subtitle;
    titleH.after(sub);
  }

  draw();
  appendXAxisTitle(canvas, xLabel);
  renderSourceLine(card, { source });
}
