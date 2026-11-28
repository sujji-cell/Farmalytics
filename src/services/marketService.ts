export interface MandiPriceRecord {
  id: string;
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrivalDate: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  minPricePerKg: number;
  maxPricePerKg: number;
  modalPricePerKg: number;
}

export interface MarketDataSource {
  title: string;
  uri: string;
}

export interface MandiMarketResponse {
  configured: boolean;
  source: string;
  updatedDate: string | null;
  total: number;
  records: MandiPriceRecord[];
  sources: MarketDataSource[];
}

export interface MandiQueryParams {
  state?: string;
  district?: string;
  commodity?: string;
  limit?: number;
  offset?: number;
}

export async function fetchLiveMandiPrices(
  params: MandiQueryParams = {}
): Promise<MandiMarketResponse> {
  const query = new URLSearchParams();
  if (params.state && params.state !== "All") query.set("state", params.state);
  if (params.district?.trim()) query.set("district", params.district.trim());
  if (params.commodity && params.commodity !== "All") query.set("commodity", params.commodity);
  if (params.limit) query.set("limit", String(params.limit));
  if (params.offset) query.set("offset", String(params.offset));

  const qs = query.toString();
  const res = await fetch(`/api/market-prices${qs ? `?${qs}` : ""}`);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Failed to load live mandi prices (${res.status})`);
  }

  return {
    configured: Boolean(data.configured),
    source: data.source || "AGMARKNET (data.gov.in)",
    updatedDate: data.updatedDate || null,
    total: typeof data.total === "number" ? data.total : 0,
    records: Array.isArray(data.records) ? data.records : [],
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}

export interface MarketTrendPoint {
  date: string;
  avgModal: number;
  avgMin: number;
  avgMax: number;
  avgModalPerKg: number;
  avgMinPerKg: number;
  avgMaxPerKg: number;
  dataPoints: number;
}

export interface MarketTrendSummary {
  latestPrice: number;
  latestPricePerKg: number;
  latestDate: string;
  periodAvg: number;
  periodAvgPerKg: number;
  peakPrice: number;
  peakPricePerKg: number;
  peakDate: string;
  lowPrice: number;
  lowPricePerKg: number;
  lowDate: string;
  vsAvgPercent: number;
  periodChangePercent: number;
  signal: "sell" | "steady" | "hold";
  signalLabel: string;
  signalReason: string;
}

export interface MarketHistoryResponse {
  state: string;
  commodity: string;
  days: number;
  totalDays: number;
  points: MarketTrendPoint[];
  summary: MarketTrendSummary | null;
  source: string;
}

export async function fetchMarketHistory(params: {
  state: string;
  commodity: string;
  days?: number;
}): Promise<MarketHistoryResponse> {
  const query = new URLSearchParams({
    state: params.state,
    commodity: params.commodity,
  });
  if (params.days) query.set("days", String(params.days));

  const res = await fetch(`/api/market-history?${query.toString()}`);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Failed to load price history (${res.status})`);
  }

  return {
    state: data.state || params.state,
    commodity: data.commodity || params.commodity,
    days: typeof data.days === "number" ? data.days : params.days || 90,
    totalDays: typeof data.totalDays === "number" ? data.totalDays : 0,
    points: Array.isArray(data.points) ? data.points : [],
    summary: data.summary || null,
    source: data.source || "AGMARKNET Daily Historical APMC Series",
  };
}
