/* eslint-disable @typescript-eslint/no-require-imports */
// 빌드 전에 지금 보이는 행사의 포스터를 받아 public/event-posters에 둔다.
// 원본(culture.seoul.go.kr)은 robots.txt가 이미지 경로를 막아 검색엔진이 포스터를 열지 못한다.
// 폴더는 git에 넣지 않고 배포 워크플로의 캐시로 이어 쓴다. 이미 받은 포스터는 다시 받지 않고, 끝난 행사의 포스터는 지운다.
// 받지 못해도 빌드는 계속한다. 그 행사의 JSON-LD에는 image가 빠진다.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const sharp = require("sharp");
const {
  createFetchError,
  formatFetchError,
  reportCollectionFailure,
  resolveRequestPolicy,
  withRetry,
} = require("./seoul-open-api.js");
const { filterVisibleEvents, getTodayInSeoul } = require("../src/lib/event-visibility.ts");
const {
  EVENT_POSTER_DIRECTORY,
  EVENT_POSTER_MANIFEST,
  readEventPosterManifest,
} = require("../src/lib/event-poster.ts");

const ROOT = path.resolve(__dirname, "..");
const POSTER_REQUEST_POLICY = { timeoutMs: 15000, retryCount: 3, baseDelayMs: 1000, maxDelayMs: 8000 };
const POSTER_HOSTS = new Set(["culture.seoul.go.kr"]);
const MAX_POSTER_BYTES = 15 * 1024 * 1024;
const CONCURRENCY = 6;
// 응답을 하나도 받지 못한 요청이 이만큼 이어지면 원본 서버가 이 러너를 막은 것으로 보고 그 실행의 나머지 요청을 건너뛴다.
const UNREACHABLE_AFTER = 3;
const EVENT_ID = /^[A-Za-z0-9_-]+$/;
const IMAGE_TYPES = [
  { ext: "jpg", matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  { ext: "png", matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: "gif", matches: (bytes) => bytes.subarray(0, 4).toString("latin1") === "GIF8" },
  {
    ext: "webp",
    matches: (bytes) => bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP",
  },
];

function parsePosterUrl(imageUrl) {
  try {
    const url = new URL(String(imageUrl || "").trim());
    return url.protocol === "https:" && POSTER_HOSTS.has(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

async function downloadPoster(url, { timeoutMs, fetchImpl, signal }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response;
    try {
      response = await fetchImpl(url, { signal: AbortSignal.any([controller.signal, signal]) });
    } catch (error) {
      const reason = controller.signal.aborted ? `연결 시간 초과 (${timeoutMs}ms)` : formatFetchError(error);
      const unreachable = createFetchError(`원본 서버 연결 실패: ${reason}`, { retryable: true, cause: error });
      unreachable.unreachable = true;
      throw unreachable;
    }

    if (!response.ok) {
      throw createFetchError(`HTTP ${response.status}`, {
        retryable: response.status === 429 || response.status >= 500,
      });
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      throw createFetchError(`이미지가 아닌 응답 (${contentType || "content-type 없음"})`);
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_POSTER_BYTES) {
      throw createFetchError(`허용되지 않는 크기 (${bytes.length} bytes)`);
    }

    return bytes;
  } catch (error) {
    if (typeof error?.retryable === "boolean") {
      throw error;
    }

    const reason = controller.signal.aborted ? `응답 시간 초과 (${timeoutMs}ms)` : formatFetchError(error);
    throw createFetchError(`네트워크 오류: ${reason}`, { retryable: true, cause: error });
  } finally {
    clearTimeout(timeout);
  }
}

async function describePoster(bytes) {
  const type = IMAGE_TYPES.find(({ matches }) => matches(bytes));
  if (!type) {
    throw new Error("알 수 없는 이미지 형식");
  }

  const { width, height } = await sharp(bytes).metadata();
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw new Error("이미지 크기를 읽지 못함");
  }

  return { ext: type.ext, width, height };
}

function writeFileAtomic(target, contents) {
  const temporary = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, contents);
  fs.renameSync(temporary, target);
}

async function mapWithConcurrency(items, limit, task) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next];
      next += 1;
      await task(item);
    }
  });
  await Promise.all(workers);
}

async function fetchEventPosters({
  publicDir = path.join(ROOT, "public"),
  today = getTodayInSeoul(),
  env = process.env,
  fetchImpl = fetch,
  wait,
  log = console.log,
  warn = console.warn,
} = {}) {
  const directory = path.join(publicDir, EVENT_POSTER_DIRECTORY);
  const manifestPath = path.join(directory, EVENT_POSTER_MANIFEST);
  const policy = resolveRequestPolicy(env, "EVENT_POSTERS", POSTER_REQUEST_POLICY);
  const indexPath = path.join(publicDir, "data", "events", "index.json");
  const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const events = filterVisibleEvents(Array.isArray(index.items) ? index.items : [], today);
  const previous = readEventPosterManifest(publicDir);
  const manifest = {};
  const result = { events: events.length, downloaded: 0, reused: 0, noImage: 0, failed: [], skipped: 0, removed: 0 };
  const origin = { failuresInARow: 0, reason: "", giveUp: new AbortController() };
  const unreachableFailures = [];
  const skippedError = () => {
    const error = createFetchError("원본 서버 연결 실패로 건너뜀");
    error.unreachable = true;
    return error;
  };

  const attemptDownload = async (url) => {
    if (origin.giveUp.signal.aborted) {
      throw skippedError();
    }

    try {
      const bytes = await downloadPoster(url, { timeoutMs: policy.timeoutMs, fetchImpl, signal: origin.giveUp.signal });
      origin.failuresInARow = 0;
      return bytes;
    } catch (error) {
      if (!error.unreachable) {
        origin.failuresInARow = 0;
      } else if (!origin.giveUp.signal.aborted && ++origin.failuresInARow >= UNREACHABLE_AFTER) {
        origin.reason = error.message;
        origin.giveUp.abort();
      }
      throw origin.giveUp.signal.aborted ? skippedError() : error;
    }
  };

  fs.mkdirSync(directory, { recursive: true });

  await mapWithConcurrency(events, CONCURRENCY, async (event) => {
    const sourceUrl = parsePosterUrl(event.imageUrl);
    if (!EVENT_ID.test(String(event.id || "")) || !sourceUrl) {
      result.noImage += 1;
      return;
    }

    const cached = previous[event.id];
    if (cached && cached.sourceUrl === event.imageUrl && fs.existsSync(path.join(directory, cached.file))) {
      manifest[event.id] = cached;
      result.reused += 1;
      return;
    }

    try {
      const bytes = await withRetry(() => attemptDownload(sourceUrl), policy, {
        subject: "행사 포스터",
        label: event.id,
        log: warn,
        ...(wait ? { wait } : {}),
      });
      const { ext, width, height } = await describePoster(bytes);
      const file = `${event.id}-${createHash("sha256").update(event.imageUrl).digest("hex").slice(0, 10)}.${ext}`;
      writeFileAtomic(path.join(directory, file), bytes);
      manifest[event.id] = { sourceUrl: event.imageUrl, file, width, height };
      result.downloaded += 1;
    } catch (error) {
      (error.unreachable ? unreachableFailures : result.failed).push({ id: event.id, reason: error.message });
    }
  });

  if (origin.giveUp.signal.aborted) {
    result.skipped = unreachableFailures.length;
  } else {
    result.failed.push(...unreachableFailures);
  }

  const sortedManifest = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  writeFileAtomic(manifestPath, `${JSON.stringify(sortedManifest, null, 2)}\n`);

  const keep = new Set([EVENT_POSTER_MANIFEST, ...Object.values(manifest).map((poster) => poster.file)]);
  for (const name of fs.readdirSync(directory)) {
    if (!keep.has(name)) {
      fs.rmSync(path.join(directory, name), { recursive: true, force: true });
      result.removed += 1;
    }
  }

  log(
    `행사 포스터: 대상 행사 ${result.events}개, 받은 포스터 ${result.downloaded + result.reused}개 ` +
      `(새로 받음 ${result.downloaded}, 캐시 ${result.reused}), 못 받은 포스터 ${result.failed.length + result.skipped}개` +
      `${result.skipped > 0 ? ` (원본 서버 연결 실패로 건너뜀 ${result.skipped})` : ""}, ` +
      `원본 이미지 없음 ${result.noImage}개, 지운 파일 ${result.removed}개`
  );

  if (result.skipped > 0) {
    reportCollectionFailure(
      {
        title: "행사 포스터 원본 서버에 연결하지 못했습니다",
        details: [
          `원본 서버 연결 실패로 ${result.skipped}건 건너뜀 (원인: ${origin.reason}). 그 행사의 JSON-LD image를 빼고, 캐시에 있는 포스터는 그대로 씁니다.`,
        ],
      },
      { env, log }
    );
  }

  if (result.failed.length > 0) {
    reportCollectionFailure(
      {
        title: "행사 포스터 일부를 받지 못했습니다",
        details: result.failed.map(({ id, reason }) => `${id}: ${reason} (JSON-LD image를 뺍니다)`),
      },
      { env, log }
    );
  }

  return result;
}

if (require.main === module) {
  fetchEventPosters()
    .catch((error) => {
      // 포스터는 검색 결과 보조 정보라 실패해도 빌드를 멈추지 않는다. 목록 파일이 없으면 모든 행사에서 image가 빠진다.
      console.warn(`::warning title=행사 포스터를 받지 못했습니다::${error.message}`);
    })
    .finally(() => {
      // fetch(undici)는 막힌 서버에 연결을 하나씩 10초씩 시도하고, abort한 요청의 연결 시도도 끝까지 남긴다. 할 일은 끝났으니 기다리지 않는다.
      process.stdout.write("", () => process.stderr.write("", () => process.exit(0)));
    });
}

module.exports = { fetchEventPosters };
