import { getTodayInSeoul } from "@/lib/event-visibility";
import { getAllPosts } from "@/lib/posts";
import { buildRssXml, collectRssItems } from "@/lib/rss";
import { SEASON_HUBS } from "@/lib/season-hubs";
import { getAllEvents, getEventById } from "@/lib/seoul-events";

export const dynamic = "force-static";

// 네이버 서치어드바이저에 제출할 RSS. 정적 export라 빌드한 날(한국시간) 기준으로 out/rss.xml이 된다.
export async function GET() {
  const events = await Promise.all((await getAllEvents()).map((event) => getEventById(event.id)));
  const items = collectRssItems({
    posts: getAllPosts(),
    events: events.filter((event) => event !== null),
    hubs: SEASON_HUBS,
    today: getTodayInSeoul(),
  });

  return new Response(buildRssXml(items, new Date()), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
