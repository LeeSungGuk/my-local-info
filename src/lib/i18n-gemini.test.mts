import assert from "node:assert/strict";
import test from "node:test";
import { buildTranslationInstruction, createGeminiTranslator } from "./i18n-gemini.ts";
import { FatalTranslatorError, RateLimitError, SpendingCapError, type TranslatorRequest } from "./i18n-translate.ts";

const TEST_KEY = "test-key-not-real";

const request: TranslatorRequest = {
  localeCode: "en",
  markdown: false,
  items: [{ id: "0", source: "종로구 행사" }],
  glossary: [{ ko: "종로구", name: "Jongno-gu" }],
};

function fakeFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

function okBody(text: string, extra: Record<string, unknown> = {}) {
  return {
    candidates: [{ finishReason: "STOP", content: { parts: [{ text: "생각 중", thought: true }, { text }] }, ...extra }],
    usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 30, thoughtsTokenCount: 10 },
  };
}

test("the request sends the key only in a header and asks for JSON with the translation rules and glossary", async () => {
  const { fetchImpl, calls } = fakeFetch(200, okBody('{"items":[{"id":"0","text":"Jongno-gu events"}]}'));
  await createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl })(request);

  const [{ url, init }] = calls;
  assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent");
  assert.ok(!url.includes(TEST_KEY));
  assert.equal((init.headers as Record<string, string>)["x-goog-api-key"], TEST_KEY);

  const body = JSON.parse(String(init.body));
  assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: "low" });
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), { items: [{ id: "0", text: "종로구 행사" }] });
  const instruction = body.systemInstruction.parts[0].text;
  assert.match(instruction, /from Korean into English/);
  assert.match(instruction, /- 종로구 → Jongno-gu/);
  assert.match(instruction, /\{email\}/);
});

test("the response keeps only the answer parts and reports tokens with thinking counted as output", async () => {
  const { fetchImpl } = fakeFetch(200, okBody('{"items":[{"id":"0","text":"Jongno-gu events"}]}'));
  const response = await createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl })(request);

  assert.deepEqual(response, {
    items: [{ id: "0", text: "Jongno-gu events" }],
    usage: { inputTokens: 120, outputTokens: 40 },
  });
});

test("a malformed, truncated, or blocked answer comes back with no translations so the check retranslates", async () => {
  for (const body of [
    okBody("not json"),
    okBody('{"items":[{"id":0,"text":"x"}]}'),
    okBody('{"items":[{"id":"0","text":"cut'),
    okBody('{"items":[{"id":"0","text":"x"}]}', { finishReason: "MAX_TOKENS" }),
    { candidates: [] },
  ]) {
    const { fetchImpl } = fakeFetch(200, body);
    const response = await createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl })(request);
    assert.deepEqual(response.items, []);
  }
});

test("429 becomes a rate limit with the server's delay, and a per-day quota is marked daily", async () => {
  const perMinute = fakeFetch(429, {
    error: {
      status: "RESOURCE_EXHAUSTED",
      message: "Quota exceeded",
      details: [
        { "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: "GenerateRequestsPerMinutePerProjectPerModel" }] },
        { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "37s" },
      ],
    },
  });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: perMinute.fetchImpl })(request), (error) => {
    assert.ok(error instanceof RateLimitError);
    assert.equal(error.retryAfterMs, 37_000);
    assert.equal(error.daily, false);
    return true;
  });

  const perDay = fakeFetch(429, {
    error: { details: [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel" }] }] },
  });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: perDay.fetchImpl })(request), (error) => {
    assert.ok(error instanceof RateLimitError);
    assert.equal(error.daily, true);
    return true;
  });

  const header = fakeFetch(429, {}, { "retry-after": "5" });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: header.fetchImpl })(request), (error) => {
    assert.ok(error instanceof RateLimitError);
    assert.equal(error.retryAfterMs, 5_000);
    return true;
  });
});

test("a 429 for the monthly spending cap is not a rate limit to wait out", async () => {
  // 2026-12-18 일괄 번역에서 받은 응답 모양(본문 문구 그대로).
  const capped = fakeFetch(429, {
    error: {
      code: 429,
      status: "RESOURCE_EXHAUSTED",
      message:
        "Your project is temporarily rate-limited to prevent exceeding its monthly spending cap. Please raise your project spend cap or wait before retrying.",
    },
  });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: capped.fetchImpl })(request), (error) => {
    assert.ok(error instanceof SpendingCapError);
    assert.ok(!(error instanceof RateLimitError));
    assert.match(error.message, /^Gemini 429 RESOURCE_EXHAUSTED: .*monthly spending cap/);
    assert.ok(!error.message.includes(TEST_KEY));
    return true;
  });

  // 보통 요청 한도 429는 그대로 기다리는 한도로 본다.
  const perMinute = fakeFetch(429, { error: { status: "RESOURCE_EXHAUSTED", message: "Resource has been exhausted (e.g. check quota)." } });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: perMinute.fetchImpl })(request), (error) => {
    assert.ok(error instanceof RateLimitError);
    return true;
  });
});

test("key and model errors are fatal, server errors are transient, and neither message contains the key", async () => {
  const forbidden = fakeFetch(403, { error: { status: "PERMISSION_DENIED", message: "API key not valid." } });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: forbidden.fetchImpl })(request), (error) => {
    assert.ok(error instanceof FatalTranslatorError);
    assert.equal(error.message, "Gemini 403 PERMISSION_DENIED: API key not valid.");
    return true;
  });

  const unavailable = fakeFetch(503, { error: { status: "UNAVAILABLE" } });
  await assert.rejects(createGeminiTranslator({ apiKey: TEST_KEY, fetchImpl: unavailable.fetchImpl })(request), (error) => {
    assert.ok(error instanceof Error && !(error instanceof FatalTranslatorError) && !(error instanceof RateLimitError));
    assert.ok(!error.message.includes(TEST_KEY));
    return true;
  });

  assert.throws(() => createGeminiTranslator({ apiKey: "" }), FatalTranslatorError);
});

test("Traditional Chinese follows Taiwan usage, and a retry lists the previous problems", () => {
  const instruction = buildTranslationInstruction({
    ...request,
    localeCode: "zh-hant",
    glossary: [{ ko: "종로구", name: "钟路区", fromSimplified: true }],
    problems: ["숫자가 빠졌거나 바뀌었습니다: 3,000"],
  });

  assert.match(instruction, /Traditional Chinese \(Taiwan usage\)/);
  assert.match(instruction, /首爾/);
  assert.match(instruction, /- 종로구 → 钟路区 \(Simplified\)/);
  assert.match(instruction, /- 숫자가 빠졌거나 바뀌었습니다: 3,000/);
  assert.doesNotMatch(buildTranslationInstruction(request), /首爾/);
  assert.throws(() => buildTranslationInstruction({ ...request, localeCode: "ko" }), FatalTranslatorError);
});
