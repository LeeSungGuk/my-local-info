// 빌드 로그에 시즌 허브 알림을 남긴다(src/lib/season-hubs.ts). 알림이 있거나 읽기에 실패해도 빌드는 계속한다.
// eventId가 없는 단독 행사 허브의 행사가 행사 데이터에 들어오면, 허브에 eventId를 넣을 때라고 알린다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { findSeasonHubEventCandidates, formatSeasonHubEventCandidate, SEASON_HUBS } from "../src/lib/season-hubs.ts";

const PREFIX = "[시즌 허브]";
const indexPath = path.join(process.cwd(), "public", "data", "events", "index.json");

function warn(message) {
  console.warn(`${PREFIX} ${message}`);
  if (process.env.GITHUB_ACTIONS === "true") {
    console.log(`::warning title=시즌 허브::${message}`);
  }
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
    const unlinked = SEASON_HUBS.filter((hub) => hub.eventId === undefined).length;
    console.log(`${PREFIX} eventId가 없는 허브 ${unlinked}개의 행사가 행사 데이터에 없습니다. 알림 없음.`);
  }
} catch (error) {
  warn(`행사 데이터를 확인하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
}
