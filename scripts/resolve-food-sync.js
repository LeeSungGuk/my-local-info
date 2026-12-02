/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");

const FOOD_DIR = path.join(__dirname, "..", "public", "data", "food");

function getSeoulMonthKey(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return `${year}-${month}`;
}

function parseTimestamp(value) {
  const date = new Date(typeof value === "string" ? value : NaN);
  return Number.isNaN(date.getTime()) ? null : date;
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

// report.json is rewritten on every successful collection, while index.json keeps the
// previous collectedAt when the selected places did not change.
function readLastFoodCollectedAt(foodDir = FOOD_DIR) {
  const candidates = [
    parseTimestamp(readJson(path.join(foodDir, "report.json"))?.generatedAt),
    parseTimestamp(readJson(path.join(foodDir, "index.json"))?.source?.collectedAt),
  ].filter(Boolean);

  if (candidates.length === 0) {
    return null;
  }

  return new Date(Math.max(...candidates.map((date) => date.getTime())));
}

function decideFoodSync({ eventName, lastCollectedAt, now }) {
  if (eventName === "workflow_dispatch") {
    return { run: true, reason: "수동 실행이라 먹거리 데이터를 함께 수집합니다." };
  }

  if (!lastCollectedAt) {
    return { run: true, reason: "마지막 먹거리 수집 시각을 찾지 못해 수집합니다." };
  }

  const currentMonth = getSeoulMonthKey(now);
  const lastMonth = getSeoulMonthKey(lastCollectedAt);

  if (lastMonth !== currentMonth) {
    return {
      run: true,
      reason: `이번 달(${currentMonth}) 성공한 먹거리 수집이 없어 수집합니다. 마지막 성공: ${lastCollectedAt.toISOString()}`,
    };
  }

  return {
    run: false,
    reason: `이번 달(${currentMonth}) 먹거리 수집이 이미 끝나 건너뜁니다. 마지막 성공: ${lastCollectedAt.toISOString()}`,
  };
}

function main() {
  const decision = decideFoodSync({
    eventName: process.env.GITHUB_EVENT_NAME,
    lastCollectedAt: readLastFoodCollectedAt(),
    now: new Date(),
  });

  console.log(decision.reason);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `run_food=${decision.run}\n`, "utf8");
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  decideFoodSync,
  getSeoulMonthKey,
  readLastFoodCollectedAt,
};
