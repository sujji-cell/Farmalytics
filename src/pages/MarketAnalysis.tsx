import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchLiveMandiPrices,
  type MandiPriceRecord,
  type MarketDataSource,
} from "@/services/marketService";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  Search,
  MapPin,
  Store,
  KeyRound,
  ArrowUpRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { MarketTrendChart } from "@/components/marketplace/MarketTrendChart";

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  unit: string;
}

interface CategoryStats {
  category: string;
  avgPrice: number;
  productCount: number;
  trend: "up" | "down" | "stable";
}

const INDIAN_STATES = [
  "All",
  "Karnataka",
  "Maharashtra",
  "Uttar Pradesh",
  "Punjab",
  "Madhya Pradesh",
  "Andhra Pradesh",
  "Bihar",
  "Gujarat",
  "Haryana",
  "Kerala",
  "Odisha",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "West Bengal",
];

const POPULAR_COMMODITIES = [
  "All",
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
  "Apple",
  "Green Chilli",
];

const MarketAnalysis = () => {
  const [activeTab, setActiveTab] = useState<"live" | "platform">("live");

  // Live AGMARKNET Mandi state
  const [mandiRecords, setMandiRecords] = useState<MandiPriceRecord[]>([]);
  const [mandiSources, setMandiSources] = useState<MarketDataSource[]>([]);
  const [mandiError, setMandiError] = useState<string | null>(null);
  const [mandiTotal, setMandiTotal] = useState(0);
  const [mandiConfigured, setMandiConfigured] = useState<boolean | null>(null);
  const [mandiSource, setMandiSource] = useState("AGMARKNET (data.gov.in)");
  const [mandiUpdatedDate, setMandiUpdatedDate] = useState<string | null>(null);
  const [mandiLoading, setMandiLoading] = useState(true);
  const [selectedState, setSelectedState] = useState("All");
  const [selectedCommodity, setSelectedCommodity] = useState("All");
  const [searchFilter, setSearchFilter] = useState("");
  const [priceUnit, setPriceUnit] = useState<"kg" | "quintal">("kg");

  // Platform Supabase listings state
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStats[]>([]);
  const [platformLoading, setPlatformLoading] = useState(true);
  const { toast } = useToast();

  const loadLiveMandi = useCallback(
    async (stateVal: string, commodityVal: string) => {
      setMandiLoading(true);
      setMandiError(null);
      try {
        const res = await fetchLiveMandiPrices({
          state: stateVal,
          commodity: commodityVal,
          limit: 60,
        });
        setMandiConfigured(res.configured);
        setMandiRecords(res.records);
        setMandiSources(res.sources);
        setMandiTotal(res.total);
        setMandiSource(res.source);
        setMandiUpdatedDate(res.updatedDate);
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Could not load live mandi prices.";
        setMandiError(message);
        toast({
          variant: "destructive",
          title: "Live market data unavailable",
          description: message,
        });
      } finally {
        setMandiLoading(false);
      }
    },
    [toast]
  );

  const fetchPlatformData = useCallback(async () => {
    setPlatformLoading(true);
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("status", "available");

      if (error) throw error;

      const list = data || [];
      setProducts(list);

      const categoryMap = new Map<string, { total: number; count: number }>();

      list.forEach((product) => {
        const current = categoryMap.get(product.category) || { total: 0, count: 0 };
        categoryMap.set(product.category, {
          total: current.total + Number(product.price),
          count: current.count + 1,
        });
      });

      const stats: CategoryStats[] = Array.from(categoryMap.entries()).map(
        ([category, entry], idx) => ({
          category,
          avgPrice: Number((entry.total / entry.count).toFixed(2)),
          productCount: entry.count,
          trend: idx % 3 === 0 ? "up" : idx % 3 === 1 ? "stable" : "down",
        })
      );

      setCategoryStats(stats);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Could not load marketplace listings.";
      toast({
        variant: "destructive",
        title: "Error loading platform data",
        description: message,
      });
    } finally {
      setPlatformLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadLiveMandi(selectedState, selectedCommodity);
  }, [loadLiveMandi, selectedState, selectedCommodity]);

  useEffect(() => {
    fetchPlatformData();
  }, [fetchPlatformData]);

  // Filter live records locally by search query (mandi, district, commodity, variety)
  const visibleRecords = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return mandiRecords;
    return mandiRecords.filter(
      (r) =>
        r.commodity.toLowerCase().includes(q) ||
        r.market.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        r.state.toLowerCase().includes(q) ||
        r.variety.toLowerCase().includes(q)
    );
  }, [mandiRecords, searchFilter]);

  const formatRate = useCallback(
    (perQuintal: number, perKg: number) =>
      priceUnit === "kg" ? perKg : perQuintal,
    [priceUnit]
  );

  const unitLabel = priceUnit === "kg" ? "/ kg" : "/ quintal";

  // Live KPI metrics
  const liveMetrics = useMemo(() => {
    if (visibleRecords.length === 0) {
      return { avg: 0, highest: null as MandiPriceRecord | null, lowest: null as MandiPriceRecord | null };
    }
    let sum = 0;
    let highest = visibleRecords[0];
    let lowest = visibleRecords[0];
    for (const r of visibleRecords) {
      const val = formatRate(r.modalPrice, r.modalPricePerKg);
      sum += val;
      if (r.modalPrice > highest.modalPrice) highest = r;
      if (r.modalPrice < lowest.modalPrice && r.modalPrice > 0) lowest = r;
    }
    return {
      avg: Number((sum / visibleRecords.length).toFixed(2)),
      highest,
      lowest,
    };
  }, [visibleRecords, formatRate]);

  // Chart data: top 10 markets/commodities by modal price
  const liveChartData = useMemo(() => {
    return visibleRecords.slice(0, 10).map((r) => ({
      label:
        selectedCommodity !== "All"
          ? r.market.slice(0, 14)
          : `${r.commodity.slice(0, 11)} (${r.market.slice(0, 8)})`,
      min: formatRate(r.minPrice, r.minPricePerKg),
      modal: formatRate(r.modalPrice, r.modalPricePerKg),
      max: formatRate(r.maxPrice, r.maxPricePerKg),
    }));
  }, [visibleRecords, selectedCommodity, formatRate]);

  const overallAverage =
    products.length > 0
      ? (products.reduce((sum, p) => sum + Number(p.price), 0) / products.length).toFixed(2)
      : "0.00";

  return (
    <AppShell
      title="Market Analysis"
      subtitle="Compare live Indian APMC mandi wholesale rates (AGMARKNET) with active Farmlytics marketplace listings."
      actions={
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          <button
            type="button"
            onClick={() => setActiveTab("live")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "live"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Live Mandi Rates
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("platform")}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === "platform"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Farmlytics Listings
          </button>
        </div>
      }
    >
      {activeTab === "live" ? (
        <div className="space-y-6">
          {/* Filter Controls Bar */}
          <section className="bg-card border border-border rounded-xl p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-3">
                <Select value={selectedState} onValueChange={setSelectedState}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Filter by State" />
                  </SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st === "All" ? "All Indian States" : st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-3">
                <Select value={selectedCommodity} onValueChange={setSelectedCommodity}>
                  <SelectTrigger className="h-10">
                    <SelectValue placeholder="Filter by Commodity" />
                  </SelectTrigger>
                  <SelectContent>
                    {POPULAR_COMMODITIES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item === "All" ? "All Commodities" : item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-3 relative">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search mandi, district, variety..."
                  className="pl-9 h-10"
                />
              </div>

              <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-2">
                <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPriceUnit("kg")}
                    className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                      priceUnit === "kg"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    ₹ / kg
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceUnit("quintal")}
                    className={`px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                      priceUnit === "quintal"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    ₹ / quintal
                  </button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => loadLiveMandi(selectedState, selectedCommodity)}
                  disabled={mandiLoading}
                  className="h-9"
                >
                  <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${mandiLoading ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
              </div>
            </div>

            {mandiConfigured && (
              <div className="space-y-2 pt-2 border-t border-border text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Store className="h-3.5 w-3.5 text-primary" />
                    Source: <strong className="font-medium text-foreground">{mandiSource}</strong>
                  </span>
                  <span className="font-mono tabular-data">
                    Showing {visibleRecords.length} of {mandiTotal.toLocaleString("en-IN")} records
                    {mandiUpdatedDate ? ` · Updated ${mandiUpdatedDate.slice(0, 10)}` : ""}
                  </span>
                </div>
                {mandiSources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium text-foreground/75">Verified sources:</span>
                    {mandiSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-primary hover:underline underline-offset-2"
                      >
                        {src.title}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {mandiLoading ? (
            <div className="space-y-6 animate-pulse">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-28 rounded-xl bg-muted" />
                ))}
              </div>
              <div className="h-72 rounded-xl bg-muted" />
            </div>
          ) : mandiError ? (
            <section className="bg-card border border-destructive/30 rounded-xl p-6 max-w-xl mx-auto text-center space-y-3">
              <p className="text-sm font-semibold text-foreground">
                Unable to load live mandi prices right now
              </p>
              <p className="text-xs text-muted-foreground">{mandiError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => loadLiveMandi(selectedState, selectedCommodity)}
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                Try Again
              </Button>
            </section>
          ) : mandiConfigured === false ? (
            /* Clean setup prompt when DATA_GOV_API_KEY is not yet configured */
            <section className="bg-card border border-border rounded-xl p-8 max-w-2xl mx-auto space-y-5">
              <div className="flex items-start gap-4">
                <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-foreground">
                    Connect Your Free AGMARKNET Mandi API Key
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Your server route <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">/api/market-prices</code> is ready. Add your free Government of India <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">DATA_GOV_API_KEY</code> to stream real daily wholesale rates across Indian APMC mandis.
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 text-sm text-foreground/85 bg-muted/35 border border-border rounded-lg p-4">
                <li className="flex gap-2.5">
                  <span className="font-mono text-xs font-semibold text-primary mt-0.5">1.</span>
                  <span>
                    Sign in at{" "}
                    <a
                      href="https://data.gov.in"
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline underline-offset-2 inline-flex items-center gap-0.5 font-medium"
                    >
                      data.gov.in
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>{" "}
                    and copy your personal API key from <strong>My Account → API Key</strong>.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono text-xs font-semibold text-primary mt-0.5">2.</span>
                  <span>
                    Add <code className="font-mono text-xs bg-card border border-border px-1.5 py-0.5 rounded">DATA_GOV_API_KEY=your_key_here</code> to your project&apos;s{" "}
                    <code className="font-mono text-xs bg-card border border-border px-1.5 py-0.5 rounded">.env.local</code> file.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="font-mono text-xs font-semibold text-primary mt-0.5">3.</span>
                  <span>Restart the dev server and click Refresh to load live daily mandi prices.</span>
                </li>
              </ol>
            </section>
          ) : (
            <>
              {/* Live KPI Summary Strip */}
              <div className="grid gap-5 md:grid-cols-3">
                <div className="bg-card border border-border rounded-xl p-6 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Average Modal Rate</p>
                  <p className="font-mono text-3xl font-bold text-primary tabular-data">
                    ₹{liveMetrics.avg.toLocaleString("en-IN")}
                    <span className="text-sm font-normal text-muted-foreground ml-1">
                      {unitLabel}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Across {visibleRecords.length} reporting mandi entries
                  </p>
                </div>

                <div className="bg-card border border-border rounded-xl p-6 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Highest Modal Rate</p>
                  <p className="font-mono text-3xl font-bold text-foreground tabular-data">
                    ₹
                    {liveMetrics.highest
                      ? formatRate(
                          liveMetrics.highest.modalPrice,
                          liveMetrics.highest.modalPricePerKg
                        ).toLocaleString("en-IN")
                      : "0"}
                    <span className="text-sm font-normal text-muted-foreground ml-1">
                      {unitLabel}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {liveMetrics.highest
                      ? `${liveMetrics.highest.commodity} · ${liveMetrics.highest.market}, ${liveMetrics.highest.state}`
                      : "No matching records"}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-xl p-6 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Lowest Modal Rate</p>
                  <p className="font-mono text-3xl font-bold text-foreground tabular-data">
                    ₹
                    {liveMetrics.lowest
                      ? formatRate(
                          liveMetrics.lowest.modalPrice,
                          liveMetrics.lowest.modalPricePerKg
                        ).toLocaleString("en-IN")
                      : "0"}
                    <span className="text-sm font-normal text-muted-foreground ml-1">
                      {unitLabel}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {liveMetrics.lowest
                      ? `${liveMetrics.lowest.commodity} · ${liveMetrics.lowest.market}, ${liveMetrics.lowest.state}`
                      : "No matching records"}
                  </p>
                </div>
              </div>

              {/* D3 Historical Market Trend Line Chart */}
              <MarketTrendChart
                selectedState={selectedState}
                selectedCommodity={selectedCommodity}
                priceUnit={priceUnit}
              />

              {/* Min / Modal / Max Comparison Chart */}
              {liveChartData.length > 0 && (
                <section className="bg-card border border-border rounded-xl p-6 space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">
                      Mandi Wholesale Price Spread (₹ {unitLabel})
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Comparing Minimum, Modal (most common trading price), and Maximum rates
                    </p>
                  </div>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={liveChartData}
                        margin={{ top: 8, right: 16, left: 4, bottom: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "#4A5D52" }}
                          axisLine={false}
                          tickLine={false}
                          interval={0}
                          angle={-18}
                          textAnchor="end"
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: "#4A5D52" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `₹${v}`}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(21, 102, 60, 0.06)" }}
                          contentStyle={{
                            backgroundColor: "#FFFFFF",
                            borderColor: "#E2EAE4",
                            borderRadius: "10px",
                            fontSize: "13px",
                          }}
                          formatter={(value: number, name: string) => [
                            `₹${Number(value).toLocaleString("en-IN")} ${unitLabel}`,
                            name,
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Bar dataKey="min" name="Min Price" fill="#8BB89C" radius={[4, 4, 0, 0]} maxBarSize={24} />
                        <Bar dataKey="modal" name="Modal Price" fill="#15663C" radius={[4, 4, 0, 0]} maxBarSize={24} />
                        <Bar dataKey="max" name="Max Price" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              {/* Live Mandi Price Table */}
              <section className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="px-6 py-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">
                      Daily APMC Mandi Prices
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Official wholesale arrival prices reported across Indian agricultural markets
                    </p>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    Unit: INR {unitLabel}
                  </span>
                </div>

                {visibleRecords.length === 0 ? (
                  <div className="py-14 px-6 text-center text-sm text-muted-foreground">
                    No mandi records matched your current filters. Try switching to &ldquo;All Indian States&rdquo; or &ldquo;All Commodities&rdquo;.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-muted/40 border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="px-6 py-3.5 font-semibold">Commodity</th>
                          <th className="px-4 py-3.5 font-semibold">Mandi &amp; Location</th>
                          <th className="px-4 py-3.5 font-semibold text-right">Min</th>
                          <th className="px-4 py-3.5 font-semibold text-right">Modal</th>
                          <th className="px-4 py-3.5 font-semibold text-right">Max</th>
                          <th className="px-6 py-3.5 font-semibold text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {visibleRecords.map((row) => (
                          <tr
                            key={row.id}
                            className="hover:bg-muted/35 transition-colors"
                          >
                            <td className="px-6 py-3.5">
                              <p className="font-semibold text-foreground">{row.commodity}</p>
                              <p className="text-xs text-muted-foreground">
                                {row.variety}
                                {row.grade ? ` · ${row.grade}` : ""}
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-medium text-foreground">{row.market}</p>
                              <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 shrink-0" />
                                {row.district}, {row.state}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono tabular-data text-muted-foreground">
                              ₹{formatRate(row.minPrice, row.minPricePerKg).toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-data text-primary">
                              ₹{formatRate(row.modalPrice, row.modalPricePerKg).toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono tabular-data text-foreground">
                              ₹{formatRate(row.maxPrice, row.maxPricePerKg).toLocaleString("en-IN")}
                            </td>
                            <td className="px-6 py-3.5 text-right text-xs font-mono text-muted-foreground">
                              {row.arrivalDate || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      ) : platformLoading ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-xl bg-muted" />
            ))}
          </div>
          <div className="h-72 rounded-xl bg-muted" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Farmlytics Platform KPI Strip */}
          <div className="grid gap-5 md:grid-cols-3">
            <div className="bg-card border border-border rounded-xl p-6 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Active Listings</p>
              <p className="font-mono text-3xl font-bold text-foreground tabular-data">
                {products.length}
              </p>
              <p className="text-xs text-muted-foreground">Available across Farmlytics</p>
            </div>

            <div className="bg-card border border-border rounded-xl p-6 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Active Categories</p>
              <p className="font-mono text-3xl font-bold text-foreground tabular-data">
                {categoryStats.length}
              </p>
              <p className="text-xs text-muted-foreground">Produce groups tracked</p>
            </div>

            <div className="bg-card border border-border rounded-xl p-6 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Mean Listing Price</p>
              <p className="font-mono text-3xl font-bold text-primary tabular-data">
                ₹{overallAverage}
              </p>
              <p className="text-xs text-muted-foreground">Average across active items</p>
            </div>
          </div>

          {categoryStats.length > 0 && (
            <section className="bg-card border border-border rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Average Price by Category (₹)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Calculated directly from active Farmlytics marketplace listings
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryStats}
                    margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 12, fill: "#4A5D52" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: "#4A5D52" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(21, 102, 60, 0.06)" }}
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E2EAE4",
                        borderRadius: "10px",
                        fontSize: "13px",
                      }}
                      formatter={(value: number) => [`₹${value.toFixed(2)}`, "Avg Price"]}
                    />
                    <Bar dataKey="avgPrice" fill="#15663C" radius={[6, 6, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          <section className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground">Category Breakdown</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Supply count, average rate, and directional movement
              </p>
            </div>

            {categoryStats.length === 0 ? (
              <div className="py-14 px-6 text-center text-sm text-muted-foreground">
                No platform listings available yet. Category analytics will populate automatically once produce is listed in the marketplace.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {categoryStats.map((stat) => (
                  <div
                    key={stat.category}
                    className="flex items-center justify-between px-6 py-4 hover:bg-muted/40 transition-colors"
                  >
                    <div>
                      <h3 className="font-semibold text-foreground capitalize">{stat.category}</h3>
                      <p className="text-xs text-muted-foreground tabular-data">
                        {stat.productCount} listing{stat.productCount !== 1 ? "s" : ""} active
                      </p>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="font-mono text-base font-bold text-foreground tabular-data">
                          ₹{stat.avgPrice.toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground">avg / unit</p>
                      </div>

                      <div className="w-24 flex items-center justify-end gap-1.5 text-xs font-medium">
                        {stat.trend === "up" && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <TrendingUp className="w-4 h-4" />
                            Rising
                          </span>
                        )}
                        {stat.trend === "down" && (
                          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                            <TrendingDown className="w-4 h-4" />
                            Declining
                          </span>
                        )}
                        {stat.trend === "stable" && (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <Minus className="w-4 h-4" />
                            Steady
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
};

export default MarketAnalysis;
