/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");
const matter = require("gray-matter");
const SEOUL_BLOG_TOPICS = require("./seoul-blog-topics");
const { ensureTopicCoverAsset } = require("./generate-blog-cover");
const {
  buildThinkingConfig,
  extractCandidateText,
  generateTopicCandidates,
  resolveThinkingLevel,
} = require("./blog-topic-generator");
const {
  countPendingTopics,
  filterGeneratedTopics,
  loadTopicQueue,
  markTopicAsUsed,
  mergeGeneratedTopics,
  selectNextPendingTopic,
  shouldReplenishTopics,
  writeTopicQueue,
} = require("./blog-topic-queue");

const ENV_FILE_PATH = path.join(__dirname, "..", ".env.local");
const POSTS_DIR = path.join(__dirname, "..", "src", "content", "posts");
const TOPIC_QUEUE_FILE_PATH = path.join(__dirname, "..", "data", "seoul-blog-topic-queue.json");
const PLACE_SOURCES_FILE_PATH = path.join(__dirname, "..", "data", "seoul-place-sources.json");
const SOURCE_NOTE =
  "본문 하단의 공식 확인 링크를 참고해주세요. 운영 시간과 세부 시설은 방문 전 다시 확인하는 편이 안전합니다.";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const fileContents = fs.readFileSync(filePath, "utf8");
  const lines = fileContents.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();
    const unwrappedValue = rawValue.replace(/^['"]|['"]$/g, "");

    if (key && process.env[key] === undefined) {
      process.env[key] = unwrappedValue;
    }
  }
}

loadEnvFile(ENV_FILE_PATH);

const DEFAULT_BLOG_GENERATION_MODEL = "gemini-4-hydrogen";
const BLOG_GENERATION_MODEL = process.env.GEMINI_BLOG_MODEL || DEFAULT_BLOG_GENERATION_MODEL;
const TOPIC_GENERATION_MODEL = process.env.GEMINI_BLOG_TOPIC_MODEL || BLOG_GENERATION_MODEL;
const BLOG_THINKING_LEVEL = resolveThinkingLevel(process.env.GEMINI_BLOG_THINKING_LEVEL, "medium");
const TOPIC_THINKING_LEVEL = resolveThinkingLevel(
  process.env.GEMINI_BLOG_TOPIC_THINKING_LEVEL,
  BLOG_THINKING_LEVEL
);
const MINIMUM_PENDING_TOPICS = Number(process.env.BLOG_TOPIC_MIN_PENDING || 7);
const TARGET_PENDING_TOPICS = Number(process.env.BLOG_TOPIC_TARGET_PENDING || 15);
const MAX_TOPIC_GENERATION_BATCH = Number(process.env.BLOG_TOPIC_MAX_BATCH || 10);
const GEMINI_REQUEST_RETRY_COUNT = Number(process.env.GEMINI_REQUEST_RETRY_COUNT || 3);
const GEMINI_REQUEST_RETRY_BASE_DELAY_MS = Number(process.env.GEMINI_REQUEST_RETRY_BASE_DELAY_MS || 2000);
const GEMINI_REQUEST_RETRY_MAX_DELAY_MS = Number(process.env.GEMINI_REQUEST_RETRY_MAX_DELAY_MS || 30000);

class GeminiApiError extends Error {
  constructor({ status, statusText, body }) {
    const bodyPreview = getResponsePreview(body, 300);
    const suffix = bodyPreview ? `. 응답: ${bodyPreview}` : "";
    super(`Gemini API 오류: ${status} ${statusText}${suffix}`);
    this.name = "GeminiApiError";
    this.status = status;
    this.statusText = statusText;
    this.body = body;
  }
}

function getSeoulDateParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  return formatter.formatToParts(date).reduce((acc, part) => {
    if (part.type !== "literal") {
      acc[part.type] = part.value;
    }

    return acc;
  }, {});
}

function getTodayInSeoul() {
  const parts = getSeoulDateParts();
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getNowInSeoulIso() {
  const parts = getSeoulDateParts();
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}+09:00`;
}

function stripMarkdownCodeFence(value) {
  return String(value || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

function sanitizeGeneratedFilename(value, fallback = "") {
  const normalized = String(value || "")
    .trim()
    .replace(/\.md$/i, "");
  const sanitized = normalized
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");

  return sanitized || fallback;
}

function normalizeGeneratedBody(value) {
  return String(value || "")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .trim();
}

function normalizeGeneratedFilename(value, today, fallback = "") {
  const sanitized = sanitizeGeneratedFilename(value, fallback);
  const todayPrefix = `${today}-`;

  if (!sanitized) {
    return "";
  }

  if (sanitized.startsWith(todayPrefix)) {
    return sanitized;
  }

  const withoutDatePrefix = sanitized.replace(/^\d{4}-\d{2}-\d{2}-/, "");
  return sanitizeGeneratedFilename(`${todayPrefix}${withoutDatePrefix}`, fallback);
}

function extractJsonObjectText(value) {
  const normalized = stripMarkdownCodeFence(value);
  const objectStartIndex = normalized.indexOf("{");

  if (objectStartIndex === -1) {
    throw new Error("블로그 생성 응답에서 JSON 객체를 찾지 못했습니다.");
  }

  let depth = 0;
  let isInsideString = false;
  let isEscaped = false;

  for (let index = objectStartIndex; index < normalized.length; index += 1) {
    const character = normalized[index];

    if (isEscaped) {
      isEscaped = false;
      continue;
    }

    if (isInsideString && character === "\\") {
      isEscaped = true;
      continue;
    }

    if (character === '"') {
      isInsideString = !isInsideString;
      continue;
    }

    if (isInsideString) {
      continue;
    }

    if (character === "{") {
      depth += 1;
      continue;
    }

    if (character === "}") {
      depth -= 1;

      if (depth === 0) {
        return normalized.slice(objectStartIndex, index + 1);
      }
    }
  }

  throw new Error("블로그 생성 응답에서 완전한 JSON 객체를 찾지 못했습니다.");
}

function getResponsePreview(value, maxLength = 500) {
  const preview = String(value || "")
    .replace(/\s+/g, " ")
    .trim();

  return preview.length > maxLength ? `${preview.slice(0, maxLength)}...` : preview;
}

function isRetryableGeminiStatus(status) {
  return status === 429 || (status >= 500 && status < 600);
}

function parseRetryAfterMs(headers) {
  const retryAfter =
    typeof headers?.get === "function" ? headers.get("retry-after") || headers.get("Retry-After") : "";

  if (!retryAfter) {
    return null;
  }

  const retryAfterSeconds = Number(retryAfter);

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0) {
    return retryAfterSeconds * 1000;
  }

  const retryAfterDateMs = Date.parse(retryAfter);

  if (Number.isFinite(retryAfterDateMs)) {
    return Math.max(0, retryAfterDateMs - Date.now());
  }

  return null;
}

function getGeminiRetryDelayMs({ attempt, retryAfterMs, baseDelayMs, maxDelayMs }) {
  if (retryAfterMs !== null) {
    return Math.min(retryAfterMs, maxDelayMs);
  }

  return Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function readResponseText(response) {
  if (typeof response?.text !== "function") {
    return "";
  }

  try {
    return await response.text();
  } catch {
    return "";
  }
}

async function fetchGeminiJson(url, requestOptions, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const retryCount =
    typeof options.retryCount === "number" ? options.retryCount : GEMINI_REQUEST_RETRY_COUNT;
  const retryBaseDelayMs =
    typeof options.retryBaseDelayMs === "number"
      ? options.retryBaseDelayMs
      : GEMINI_REQUEST_RETRY_BASE_DELAY_MS;
  const retryMaxDelayMs =
    typeof options.retryMaxDelayMs === "number"
      ? options.retryMaxDelayMs
      : GEMINI_REQUEST_RETRY_MAX_DELAY_MS;
  const sleepImpl = options.sleepImpl || sleep;

  for (let attempt = 0; attempt <= retryCount; attempt += 1) {
    const response = await fetchImpl(url, requestOptions);

    if (response.ok) {
      return response.json();
    }

    const responseText = await readResponseText(response);
    const error = new GeminiApiError({
      status: response.status,
      statusText: response.statusText,
      body: responseText,
    });

    if (!isRetryableGeminiStatus(response.status) || attempt === retryCount) {
      throw error;
    }

    const delayMs = getGeminiRetryDelayMs({
      attempt,
      retryAfterMs: parseRetryAfterMs(response.headers),
      baseDelayMs: retryBaseDelayMs,
      maxDelayMs: retryMaxDelayMs,
    });
    console.warn(
      `⚠️ Gemini API ${response.status} 응답. ${Math.round(delayMs / 1000)}초 후 재시도합니다. (${attempt + 1}/${retryCount})`
    );
    await sleepImpl(delayMs);
  }

  throw new Error("Gemini API 요청 재시도 처리에 실패했습니다.");
}

function isRecoverableBlogGenerationError(error) {
  if (error instanceof GeminiApiError) {
    return true;
  }

  const message = String(error?.message || "");
  return (
    message.includes("Gemini API 오류") ||
    message.includes("Gemini 응답") ||
    message.includes("Gemini 주제 응답") ||
    message.includes("블로그 생성 응답")
  );
}

function shouldKeepExistingOnBlogGenerationFailure(
  mode = process.env.BLOG_GENERATION_FAILURE_MODE || "fail",
  error = null
) {
  const normalizedMode = String(mode || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");

  const isKeepExistingMode = normalizedMode === "keep-existing" || normalizedMode === "skip";

  if (!isKeepExistingMode) {
    return false;
  }

  return error ? isRecoverableBlogGenerationError(error) : true;
}

function parseGeneratedBlogPostResponse(value, options = {}) {
  const fallbackFilename = sanitizeGeneratedFilename(options.fallbackFilename || "");
  const today = typeof options.today === "string" ? options.today.trim() : "";
  let parsed;

  try {
    parsed = JSON.parse(extractJsonObjectText(value));
  } catch (error) {
    throw new Error(
      `블로그 생성 응답 JSON 파싱 실패: ${error.message}. 응답 미리보기: ${getResponsePreview(value)}`
    );
  }

  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new Error("블로그 생성 응답이 JSON 객체가 아닙니다.");
  }

  const title = typeof parsed.title === "string" ? parsed.title.trim() : "";
  const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : "";
  const body = typeof parsed.body === "string" ? normalizeGeneratedBody(parsed.body) : "";
  const filename = today
    ? normalizeGeneratedFilename(parsed.filename, today, fallbackFilename)
    : sanitizeGeneratedFilename(parsed.filename, fallbackFilename);

  if (!title) {
    throw new Error("블로그 생성 응답의 title이 비어있습니다.");
  }

  if (!summary) {
    throw new Error("블로그 생성 응답의 summary가 비어있습니다.");
  }

  if (!body) {
    throw new Error("블로그 생성 응답의 body가 비어있습니다.");
  }

  if (!filename) {
    throw new Error("블로그 생성 응답의 filename이 비어있습니다.");
  }

  return {
    title,
    summary,
    body,
    filename,
  };
}

function normalizeDate(value) {
  if (value instanceof Date) {
    return value.toISOString().split("T")[0];
  }

  if (typeof value === "string") {
    return value;
  }

  return "";
}

function normalizePlaceKey(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, "");
}

function loadOfficialPlaceSources(filePath = PLACE_SOURCES_FILE_PATH) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return parsed && !Array.isArray(parsed) && typeof parsed === "object" ? parsed : {};
}

function normalizePlaceSourceRecord(place, record) {
  const source =
    typeof record === "string"
      ? {
          label: `${place} 공식 안내`,
          url: record,
        }
      : record;

  if (!source || Array.isArray(source) || typeof source !== "object") {
    return null;
  }

  const label = typeof source.label === "string" ? source.label.trim() : `${place} 공식 안내`;
  const url = typeof source.url === "string" ? source.url.trim() : "";

  if (!label || !/^https?:\/\//i.test(url)) {
    return null;
  }

  return {
    label,
    url,
  };
}

function resolveOfficialPlaceLinks(topic, placeSources = loadOfficialPlaceSources()) {
  const sourceEntries = Object.entries(placeSources).reduce((acc, [place, record]) => {
    const normalizedKey = normalizePlaceKey(place);
    const source = normalizePlaceSourceRecord(place, record);

    if (normalizedKey && source) {
      acc.set(normalizedKey, source);
    }

    return acc;
  }, new Map());
  const seenUrls = new Set();

  return (Array.isArray(topic?.places) ? topic.places : []).reduce((links, place) => {
    const placeLabel = String(place || "").trim();
    const source = sourceEntries.get(normalizePlaceKey(placeLabel));

    if (!placeLabel || !source || seenUrls.has(source.url)) {
      return links;
    }

    seenUrls.add(source.url);
    links.push({
      place: placeLabel,
      label: source.label,
      url: source.url,
    });
    return links;
  }, []);
}

function getMissingOfficialPlaceNames(topic, placeSources = loadOfficialPlaceSources()) {
  const sourceKeys = new Set(Object.keys(placeSources).map(normalizePlaceKey));
  const seenPlaceKeys = new Set();

  return (Array.isArray(topic?.places) ? topic.places : []).reduce((places, place) => {
    const placeLabel = String(place || "").trim();
    const placeKey = normalizePlaceKey(placeLabel);

    if (!placeLabel || seenPlaceKeys.has(placeKey) || sourceKeys.has(placeKey)) {
      return places;
    }

    seenPlaceKeys.add(placeKey);
    places.push(placeLabel);
    return places;
  }, []);
}

function reportMissingOfficialPlaceSources(missingPlaces, logger = console) {
  if (!Array.isArray(missingPlaces) || missingPlaces.length === 0) {
    return;
  }

  logger.warn(`⚠️ 공식 링크 사전에 없는 장소: ${missingPlaces.join(", ")}`);
}

function escapeMarkdownLinkLabel(value) {
  return String(value || "").replace(/\\/g, "\\\\").replace(/\]/g, "\\]");
}

function appendOfficialSourceLinks(body, officialPlaceLinks) {
  const normalizedBody = String(body || "").trim();

  if (!Array.isArray(officialPlaceLinks) || officialPlaceLinks.length === 0) {
    return normalizedBody;
  }

  if (/^#{2,4}\s*공식 확인 링크\s*$/m.test(normalizedBody)) {
    return normalizedBody;
  }

  const linkLines = officialPlaceLinks.map(
    (source) => `- [${escapeMarkdownLinkLabel(source.label)}](${source.url})`
  );

  return `${normalizedBody}\n\n## 공식 확인 링크\n${linkLines.join("\n")}`;
}

function getExistingPosts() {
  if (!fs.existsSync(POSTS_DIR)) {
    return [];
  }

  return fs
    .readdirSync(POSTS_DIR)
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName) => {
      const filePath = path.join(POSTS_DIR, fileName);
      const fileContents = fs.readFileSync(filePath, "utf8");
      const { data, content } = matter(fileContents);

      return {
        fileName,
        slug: fileName.replace(/\.md$/, ""),
        date: normalizeDate(data.date),
        title: typeof data.title === "string" ? data.title : "",
        sourceType: typeof data.sourceType === "string" ? data.sourceType : "",
        sourceId: typeof data.sourceId === "string" ? data.sourceId : "",
        region: typeof data.region === "string" ? data.region : "",
        content,
      };
    });
}

function hasTodayInfoPost(posts, today) {
  return posts.some((post) => post.date === today && post.sourceType === "정보글" && post.region === "서울");
}

function createGeneratedPostMarkdown(parsedPayload, today, topic, coverAsset, options = {}) {
  const officialPlaceLinks = resolveOfficialPlaceLinks(topic, options.placeSources);
  const body = appendOfficialSourceLinks(parsedPayload.body.trim(), officialPlaceLinks);
  const normalizedFrontmatter = {
    title: parsedPayload.title || topic.titleHint,
    date: today,
    summary: parsedPayload.summary || "",
    category: "정보",
    tags: Array.isArray(topic.tags) && topic.tags.length > 0 ? topic.tags : [],
    region: "서울",
    sourceType: "정보글",
    sourceId: topic.id,
    sourceUrl: "",
    ...(officialPlaceLinks.length > 0 ? { sourceNote: SOURCE_NOTE } : {}),
    ...(coverAsset.coverImage ? { coverImage: coverAsset.coverImage } : {}),
    ...(coverAsset.coverAlt ? { coverAlt: coverAsset.coverAlt } : {}),
  };

  return matter.stringify(body, normalizedFrontmatter).trim();
}

async function maybeReplenishTopicQueue(queue, posts, nowIso) {
  if (!shouldReplenishTopics(queue, MINIMUM_PENDING_TOPICS)) {
    return queue;
  }

  const pendingCount = countPendingTopics(queue);
  const targetCount = Math.max(1, TARGET_PENDING_TOPICS - pendingCount);
  const requestedCount = Math.min(MAX_TOPIC_GENERATION_BATCH, targetCount);

  try {
    console.log(`🧠 서울 정보글 주제 보충 중... (현재 pending ${pendingCount}개)`);
    const candidates = await generateTopicCandidates({
      apiKey: process.env.GEMINI_API_KEY,
      model: TOPIC_GENERATION_MODEL,
      count: requestedCount,
      existingTopics: queue.topics,
      fetchImpl: fetch,
      thinkingLevel: TOPIC_THINKING_LEVEL,
    });
    const filteredTopics = filterGeneratedTopics({
      candidates,
      queue,
      posts,
    });

    if (filteredTopics.length === 0) {
      console.log("ℹ️ 새로 추가할 서울 정보글 주제를 찾지 못했습니다.");
      return queue;
    }

    const updatedQueue = mergeGeneratedTopics(queue, filteredTopics, nowIso);
    writeTopicQueue(updatedQueue, TOPIC_QUEUE_FILE_PATH);
    console.log(`📚 서울 정보글 주제 ${filteredTopics.length}개를 큐에 추가했습니다.`);
    return updatedQueue;
  } catch (error) {
    if (pendingCount > 0) {
      console.warn(`⚠️ 주제 보충에 실패했지만 기존 pending 주제로 계속 진행합니다: ${error.message}`);
      return queue;
    }

    throw error;
  }
}

async function generateBlogPost(topic, today, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const prompt = `아래 주제를 바탕으로 서울 전용 정보성 블로그 글을 작성해줘.

주제 정보:
${JSON.stringify(topic, null, 2)}

목표:
- 행사, 축제, 지원금, 혜택 안내 글처럼 쓰지 않는다.
- "서울에서 가볼만한 곳", "여러 곳을 묶은 방문 코스", "서울 생활 취향별 추천"에 집중한다.
- 서울 시민이나 서울 방문자가 실제로 참고할 수 있는 정보글이어야 한다.
- 장소 설명은 과장하지 말고, 운영시간이나 입장료처럼 바뀔 수 있는 세부값은 단정하지 않는다.
- 본문은 추천 이유 3가지, 추천 동선 또는 방문 팁, 누구에게 맞는지까지 포함한다.
- 정보에 없는 사실을 추정하지 않는다.
- 이모지는 꼭 필요한 위치에만 절제해서 사용한다.
- 제목, 소제목, 팁, 추천 포인트처럼 가독성을 높이는 지점에만 사용하고 남발하지 않는다.
- 문단마다 붙이지 말고 전체 글 기준으로 3개에서 6개 사이 정도로 제한한다.

출력 형식:
- Markdown 설명이나 코드펜스 없이 JSON 객체만 출력한다.
- 반드시 아래 키만 포함한다: title, summary, body, filename
- title: 서울 블로그에 어울리는 제목 문자열
- summary: 한 줄 요약 문자열
- body: 900자 이상 서울 생활 정보 블로그 본문 markdown 문자열. 소제목 포함. 글 제목이 H1이므로 소제목은 ##(H2)부터 쓰고 단계를 건너뛰지 않는다.
- filename: ${today}-keyword 형식 문자열. 키워드는 영문 소문자와 하이픈만 사용한다.
- tags, category, date, sourceId 같은 frontmatter는 출력하지 않는다.

예시:
{
  "title": "서울 블로그 제목",
  "summary": "한 줄 요약",
  "body": "첫 문단\\n\\n## 소제목\\n본문",
  "filename": "${today}-example-slug"
}`;

  const model = options.model || BLOG_GENERATION_MODEL;
  const thinkingLevel = resolveThinkingLevel(options.thinkingLevel, BLOG_THINKING_LEVEL);
  const thinkingConfig = buildThinkingConfig(model, thinkingLevel);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;

  console.log(`🤖 Gemini AI로 서울 정보글 생성 중... (${topic.id}, ${model})`);
  const json = await fetchGeminiJson(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          ...(thinkingConfig ? { thinkingConfig } : {}),
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            required: ["title", "summary", "body", "filename"],
            properties: {
              title: { type: "STRING" },
              summary: { type: "STRING" },
              body: { type: "STRING" },
              filename: { type: "STRING" },
            },
            propertyOrdering: ["title", "summary", "body", "filename"],
          },
        },
      }),
    },
    {
      fetchImpl,
      retryCount: options.retryCount,
      retryBaseDelayMs: options.retryBaseDelayMs,
      retryMaxDelayMs: options.retryMaxDelayMs,
      sleepImpl: options.sleepImpl,
    }
  );
  const candidate = json.candidates?.[0];
  const finishReason = candidate?.finishReason;

  if (finishReason && finishReason !== "STOP") {
    throw new Error(`Gemini 응답이 정상 종료되지 않았습니다: ${finishReason}`);
  }

  const text = extractCandidateText(candidate);

  if (!text) {
    throw new Error("Gemini 응답이 비어있습니다.");
  }

  return text;
}

function savePost(geminiResponse, today, topic, options = {}) {
  const postsDir = options.postsDir || POSTS_DIR;
  const parsedPayload = parseGeneratedBlogPostResponse(geminiResponse, {
    fallbackFilename: `${today}-${topic.id}`,
    today,
  });

  if (!fs.existsSync(postsDir)) {
    fs.mkdirSync(postsDir, { recursive: true });
  }

  const coverAsset = ensureTopicCoverAsset(
    { ...topic, titleHint: parsedPayload.title || topic.titleHint },
    { posts: options.posts || getExistingPosts(), ...options.coverOptions }
  );
  const placeSources = loadOfficialPlaceSources();
  reportMissingOfficialPlaceSources(getMissingOfficialPlaceNames(topic, placeSources));
  const normalizedContent = createGeneratedPostMarkdown(parsedPayload, today, topic, coverAsset, {
    placeSources,
  });
  const filePath = path.join(postsDir, `${parsedPayload.filename}.md`);
  fs.writeFileSync(filePath, `${normalizedContent}\n`, "utf8");

  return { filename: parsedPayload.filename, filePath, coverImage: coverAsset.coverImage };
}

async function main() {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("환경변수 GEMINI_API_KEY가 설정되지 않았습니다.");
    }

    const today = getTodayInSeoul();
    const nowIso = getNowInSeoulIso();
    const posts = getExistingPosts();

    if (hasTodayInfoPost(posts, today)) {
      console.log("ℹ️ 오늘 날짜의 서울 정보글이 이미 있어 새 글을 만들지 않습니다.");
      return;
    }

    let topicQueue = loadTopicQueue({
      queueFilePath: TOPIC_QUEUE_FILE_PATH,
      seedTopics: SEOUL_BLOG_TOPICS,
      posts,
      nowIso,
    });
    topicQueue = await maybeReplenishTopicQueue(topicQueue, posts, nowIso);

    const nextTopic = selectNextPendingTopic(topicQueue);

    if (!nextTopic) {
      console.log("ℹ️ 사용 가능한 서울 정보글 주제가 남아있지 않습니다.");
      return;
    }

    console.log(`📋 오늘의 서울 정보글 주제: ${nextTopic.id}`);
    const geminiResponse = await generateBlogPost(nextTopic, today);
    const { filename, filePath, coverImage } = savePost(geminiResponse, today, nextTopic, { posts });
    topicQueue = markTopicAsUsed(topicQueue, nextTopic.id, nowIso);
    topicQueue.lastGeneratedAt = nowIso;
    writeTopicQueue(topicQueue, TOPIC_QUEUE_FILE_PATH);

    console.log("✅ 서울 정보글 생성 완료!");
    console.log(`📄 파일명: ${filename}.md`);
    console.log(`📂 경로: ${filePath}`);
    console.log(`🖼️ 커버 이미지: ${coverImage}`);
  } catch (error) {
    console.error("❌ 오류 발생:", error.message);
    console.log("기존 파일을 유지합니다.");

    if (shouldKeepExistingOnBlogGenerationFailure(undefined, error)) {
      console.warn("⚠️ BLOG_GENERATION_FAILURE_MODE=keep-existing 설정에 따라 배포를 계속 진행합니다.");
      return;
    }

    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  appendOfficialSourceLinks,
  fetchGeminiJson,
  generateBlogPost,
  getExistingPosts,
  getMissingOfficialPlaceNames,
  getNowInSeoulIso,
  getTodayInSeoul,
  hasTodayInfoPost,
  loadOfficialPlaceSources,
  main,
  maybeReplenishTopicQueue,
  createGeneratedPostMarkdown,
  parseGeneratedBlogPostResponse,
  reportMissingOfficialPlaceSources,
  resolveOfficialPlaceLinks,
  savePost,
  shouldKeepExistingOnBlogGenerationFailure,
};
