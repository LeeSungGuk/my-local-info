import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { buildEventJsonLd, parseEventPrice, type EventJsonLdSource } from "./event-json-ld.ts";

const ISO_DATE_OR_KST_DATETIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}\+09:00)?$/;

// Google 이벤트 리치 결과의 필수 항목(name, startDate, location)과 이 사이트가 채우기로 한 권장 항목을 본다
function findMissingFields(event: NonNullable<ReturnType<typeof buildEventJsonLd>>) {
  const missing: string[] = [];
  const nonEmpty = (value: unknown) => typeof value === "string" && value.trim().length > 0;

  if (event["@type"] !== "Event") missing.push("@type");
  if (!nonEmpty(event.name)) missing.push("name");
  if (!ISO_DATE_OR_KST_DATETIME.test(event.startDate ?? "")) missing.push("startDate");
  if (event.location["@type"] !== "Place" || !nonEmpty(event.location.name)) missing.push("location.name");
  if (
    event.location.address["@type"] !== "PostalAddress" ||
    event.location.address.addressRegion !== "서울특별시" ||
    event.location.address.addressCountry !== "KR"
  ) {
    missing.push("location.address");
  }

  if (!ISO_DATE_OR_KST_DATETIME.test(event.endDate ?? "")) missing.push("endDate");
  if (event.eventStatus !== "https://schema.org/EventScheduled") missing.push("eventStatus");
  if (event.eventAttendanceMode !== "https://schema.org/OfflineEventAttendanceMode") {
    missing.push("eventAttendanceMode");
  }
  if (!nonEmpty(event.description)) missing.push("description");
  if (!/^https:\/\/seoulcities\.net\/events\/[^/]+\/$/.test(event.url ?? "")) missing.push("url");
  if (
    event.offers &&
    (!/^\d+$/.test(event.offers.price) ||
      event.offers.priceCurrency !== "KRW" ||
      !event.offers.url.startsWith("https://"))
  ) {
    missing.push("offers");
  }
  if (event.organizer && !nonEmpty(event.organizer.name)) missing.push("organizer.name");

  return missing;
}

const baseEvent: EventJsonLdSource = {
  id: "seoul-event-1",
  title: "재즈 공연",
  district: "영등포구",
  venue: "영등포아트홀",
  startDate: "2026-12-22",
  endDate: "2026-12-22",
  timeText: "19:30",
  fee: "전석 50,000원",
  isFree: false,
  organizer: "서울문화재단",
  posterUrl: "https://seoulcities.net/event-posters/seoul-event-1-0123456789.jpg",
  detailUrl: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160341&menuNo=200008",
  summary: "영등포구 · 영등포아트홀에서 열리는 콘서트 행사입니다.",
};

function build(overrides: Partial<EventJsonLdSource> = {}) {
  const event = buildEventJsonLd({ ...baseEvent, ...overrides });
  assert.ok(event, "event json-ld is built");
  return event;
}

test("event json-ld carries required and recommended rich result fields", () => {
  const event = build();

  assert.deepEqual(findMissingFields(event), []);
  assert.deepEqual(event, {
    "@type": "Event",
    name: "재즈 공연",
    startDate: "2026-12-22T19:30:00+09:00",
    endDate: "2026-12-22",
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: "영등포아트홀",
      address: {
        "@type": "PostalAddress",
        addressLocality: "영등포구",
        addressRegion: "서울특별시",
        addressCountry: "KR",
      },
    },
    image: ["https://seoulcities.net/event-posters/seoul-event-1-0123456789.jpg"],
    url: "https://seoulcities.net/events/seoul-event-1/",
    description: "영등포구 · 영등포아트홀에서 열리는 콘서트 행사입니다.",
    organizer: { "@type": "Organization", name: "서울문화재단" },
    offers: {
      "@type": "Offer",
      price: "50000",
      priceCurrency: "KRW",
      url: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160341&menuNo=200008",
    },
  });
});

test("event dates use a +09:00 time only when the time text is a plain time or range", () => {
  assert.deepEqual(
    (({ startDate, endDate }) => ({ startDate, endDate }))(
      build({ startDate: "2026-12-01", endDate: "2026-12-31", timeText: " 10:00~18:00 " }),
    ),
    { startDate: "2026-12-01T10:00:00+09:00", endDate: "2026-12-31T18:00:00+09:00" },
  );
  assert.equal(build({ timeText: "9:00 ~ 21:00" }).startDate, "2026-12-22T09:00:00+09:00");

  for (const timeText of ["", "토 15:00", "평일 19:30, 주말 15:00", "프로그램별 상이", "10: 00~18:00", "25:00"]) {
    const event = build({ timeText });
    assert.equal(event.startDate, "2026-12-22", `start date only for "${timeText}"`);
    assert.equal(event.endDate, "2026-12-22", `end date only for "${timeText}"`);
  }

  const overnight = build({ timeText: "18:00~02:00" });
  assert.equal(overnight.startDate, "2026-12-22T18:00:00+09:00");
  assert.equal(overnight.endDate, "2026-12-22", "end time before start time is not trusted");
});

test("event price is read only when the fee text is one certain amount", () => {
  const cases: [Pick<EventJsonLdSource, "fee" | "isFree">, string | null][] = [
    [{ isFree: true, fee: "무료" }, "0"],
    [{ isFree: true, fee: "전석 무료" }, "0"],
    [{ isFree: true, fee: "전석초대" }, "0"],
    [{ isFree: true, fee: "무료(일부 프로그램 유료)" }, null],
    [{ isFree: false, fee: "20,000원" }, "20000"],
    [{ isFree: false, fee: "정가 30,000원" }, "30000"],
    [{ isFree: false, fee: " 전석 2만원" }, "20000"],
    [{ isFree: false, fee: "1만5천원" }, "15000"],
    [{ isFree: false, fee: "R석 70,000원 S석 50,000원" }, null],
    [{ isFree: false, fee: "전석 20,000원 (협회 회원 50% 할인)" }, null],
    [{ isFree: false, fee: "팀당 3,000원" }, null],
    [{ isFree: false, fee: "요금 정보 없음" }, null],
  ];

  for (const [event, price] of cases) {
    assert.equal(parseEventPrice(event), price, event.fee);
  }

  assert.deepEqual(build({ isFree: true, fee: "무료" }).offers, {
    "@type": "Offer",
    price: "0",
    priceCurrency: "KRW",
    url: baseEvent.detailUrl,
  });
  assert.equal("offers" in build({ fee: "R석 70,000원 S석 50,000원" }), false);
});

test("offer url is the official https detail page, else this site's event page", () => {
  assert.equal(
    build({ detailUrl: " https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=1 " }).offers?.url,
    "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=1",
  );

  const fallbacks = [
    "",
    "  ",
    "http://culture.seoul.go.kr/view.do?cultcode=1",
    "culture.seoul.go.kr/view.do",
    "https://",
    "https://localhost/x",
    "javascript:alert(1)",
  ];
  for (const detailUrl of fallbacks) {
    assert.equal(
      build({ detailUrl }).offers?.url,
      "https://seoulcities.net/events/seoul-event-1/",
      `fallback for "${detailUrl}"`,
    );
  }
});

test("event json-ld leaves out placeholder organizer, district, and image values", () => {
  const event = build({ organizer: "기타", district: "서울특별시", posterUrl: null });

  assert.equal("organizer" in event, false);
  assert.equal("image" in event, false);
  assert.equal("addressLocality" in event.location.address, false);
  assert.equal("organizer" in build({ organizer: "주최 정보 없음" }), false);
  assert.equal(build({ description: "원문 설명" }).description, "원문 설명");
  assert.deepEqual(findMissingFields(event), []);
});

test("event json-ld never points image at the original poster host search engines cannot open", () => {
  const event = buildEventJsonLd({
    ...baseEvent,
    posterUrl: undefined,
    imageUrl: "https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=abc&thumb=Y",
  } as EventJsonLdSource);

  assert.ok(event);
  assert.equal("image" in event, false);
});

test("event json-ld is skipped when a required field has no real value", () => {
  assert.equal(buildEventJsonLd({ ...baseEvent, venue: "장소 정보 없음" }), null);
  assert.equal(buildEventJsonLd({ ...baseEvent, venue: " " }), null);
  assert.equal(buildEventJsonLd({ ...baseEvent, title: "" }), null);
  assert.equal(buildEventJsonLd({ ...baseEvent, startDate: "" }), null);
});

test("every stored event builds json-ld without missing rich result fields", () => {
  const itemsDir = new URL("../../public/data/events/items/", import.meta.url);
  const files = readdirSync(itemsDir).filter((file) => file.endsWith(".json"));

  for (const file of files) {
    const event = buildEventJsonLd(JSON.parse(readFileSync(new URL(file, itemsDir), "utf8")));
    if (event) {
      assert.deepEqual(findMissingFields(event), [], file);
    }
  }
});
