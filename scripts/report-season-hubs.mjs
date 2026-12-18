// 빌드 로그에 시즌 허브 알림을 남긴다(src/lib/season-hubs.ts). 알림이 있거나 읽기에 실패해도 빌드는 계속한다.
// 1. 일정 발표 전 허브의 다시 볼 날짜가 됐는데 기간이 아직 비어 있으면 알린다. 날짜는 빌드한 날(한국시간)이다.
// 2. eventId가 없는 단독 행사 허브의 행사가 행사 데이터에 들어오면, 허브에 eventId를 넣을 때라고 알린다(장소 목록 허브는 보지 않는다).
// --today=YYYY-MM-DD는 시험용으로 빌드한 날을 바꾼다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getTodayInSeoul } from "../src/lib/event-visibility.ts";
import {
  findSeasonHubEventCandidates,
  findSeasonHubsToRevisit,
  formatSeasonHubEventCandidate,
  formatSeasonHubRevisit,
  hasHubDates,
  SEASON_HUBS,
} from "../src/lib/season-hubs.ts";

const PREFIX = "[시즌 허브]";
const indexPath = path.join(process.cwd(), "public", "data", "events", "index.json");

function warn(message) {
  console.warn(`${PREFIX} ${message}`);
  if (process.env.GITHUB_ACTIONS === "true") {
    console.log(`::warning title=시즌 허브::${message}`);
  }
}

function readToday() {
  const arg = process.argv.slice(2).find((value) => value.startsWith("--today="));
  const today = arg?.slice("--today=".length);
  if (today === undefined) {
    return getTodayInSeoul();
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    throw new Error(`--today는 YYYY-MM-DD여야 합니다: ${today}`);
  }
  return today;
}

const today = readToday();
const unannounced = SEASON_HUBS.filter((hub) => !hasHubDates(hub.period)).length;
const revisits = findSeasonHubsToRevisit(today);
for (const revisit of revisits) {
  warn(formatSeasonHubRevisit(revisit));
}
if (unannounced > 0 && revisits.length === 0) {
  console.log(`${PREFIX} 일정 발표 전 허브 ${unannounced}개가 다시 볼 날짜 전입니다(${today}). 알림 없음.`);
}

try {
  const index = JSON.parse(await readFile(indexPath, "utf8"));
  if (!Array.isArray(index?.items)) {
    throw new Error("public/data/events/index.json에 items가 없습니다");
  }
  const candidates = findSeasonHubEventCandidates(index.items);
  for (const candidate of candidates) {
    warn(formatSeasonHubEventCandidate(candidate));
  }
  if (candidates.length === 0) {
    // 장소 목록 허브는 대표 행사가 없어 세지 않는다.
    const unlinked = SEASON_HUBS.filter((hub) => hub.eventSearchTerms !== undefined).length;
    console.log(`${PREFIX} eventId가 없는 허브 ${unlinked}개의 행사가 행사 데이터에 없습니다. 알림 없음.`);
  }
} catch (error) {
  warn(`행사 데이터를 확인하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
}
