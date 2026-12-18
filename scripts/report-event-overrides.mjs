// 빌드 로그에 행사 덮어쓰기·문장 지우기(src/lib/event-overrides.ts) 알림을 남긴다. 알림이 있거나 읽기에 실패해도 빌드는 계속한다.
// 지우는 문장은 매 빌드 로그에 적고, 규칙이 없는 관리 요청 같은 문장은 지우지 않고 알리기만 한다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  EVENT_FIELD_OVERRIDES,
  EVENT_TEXT_REMOVALS,
  findEventOverrideNotices,
  findEventTextRemovalNotices,
  findSuspectedAdminRequests,
  formatEventOverrideNotice,
  formatEventTextRemoval,
  formatEventTextRemovalNotice,
  formatSuspectedAdminRequest,
} from "../src/lib/event-overrides.ts";

const PREFIX = "[행사 덮어쓰기]";
const eventsDir = path.join(process.cwd(), "public", "data", "events");

async function readJson(filePath) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}

function warn(message) {
  console.warn(`${PREFIX} ${message}`);
  if (process.env.GITHUB_ACTIONS === "true") {
    console.log(`::warning title=행사 덮어쓰기::${message}`);
  }
}

// 상세 페이지는 index.json에 있는 행사만 만들고, 값은 items/{id}.json을 먼저 읽는다(seoul-events.ts getEventById와 같다).
async function readEvents() {
  const index = await readJson(path.join(eventsDir, "index.json"));
  if (!index || !Array.isArray(index.items)) {
    throw new Error("public/data/events/index.json을 읽지 못했습니다");
  }
  return Promise.all(
    index.items.map(async (summary) => (await readJson(path.join(eventsDir, "items", `${summary.id}.json`))) ?? summary),
  );
}

try {
  const events = await readEvents();
  const removalNotices = findEventTextRemovalNotices(events);
  const notices = [
    ...findEventOverrideNotices(events).map(formatEventOverrideNotice),
    ...removalNotices.map(formatEventTextRemovalNotice),
    ...findSuspectedAdminRequests(events).map(formatSuspectedAdminRequest),
  ];
  for (const removal of EVENT_TEXT_REMOVALS.filter((item) => !removalNotices.some((notice) => notice.removal === item))) {
    console.log(`${PREFIX} ${formatEventTextRemoval(removal)}`);
  }
  for (const notice of notices) {
    warn(notice);
  }
  if (notices.length === 0) {
    console.log(
      `${PREFIX} 덮어쓰기 ${EVENT_FIELD_OVERRIDES.length}건, 문장 지우기 ${EVENT_TEXT_REMOVALS.length}건 모두 그대로 씁니다. 알림 없음.`,
    );
  }
} catch (error) {
  warn(`확인하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
}
