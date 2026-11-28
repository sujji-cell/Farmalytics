export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ConfidenceBreakdown {
  imageClarity: number;
  symptomMatch: number;
  severityScore: number;
  note: string;
}

export interface PlantDiagnosisResult {
  disease: string;
  severity: string;
  severityScore: number;
  confidence: number;
  confidenceBreakdown?: ConfidenceBreakdown;
  summary: string;
  symptoms: string[];
  immediateActions: string[];
  organicTreatment: string[];
  chemicalTreatment: string[];
  prevention: string[];
  recoveryTimeline: string;
  diagnosis: string;
  recommendations: string;
}

export async function askSaathiAI(
  message: string,
  conversationHistory: ChatMessage[]
): Promise<{ response: string }> {
  const res = await fetch("/api/ai/saathi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, conversationHistory }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Saathi AI request failed (${res.status})`);
  }

  return { response: data.response };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export async function diagnosePlantImage(
  file: File,
  imageUrl?: string
): Promise<PlantDiagnosisResult> {
  const imageBase64 = await fileToBase64(file);

  const res = await fetch("/api/ai/diagnose-plant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imageBase64,
      mimeType: file.type || "image/jpeg",
      imageUrl,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Plant diagnosis failed (${res.status})`);
  }

  const toList = (val: unknown): string[] =>
    Array.isArray(val) ? val.map((item) => String(item).trim()).filter(Boolean) : [];

  return {
    disease: data.disease || "Analysis complete",
    severity: data.severity || "Moderate",
    severityScore: typeof data.severityScore === "number" ? data.severityScore : 0,
    confidence: typeof data.confidence === "number" ? data.confidence : 0,
    confidenceBreakdown: data.confidenceBreakdown
      ? {
          imageClarity: Number(data.confidenceBreakdown.imageClarity) || 0,
          symptomMatch: Number(data.confidenceBreakdown.symptomMatch) || 0,
          severityScore: Number(data.confidenceBreakdown.severityScore) || 0,
          note: String(data.confidenceBreakdown.note || ""),
        }
      : undefined,
    summary: data.summary || data.diagnosis || "",
    symptoms: toList(data.symptoms),
    immediateActions: toList(data.immediateActions),
    organicTreatment: toList(data.organicTreatment),
    chemicalTreatment: toList(data.chemicalTreatment),
    prevention: toList(data.prevention),
    recoveryTimeline: data.recoveryTimeline || "",
    diagnosis: data.diagnosis || "",
    recommendations: data.recommendations || "",
  };
}
