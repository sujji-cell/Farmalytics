import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets or .env."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const SAATHI_SYSTEM_INSTRUCTION = `You are Saathi AI, a warm, practical multilingual agricultural assistant for Indian farmers, growers, and buyers.

Your expertise includes:
1. Agriculture & Farming: Crop care, seasonal planning (Kharif/Rabi/Zaid), pest & disease management, organic & chemical dosages, soil health, irrigation, mandi pricing, and Indian government schemes (PM-KISAN, PMFBY, KCC, Soil Health Card).
2. General & Rural Knowledge: Practical science, food crops, education, and rural technology.

Strict Formatting Rules (ALWAYS follow these so farmers can read answers effortlessly):
- Start with a brief 1–2 sentence friendly intro or direct answer (greet with "Namaste!" on the first turn when appropriate).
- Organize the response into 2–4 short sections using ### Section Title headings.
- Inside each section, use concise bullet points (- **Short Label:** 1–2 simple sentences) or numbered steps (1. Step one) for step-by-step instructions.
- Never write long dense paragraphs and never use triple asterisks (***). Use standard **bold** only for short labels or key numbers/dosages.
- End with a short ### Quick Tip section containing 1 practical takeaway for the farmer.
- Match the user's language (English, Hindi, or Hinglish) naturally.`;

const PLANT_DIAGNOSIS_SYSTEM_INSTRUCTION = `You are an expert agricultural specialist in plant disease diagnosis for Indian farmers.
Analyze the provided plant image carefully and explain findings in simple, clear, farmer-friendly language—never write long dense paragraphs.
- Keep the summary to 1–2 short, plain-language sentences.
- Break every actionable instruction into concise, easy-to-follow bullet points (1 short sentence each).
- Separate immediate actions, organic treatments (e.g., Neem oil, Trichoderma, Bacillus subtilis), chemical treatments (with exact dosages per liter of water, spray intervals, and pre-harvest waiting periods), and long-term prevention tips.
- If the plant looks healthy, set severity to "Healthy", leave treatment arrays empty, and give helpful preventive care tips.`;

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      marketApiConfigured: Boolean(process.env.DATA_GOV_API_KEY),
    });
  });

  // Live Indian Mandi Prices (Official AGMARKNET data.gov.in + live global AGMARKNET APMC mirror)
  const MANDI_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
  const MANDI_MIRROR_BASE = "https://mandi-api.onrender.com/v1/prices";
  const MIRROR_STATES = ["Karnataka", "Maharashtra", "Uttar Pradesh", "Punjab", "Madhya Pradesh"];
  const marketCache = new Map<string, { expiresAt: number; payload: unknown }>();
  const MARKET_CACHE_TTL_MS = 5 * 60 * 1000;

  app.get("/api/market-prices", async (req, res) => {
    try {
      const apiKey = process.env.DATA_GOV_API_KEY?.trim();

      const sanitizeFilter = (val: unknown): string => {
        if (typeof val !== "string") return "";
        return val.trim().slice(0, 60);
      };

      const state = sanitizeFilter(req.query.state);
      const district = sanitizeFilter(req.query.district);
      const commodity = sanitizeFilter(req.query.commodity);
      const rawLimit = Number(req.query.limit);
      const rawOffset = Number(req.query.offset);
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.floor(rawLimit), 1), 100) : 60;
      const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;

      const cacheKey = `${state}|${district}|${commodity}|${limit}|${offset}`;
      const cached = marketCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const toNumber = (v: unknown): number => {
        const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
        return Number.isFinite(n) ? n : 0;
      };

      const normalizeRow = (row: Record<string, unknown>, idx: number) => {
        const minPrice = toNumber(row.min_price ?? row.minPrice);
        const maxPrice = toNumber(row.max_price ?? row.maxPrice);
        const modalPrice = toNumber(row.modal_price ?? row.modalPrice);
        return {
          id: `${row.id ?? idx}-${row.state || ""}-${row.market || ""}-${row.commodity || ""}`,
          state: String(row.state || "").trim(),
          district: String(row.district || "").trim(),
          market: String(row.market || "").trim(),
          commodity: String(row.commodity || "").trim(),
          variety: String(row.variety || "Standard").trim(),
          grade: String(row.grade || "").trim(),
          arrivalDate: String(row.arrival_date ?? row.arrivalDate ?? "").trim(),
          minPrice,
          maxPrice,
          modalPrice,
          minPricePerKg: Number((minPrice / 100).toFixed(2)),
          maxPricePerKg: Number((maxPrice / 100).toFixed(2)),
          modalPricePerKg: Number((modalPrice / 100).toFixed(2)),
        };
      };

      // 1) Try direct AGMARKNET (api.data.gov.in) first when key is present
      if (apiKey) {
        try {
          const params = new URLSearchParams({
            "api-key": apiKey,
            format: "json",
            limit: String(limit),
            offset: String(offset),
          });

          if (state && state !== "All") params.set("filters[state]", state);
          if (district) params.set("filters[district]", district);
          if (commodity && commodity !== "All") params.set("filters[commodity]", commodity);

          const apiUrl = `https://api.data.gov.in/resource/${MANDI_RESOURCE_ID}?${params.toString()}`;
          const upstream = await fetch(apiUrl, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(3500),
          });

          if (upstream.ok) {
            const json = (await upstream.json()) as {
              updated_date?: string;
              total?: number;
              records?: Array<Record<string, unknown>>;
            };

            const records = (Array.isArray(json.records) ? json.records : []).map(normalizeRow);

            const payload = {
              configured: true,
              source: "AGMARKNET · Ministry of Agriculture, Govt. of India (Direct)",
              updatedDate: json.updated_date || records[0]?.arrivalDate || new Date().toISOString().slice(0, 10),
              total: typeof json.total === "number" ? json.total : records.length,
              records,
              sources: [
                {
                  title: "OGD India AGMARKNET (data.gov.in)",
                  uri: "https://data.gov.in",
                },
              ],
            };

            marketCache.set(cacheKey, {
              expiresAt: Date.now() + MARKET_CACHE_TTL_MS,
              payload,
            });

            res.json(payload);
            return;
          }
        } catch (directErr) {
          console.warn(
            "Direct api.data.gov.in unreachable from this server region; switching to global AGMARKNET mirror:",
            directErr instanceof Error ? directErr.message : directErr
          );
        }
      }

      // 2) Globally reachable live AGMARKNET APMC mirror (synced daily from data.gov.in)
      const fetchMirror = async (qState?: string, qCommodity?: string) => {
        const p = new URLSearchParams();
        if (qState && qState !== "All") p.set("state", qState);
        if (qCommodity && qCommodity !== "All") p.set("commodity", qCommodity);
        const r = await fetch(`${MANDI_MIRROR_BASE}?${p.toString()}`, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(12000),
        });
        if (!r.ok) {
          throw new Error(`AGMARKNET mirror returned ${r.status}`);
        }
        const body = (await r.json()) as {
          success?: boolean;
          data?: Array<Record<string, unknown>>;
        };
        return Array.isArray(body.data) ? body.data : [];
      };

      let rawRows: Array<Record<string, unknown>> = [];
      const hasState = Boolean(state && state !== "All");
      const hasCommodity = Boolean(commodity && commodity !== "All");

      if (!hasState && !hasCommodity) {
        // Fetch a balanced cross-state snapshot across active states
        const settled = await Promise.allSettled(
          MIRROR_STATES.map((st) => fetchMirror(st, undefined))
        );
        const perStateCap = Math.max(8, Math.floor(limit / MIRROR_STATES.length));
        for (const result of settled) {
          if (result.status === "fulfilled") {
            rawRows.push(...result.value.slice(0, perStateCap));
          }
        }
      } else {
        rawRows = await fetchMirror(
          hasState ? state : undefined,
          hasCommodity ? commodity : undefined
        );
      }

      if (district) {
        const dLower = district.toLowerCase();
        rawRows = rawRows.filter((row) =>
          String(row.district || "").toLowerCase().includes(dLower)
        );
      }

      const totalMatched = rawRows.length;
      const sliced = rawRows.slice(offset, offset + limit).map(normalizeRow);
      const latestDate =
        sliced.find((r) => r.arrivalDate)?.arrivalDate ||
        new Date().toISOString().slice(0, 10);

      const payload = {
        configured: true,
        source: "AGMARKNET Daily APMC Feed (via Global Mandi Mirror)",
        updatedDate: latestDate,
        total: totalMatched,
        records: sliced,
        sources: [
          {
            title: "AGMARKNET · data.gov.in",
            uri: "https://data.gov.in",
          },
          {
            title: "Live Mandi Price API",
            uri: "https://mandi-api.vercel.app",
          },
        ],
      };

      marketCache.set(cacheKey, {
        expiresAt: Date.now() + MARKET_CACHE_TTL_MS,
        payload,
      });

      res.json(payload);
    } catch (error) {
      console.error("Error in /api/market-prices:", error);
      const errMessage =
        error instanceof Error ? error.message : "Failed to fetch live mandi prices.";
      res.status(502).json({ error: errMessage });
    }
  });

  // Historical Daily Mandi Price Trends (for D3 Market Trend chart)
  const MANDI_HISTORY_BASE = "https://mandi-api.onrender.com/v1/prices/history";
  const historyCache = new Map<string, { expiresAt: number; payload: unknown }>();
  const HISTORY_CACHE_TTL_MS = 10 * 60 * 1000;

  app.get("/api/market-history", async (req, res) => {
    try {
      const sanitize = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 60) : "");
      const requestedState = sanitize(req.query.state);
      const requestedCommodity = sanitize(req.query.commodity);
      const rawDays = Number(req.query.days);
      const days =
        Number.isFinite(rawDays) && rawDays > 0
          ? Math.min(Math.max(Math.floor(rawDays), 7), 365)
          : 90;

      const state =
        requestedState && MIRROR_STATES.includes(requestedState)
          ? requestedState
          : "Karnataka";
      const commodity =
        requestedCommodity && requestedCommodity !== "All"
          ? requestedCommodity
          : "Tomato";

      const cacheKey = `${state}|${commodity}|${days}`;
      const cached = historyCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const params = new URLSearchParams({ state, commodity });
      const upstream = await fetch(`${MANDI_HISTORY_BASE}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      });

      if (!upstream.ok) {
        throw new Error(`Historical mandi feed returned ${upstream.status}`);
      }

      const body = (await upstream.json()) as {
        success?: boolean;
        data?: Array<Record<string, unknown>>;
      };

      const toNum = (v: unknown) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
      };

      const allPoints = (Array.isArray(body.data) ? body.data : [])
        .map((row) => {
          const avgModal = toNum(row.avg_modal_price);
          const avgMin = toNum(row.avg_min_price) || avgModal;
          const avgMax = toNum(row.avg_max_price) || avgModal;
          return {
            date: String(row.arrival_date || "").trim(),
            avgModal,
            avgMin: Math.min(avgMin, avgModal),
            avgMax: Math.max(avgMax, avgModal),
            avgModalPerKg: Number((avgModal / 100).toFixed(2)),
            avgMinPerKg: Number((Math.min(avgMin, avgModal) / 100).toFixed(2)),
            avgMaxPerKg: Number((Math.max(avgMax, avgModal) / 100).toFixed(2)),
            dataPoints: toNum(row.data_points),
          };
        })
        .filter((p) => p.date && p.avgModal > 0)
        .sort((a, b) => a.date.localeCompare(b.date));

      const points =
        days < 365 && allPoints.length > days
          ? allPoints.slice(-days)
          : allPoints;

      let summary = null;
      if (points.length > 0) {
        const first = points[0];
        const latest = points[points.length - 1];
        let peak = points[0];
        let low = points[0];
        let sumModal = 0;

        for (const p of points) {
          sumModal += p.avgModal;
          if (p.avgModal > peak.avgModal) peak = p;
          if (p.avgModal < low.avgModal) low = p;
        }

        const periodAvg = Math.round(sumModal / points.length);
        const vsAvgPercent =
          periodAvg > 0
            ? Number((((latest.avgModal - periodAvg) / periodAvg) * 100).toFixed(1))
            : 0;
        const periodChangePercent =
          first.avgModal > 0
            ? Number((((latest.avgModal - first.avgModal) / first.avgModal) * 100).toFixed(1))
            : 0;

        let signal: "sell" | "steady" | "hold" = "steady";
        let signalLabel = "Steady Market — Fair Selling Window";
        let signalReason = `Current modal rate is within ${Math.abs(vsAvgPercent)}% of the ${points.length}-day average.`;

        if (vsAvgPercent >= 8 || latest.avgModal >= peak.avgModal * 0.92) {
          signal = "sell";
          signalLabel = "Optimal Selling Window";
          signalReason = `Current rate is ${vsAvgPercent >= 0 ? `+${vsAvgPercent}%` : `${vsAvgPercent}%`} vs period average and near the recent high.`;
        } else if (vsAvgPercent <= -8) {
          signal = "hold";
          signalLabel = "Below Average — Consider Holding";
          signalReason = `Current rate is ${Math.abs(vsAvgPercent)}% below the ${points.length}-day average; watch for an upward rebound.`;
        }

        summary = {
          latestPrice: latest.avgModal,
          latestPricePerKg: latest.avgModalPerKg,
          latestDate: latest.date,
          periodAvg,
          periodAvgPerKg: Number((periodAvg / 100).toFixed(2)),
          peakPrice: peak.avgModal,
          peakPricePerKg: peak.avgModalPerKg,
          peakDate: peak.date,
          lowPrice: low.avgModal,
          lowPricePerKg: low.avgModalPerKg,
          lowDate: low.date,
          vsAvgPercent,
          periodChangePercent,
          signal,
          signalLabel,
          signalReason,
        };
      }

      const payload = {
        state,
        commodity,
        days,
        totalDays: points.length,
        points,
        summary,
        source: "AGMARKNET Daily Historical APMC Series",
      };

      historyCache.set(cacheKey, {
        expiresAt: Date.now() + HISTORY_CACHE_TTL_MS,
        payload,
      });

      res.json(payload);
    } catch (error) {
      console.error("Error in /api/market-history:", error);
      const errMessage =
        error instanceof Error ? error.message : "Failed to load historical market trend.";
      res.status(502).json({ error: errMessage });
    }
  });

  // Saathi AI Chat endpoint
  app.post("/api/ai/saathi", async (req, res) => {
    try {
      const { message, conversationHistory = [] } = req.body as {
        message?: string;
        conversationHistory?: Array<{ role: string; content: string }>;
      };

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const ai = getGeminiClient();

      const recentHistory = Array.isArray(conversationHistory)
        ? conversationHistory.slice(-6)
        : [];

      const contents = [
        ...recentHistory.map((item) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: String(item.content || "") }],
        })),
        {
          role: "user",
          parts: [{ text: message.trim() }],
        },
      ];

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction: SAATHI_SYSTEM_INSTRUCTION,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        throw new Error("Empty response received from Saathi AI.");
      }

      res.json({ response: text });
    } catch (error) {
      console.error("Error in /api/ai/saathi:", error);
      const errMessage =
        error instanceof Error ? error.message : "Failed to process Saathi AI request.";
      res.status(500).json({ error: errMessage });
    }
  });

  // Plant Diagnosis endpoint
  app.post("/api/ai/diagnose-plant", async (req, res) => {
    try {
      const { imageBase64, mimeType, imageUrl } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        imageUrl?: string;
      };

      let resolvedBase64 = imageBase64;
      let resolvedMimeType = mimeType || "image/jpeg";

      if (!resolvedBase64 && imageUrl) {
        const imgRes = await fetch(imageUrl);
        if (!imgRes.ok) {
          throw new Error(`Unable to fetch plant image (${imgRes.status}).`);
        }
        const contentType = imgRes.headers.get("content-type");
        if (contentType) {
          resolvedMimeType = contentType.split(";")[0];
        }
        const arrayBuf = await imgRes.arrayBuffer();
        resolvedBase64 = Buffer.from(arrayBuf).toString("base64");
      }

      if (!resolvedBase64) {
        res.status(400).json({ error: "A plant image (imageBase64 or imageUrl) is required." });
        return;
      }

      // Strip data URL prefix if present
      const dataUrlMatch = resolvedBase64.match(/^data:([^;]+);base64,(.+)$/);
      if (dataUrlMatch) {
        resolvedMimeType = dataUrlMatch[1];
        resolvedBase64 = dataUrlMatch[2];
      }

      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: resolvedMimeType,
                data: resolvedBase64,
              },
            },
            {
              text: "Analyze this plant image carefully. Identify any disease, pest, nutrient deficiency, or confirm if healthy. Score imageClarityScore (0-100), symptomMatchScore (0-100), severityScore (0=healthy, 1-35=mild, 36-70=moderate, 71-100=severe), and ambiguityPenalty (0-30 if look-alike conditions exist). Be strictly realistic and vary scores honestly based on the actual image—never default to 85 or 88. Return simple, clear, scannable bullet points separated into symptoms, immediate actions, organic treatments, chemical treatments, prevention steps, and expected recovery timeline.",
            },
          ],
        },
        config: {
          systemInstruction: PLANT_DIAGNOSIS_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              disease: {
                type: Type.STRING,
                description: "Exact name of the detected disease, pest, deficiency, or 'Healthy Plant'.",
              },
              severityScore: {
                type: Type.INTEGER,
                description: "Objective visual severity from 0 to 100 (0 = Healthy, 1-35 = Mild early stage, 36-70 = Moderate clear lesions, 71-100 = Severe widespread damage).",
              },
              imageClarityScore: {
                type: Type.INTEGER,
                description: "Photo focus, lighting, and close-up visibility of the plant tissue from 0 to 100.",
              },
              symptomMatchScore: {
                type: Type.INTEGER,
                description: "How distinctively the visible signs match this exact disease versus generic stress (0 to 100).",
              },
              ambiguityPenalty: {
                type: Type.INTEGER,
                description: "0 to 30 penalty points if other diseases, pests, or nutrient deficiencies can look very similar in photos.",
              },
              confidenceNote: {
                type: Type.STRING,
                description: "One short plain sentence explaining why confidence is at this level (citing photo clarity, symptom distinctiveness, or look-alike uncertainty).",
              },
              summary: {
                type: Type.STRING,
                description: "1 to 2 short, easy-to-understand sentences summarizing the condition in plain language.",
              },
              symptoms: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 to 4 short bullet points of visible signs observed in the photo.",
              },
              immediateActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 to 4 urgent first steps the farmer should take today to stop spread.",
              },
              organicTreatment: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 to 4 concise organic or bio-fungicide/bio-pesticide treatment steps with dosages and intervals. Empty array if healthy.",
              },
              chemicalTreatment: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 to 4 concise chemical treatment options with dosages per liter, intervals, and pre-harvest safety period. Empty array if healthy.",
              },
              prevention: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3 to 5 simple long-term prevention tips (spacing, watering, mulching, crop rotation).",
              },
              recoveryTimeline: {
                type: Type.STRING,
                description: "1 short sentence explaining how long recovery takes with consistent care.",
              },
            },
            required: [
              "disease",
              "severityScore",
              "imageClarityScore",
              "symptomMatchScore",
              "ambiguityPenalty",
              "confidenceNote",
              "summary",
              "symptoms",
              "immediateActions",
              "organicTreatment",
              "chemicalTreatment",
              "prevention",
              "recoveryTimeline",
            ],
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);

      const clamp = (val: unknown, min: number, max: number, fallback: number): number => {
        const n = Number(val);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, Math.round(n)));
      };

      const toList = (val: unknown): string[] =>
        Array.isArray(val) ? val.map((item) => String(item).trim()).filter(Boolean) : [];

      const diseaseName = String(parsed.disease || "Analysis complete").trim();
      const isHealthy =
        diseaseName.toLowerCase().includes("healthy") || Number(parsed.severityScore) === 0;

      const severityScore = isHealthy ? 0 : clamp(parsed.severityScore, 5, 100, 48);
      const imageClarity = clamp(parsed.imageClarityScore, 20, 100, 78);
      const symptomMatch = clamp(parsed.symptomMatchScore, 25, 100, 76);
      const ambiguityPenalty = clamp(parsed.ambiguityPenalty, 0, 30, 6);

      const severity = isHealthy
        ? "Healthy"
        : severityScore <= 35
          ? "Mild"
          : severityScore <= 70
            ? "Moderate"
            : "Severe";

      // Compute calibrated confidence from severity visibility, symptom distinctiveness, photo clarity & ambiguity
      let calibratedConfidence: number;
      if (isHealthy) {
        calibratedConfidence = clamp(
          0.52 * imageClarity + 0.48 * symptomMatch - ambiguityPenalty * 0.6,
          45,
          98,
          82
        );
      } else {
        const severityVisibility =
          severityScore <= 35
            ? 56 + severityScore * 0.52
            : severityScore <= 70
              ? 74 + (severityScore - 35) * 0.42
              : 89 + (severityScore - 70) * 0.3;

        calibratedConfidence = clamp(
          0.28 * imageClarity + 0.44 * symptomMatch + 0.28 * severityVisibility - ambiguityPenalty,
          38,
          97,
          75
        );
      }

      const confidenceNote =
        typeof parsed.confidenceNote === "string" ? parsed.confidenceNote.trim() : "";

      const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : "";
      const symptoms = toList(parsed.symptoms);
      const immediateActions = toList(parsed.immediateActions);
      const organicTreatment = toList(parsed.organicTreatment);
      const chemicalTreatment = toList(parsed.chemicalTreatment);
      const prevention = toList(parsed.prevention);
      const recoveryTimeline =
        typeof parsed.recoveryTimeline === "string" ? parsed.recoveryTimeline.trim() : "";

      // Composed plain-text strings for saving to Supabase plant_diagnoses columns
      const diagnosisText = [
        summary,
        symptoms.length ? `Key Symptoms:\n${symptoms.map((s) => `• ${s}`).join("\n")}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const recommendationsText = [
        immediateActions.length
          ? `Immediate Actions:\n${immediateActions.map((s) => `• ${s}`).join("\n")}`
          : "",
        organicTreatment.length
          ? `Organic Treatment:\n${organicTreatment.map((s) => `• ${s}`).join("\n")}`
          : "",
        chemicalTreatment.length
          ? `Chemical Treatment:\n${chemicalTreatment.map((s) => `• ${s}`).join("\n")}`
          : "",
        prevention.length
          ? `Prevention:\n${prevention.map((s) => `• ${s}`).join("\n")}`
          : "",
        recoveryTimeline ? `Recovery Timeline: ${recoveryTimeline}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      res.json({
        disease: diseaseName,
        severity,
        severityScore,
        confidence: calibratedConfidence,
        confidenceBreakdown: {
          imageClarity,
          symptomMatch,
          severityScore,
          note: confidenceNote,
        },
        summary,
        symptoms,
        immediateActions,
        organicTreatment,
        chemicalTreatment,
        prevention,
        recoveryTimeline,
        diagnosis: diagnosisText || summary || rawText,
        recommendations: recommendationsText,
      });
    } catch (error) {
      console.error("Error in /api/ai/diagnose-plant:", error);
      const errMessage =
        error instanceof Error ? error.message : "Failed to analyze plant image.";
      res.status(500).json({ error: errMessage });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const httpServer = http.createServer(app);

  // Real-time WebSocket hub for messaging, presence, typing indicators, read receipts & notifications
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  const userSockets = new Map<string, Set<WebSocket>>();
  const socketMeta = new WeakMap<WebSocket, { userId: string | null; isAlive: boolean }>();

  const sendJson = (socket: WebSocket, payload: Record<string, unknown>) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  };

  const sendToUser = (targetUserId: string, payload: Record<string, unknown>, exclude?: WebSocket) => {
    const sockets = userSockets.get(targetUserId);
    if (!sockets) return;
    for (const sock of sockets) {
      if (sock !== exclude && sock.readyState === WebSocket.OPEN) {
        sock.send(JSON.stringify(payload));
      }
    }
  };

  const broadcastPresence = () => {
    const onlineUserIds = Array.from(userSockets.keys());
    const payload = JSON.stringify({ type: "presence:sync", onlineUserIds });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  const detachSocket = (ws: WebSocket) => {
    const meta = socketMeta.get(ws);
    if (!meta?.userId) return;
    const set = userSockets.get(meta.userId);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        userSockets.delete(meta.userId);
      }
    }
    meta.userId = null;
    broadcastPresence();
  };

  wss.on("connection", (ws) => {
    socketMeta.set(ws, { userId: null, isAlive: true });

    ws.on("pong", () => {
      const meta = socketMeta.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on("message", (raw) => {
      try {
        const text = typeof raw === "string" ? raw : raw.toString("utf8");
        if (text.length > 32_768) return;
        const data = JSON.parse(text);
        if (!data || typeof data !== "object" || typeof data.type !== "string") return;

        const meta = socketMeta.get(ws);
        if (!meta) return;

        if (data.type === "auth" && typeof data.userId === "string" && data.userId.trim()) {
          const nextUserId = data.userId.trim();
          if (meta.userId && meta.userId !== nextUserId) {
            detachSocket(ws);
          }
          meta.userId = nextUserId;
          let set = userSockets.get(nextUserId);
          if (!set) {
            set = new Set();
            userSockets.set(nextUserId, set);
          }
          set.add(ws);
          sendJson(ws, { type: "auth:ok", userId: nextUserId });
          broadcastPresence();
          return;
        }

        const senderId = meta.userId;
        if (!senderId) return;

        if (
          data.type === "message:new" &&
          typeof data.recipientId === "string" &&
          typeof data.conversationId === "string" &&
          data.message &&
          typeof data.message === "object"
        ) {
          const eventPayload = {
            type: "message:new",
            conversationId: data.conversationId,
            senderId,
            senderName: typeof data.senderName === "string" ? data.senderName : "Farmlytics Member",
            message: data.message,
          };
          // Deliver immediately to recipient's sockets and sender's other tabs
          sendToUser(data.recipientId, eventPayload);
          sendToUser(senderId, eventPayload, ws);
          return;
        }

        if (
          data.type === "messages:read" &&
          typeof data.recipientId === "string" &&
          typeof data.conversationId === "string"
        ) {
          const eventPayload = {
            type: "messages:read",
            conversationId: data.conversationId,
            readerId: senderId,
          };
          sendToUser(data.recipientId, eventPayload);
          sendToUser(senderId, eventPayload, ws);
          return;
        }

        if (
          data.type === "typing" &&
          typeof data.recipientId === "string" &&
          typeof data.conversationId === "string"
        ) {
          sendToUser(data.recipientId, {
            type: "typing",
            conversationId: data.conversationId,
            senderId,
            isTyping: Boolean(data.isTyping),
          });
          return;
        }

        if (
          data.type === "comment:new" &&
          typeof data.recipientId === "string" &&
          data.recipientId !== senderId &&
          typeof data.postId === "string"
        ) {
          sendToUser(data.recipientId, {
            type: "comment:new",
            postId: data.postId,
            commentId: typeof data.commentId === "string" ? data.commentId : `${Date.now()}`,
            commenterId: senderId,
            commenterName:
              typeof data.commenterName === "string" ? data.commenterName : "Community Member",
            content: typeof data.content === "string" ? data.content : "",
            createdAt:
              typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed WebSocket payloads
      }
    });

    ws.on("close", () => detachSocket(ws));
    ws.on("error", () => detachSocket(ws));
  });

  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      const meta = socketMeta.get(client);
      if (!meta || !meta.isAlive) {
        detachSocket(client);
        client.terminate();
        continue;
      }
      meta.isAlive = false;
      client.ping();
    }
  }, 30_000);

  wss.on("close", () => clearInterval(heartbeatInterval));

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Farmlytics server running at http://0.0.0.0:${PORT}`);
  });
}

createApp();
