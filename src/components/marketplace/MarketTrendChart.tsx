import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import {
  fetchMarketHistory,
  type MarketHistoryResponse,
  type MarketTrendPoint,
} from "@/services/marketService";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { useAppTheme } from "@/contexts/ThemeContext";

interface MarketTrendChartProps {
  selectedState: string;
  selectedCommodity: string;
  priceUnit: "kg" | "quintal";
}

const TREND_STATES = [
  "Karnataka",
  "Maharashtra",
  "Uttar Pradesh",
  "Punjab",
  "Madhya Pradesh",
];

const TREND_COMMODITIES = [
  "Tomato",
  "Onion",
  "Potato",
  "Wheat",
  "Rice",
  "Maize",
  "Cotton",
  "Soyabean",
  "Mustard",
  "Banana",
  "Green Chilli",
];

const TIMEFRAMES = [
  { label: "30D", days: 30 },
  { label: "60D", days: 60 },
  { label: "90D", days: 90 },
  { label: "All", days: 365 },
];

interface TooltipState {
  point: MarketTrendPoint;
  x: number;
  y: number;
}

export const MarketTrendChart = ({
  selectedState,
  selectedCommodity,
  priceUnit,
}: MarketTrendChartProps) => {
  const { theme } = useAppTheme();
  const isDark = theme === "dark";
  const [trendState, setTrendState] = useState<string>(
    TREND_STATES.includes(selectedState) ? selectedState : "Karnataka"
  );
  const [trendCommodity, setTrendCommodity] = useState<string>(
    selectedCommodity && selectedCommodity !== "All" ? selectedCommodity : "Tomato"
  );
  const [days, setDays] = useState<number>(90);
  const [history, setHistory] = useState<MarketHistoryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(720);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Sync with parent filter bar when user picks a specific supported state/commodity
  useEffect(() => {
    if (TREND_STATES.includes(selectedState)) {
      setTrendState(selectedState);
    }
  }, [selectedState]);

  useEffect(() => {
    if (selectedCommodity && selectedCommodity !== "All") {
      setTrendCommodity(selectedCommodity);
    }
  }, [selectedCommodity]);

  // Responsive width observer for crisp D3 SVG resizing
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (width && width > 120) {
        setContainerWidth(Math.floor(width));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Fetch historical daily series from backend
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchMarketHistory({
          state: trendState,
          commodity: trendCommodity,
          days,
        });
        if (active) {
          setHistory(res);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load historical trend.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [trendState, trendCommodity, days]);

  const parsedSeries = useMemo(() => {
    if (!history?.points.length) return [];
    const parseDate = d3.timeParse("%Y-%m-%d");
    return history.points
      .map((pt) => {
        const parsed = parseDate(pt.date);
        if (!parsed) return null;
        return {
          ...pt,
          parsedDate: parsed,
          modalVal: priceUnit === "kg" ? pt.avgModalPerKg : pt.avgModal,
          minVal: priceUnit === "kg" ? pt.avgMinPerKg : pt.avgMin,
          maxVal: priceUnit === "kg" ? pt.avgMaxPerKg : pt.avgMax,
        };
      })
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  }, [history, priceUnit]);

  const periodAvgVal = useMemo(() => {
    if (!history?.summary) return 0;
    return priceUnit === "kg"
      ? history.summary.periodAvgPerKg
      : history.summary.periodAvg;
  }, [history, priceUnit]);

  // Render interactive D3 chart
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || parsedSeries.length === 0) return;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const height = 310;
    const margin = { top: 22, right: 24, bottom: 38, left: 62 };
    const width = Math.max(containerWidth, 300);
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr("viewBox", `0 0 ${width} ${height}`).attr("width", width).attr("height", height);

    const palette = isDark
      ? {
          line: "#42B877",
          areaTop: "#42B877",
          band: "rgba(66, 184, 119, 0.14)",
          grid: "#25352D",
          axisLine: "#2C3E35",
          axisText: "#9CB2A5",
          avgStroke: "#E6AC35",
          avgText: "#F2C45E",
          peakFill: "#E6AC35",
          peakText: "#F2C45E",
          dotStroke: "#17231D",
          focusRing: "rgba(66, 184, 119, 0.22)",
        }
      : {
          line: "#15663C",
          areaTop: "#15663C",
          band: "rgba(21, 102, 60, 0.08)",
          grid: "#E2EAE4",
          axisLine: "#D7E2DA",
          axisText: "#4A5D52",
          avgStroke: "#D97706",
          avgText: "#B45309",
          peakFill: "#D97706",
          peakText: "#92400E",
          dotStroke: "#FFFFFF",
          focusRing: "rgba(21, 102, 60, 0.16)",
        };

    const defs = svg.append("defs");

    // Soft botanical green gradient under the modal price line
    const areaGrad = defs
      .append("linearGradient")
      .attr("id", "market-trend-area-gradient")
      .attr("x1", "0%")
      .attr("y1", "0%")
      .attr("x2", "0%")
      .attr("y2", "100%");
    areaGrad.append("stop").attr("offset", "0%").attr("stop-color", palette.areaTop).attr("stop-opacity", isDark ? 0.28 : 0.22);
    areaGrad.append("stop").attr("offset", "100%").attr("stop-color", palette.areaTop).attr("stop-opacity", 0.01);

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const xExtent = d3.extent(parsedSeries, (d) => d.parsedDate) as [Date, Date];
    const xScale = d3.scaleTime().domain(xExtent).range([0, innerWidth]);

    const yMinRaw = d3.min(parsedSeries, (d) => d.minVal) ?? 0;
    const yMaxRaw = d3.max(parsedSeries, (d) => d.maxVal) ?? 100;
    const yPadding = Math.max((yMaxRaw - yMinRaw) * 0.14, priceUnit === "kg" ? 2 : 150);

    const yScale = d3
      .scaleLinear()
      .domain([Math.max(0, yMinRaw - yPadding), yMaxRaw + yPadding])
      .nice()
      .range([innerHeight, 0]);

    // Horizontal gridlines
    const yTicks = yScale.ticks(5);
    g.append("g")
      .selectAll("line")
      .data(yTicks)
      .join("line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => yScale(d))
      .attr("y2", (d) => yScale(d))
      .attr("stroke", palette.grid)
      .attr("stroke-dasharray", "3 3");

    // Min-to-Max daily range band
    const rangeBand = d3
      .area<(typeof parsedSeries)[number]>()
      .x((d) => xScale(d.parsedDate))
      .y0((d) => yScale(d.minVal))
      .y1((d) => yScale(d.maxVal))
      .curve(d3.curveMonotoneX);

    g.append("path")
      .datum(parsedSeries)
      .attr("fill", palette.band)
      .attr("d", rangeBand);

    // Gradient area beneath modal line
    const modalArea = d3
      .area<(typeof parsedSeries)[number]>()
      .x((d) => xScale(d.parsedDate))
      .y0(innerHeight)
      .y1((d) => yScale(d.modalVal))
      .curve(d3.curveMonotoneX);

    g.append("path")
      .datum(parsedSeries)
      .attr("fill", "url(#market-trend-area-gradient)")
      .attr("d", modalArea);

    // Period Average reference line
    if (periodAvgVal > 0) {
      const avgY = yScale(periodAvgVal);
      g.append("line")
        .attr("x1", 0)
        .attr("x2", innerWidth)
        .attr("y1", avgY)
        .attr("y2", avgY)
        .attr("stroke", palette.avgStroke)
        .attr("stroke-width", 1.25)
        .attr("stroke-dasharray", "5 4");

      g.append("text")
        .attr("x", innerWidth - 4)
        .attr("y", Math.max(12, avgY - 6))
        .attr("text-anchor", "end")
        .attr("fill", palette.avgText)
        .attr("font-size", "11px")
        .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
        .attr("font-weight", "600")
        .text(`Period Avg ₹${periodAvgVal.toLocaleString("en-IN")}`);
    }

    // Main Modal Price Line
    const modalLine = d3
      .line<(typeof parsedSeries)[number]>()
      .x((d) => xScale(d.parsedDate))
      .y((d) => yScale(d.modalVal))
      .curve(d3.curveMonotoneX);

    const path = g
      .append("path")
      .datum(parsedSeries)
      .attr("fill", "none")
      .attr("stroke", palette.line)
      .attr("stroke-width", 2.5)
      .attr("stroke-linecap", "round")
      .attr("d", modalLine);

    // Subtle path draw-in transition
    const totalLen = path.node()?.getTotalLength() ?? 0;
    if (totalLen > 0) {
      path
        .attr("stroke-dasharray", `${totalLen} ${totalLen}`)
        .attr("stroke-dashoffset", totalLen)
        .transition()
        .duration(650)
        .ease(d3.easeCubicOut)
        .attr("stroke-dashoffset", 0)
        .on("end", () => {
          path.attr("stroke-dasharray", null);
        });
    }

    // Peak price highlight dot
    const peakPoint = parsedSeries.reduce((best, curr) =>
      curr.modalVal > best.modalVal ? curr : best
    );
    const peakX = xScale(peakPoint.parsedDate);
    const peakY = yScale(peakPoint.modalVal);

    g.append("circle")
      .attr("cx", peakX)
      .attr("cy", peakY)
      .attr("r", 5)
      .attr("fill", palette.peakFill)
      .attr("stroke", palette.dotStroke)
      .attr("stroke-width", 2);

    g.append("text")
      .attr("x", peakX > innerWidth * 0.78 ? peakX - 10 : peakX + 8)
      .attr("y", Math.max(12, peakY - 8))
      .attr("text-anchor", peakX > innerWidth * 0.78 ? "end" : "start")
      .attr("fill", palette.peakText)
      .attr("font-size", "11px")
      .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
      .attr("font-weight", "600")
      .text(`Peak ₹${peakPoint.modalVal.toLocaleString("en-IN")}`);

    // X Axis
    const tickCount = Math.max(3, Math.min(7, Math.floor(innerWidth / 105)));
    const xAxis = d3
      .axisBottom<Date>(xScale)
      .ticks(tickCount)
      .tickFormat(d3.timeFormat("%d %b"));

    g.append("g")
      .attr("transform", `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((axis) => axis.select(".domain").attr("stroke", palette.axisLine))
      .call((axis) => axis.selectAll(".tick line").attr("stroke", palette.axisLine))
      .call((axis) =>
        axis
          .selectAll(".tick text")
          .attr("fill", palette.axisText)
          .attr("font-size", "11px")
          .attr("dy", "1em")
      );

    // Y Axis
    const yAxis = d3
      .axisLeft<number>(yScale)
      .ticks(5)
      .tickFormat((d) => `₹${d3.format(",")(d)}`);

    g.append("g")
      .call(yAxis)
      .call((axis) => axis.select(".domain").remove())
      .call((axis) => axis.selectAll(".tick line").remove())
      .call((axis) =>
        axis
          .selectAll(".tick text")
          .attr("fill", palette.axisText)
          .attr("font-size", "11px")
          .attr("font-family", "ui-monospace, SFMono-Regular, Menlo, monospace")
      );

    // Interactive Crosshair Elements
    const focusGroup = g.append("g").style("display", "none");

    const focusLine = focusGroup
      .append("line")
      .attr("y1", 0)
      .attr("y2", innerHeight)
      .attr("stroke", palette.line)
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "3 3")
      .attr("opacity", 0.65);

    const focusRing = focusGroup
      .append("circle")
      .attr("r", 7)
      .attr("fill", palette.focusRing);

    const focusDot = focusGroup
      .append("circle")
      .attr("r", 4.5)
      .attr("fill", palette.line)
      .attr("stroke", palette.dotStroke)
      .attr("stroke-width", 2);

    const bisectDate = d3.bisector<(typeof parsedSeries)[number], Date>((d) => d.parsedDate).left;

    const handlePointer = (event: MouseEvent | TouchEvent) => {
      const [mx] = d3.pointer(event);
      const clampedX = Math.max(0, Math.min(innerWidth, mx));
      const xDate = xScale.invert(clampedX);
      const idx = bisectDate(parsedSeries, xDate, 1);
      const d0 = parsedSeries[idx - 1];
      const d1 = parsedSeries[idx];
      let chosen = d0;
      if (d0 && d1) {
        chosen =
          xDate.getTime() - d0.parsedDate.getTime() > d1.parsedDate.getTime() - xDate.getTime()
            ? d1
            : d0;
      } else if (!d0 && d1) {
        chosen = d1;
      }
      if (!chosen) return;

      const cx = xScale(chosen.parsedDate);
      const cy = yScale(chosen.modalVal);

      focusGroup.style("display", null);
      focusLine.attr("x1", cx).attr("x2", cx);
      focusRing.attr("cx", cx).attr("cy", cy);
      focusDot.attr("cx", cx).attr("cy", cy);

      setTooltip({
        point: chosen,
        x: margin.left + cx,
        y: margin.top + cy,
      });
    };

    g.append("rect")
      .attr("width", innerWidth)
      .attr("height", innerHeight)
      .attr("fill", "transparent")
      .style("cursor", "crosshair")
      .on("mouseenter mousemove", handlePointer)
      .on("mouseleave", () => {
        focusGroup.style("display", "none");
        setTooltip(null);
      });
  }, [parsedSeries, containerWidth, periodAvgVal, priceUnit, isDark]);

  const unitLabel = priceUnit === "kg" ? "/ kg" : "/ quintal";
  const summary = history?.summary;

  const formatSummaryVal = (quintalVal: number, kgVal: number) =>
    priceUnit === "kg" ? kgVal : quintalVal;

  const formatDatePretty = (iso: string) => {
    const parsed = d3.timeParse("%Y-%m-%d")(iso);
    return parsed ? d3.timeFormat("%d %b %Y")(parsed) : iso;
  };

  const signalStyles =
    summary?.signal === "sell"
      ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200"
      : summary?.signal === "hold"
        ? "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-200"
        : "bg-muted/50 border-border text-foreground";

  return (
    <section className="bg-card border border-border rounded-xl p-5 sm:p-6 space-y-5">
      {/* Header & Trend Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-foreground">Market Trend</h2>
            <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
              Historical APMC
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Daily modal price fluctuations and min–max spread to pinpoint optimal selling windows
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={trendState} onValueChange={setTrendState}>
            <SelectTrigger className="h-9 w-[150px] text-xs">
              <SelectValue placeholder="State" />
            </SelectTrigger>
            <SelectContent>
              {TREND_STATES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={trendCommodity} onValueChange={setTrendCommodity}>
            <SelectTrigger className="h-9 w-[140px] text-xs">
              <SelectValue placeholder="Crop" />
            </SelectTrigger>
            <SelectContent>
              {TREND_COMMODITIES.map((crop) => (
                <SelectItem key={crop} value={crop}>
                  {crop}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.days}
                type="button"
                onClick={() => setDays(tf.days)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  days === tf.days
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Optimal Selling Window Signal & Key Period Stats */}
      {summary && !loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
          <div
            className={`md:col-span-5 rounded-lg border p-3.5 flex items-start gap-3 ${signalStyles}`}
          >
            <Sparkles className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold">{summary.signalLabel}</p>
              <p className="text-xs opacity-85 leading-snug">{summary.signalReason}</p>
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-border bg-muted/25 px-3.5 py-2.5">
              <p className="text-[11px] text-muted-foreground">Latest Rate</p>
              <p className="font-mono text-base font-bold text-foreground tabular-data mt-0.5">
                ₹{formatSummaryVal(summary.latestPrice, summary.latestPricePerKg).toLocaleString("en-IN")}
              </p>
              <p
                className={`text-[11px] font-medium inline-flex items-center gap-0.5 mt-0.5 ${
                  summary.periodChangePercent > 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : summary.periodChangePercent < 0
                      ? "text-red-700 dark:text-red-400"
                      : "text-muted-foreground"
                }`}
              >
                {summary.periodChangePercent > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : summary.periodChangePercent < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {summary.periodChangePercent > 0 ? "+" : ""}
                {summary.periodChangePercent}% period
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/25 px-3.5 py-2.5">
              <p className="text-[11px] text-muted-foreground">Period Peak</p>
              <p className="font-mono text-base font-bold text-amber-700 dark:text-amber-400 tabular-data mt-0.5">
                ₹{formatSummaryVal(summary.peakPrice, summary.peakPricePerKg).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                {formatDatePretty(summary.peakDate)}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/25 px-3.5 py-2.5">
              <p className="text-[11px] text-muted-foreground">Period Low</p>
              <p className="font-mono text-base font-bold text-foreground tabular-data mt-0.5">
                ₹{formatSummaryVal(summary.lowPrice, summary.lowPricePerKg).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                {formatDatePretty(summary.lowDate)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* D3 Interactive SVG Canvas */}
      <div ref={wrapperRef} className="relative w-full min-h-[310px]">
        {loading ? (
          <div className="h-[310px] rounded-xl bg-muted/60 animate-pulse flex items-center justify-center text-xs text-muted-foreground gap-2">
            <RefreshCw className="h-4 w-4 animate-spin text-primary" />
            Loading historical trend for {trendCommodity} in {trendState}...
          </div>
        ) : error ? (
          <div className="h-[260px] rounded-xl border border-border bg-muted/20 flex flex-col items-center justify-center text-center p-6 space-y-2">
            <p className="text-sm font-medium text-foreground">Could not load price trend</p>
            <p className="text-xs text-muted-foreground max-w-md">{error}</p>
          </div>
        ) : parsedSeries.length === 0 ? (
          <div className="h-[260px] rounded-xl border border-border bg-muted/20 flex flex-col items-center justify-center text-center p-6 space-y-1.5">
            <Calendar className="h-5 w-5 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              No historical trend records for {trendCommodity} in {trendState}
            </p>
            <p className="text-xs text-muted-foreground">
              Try another major crop such as Tomato, Onion, Potato, Wheat, or Cotton.
            </p>
          </div>
        ) : (
          <>
            <svg
              ref={svgRef}
              className="w-full h-[310px] overflow-visible select-none"
              role="img"
              aria-label={`Historical market trend line chart for ${trendCommodity} in ${trendState}`}
            />

            {/* Crisp Floating D3 Crosshair Tooltip */}
            {tooltip && (
              <div
                className="pointer-events-none absolute z-20 rounded-lg border border-border bg-card/95 backdrop-blur-sm shadow-lg px-3.5 py-2.5 text-xs min-w-[185px]"
                style={{
                  left:
                    tooltip.x > containerWidth - 215
                      ? Math.max(8, tooltip.x - 205)
                      : tooltip.x + 14,
                  top: Math.max(8, Math.min(tooltip.y - 24, 185)),
                }}
              >
                <p className="font-semibold text-foreground mb-1">
                  {formatDatePretty(tooltip.point.date)}
                </p>
                <div className="space-y-1 font-mono tabular-data">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground font-sans">Modal:</span>
                    <span className="font-bold text-primary">
                      ₹
                      {formatSummaryVal(
                        tooltip.point.avgModal,
                        tooltip.point.avgModalPerKg
                      ).toLocaleString("en-IN")}{" "}
                      {unitLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground font-sans">Range:</span>
                    <span className="text-foreground">
                      ₹
                      {formatSummaryVal(
                        tooltip.point.avgMin,
                        tooltip.point.avgMinPerKg
                      ).toLocaleString("en-IN")}{" "}
                      – ₹
                      {formatSummaryVal(
                        tooltip.point.avgMax,
                        tooltip.point.avgMaxPerKg
                      ).toLocaleString("en-IN")}
                    </span>
                  </div>
                  {tooltip.point.dataPoints > 0 && (
                    <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/70">
                      <span className="text-muted-foreground font-sans">Mandis:</span>
                      <span className="text-muted-foreground">
                        {tooltip.point.dataPoints} reporting
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[11px] text-muted-foreground">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-primary rounded-full" />
                  Avg Modal Price ({unitLabel})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-4 rounded-sm bg-primary/20 border border-primary/35" />
                  Daily Min–Max Band
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-4 border-t border-dashed border-amber-500" />
                  Period Average
                </span>
              </div>
              <span className="font-mono tabular-data">
                {parsedSeries.length} trading days · {trendCommodity} ({trendState})
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
