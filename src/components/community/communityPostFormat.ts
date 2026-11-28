export type CommunityTopicId =
  | "crop-advice"
  | "pest-disease"
  | "market-mandi"
  | "soil-irrigation"
  | "harvest-update";

export interface CommunityTopicMeta {
  id: CommunityTopicId;
  label: string;
  shortLabel: string;
  description: string;
}

export const COMMUNITY_TOPICS: CommunityTopicMeta[] = [
  {
    id: "crop-advice",
    label: "Crop Advice",
    shortLabel: "Crop Advice",
    description: "Sowing schedules, seed varieties, and seasonal agronomy tips",
  },
  {
    id: "pest-disease",
    label: "Pest & Disease",
    shortLabel: "Pest & Disease",
    description: "Field symptoms, blight warnings, and organic or spray treatments",
  },
  {
    id: "market-mandi",
    label: "Market & Mandi",
    shortLabel: "Market & Mandi",
    description: "Local mandi rates, buyer demand, and harvest timing",
  },
  {
    id: "soil-irrigation",
    label: "Soil & Irrigation",
    shortLabel: "Soil & Water",
    description: "Drip setups, soil nutrition, composting, and moisture care",
  },
  {
    id: "harvest-update",
    label: "Harvest Update",
    shortLabel: "Harvest",
    description: "Yield updates, surplus lots, and farm progress photos",
  },
];

export const TOPIC_LABEL_BY_ID: Record<CommunityTopicId, string> = COMMUNITY_TOPICS.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<CommunityTopicId, string>
);

export interface ParsedCommunityPost {
  title: string;
  body: string;
  topic: CommunityTopicId;
  crop: string;
  imageUrl: string | null;
}

const POST_ENVELOPE_PREFIX = "FARMLYTICS_POST_V1::";

function isValidTopicId(value: unknown): value is CommunityTopicId {
  return (
    value === "crop-advice" ||
    value === "pest-disease" ||
    value === "market-mandi" ||
    value === "soil-irrigation" ||
    value === "harvest-update"
  );
}

export function serializeCommunityPost(payload: ParsedCommunityPost): string {
  const cleanPayload = {
    title: payload.title.trim(),
    body: payload.body.trim(),
    topic: payload.topic,
    crop: payload.crop.trim(),
    imageUrl: payload.imageUrl || null,
  };
  return `${POST_ENVELOPE_PREFIX}${JSON.stringify(cleanPayload)}`;
}

export function parseCommunityPost(rawContent: string): ParsedCommunityPost {
  if (typeof rawContent === "string" && rawContent.startsWith(POST_ENVELOPE_PREFIX)) {
    try {
      const parsed = JSON.parse(rawContent.slice(POST_ENVELOPE_PREFIX.length));
      if (parsed && typeof parsed === "object") {
        return {
          title: typeof parsed.title === "string" ? parsed.title.trim() : "",
          body: typeof parsed.body === "string" ? parsed.body : "",
          topic: isValidTopicId(parsed.topic) ? parsed.topic : "crop-advice",
          crop: typeof parsed.crop === "string" ? parsed.crop.trim() : "",
          imageUrl:
            typeof parsed.imageUrl === "string" && parsed.imageUrl.trim()
              ? parsed.imageUrl.trim()
              : null,
        };
      }
    } catch {
      // Fall through to legacy plain-text parsing
    }
  }

  return {
    title: "",
    body: rawContent || "",
    topic: "crop-advice",
    crop: "",
    imageUrl: null,
  };
}
