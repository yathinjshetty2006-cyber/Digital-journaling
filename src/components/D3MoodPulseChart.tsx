import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { JournalEntry } from "../types";
import {
  CategoryMoodDistributionRow,
  SevenDayIntensityPoint,
  buildD3MoodDashboardDataset,
} from "../d3MoodAnalytics";
import { BarChart3, Layers, Maximize2, Minimize2, TrendingUp } from "lucide-react";

interface D3MoodPulseChartProps {
  entries: JournalEntry[];
}

interface ThemePaletteSnapshot {
  primary: string;
  accent: string;
  text: string;
  textMuted: string;
  border: string;
  surface: string;
}

function readComputedThemePalette(): ThemePaletteSnapshot {
  if (typeof window === "undefined") {
    return {
      primary: "#059669",
      accent: "#10b981",
      text: "#1e293b",
      textMuted: "#64748b",
      border: "rgba(15, 23, 42, 0.12)",
      surface: "#ffffff",
    };
  }
  const rootEl =
    (document.querySelector(".app-themed-root") as HTMLElement | null) ||
    document.documentElement;
  const styles = getComputedStyle(rootEl);
  return {
    primary: styles.getPropertyValue("--theme-primary").trim() || "#059669",
    accent: styles.getPropertyValue("--theme-accent").trim() || "#10b981",
    text: styles.getPropertyValue("--theme-text").trim() || "#1e293b",
    textMuted: styles.getPropertyValue("--theme-text-muted").trim() || "#64748b",
    border: styles.getPropertyValue("--theme-border").trim() || "rgba(15, 23, 42, 0.12)",
    surface: styles.getPropertyValue("--theme-surface").trim() || "#ffffff",
  };
}

export default function D3MoodPulseChart({ entries }: D3MoodPulseChartProps) {
  const [categoryScope, setCategoryScope] = useState<"7d" | "all">("7d");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<SevenDayIntensityPoint | null>(null);
  const [hoveredCategory, setHoveredCategory] =
    useState<CategoryMoodDistributionRow | null>(null);
  const [themeTick, setThemeTick] = useState(0);
  const [trendWidth, setTrendWidth] = useState(460);
  const [categoryWidth, setCategoryWidth] = useState(460);

  const trendContainerRef = useRef<HTMLDivElement>(null);
  const trendSvgRef = useRef<SVGSVGElement>(null);
  const categoryContainerRef = useRef<HTMLDivElement>(null);
  const categorySvgRef = useRef<SVGSVGElement>(null);

  const dataset = useMemo(() => buildD3MoodDashboardDataset(entries), [entries]);

  const activeCategoryRows = useMemo(() => {
    const base =
      categoryScope === "7d"
        ? dataset.categoryDistribution7d
        : dataset.categoryDistributionAll;
    // Sort by entry volume descending, keeping stable category order for ties
    return base.slice().sort((a, b) => b.total - a.total);
  }, [categoryScope, dataset]);

  // Re-read computed CSS variables when theme mode or custom palette updates
  useEffect(() => {
    if (typeof MutationObserver === "undefined") return;
    const targets: Element[] = [document.documentElement];
    const rootEl = document.querySelector(".app-themed-root");
    if (rootEl) targets.push(rootEl);

    const observer = new MutationObserver(() => {
      setThemeTick((t) => t + 1);
    });
    for (const target of targets) {
      observer.observe(target, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme-active"],
      });
    }
    return () => observer.disconnect();
  }, []);

  // Track responsive widths of both SVG containers
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;

    const observers: ResizeObserver[] = [];
    if (trendContainerRef.current) {
      const obs = new ResizeObserver((entriesList) => {
        for (const item of entriesList) {
          if (item.contentRect.width > 120) {
            setTrendWidth(Math.floor(item.contentRect.width));
          }
        }
      });
      obs.observe(trendContainerRef.current);
      observers.push(obs);
    }

    if (categoryContainerRef.current) {
      const obs = new ResizeObserver((entriesList) => {
        for (const item of entriesList) {
          if (item.contentRect.width > 120) {
            setCategoryWidth(Math.floor(item.contentRect.width));
          }
        }
      });
      obs.observe(categoryContainerRef.current);
      observers.push(obs);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, [isFullscreen]);

  // 1. D3 Chart A: 7-Day Mood Intensity Area & Line Trend
  useEffect(() => {
    const svgEl = trendSvgRef.current;
    if (!svgEl) return;

    const palette = readComputedThemePalette();
    const data = dataset.sevenDayTrend;
    const width = Math.max(280, trendWidth);
    const height = isFullscreen ? 310 : 230;
    const margin = { top: 18, right: 18, bottom: 32, left: 34 };
    const innerWidth = Math.max(120, width - margin.left - margin.right);
    const innerHeight = Math.max(80, height - margin.top - margin.bottom);

    const svg = d3
      .select(svgEl)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("width", "100%")
      .attr("height", height);

    svg.selectAll("*").remove();

    const defs = svg.append("defs");
    const gradientId = "d3-mood-intensity-grad";
    const grad = defs
      .append("linearGradient")
      .attr("id", gradientId)
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "0%")
      .attr("y2", "100%");

    grad
      .append("stop")
      .attr("offset", "0%")
      .attr("stop-color", palette.primary)
      .attr("stop-opacity", 0.34);
    grad
      .append("stop")
      .attr("offset", "100%")
      .attr("stop-color", palette.primary)
      .attr("stop-opacity", 0.02);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scalePoint<string>()
      .domain(data.map((d) => d.dateKey))
      .range([0, innerWidth])
      .padding(0.25);

    const yScale = d3.scaleLinear().domain([1, 10]).range([innerHeight, 0]);

    // Horizontal reference grid lines
    const yTicks = [2, 4, 6, 8, 10];
    g.append("g")
      .selectAll("line")
      .data(yTicks)
      .join("line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => yScale(d))
      .attr("y2", (d) => yScale(d))
      .attr("stroke", palette.border)
      .attr("stroke-dasharray", "3,3")
      .attr("stroke-width", 1);

    // Neutral baseline (5.0)
    g.append("line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", yScale(5))
      .attr("y2", yScale(5))
      .attr("stroke", palette.textMuted)
      .attr("stroke-opacity", 0.45)
      .attr("stroke-dasharray", "4,4")
      .attr("stroke-width", 1);

    // Axes
    const labelByKey = new Map<string, string>(
      data.map((d) => [d.dateKey, d.dayShort])
    );
    const xAxis = d3
      .axisBottom<string>(xScale)
      .tickFormat((key) => labelByKey.get(key) ?? key)
      .tickSize(0);
    const yAxis = d3.axisLeft(yScale).tickValues(yTicks).tickSize(0);

    const xAxisG = g
      .append("g")
      .attr("transform", `translate(0,${innerHeight + 6})`)
      .call(xAxis);
    xAxisG.select(".domain").remove();
    xAxisG
      .selectAll("text")
      .attr("fill", palette.textMuted)
      .style("font-size", "10px")
      .style("font-family", "JetBrains Mono, ui-monospace, monospace");

    const yAxisG = g.append("g").call(yAxis);
    yAxisG.select(".domain").remove();
    yAxisG
      .selectAll("text")
      .attr("dx", "-6")
      .attr("fill", palette.textMuted)
      .style("font-size", "10px")
      .style("font-family", "JetBrains Mono, ui-monospace, monospace");

    // Area & Line Generators
    const areaGen = d3
      .area<SevenDayIntensityPoint>()
      .x((d) => xScale(d.dateKey) ?? 0)
      .y0(innerHeight)
      .y1((d) => yScale(d.intensity))
      .curve(d3.curveMonotoneX);

    const lineGen = d3
      .line<SevenDayIntensityPoint>()
      .x((d) => xScale(d.dateKey) ?? 0)
      .y((d) => yScale(d.intensity))
      .curve(d3.curveMonotoneX);

    const rollingLineGen = d3
      .line<SevenDayIntensityPoint>()
      .x((d) => xScale(d.dateKey) ?? 0)
      .y((d) => yScale(d.rollingIntensity))
      .curve(d3.curveMonotoneX);

    g.append("path")
      .datum(data)
      .attr("fill", `url(#${gradientId})`)
      .attr("d", areaGen);

    g.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", palette.accent)
      .attr("stroke-width", 1.75)
      .attr("stroke-dasharray", "5,4")
      .attr("opacity", 0.85)
      .attr("d", rollingLineGen);

    g.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", palette.primary)
      .attr("stroke-width", 2.5)
      .attr("d", lineGen);

    // Interactive Data Points
    const points = g
      .selectAll<SVGGElement, unknown>("g.d3-day-point")
      .data<SevenDayIntensityPoint>(data)
      .enter()
      .append("g")
      .attr("class", "d3-day-point")
      .attr(
        "transform",
        (d: SevenDayIntensityPoint) =>
          `translate(${xScale(d.dateKey) ?? 0},${yScale(d.intensity)})`
      )
      .style("cursor", "pointer")
      .attr("tabindex", 0)
      .attr(
        "aria-label",
        (d) => `${d.fullDate}: mood intensity ${d.intensity} out of 10 (${d.entryCount} entries)`
      );

    points
      .append("circle")
      .attr("r", 12)
      .attr("fill", "transparent");

    points
      .append("circle")
      .attr("class", "d3-visible-dot")
      .attr("r", (d) => (d.hasLog ? 4.5 : 3))
      .attr("fill", (d) => (d.hasLog ? palette.primary : palette.surface))
      .attr("stroke", (d) => (d.hasLog ? palette.surface : palette.textMuted))
      .attr("stroke-width", 2);

    points
      .on("mouseenter focus", function (_evt, d) {
        d3.select(this).select("circle.d3-visible-dot").attr("r", 6.5);
        setHoveredDay(d);
      })
      .on("mouseleave blur", function (_evt, d) {
        d3.select(this)
          .select("circle.d3-visible-dot")
          .attr("r", d.hasLog ? 4.5 : 3);
        setHoveredDay((prev) => (prev?.dateKey === d.dateKey ? null : prev));
      });
  }, [dataset.sevenDayTrend, trendWidth, isFullscreen, themeTick]);

  // 2. D3 Chart B: Stacked Horizontal Category Mood Distribution
  useEffect(() => {
    const svgEl = categorySvgRef.current;
    if (!svgEl) return;

    const palette = readComputedThemePalette();
    const rows = activeCategoryRows;
    const width = Math.max(280, categoryWidth);
    const height = isFullscreen ? 310 : 230;
    const margin = { top: 10, right: 64, bottom: 26, left: 72 };
    const innerWidth = Math.max(100, width - margin.left - margin.right);
    const innerHeight = Math.max(80, height - margin.top - margin.bottom);

    const svg = d3
      .select(svgEl)
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("width", "100%")
      .attr("height", height);

    svg.selectAll("*").remove();

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const maxTotal = Math.max(
      d3.max<CategoryMoodDistributionRow, number>(rows, (r) => r.total) ?? 1,
      1
    );

    const yScale = d3
      .scaleBand<string>()
      .domain(rows.map((r) => r.category))
      .range([0, innerHeight])
      .padding(0.32);

    const xScale = d3
      .scaleLinear()
      .domain([0, maxTotal])
      .nice()
      .range([0, innerWidth]);

    // Subtle vertical grid lines
    const xTicks = xScale.ticks(Math.min(5, maxTotal + 1));
    g.append("g")
      .selectAll("line")
      .data(xTicks)
      .join("line")
      .attr("x1", (d) => xScale(d))
      .attr("x2", (d) => xScale(d))
      .attr("y1", 0)
      .attr("y2", innerHeight)
      .attr("stroke", palette.border)
      .attr("stroke-dasharray", "2,3")
      .attr("stroke-width", 1);

    // Track backgrounds for all 6 categories
    g.selectAll<SVGRectElement, unknown>("rect.d3-cat-track")
      .data<CategoryMoodDistributionRow>(rows)
      .enter()
      .append("rect")
      .attr("class", "d3-cat-track")
      .attr("x", 0)
      .attr("y", (r: CategoryMoodDistributionRow) => yScale(r.category) ?? 0)
      .attr("width", innerWidth)
      .attr("height", yScale.bandwidth())
      .attr("rx", 6)
      .attr("fill", palette.border)
      .attr("opacity", 0.35);

    // D3 Stacked Sentiment Series per Category
    const sentimentKeys = ["positive", "neutral", "negative"] as const;
    const colorByKey: Record<(typeof sentimentKeys)[number], string> = {
      positive: "#10b981",
      neutral: "#f59e0b",
      negative: "#f43f5e",
    };

    const stackGen = d3
      .stack<CategoryMoodDistributionRow>()
      .keys(sentimentKeys);
    const stackedSeries = stackGen(rows);

    stackedSeries.forEach((layer) => {
      const layerKey = layer.key as (typeof sentimentKeys)[number];
      g.append("g")
        .attr("fill", colorByKey[layerKey])
        .selectAll("rect")
        .data(layer)
        .join("rect")
        .attr("x", (d) => xScale(d[0]))
        .attr("y", (d) => yScale(d.data.category) ?? 0)
        .attr("width", (d) => Math.max(0, xScale(d[1]) - xScale(d[0])))
        .attr("height", yScale.bandwidth())
        .attr("rx", 3)
        .attr("opacity", 0.9);
    });

    // Right-hand tabular count + average intensity annotations
    g.selectAll<SVGTextElement, unknown>("text.d3-cat-meta")
      .data<CategoryMoodDistributionRow>(rows)
      .enter()
      .append("text")
      .attr("class", "d3-cat-meta")
      .attr("x", innerWidth + 8)
      .attr(
        "y",
        (r: CategoryMoodDistributionRow) =>
          (yScale(r.category) ?? 0) + yScale.bandwidth() / 2 + 3.5
      )
      .attr("fill", palette.textMuted)
      .style("font-size", "10px")
      .style("font-family", "JetBrains Mono, ui-monospace, monospace")
      .text((r: CategoryMoodDistributionRow) =>
        r.total > 0 ? `${r.total} · ${r.avgIntensity}` : "0"
      );

    // Interactive invisible hit rows per category for instant hover & keyboard inspection
    g.selectAll<SVGRectElement, unknown>("rect.d3-cat-hit")
      .data<CategoryMoodDistributionRow>(rows)
      .enter()
      .append("rect")
      .attr("class", "d3-cat-hit")
      .attr("x", -margin.left)
      .attr("y", (r: CategoryMoodDistributionRow) => (yScale(r.category) ?? 0) - 3)
      .attr("width", width - margin.right + margin.left)
      .attr("height", yScale.bandwidth() + 6)
      .attr("fill", "transparent")
      .style("cursor", "pointer")
      .attr("tabindex", 0)
      .attr(
        "aria-label",
        (r) =>
          `${r.category}: ${r.total} entries (${r.positive} positive, ${r.neutral} neutral, ${r.negative} negative)`
      )
      .on("mouseenter focus", (_evt, r) => setHoveredCategory(r))
      .on("mouseleave blur", (_evt, r) =>
        setHoveredCategory((prev) => (prev?.category === r.category ? null : prev))
      );

    // Axes
    const yAxisG = g.append("g").call(d3.axisLeft(yScale).tickSize(0));
    yAxisG.select(".domain").remove();
    yAxisG
      .selectAll("text")
      .attr("dx", "-6")
      .attr("fill", palette.text)
      .style("font-size", "11px")
      .style("font-weight", "500");

    const xAxisG = g
      .append("g")
      .attr("transform", `translate(0,${innerHeight + 4})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickValues(xTicks.filter((v) => Number.isInteger(v)))
          .tickFormat((d) => `${d}`)
          .tickSize(0)
      );
    xAxisG.select(".domain").remove();
    xAxisG
      .selectAll("text")
      .attr("fill", palette.textMuted)
      .style("font-size", "10px")
      .style("font-family", "JetBrains Mono, ui-monospace, monospace");
  }, [activeCategoryRows, categoryWidth, isFullscreen, themeTick]);

  return (
    <div
      data-testid="d3-mood-pulse-card"
      className={`bg-white dark:bg-[#0E1017] rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs text-left transition-all ${
        isFullscreen
          ? "fixed inset-4 z-50 p-6 sm:p-8 overflow-y-auto shadow-2xl"
          : "p-5 sm:p-6"
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-neutral-850">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">
                D3 Mood Intensity &amp; Category Pulse
              </h3>
              <span className="text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                {dataset.isDemo ? "Preview · 7d Window" : "Live Entries · 7d Window"}
              </span>
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
              7-day emotional intensity trajectory paired with sentiment distribution across all 6 journal categories.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Scope Switcher for Category Mood Distribution */}
          <div
            role="group"
            aria-label="Category mood distribution range"
            className="flex items-center gap-0.5 bg-gray-50 dark:bg-neutral-900 p-0.5 rounded-lg border border-gray-100 dark:border-neutral-800 text-[10px]"
          >
            <button
              type="button"
              onClick={() => setCategoryScope("7d")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                categoryScope === "7d"
                  ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              7-Day Categories
            </button>
            <button
              type="button"
              onClick={() => setCategoryScope("all")}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                categoryScope === "all"
                  ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              All-Time Categories
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? "Exit fullscreen D3 visualization" : "Expand D3 visualization"}
            title={isFullscreen ? "Minimize" : "Expand"}
            className="p-2 rounded-lg border border-gray-200 dark:border-neutral-800 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inline KPI Strip */}
      <div className="grid grid-cols-3 gap-4 py-3.5 border-b border-gray-100/80 dark:border-neutral-850/80">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
            7-Day Avg Intensity
          </span>
          <div className="flex items-baseline gap-1 font-mono tabular-nums mt-0.5">
            <span className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
              {dataset.avgSevenDayIntensity}
            </span>
            <span className="text-[11px] text-neutral-400">/10</span>
          </div>
        </div>

        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
            Peak Intensity Day
          </span>
          <span className="text-sm font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100 mt-1 block truncate">
            {dataset.peakDayLabel}
          </span>
        </div>

        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
            Top Active Module
          </span>
          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-1 block truncate">
            {dataset.dominantCategory}
          </span>
        </div>
      </div>

      {/* Two-Column D3 Canvas Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
        {/* Left Panel: D3 7-Day Mood Intensity Trend */}
        <div className="lg:col-span-6 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-100">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>7-Day Mood Intensity Trend (1–10)</span>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-neutral-500 dark:text-neutral-400 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span
                  className="w-2.5 h-0.5 rounded-full block"
                  style={{ backgroundColor: "var(--theme-primary)" }}
                />
                <span>Intensity</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="w-2.5 h-0.5 border-t border-dashed block"
                  style={{ borderColor: "var(--theme-accent)" }}
                />
                <span>3d Trend</span>
              </span>
            </div>
          </div>

          <div ref={trendContainerRef} className="relative w-full">
            <svg
              ref={trendSvgRef}
              data-testid="d3-7day-intensity-svg"
              role="img"
              aria-label="D3 7-day mood intensity line and area chart"
              className="w-full overflow-visible select-none"
            />
          </div>

          {/* Interactive Detail Bar for Hovered Day */}
          <div
            aria-live="polite"
            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-gray-50/90 dark:bg-neutral-900/60 border border-gray-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          >
            {hoveredDay ? (
              <>
                <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                  {hoveredDay.fullDate}
                </span>
                <div className="flex items-center gap-2.5 font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                  <span>
                    Intensity: <strong>{hoveredDay.intensity}/10</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {hoveredDay.entryCount}{" "}
                    {hoveredDay.entryCount === 1 ? "entry" : "entries"}
                  </span>
                  {hoveredDay.topTag && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {hoveredDay.topTag}
                      </span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <span className="text-neutral-400 dark:text-neutral-500">
                Hover or focus a day node to inspect daily intensity, volume, and top mood tag.
              </span>
            )}
          </div>
        </div>

        {/* Right Panel: D3 Stacked Mood Distribution Across Categories */}
        <div className="lg:col-span-6 space-y-2.5 min-w-0 lg:border-l lg:border-gray-100 lg:dark:border-neutral-850 lg:pl-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-100">
              <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Mood Distribution by Category</span>
            </div>
            <div
              data-preserve-sentiment="true"
              className="flex items-center gap-2.5 text-[10px] text-neutral-500 dark:text-neutral-400 shrink-0"
            >
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-emerald-500 block" />
                <span>Pos</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-amber-500 block" />
                <span>Neu</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-rose-500 block" />
                <span>Neg</span>
              </span>
            </div>
          </div>

          <div ref={categoryContainerRef} className="relative w-full">
            <svg
              ref={categorySvgRef}
              data-testid="d3-category-mood-svg"
              role="img"
              aria-label="D3 stacked bar chart of mood distribution across journal categories"
              className="w-full overflow-visible select-none"
            />
          </div>

          {/* Interactive Detail Bar for Hovered Category */}
          <div
            aria-live="polite"
            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-gray-50/90 dark:bg-neutral-900/60 border border-gray-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]"
          >
            {hoveredCategory ? (
              <>
                <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                  {hoveredCategory.category}
                </span>
                <div className="flex items-center gap-2 font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                  <span>
                    +{hoveredCategory.positive} / ={hoveredCategory.neutral} / -
                    {hoveredCategory.negative}
                  </span>
                  {hoveredCategory.total > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Avg {hoveredCategory.avgIntensity}/10</span>
                    </>
                  )}
                  {hoveredCategory.topTags.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 truncate max-w-[140px]">
                        {hoveredCategory.topTags.join(" ")}
                      </span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <span className="text-neutral-400 dark:text-neutral-500">
                Hover or focus a category row to inspect sentiment counts, avg intensity, and top tags.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
