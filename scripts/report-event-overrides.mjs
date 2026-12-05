// 빌드 로그에 행사 덮어쓰기(src/lib/event-overrides.ts) 알림을 남긴다. 알림이 있거나 읽기에 실패해도 빌드는 계속한다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  EVENT_FIELD_OVERRIDES,
  findEventOverrideNotices,
  formatEventOverrideNotice,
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
async function readOverriddenEvents() {
  const index = await readJson(path.join(eventsDir, "index.json"));
  if (!index || !Array.isArray(index.items)) {
    throw new Error("public/data/events/index.json을 읽지 못했습니다");
  }
  const ids = new Set(EVENT_FIELD_OVERRIDES.map((override) => override.eventId));
  const summaries = index.items.filter((item) => ids.has(item.id));
  return Promise.all(
    summaries.map(async (summary) => (await readJson(path.join(eventsDir, "items", `${summary.id}.json`))) ?? summary),
  );
}

try {
  const notices = findEventOverrideNotices(await readOverriddenEvents());
  for (const notice of notices) {
    warn(formatEventOverrideNotice(notice));
  }
  if (notices.length === 0) {
    console.log(`${PREFIX} 덮어쓰기 ${EVENT_FIELD_OVERRIDES.length}건 모두 그대로 씁니다. 알림 없음.`);
  }
} catch (error) {
  warn(`확인하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
}
