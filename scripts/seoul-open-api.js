/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");

const DEFAULT_REQUEST_POLICY = {
  timeoutMs: 30000,
  retryCount: 5,
  baseDelayMs: 2000,
  maxDelayMs: 60000,
};

function readNonNegativeNumber(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function resolveRequestPolicy(env, prefix) {
  return {
    timeoutMs: readNonNegativeNumber(env[`${prefix}_REQUEST_TIMEOUT_MS`], DEFAULT_REQUEST_POLICY.timeoutMs),
    retryCount: readNonNegativeNumber(env[`${prefix}_REQUEST_RETRY_COUNT`], DEFAULT_REQUEST_POLICY.retryCount),
    baseDelayMs: readNonNegativeNumber(
      env[`${prefix}_REQUEST_RETRY_BASE_DELAY_MS`],
      DEFAULT_REQUEST_POLICY.baseDelayMs
    ),
    maxDelayMs: readNonNegativeNumber(
      env[`${prefix}_REQUEST_RETRY_MAX_DELAY_MS`],
      DEFAULT_REQUEST_POLICY.maxDelayMs
    ),
  };
}

function getRetryDelayMs(attempt, { baseDelayMs, maxDelayMs }) {
  return Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
}

function createFetchError(message, { retryable = false, cause } = {}) {
  const error = new Error(message);
  error.retryable = retryable;

  if (cause) {
    error.cause = cause;
  }

  return error;
}

function formatFetchError(error) {
  const cause = error?.cause;
  const parts = [error?.message || "알 수 없는 네트워크 오류"];

  for (const [key, label] of [
    ["code", "code"],
    ["syscall", "syscall"],
    ["hostname", "host"],
    ["address", "address"],
    ["port", "port"],
  ]) {
    if (cause?.[key]) {
      parts.push(`${label}=${cause[key]}`);
    }
  }

  return parts.join(" ");
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function fetchSeoulOpenApiText(endpoint, { timeoutMs, fetchImpl = fetch }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, { signal: controller.signal });

    if (!response.ok) {
      throw createFetchError(`서울 Open API HTTP 오류: ${response.status} ${response.statusText}`, {
        retryable: response.status === 429 || response.status >= 500,
      });
    }

    return await response.text();
  } catch (error) {
    if (typeof error?.retryable === "boolean") {
      throw error;
    }

    const reason = controller.signal.aborted
      ? `응답 시간 초과 (${timeoutMs}ms)`
      : formatFetchError(error);

    throw createFetchError(`서울 Open API 네트워크 오류: ${reason}`, {
      retryable: true,
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function withRetry(task, policy, { label = "", wait = sleep, log = console.warn } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (error?.retryable !== true || attempt > policy.retryCount) {
        throw error;
      }

      const delayMs = getRetryDelayMs(attempt, policy);
      log(
        `⚠️ 서울 Open API 재시도 ${attempt}/${policy.retryCount}${label ? `: ${label}` : ""} (${error.message}), ${delayMs}ms 후 다시 시도합니다.`
      );
      await wait(delayMs);
    }
  }
}

function escapeWorkflowCommandData(value) {
  return String(value).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

function escapeWorkflowCommandProperty(value) {
  return escapeWorkflowCommandData(value).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

function reportCollectionFailure(
  { title, details },
  { env = process.env, log = console.log, appendFile = fs.appendFileSync } = {}
) {
  log(
    `::warning title=${escapeWorkflowCommandProperty(title)}::${escapeWorkflowCommandData(details.join("\n"))}`
  );

  if (env.GITHUB_STEP_SUMMARY) {
    const lines = [`### ⚠️ ${title}`, "", ...details.map((detail) => `- ${detail}`), "", ""];
    appendFile(env.GITHUB_STEP_SUMMARY, lines.join("\n"), "utf8");
  }
}

module.exports = {
  DEFAULT_REQUEST_POLICY,
  createFetchError,
  fetchSeoulOpenApiText,
  formatFetchError,
  getRetryDelayMs,
  reportCollectionFailure,
  resolveRequestPolicy,
  withRetry,
};
