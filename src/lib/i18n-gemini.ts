// Gemini 번역기. i18n-translate.ts의 Translator 하나를 만든다.
// 키는 요청 머리글(x-goog-api-key)로만 보내고 주소·로그·오류 문장에 넣지 않는다.
// 응답은 믿지 않는 입력이다: 정해 둔 JSON 모양이 아니면 번역문이 없는 것으로 보고, 검사(i18n-validate.ts)가 다시 번역하게 한다.
import {
  FatalTranslatorError,
  RateLimitError,
  SpendingCapError,
  type Translator,
  type TranslatorRequest,
  type TranslatorResponse,
} from "./i18n-translate.ts";

export const DEFAULT_TRANSLATION_MODEL = "gemini-helium";

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  ja: "Japanese",
  "zh-hans": "Simplified Chinese (mainland China usage)",
  "zh-hant": "Traditional Chinese (Taiwan usage)",
};

// 번역 지침. 1단계 표본 비교(5절)에서 쓴 규칙에 용어집, 자리 표시, 번체 지침을 더했다.
export function buildTranslationInstruction(request: TranslatorRequest): string {
  const language = LANGUAGE_NAMES[request.localeCode];
  if (!language) throw new FatalTranslatorError(`번역할 수 없는 언어입니다: ${request.localeCode}`);

  const rules = [
    `Return only JSON in the form {"items":[{"id":"...","text":"..."}]} with exactly one item for each input id. Do not add explanations, notes, or your reasoning.`,
    "Keep placeholders in curly braces, such as {email} or {count}, exactly as they are.",
    "Keep URLs, numbers, dates, times, prices, and phone numbers unchanged in value. Write numbers with Arabic numerals. Use the natural date and time format of the target language.",
    "Keep Markdown structure exactly: headings (#), list markers, tables, bold, links, line breaks, and emoji. Do not merge or split headings, list items, or table rows.",
    'Proper nouns (event names, venues, palaces, markets, museums, parks, stations, districts, organizations): always use the names in the glossary below exactly. Otherwise use the official name in the target language when one exists. When no official name exists, translate or romanize the name and add the Korean original in parentheses once, for example "Seoullo 7017 (서울로 7017)". Never leave Korean text outside parentheses.',
    "Do not summarize, explain, or add facts. Do not drop or merge sentences.",
    "Translate public-service terms by meaning. Keep official program names in Korean in parentheses.",
  ];
  if (request.localeCode === "zh-hant") {
    rules.push(
      "Write Traditional Chinese for readers in Taiwan and follow Taiwan usage for place names, for example 首爾 for Seoul. When a glossary name is marked as Simplified, write it in Traditional characters following Taiwan usage.",
    );
  }

  const lines = [
    "You translate Korean text for Seoulcity (https://seoulcities.net), a website about events, places, and public benefits in Seoul, for foreign visitors and residents.",
    `Translate the "text" of every input item from Korean into ${language}.`,
    request.markdown ? "Each input is a Markdown document. Translate the whole document." : "",
    "Rules:",
    ...rules.map((rule, index) => `${index + 1}. ${rule}`),
  ];
  if (request.glossary.length > 0) {
    lines.push(
      `Glossary (Korean → ${language}):`,
      ...request.glossary.map((hint) => `- ${hint.ko} → ${hint.name}${hint.fromSimplified ? " (Simplified)" : ""}`),
    );
  }
  if (request.problems && request.problems.length > 0) {
    lines.push(
      "Your previous translation of this item was rejected by an automatic check. Fix these problems (written in Korean):",
      ...request.problems.map((problem) => `- ${problem}`),
    );
  }
  return lines.filter(Boolean).join("\n");
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["items"],
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["id", "text"],
        properties: { id: { type: "STRING" }, text: { type: "STRING" } },
        propertyOrdering: ["id", "text"],
      },
    },
  },
};

export interface GeminiTranslatorOptions {
  apiKey: string;
  model?: string;
  thinkingLevel?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface GeminiError {
  error?: {
    status?: string;
    message?: string;
    details?: Array<{ "@type"?: string; retryDelay?: string; violations?: Array<{ quotaId?: string }> }>;
  };
}

function parseDelayMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const seconds = Number(String(value).replace(/s$/, ""));
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

function errorSummary(status: number, body: GeminiError) {
  const message = String(body.error?.message ?? "").replace(/\s+/g, " ").slice(0, 200);
  return `Gemini ${status}${body.error?.status ? ` ${body.error.status}` : ""}${message ? `: ${message}` : ""}`;
}

function parseItems(text: string): Array<{ id: string; text: string }> {
  try {
    const parsed = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "")) as { items?: unknown };
    if (!Array.isArray(parsed.items)) return [];
    return parsed.items.filter(
      (item): item is { id: string; text: string } =>
        Boolean(item) && typeof (item as { id?: unknown }).id === "string" && typeof (item as { text?: unknown }).text === "string",
    );
  } catch {
    return [];
  }
}

export function createGeminiTranslator(options: GeminiTranslatorOptions): Translator {
  const { apiKey, model = DEFAULT_TRANSLATION_MODEL, thinkingLevel = "low", timeoutMs = 180_000 } = options;
  const fetchImpl = options.fetchImpl ?? fetch;
  if (!apiKey) throw new FatalTranslatorError("GEMINI_API_KEY가 없습니다.");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  return async (request): Promise<TranslatorResponse> => {
    const body = {
      systemInstruction: { parts: [{ text: buildTranslationInstruction(request) }] },
      contents: [
        { role: "user", parts: [{ text: JSON.stringify({ items: request.items.map(({ id, source }) => ({ id, text: source })) }) }] },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        ...(/^gemini-(?:4|helium)(?:[.-]|$)/i.test(model) && thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
      },
    };

    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await response.json().catch(() => ({}))) as GeminiError & {
      candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
    };

    if (response.status === 429) {
      // 월 지출 상한: "...to prevent exceeding its monthly spending cap. Please raise your project spend cap..."
      if (/\bspend(?:ing)? cap\b/i.test(String(json.error?.message ?? ""))) throw new SpendingCapError(errorSummary(429, json));
      const details = json.error?.details ?? [];
      const retryInfo = details.find((detail) => String(detail["@type"] ?? "").endsWith("RetryInfo"));
      const daily = details.some((detail) =>
        (detail.violations ?? []).some((violation) => /PerDay/i.test(String(violation.quotaId ?? ""))),
      );
      const retryAfterMs = parseDelayMs(retryInfo?.retryDelay) ?? parseDelayMs(response.headers.get("retry-after"));
      throw new RateLimitError(errorSummary(429, json), retryAfterMs, daily);
    }
    if ([400, 401, 403, 404].includes(response.status)) throw new FatalTranslatorError(errorSummary(response.status, json));
    if (!response.ok) throw new Error(errorSummary(response.status, json));

    const usage = json.usageMetadata
      ? {
          inputTokens: json.usageMetadata.promptTokenCount ?? 0,
          outputTokens: (json.usageMetadata.candidatesTokenCount ?? 0) + (json.usageMetadata.thoughtsTokenCount ?? 0),
        }
      : undefined;
    const candidate = json.candidates?.[0];
    // 잘린 응답(MAX_TOKENS)이나 막힌 응답은 번역문이 없는 것으로 돌려준다. 검사가 원문마다 다시 번역하거나 건너뛴다.
    if (!candidate || (candidate.finishReason && candidate.finishReason !== "STOP")) return { items: [], usage };
    const text = (candidate.content?.parts ?? [])
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text)
      .join("");
    return { items: parseItems(text), usage };
  };
}
