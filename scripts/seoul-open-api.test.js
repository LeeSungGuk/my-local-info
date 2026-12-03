/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");

const {
  DEFAULT_REQUEST_POLICY,
  createFetchError,
  fetchSeoulOpenApiText,
  getRetryDelayMs,
  reportCollectionFailure,
  resolveRequestPolicy,
  withRetry,
} = require("./seoul-open-api.js");

const quietOptions = (waits) => ({ wait: async (ms) => waits.push(ms), log: () => {} });

function connectTimeoutError() {
  const cause = Object.assign(new Error("Connect Timeout Error"), { code: "UND_ERR_CONNECT_TIMEOUT" });
  return new TypeError("fetch failed", { cause });
}

test("doubles the retry delay per attempt and caps it at the max delay", () => {
  const policy = { baseDelayMs: 2000, maxDelayMs: 10000 };

  assert.deepEqual(
    [1, 2, 3, 4, 5].map((attempt) => getRetryDelayMs(attempt, policy)),
    [2000, 4000, 8000, 10000, 10000]
  );
});

test("defaults to more retries than before and reads per-script overrides", () => {
  assert.deepEqual(resolveRequestPolicy({}, "FOOD"), DEFAULT_REQUEST_POLICY);
  assert.ok(DEFAULT_REQUEST_POLICY.retryCount > 2);

  assert.deepEqual(
    resolveRequestPolicy(
      {
        FOOD_REQUEST_TIMEOUT_MS: "60000",
        FOOD_REQUEST_RETRY_COUNT: "0",
        FOOD_REQUEST_RETRY_BASE_DELAY_MS: "500",
        FOOD_REQUEST_RETRY_MAX_DELAY_MS: "not-a-number",
        EVENTS_REQUEST_RETRY_COUNT: "9",
      },
      "FOOD"
    ),
    { timeoutMs: 60000, retryCount: 0, baseDelayMs: 500, maxDelayMs: DEFAULT_REQUEST_POLICY.maxDelayMs }
  );

  const posterDefaults = { timeoutMs: 15000, retryCount: 3, baseDelayMs: 1000, maxDelayMs: 8000 };
  assert.deepEqual(resolveRequestPolicy({}, "EVENT_POSTERS", posterDefaults), posterDefaults);
  assert.equal(
    resolveRequestPolicy({ EVENT_POSTERS_REQUEST_RETRY_COUNT: "1" }, "EVENT_POSTERS", posterDefaults).retryCount,
    1
  );
});

test("retries retryable errors with exponential backoff until the task succeeds", async () => {
  const waits = [];
  let calls = 0;

  const result = await withRetry(
    async () => {
      calls += 1;
      if (calls < 4) {
        throw createFetchError("temporary", { retryable: true });
      }
      return "ok";
    },
    { retryCount: 5, baseDelayMs: 1000, maxDelayMs: 60000 },
    quietOptions(waits)
  );

  assert.equal(result, "ok");
  assert.equal(calls, 4);
  assert.deepEqual(waits, [1000, 2000, 4000]);
});

test("gives up after the configured retry count and rethrows the last error", async () => {
  const waits = [];
  let calls = 0;

  await assert.rejects(
    withRetry(
      async () => {
        calls += 1;
        throw createFetchError(`attempt ${calls}`, { retryable: true });
      },
      { retryCount: 3, baseDelayMs: 100, maxDelayMs: 60000 },
      quietOptions(waits)
    ),
    /attempt 4/
  );

  assert.equal(calls, 4);
  assert.deepEqual(waits, [100, 200, 400]);
});

test("does not retry non-retryable errors such as Open API error codes", async () => {
  const waits = [];
  let calls = 0;

  await assert.rejects(
    withRetry(
      async () => {
        calls += 1;
        throw createFetchError("서울 Open API 응답 오류: INFO-100 인증키가 유효하지 않습니다.");
      },
      { retryCount: 5, baseDelayMs: 100, maxDelayMs: 60000 },
      quietOptions(waits)
    ),
    /INFO-100/
  );

  assert.equal(calls, 1);
  assert.deepEqual(waits, []);
});

test("treats undici connect timeouts as retryable network errors", async () => {
  const error = await fetchSeoulOpenApiText("http://example.test/", {
    timeoutMs: 1000,
    fetchImpl: async () => {
      throw connectTimeoutError();
    },
  }).catch((caught) => caught);

  assert.equal(error.retryable, true);
  assert.match(error.message, /code=UND_ERR_CONNECT_TIMEOUT/);
});

test("aborts a slow response after the timeout and marks it retryable", async () => {
  const error = await fetchSeoulOpenApiText("http://example.test/", {
    timeoutMs: 10,
    fetchImpl: (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }),
  }).catch((caught) => caught);

  assert.equal(error.retryable, true);
  assert.match(error.message, /응답 시간 초과 \(10ms\)/);
});

test("aborts a response body that stalls after headers arrive", async () => {
  const error = await fetchSeoulOpenApiText("http://example.test/", {
    timeoutMs: 10,
    fetchImpl: async (_url, { signal }) => ({
      ok: true,
      text: () =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    }),
  }).catch((caught) => caught);

  assert.equal(error.retryable, true);
  assert.match(error.message, /응답 시간 초과/);
});

test("retries HTTP 429 and 5xx but not other HTTP errors", async () => {
  const statusError = (status) =>
    fetchSeoulOpenApiText("http://example.test/", {
      timeoutMs: 1000,
      fetchImpl: async () => ({ ok: false, status, statusText: "status" }),
    }).catch((caught) => caught);

  assert.equal((await statusError(429)).retryable, true);
  assert.equal((await statusError(503)).retryable, true);
  assert.equal((await statusError(404)).retryable, false);
});

test("retries a connect timeout end to end and returns the later response", async () => {
  const waits = [];
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) {
      throw connectTimeoutError();
    }
    return { ok: true, text: async () => "body" };
  };

  const text = await withRetry(
    () => fetchSeoulOpenApiText("http://example.test/", { timeoutMs: 1000, fetchImpl }),
    { retryCount: 5, baseDelayMs: 2000, maxDelayMs: 60000 },
    quietOptions(waits)
  );

  assert.equal(text, "body");
  assert.deepEqual(waits, [2000]);
});

test("writes a GitHub Actions warning and step summary for a failed collection", () => {
  const logs = [];
  const appended = [];

  reportCollectionFailure(
    { title: "서울시 먹거리 데이터 수집 실패", details: ["실패 원인: 100% 실패", "기존 데이터 300건을 유지합니다."] },
    {
      env: { GITHUB_STEP_SUMMARY: "/tmp/summary.md" },
      log: (line) => logs.push(line),
      appendFile: (filePath, content) => appended.push({ filePath, content }),
    }
  );

  assert.deepEqual(logs, [
    "::warning title=서울시 먹거리 데이터 수집 실패::실패 원인: 100%25 실패%0A기존 데이터 300건을 유지합니다.",
  ]);
  assert.equal(appended.length, 1);
  assert.equal(appended[0].filePath, "/tmp/summary.md");
  assert.match(appended[0].content, /### ⚠️ 서울시 먹거리 데이터 수집 실패/);
  assert.match(appended[0].content, /- 실패 원인: 100% 실패/);
});

test("skips the step summary when GITHUB_STEP_SUMMARY is not set", () => {
  const appended = [];

  reportCollectionFailure(
    { title: "서울시 행사 데이터 수집 실패", details: ["실패 원인: timeout"] },
    { env: {}, log: () => {}, appendFile: () => appended.push(true) }
  );

  assert.equal(appended.length, 0);
});
