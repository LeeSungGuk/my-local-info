import type { District } from "./districts.ts";

export interface OfficialSource {
  label: string;
  url: string;
}

export interface SourcedText {
  text: string;
  sources: OfficialSource[];
}

export interface HubFact extends SourcedText {
  label: string;
}

// 공식 도메인 밖의 링크(네이버 예약, 인스타그램)는 그 링크를 안내한 공식 페이지를 via로 함께 둔다.
export interface HubLink extends OfficialSource {
  via?: OfficialSource;
}

export interface HubParagraph extends SourcedText {
  // 종료 뒤에 text 대신 보이는 과거형 문단. 다음 해 일정은 추측해 쓰지 않는다.
  // null이면 종료 뒤에 그 문단을 보이지 않는다(발표 전 사실이라 아직 과거형으로 쓸 수 없는 문단).
  endedText: string | null;
}

export interface HubPeriodDates {
  startDate: string;
  endDate: string;
  // 기간 뒤에 붙는 짧은 말("52일")
  note?: string;
  sources: OfficialSource[];
}

// 기간은 상태(진행 전·진행 중·종료) 판정과 일정 표가 함께 쓰므로 날짜를 한 번만 적는다.
// 공식 발표 전이면 주최 측 예정 기간을 confirmed: false로 두고, 기간 바로 옆에 memo를 보인다.
// 확정 전 기간은 안내 문장이 "예정"으로 말한다(getSeasonHubCopy).
export type HubPeriod = HubPeriodDates & {
  // 하루짜리 밤 행사처럼 "지금 열리고 있습니다"가 낮에 틀리는 허브의 진행 중 안내
  ongoingNotice?: string;
} & (
    | { confirmed: true }
    | {
        confirmed: false;
        // 기간 바로 옆에 붙는 말("예정, 개화 시기에 따라 바뀔 수 있음")
        memo: string;
        // 기간 아래 한 문장. 예정 기간이 왜 바뀔 수 있는지 보여 준다.
        remark?: SourcedText;
      }
  );

// 지난해 기간. 올해 기간과 섞지 않도록 라벨("지난해")을 붙여 따로 보인다. 상태 판정에는 쓰지 않는다.
export interface HubPastPeriod extends HubPeriodDates {
  label: string;
}

// "2027"과 "지난해(2026)" 두 칸을 한 줄씩 견주는 표. 두 해의 값을 한 칸에 섞지 않는다.
export interface HubComparisonRow {
  label: string;
  current: string;
  previous: string;
  sources: OfficialSource[];
}

export interface HubComparisonTable {
  heading: string;
  rows: HubComparisonRow[];
  // 표 아래 안내 문장
  footnote?: SourcedText;
}

export interface HubComparison {
  // 열 이름("2027", "지난해(2026)")
  currentLabel: string;
  previousLabel: string;
  tables: HubComparisonTable[];
}

// 해돋이·벚꽃 명소처럼 여러 구에 흩어진 장소. 그해 행사 시각처럼 지나가는 사실은 종료 뒤 endedText로 바꾼다.
export interface HubSpot extends HubParagraph {
  name: string;
  districtSlug: District["slug"];
}

export interface HubSpotList {
  heading: string;
  items: HubSpot[];
}

interface SeasonHubContent {
  slug: string;
  name: string;
  title: string;
  heading: string;
  description: string;
  period: HubPeriod;
  previousPeriod?: HubPastPeriod;
  // 종료 문장("…에서 열렸습니다")에 들어가는 짧은 장소
  place: string;
  // 공식 페이지를 직접 열어 사실을 대조한 날
  checkedAt: string;
  districtSlug: District["slug"];
  relatedEventIds: string[];
  intro: HubParagraph[];
  facts: HubFact[];
  comparison?: HubComparison;
  spots?: HubSpotList;
  officialLinks: HubLink[];
}

// 행사 연결 허브는 행사 데이터의 대표 행사(eventId) 상세로 링크한다.
// 행사 데이터에 없는 단독 행사 허브는 eventId 대신 행사 제목에서 찾을 말을 둔다. 그 말이 든 행사가
// 행사 데이터에 들어오면 빌드 로그가 알리고(scripts/report-season-hubs.mjs), eventId를 넣으면 행사 연결 허브가 된다.
export type SeasonHubEventLink =
  | { eventId: string; eventSearchTerms?: never }
  | { eventId?: never; eventSearchTerms: readonly string[] };

export type SeasonHub = SeasonHubContent & SeasonHubEventLink;

export type SeasonHubStatus = "upcoming" | "ongoing" | "ended";

export const SEASON_HUB_STATUS_LABELS: Record<SeasonHubStatus, string> = {
  upcoming: "진행 전",
  ongoing: "진행 중",
  ended: "종료",
};

// 2026-12-05에 직접 열어 대조한 공식 페이지. 확인 기록은 docs/works/season_hubs/spec.md 5·10절.
const SOURCES = {
  lanternAbout: { label: "서울빛초롱축제 소개", url: "https://www.stolantern.com/itc/lantern/about?menuId=2" },
  lanternLocation: { label: "서울빛초롱축제 오시는 길", url: "https://www.stolantern.com/itc/lantern/location?menuId=3" },
  lanternFaq: { label: "서울빛초롱축제 FAQ", url: "https://www.stolantern.com/posts/5?menuId=22" },
  hoursNotice: { label: "운영시간 안내 공지", url: "https://www.stolantern.com/posts/4/13?menuId=18" },
  marketAbout: { label: "광화문 마켓 소개", url: "https://www.stolantern.com/itc/market/about?menuId=8" },
  marketFaq: { label: "광화문 마켓 FAQ", url: "https://www.stolantern.com/posts/6?menuId=21" },
  festivalMain: { label: "서울빛초롱축제·광화문 마켓 누리집", url: "https://www.stolantern.com/main" },
  winterPrograms: { label: "서울윈터페스티벌 세부 축제", url: "https://winterfestival.co.kr/program-festivals" },
  winter2026News: { label: "내 손안에 서울 2026-11-25", url: "https://mediahub.seoul.go.kr/archives/2020167" },
  winter2025News: { label: "내 손안에 서울 2025-11-24", url: "https://mediahub.seoul.go.kr/archives/2016289" },
  winter2026Culture: { label: "서울시 2026 서울윈터페스티벌 안내", url: "https://news.seoul.go.kr/culture/archives/535603" },
  skatingPress: { label: "서울시 보도자료 2026-11-29", url: "https://www.seoul.go.kr/news/news_report.do?nttNo=471245" },
  skatingNews: { label: "내 손안에 서울 2026-12-01", url: "https://mediahub.seoul.go.kr/archives/2020215" },
  bellCulture: {
    label: "서울문화포털 제야의 종 타종행사",
    url: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160382&menuNo=200010",
  },
  countdownNews: { label: "내 손안에 서울 2026-12-03", url: "https://mediahub.seoul.go.kr/archives/2020235" },
  bell2025Traffic: { label: "내 손안에 서울 2025-12-30 타종행사 교통", url: "https://mediahub.seoul.go.kr/archives/2016628" },
  pressReleases: { label: "서울시 보도자료", url: "https://www.seoul.go.kr/news/news_report.do" },
  sunriseSpotsNews: { label: "내 손안에 서울 2025-12-30 해맞이 명소", url: "https://mediahub.seoul.go.kr/archives/2016654" },
  sunriseSpots: { label: "서울 해맞이 명소 16선", url: "https://www.seoul.go.kr/story/sunrise/mobile.html" },
  kasiSunrise: { label: "한국천문연구원 해/달 출몰시각(서울)", url: "https://astro.kasi.re.kr/life/pageView/6" },
  achasanFestival: {
    label: "광진구 아차산 해맞이 축제",
    url: "https://www.gwangjin.go.kr/portal/bbs/B0000211/view.do?nttId=139522&menuNo=201077&pageIndex=1",
  },
} satisfies Record<string, OfficialSource>;

// 해맞이 명소는 서울시가 2026년 1월 1일 구청 해맞이 행사를 모아 소개한 16곳이다. 2027년 행사는 발표되면 고친다.
function sunriseSpot({
  name,
  districtSlug,
  place,
  lastEvent,
  extra = [],
}: {
  name: string;
  districtSlug: District["slug"];
  place: string;
  lastEvent: string;
  extra?: OfficialSource[];
}): HubSpot {
  return {
    name,
    districtSlug,
    text: `${place}. 2026년 1월 1일에 열린 구청 행사는 '${lastEvent}'입니다. 2027년 1월 1일 구청 행사는 발표 전입니다.`,
    endedText: `${place}. 2026년 1월 1일에 열린 구청 행사는 '${lastEvent}'입니다.`,
    sources: [SOURCES.sunriseSpotsNews, SOURCES.sunriseSpots, ...extra],
  };
}

export const SEASON_HUBS: readonly SeasonHub[] = [
  {
    slug: "seoul-lantern-festival",
    name: "2026 서울빛초롱축제",
    title: "2026 서울빛초롱축제 일정·시간·가는 법 | 청계천 무료",
    heading: "2026 서울빛초롱축제: 청계천 빛 축제 일정과 가는 법",
    description:
      "2026 서울빛초롱축제는 12월 11일부터 2027년 1월 31일까지 매일 18시~23시 청계천(청계광장~삼일교)에서 무료로 열립니다. 일정, 가는 법, 함께 볼 겨울 행사를 정리했습니다.",
    period: {
      confirmed: true,
      startDate: "2026-12-11",
      endDate: "2027-01-31",
      note: "52일",
      sources: [SOURCES.lanternAbout, SOURCES.winterPrograms],
    },
    place: "청계천 일대",
    checkedAt: "2026-12-05",
    districtSlug: "jongno",
    eventId: "seoul-event-159958",
    relatedEventIds: ["seoul-event-160015", "seoul-event-160365", "seoul-event-159961"],
    intro: [
      {
        text: "서울빛초롱축제는 청계천을 따라 빛 조형물을 전시하는 서울의 겨울 축제입니다. 2026년에는 12월 11일(금)부터 2027년 1월 31일(일)까지 52일 동안 매일 18시부터 23시까지 열립니다. 청계광장 분수대에서 삼일교까지 약 1.2km 구간을 무료로 걸으며 볼 수 있고, 올해 주제는 '서울의 낭만: 빛의 교향곡'입니다.",
        endedText:
          "서울빛초롱축제는 청계천을 따라 빛 조형물을 전시해 온 서울의 겨울 축제입니다. 2026년 축제는 12월 11일(금)부터 2027년 1월 31일(일)까지 52일 동안 매일 18시부터 23시까지 열렸습니다. 청계광장 분수대에서 삼일교까지 약 1.2km 구간을 무료로 걸으며 볼 수 있었고, 주제는 '서울의 낭만: 빛의 교향곡'이었습니다.",
        sources: [SOURCES.lanternAbout, SOURCES.lanternFaq, SOURCES.winter2026News],
      },
      {
        text: "전시는 전통 한지 등(燈)과 미디어아트로 서울의 과거와 현재, 미래를 표현합니다. 한양 서곡, 아날로그 랩소디, 네온 소나타, 빛의 환상곡 4개 구역으로 나뉘고, 올해는 포켓몬코리아·쿠키런 같은 캐릭터와 협업한 조형물도 나옵니다. 청계천 전 구간을 보는 데 30~40분쯤 걸립니다.",
        endedText:
          "2026년 전시는 전통 한지 등(燈)과 미디어아트로 서울의 과거와 현재, 미래를 표현했습니다. 한양 서곡, 아날로그 랩소디, 네온 소나타, 빛의 환상곡 4개 구역으로 나뉘었고, 포켓몬코리아·쿠키런 같은 캐릭터와 협업한 조형물도 나왔습니다. 공식 안내로 청계천 전 구간 관람에는 30~40분쯤 걸렸습니다.",
        sources: [SOURCES.winter2026News, SOURCES.festivalMain, SOURCES.lanternFaq],
      },
      {
        text: "축제는 서울시 통합 겨울축제인 2026 서울윈터페스티벌(2025년 이름은 서울윈터페스타)의 하나입니다. 축제 기간에 광화문광장에서는 광화문 마켓과 서울라이트 광화문이, 서울광장에서는 12월 18일부터 스케이트장이 열립니다. 2025년 축제는 2025년 12월 12일부터 2026년 1월 18일까지였고, 올해는 1월 말까지 이어집니다.",
        endedText:
          "2026년 축제는 서울시 통합 겨울축제인 2026 서울윈터페스티벌(2025년 이름은 서울윈터페스타)의 하나였습니다. 축제 기간에 광화문광장에서는 광화문 마켓과 서울라이트 광화문이, 서울광장에서는 12월 18일부터 스케이트장이 열렸습니다. 2025년 축제는 2025년 12월 12일부터 2026년 1월 18일까지였고, 2026년 축제는 2027년 1월 31일까지 이어졌습니다.",
        sources: [SOURCES.winter2026News, SOURCES.winter2025News, SOURCES.lanternAbout],
      },
    ],
    facts: [
      {
        label: "시간",
        text: "매일 18:00~23:00. 12월 31일은 다음 날 01:00까지",
        sources: [SOURCES.hoursNotice, SOURCES.lanternFaq],
      },
      {
        label: "장소",
        text: "청계천 일대, 청계광장 분수대~삼일교 약 1.2km (서울 종로구 서린동 148)",
        sources: [SOURCES.lanternAbout, SOURCES.lanternLocation, SOURCES.winter2026News],
      },
      { label: "요금", text: "무료", sources: [SOURCES.lanternFaq] },
      { label: "주최·주관", text: "서울관광재단", sources: [SOURCES.winterPrograms] },
      { label: "주제", text: "서울의 낭만: 빛의 교향곡", sources: [SOURCES.lanternAbout] },
      {
        label: "가는 법",
        text: "1호선 종각역 5번 출구에서 청계천 방향 약 80m. 5호선 광화문역 5번 출구에서 청계광장 방향",
        sources: [SOURCES.lanternLocation],
      },
      { label: "문의", text: "일반 문의 02-120", sources: [SOURCES.lanternLocation] },
    ],
    officialLinks: [
      { label: "서울빛초롱축제 공식 누리집", url: SOURCES.lanternAbout.url },
      { label: "2026 서울윈터페스티벌", url: SOURCES.winterPrograms.url },
    ],
  },
  {
    slug: "gwanghwamun-market",
    name: "2026 광화문 마켓",
    title: "2026 광화문 마켓 일정·운영시간 | 서울 크리스마스 마켓",
    heading: "2026 광화문 마켓: 서울 크리스마스 마켓 일정과 가는 법",
    description:
      "2026 광화문 마켓은 12월 11일부터 2027년 1월 10일까지 광화문광장과 세종로공원에서 열립니다. 입장은 무료입니다. 운영시간, 12월 31일 연장, 가는 법, 함께 볼 행사를 정리했습니다.",
    period: {
      confirmed: true,
      startDate: "2026-12-11",
      endDate: "2027-01-10",
      note: "31일",
      sources: [SOURCES.marketAbout, SOURCES.winterPrograms],
    },
    place: "광화문광장 남측과 세종로공원 일대",
    checkedAt: "2026-12-05",
    districtSlug: "jongno",
    eventId: "seoul-event-159960",
    relatedEventIds: ["seoul-event-160015", "seoul-event-160382", "seoul-event-159961"],
    intro: [
      {
        text: "광화문 마켓은 광화문광장에서 열리는 서울의 크리스마스 마켓입니다. 2026년에는 12월 11일(금)부터 2027년 1월 10일(일)까지 31일 동안 광화문광장 남측과 세종로공원 일대에서 열리고, 입장은 무료입니다. 올해 주제는 '광화문의 크리스마스, 시간이 멈춘 산타마을'입니다.",
        endedText:
          "광화문 마켓은 광화문광장에서 열려 온 서울의 크리스마스 마켓입니다. 2026년 마켓은 12월 11일(금)부터 2027년 1월 10일(일)까지 31일 동안 광화문광장 남측과 세종로공원 일대에서 열렸고, 입장은 무료였습니다. 주제는 '광화문의 크리스마스, 시간이 멈춘 산타마을'이었습니다.",
        sources: [SOURCES.marketAbout, SOURCES.marketFaq],
      },
      {
        text: "마켓은 시간의 광장, 마켓 빌리지, 글로벌 마켓, 테이스트 가든 4개 구역으로 나뉩니다. 크리스마스 소품·먹거리 판매 부스와 포토존·체험존이 있고, 시간의 관람차와 루돌프 회전목마, 산타 극장도 있습니다. 6·25 전쟁에 참전·지원했던 7개국이 참여하는 글로벌 부스, 남대문시장 상인회 부스, 지역 상생 장터 '서로장터'도 열립니다.",
        endedText:
          "2026년 마켓은 시간의 광장, 마켓 빌리지, 글로벌 마켓, 테이스트 가든 4개 구역으로 나뉘었습니다. 크리스마스 소품·먹거리 판매 부스와 포토존·체험존, 시간의 관람차와 루돌프 회전목마, 산타 극장이 있었습니다. 6·25 전쟁에 참전·지원했던 7개국이 참여한 글로벌 부스, 남대문시장 상인회 부스, 지역 상생 장터 '서로장터'도 열렸습니다.",
        sources: [SOURCES.festivalMain, SOURCES.winterPrograms, SOURCES.winter2026News],
      },
      {
        text: "2025년 마켓은 12월 12일부터 12월 31일까지였고, 올해는 1월 10일까지 이어지며 공간도 감사의 정원과 세종로공원까지 넓어졌습니다. 마켓은 2026 서울윈터페스티벌(2025년 이름은 서울윈터페스타)의 하나이고, 같은 광장 북측에서는 서울라이트 광화문이 따로 열립니다. 12월 31일에는 다음 날 0시 30분까지 운영하므로 보신각 제야의 종 타종행사와 함께 묶기 좋습니다.",
        endedText:
          "2025년 마켓은 12월 12일부터 12월 31일까지였고, 2026년 마켓은 2027년 1월 10일까지 이어지며 공간도 감사의 정원과 세종로공원까지 넓어졌습니다. 2026년 마켓은 2026 서울윈터페스티벌(2025년 이름은 서울윈터페스타)의 하나였고, 같은 광장 북측에서는 서울라이트 광화문이 따로 열렸습니다. 12월 31일에는 다음 날 0시 30분까지 운영했습니다.",
        sources: [SOURCES.marketAbout, SOURCES.winter2026News, SOURCES.winter2025News],
      },
    ],
    facts: [
      {
        label: "시간",
        text: "일~목 17:30~22:00, 금~토 17:30~22:30. 12월 31일(목)은 다음 날 00:30까지",
        sources: [SOURCES.marketAbout, SOURCES.hoursNotice],
      },
      {
        label: "장소",
        text: "광화문광장 남측과 세종로공원 일대 (서울 종로구 세종대로 172)",
        sources: [SOURCES.marketAbout, SOURCES.winterPrograms],
      },
      { label: "요금", text: "입장 무료", sources: [SOURCES.marketFaq] },
      { label: "주최·주관", text: "서울특별시·서울관광재단", sources: [SOURCES.marketAbout] },
      { label: "주제", text: "광화문의 크리스마스, 시간이 멈춘 산타마을", sources: [SOURCES.marketAbout] },
      {
        label: "가는 법",
        text: "5호선 광화문역 해치마당 연결통로 또는 7번 출구, 3호선 경복궁역 6번 출구",
        sources: [SOURCES.marketAbout],
      },
      {
        label: "날씨",
        text: "비나 눈이 와도 운영합니다. 한파특보나 강풍 때는 운영을 멈출 수 있습니다",
        sources: [SOURCES.marketFaq],
      },
      { label: "문의", text: "일반 문의 02-120", sources: [SOURCES.marketAbout] },
    ],
    officialLinks: [
      { label: "광화문 마켓 공식 누리집", url: SOURCES.marketAbout.url },
      { label: "2026 서울윈터페스티벌", url: SOURCES.winterPrograms.url },
    ],
  },
  {
    slug: "seoul-plaza-skating-rink",
    name: "2026-2027 서울광장 스케이트장",
    title: "2026 서울광장 스케이트장 운영시간·예약·이용료 1,000원",
    heading: "2026-2027 서울광장 스케이트장: 운영시간과 예약 방법",
    description:
      "2026-2027 서울광장 스케이트장은 12월 18일부터 2027년 2월 9일까지 열립니다. 이용료는 1시간 1,000원이고 스케이트화 대여가 포함됩니다. 금·토는 다음 날 0시 30분까지 운영합니다. 예약 방법과 운영시간을 정리했습니다.",
    period: {
      confirmed: true,
      startDate: "2026-12-18",
      endDate: "2027-02-09",
      note: "54일",
      sources: [SOURCES.skatingPress, SOURCES.skatingNews, SOURCES.winter2026Culture],
    },
    place: "서울시청 앞 서울광장",
    checkedAt: "2026-12-05",
    districtSlug: "jung",
    eventId: "seoul-event-159961",
    relatedEventIds: ["seoul-event-159958", "seoul-event-159960", "seoul-event-160015", "seoul-event-160365"],
    intro: [
      {
        text: "서울광장 스케이트장은 서울시청 앞 서울광장에 겨울마다 여는 야외 스케이트장입니다. 2026-2027 시즌은 2026년 12월 18일(금)부터 2027년 2월 9일(화)까지 54일 동안 열립니다. 이용료는 1회 1시간 1,000원이고 스케이트화와 헬멧, 무릎보호대 대여가 포함됩니다. 2004년 처음 열었을 때와 같은 값이고, 개장일은 무료입니다.",
        endedText:
          "서울광장 스케이트장은 서울시청 앞 서울광장에 겨울마다 열려 온 야외 스케이트장입니다. 2026-2027 시즌은 2026년 12월 18일(금)부터 2027년 2월 9일(화)까지 54일 동안 열렸습니다. 이용료는 1회 1시간 1,000원이었고 스케이트화와 헬멧, 무릎보호대 대여가 포함됐습니다. 2004년 처음 열었을 때와 같은 값이었습니다.",
        sources: [SOURCES.skatingPress, SOURCES.skatingNews],
      },
      {
        text: "올해는 밤 운영이 길어졌습니다. 일요일부터 목요일까지는 10시부터 21시 30분까지, 금요일과 토요일은 다음 날 0시 30분까지 엽니다. 성탄전야(12월 24일)와 송년제야(12월 31일)에는 다음 날 새벽 1시까지 엽니다. 덕수궁 쪽을 열린 공간으로 꾸며 빙판에서 덕수궁을 볼 수 있고, 주출입구는 남측 시청 교차로 쪽입니다.",
        endedText:
          "2026-2027 시즌에는 밤 운영이 길어졌습니다. 일요일부터 목요일까지는 10시부터 21시 30분까지, 금요일과 토요일은 다음 날 0시 30분까지 열었고, 성탄전야(12월 24일)와 송년제야(12월 31일)에는 다음 날 새벽 1시까지 열었습니다. 덕수궁 쪽을 열린 공간으로 꾸며 빙판에서 덕수궁을 볼 수 있게 했고, 주출입구는 남측 시청 교차로 방향으로 옮겼습니다.",
        sources: [SOURCES.skatingPress, SOURCES.skatingNews],
      },
      {
        text: "회차마다 최대 600명이 들어갑니다. 300명은 네이버 예약으로, 300명은 현장에서 받습니다. 예약은 매주 월요일 오전 10시에 다음 주 이용분이 열립니다. 첫 예약 오픈일은 12월 11일(금) 오전 10시입니다. 스케이트장은 2026 서울윈터페스티벌의 하나로 광화문 마켓, 서울라이트 광화문, 서울빛초롱축제, 서울라이트 DDP와 함께 스탬프 투어 장소입니다. 5곳 가운데 3곳에서 스탬프를 모으면 인근 상권에서 쓸 수 있는 바우처를 받습니다.",
        endedText:
          "2026-2027 시즌에는 회차마다 최대 600명이 들어갔고, 300명은 네이버 예약으로, 300명은 현장에서 받았습니다. 스케이트장은 2026 서울윈터페스티벌의 하나로 광화문 마켓, 서울라이트 광화문, 서울빛초롱축제, 서울라이트 DDP와 함께 스탬프 투어 장소였습니다.",
        sources: [SOURCES.skatingNews, SOURCES.skatingPress, SOURCES.winter2026Culture],
      },
    ],
    facts: [
      {
        label: "시간",
        text: "일~목 10:00~21:30, 금·토 10:00~다음 날 00:30. 12월 24일, 12월 31일은 다음 날 01:00까지",
        sources: [SOURCES.skatingNews, SOURCES.skatingPress],
      },
      {
        label: "장소",
        text: "서울시청 앞 서울광장. 주출입구는 남측 시청 교차로 방향",
        sources: [SOURCES.skatingNews, SOURCES.skatingPress],
      },
      {
        label: "요금",
        text: "1인 1시간 1,000원(스케이트화·헬멧·무릎보호대 대여 포함, 스케이트화는 180mm부터). 개장일 무료, 다자녀 등 할인",
        sources: [SOURCES.skatingNews, SOURCES.skatingPress],
      },
      {
        label: "이용 대상",
        text: "2020년생 및 이전 출생자",
        sources: [SOURCES.skatingNews],
      },
      {
        label: "인원",
        text: "회차당 최대 600명(온라인 예약 300명, 현장 300명)",
        sources: [SOURCES.skatingNews, SOURCES.skatingPress],
      },
      {
        label: "예약",
        text: "네이버 예약. 매주 월요일 10:00에 다음 주 이용분이 열립니다. 첫 예약은 12월 11일(금) 10:00",
        sources: [SOURCES.skatingNews],
      },
      { label: "가는 법", text: "시청역 5번 출구", sources: [SOURCES.skatingNews] },
      {
        label: "날씨",
        text: "비·폭설·강풍 등 기상 악화, 미세먼지 비상저감조치 시행, 초미세먼지 경보 발령 때는 운영을 멈춥니다",
        sources: [SOURCES.skatingPress, SOURCES.skatingNews],
      },
      { label: "문의", text: "다산콜센터 02-120", sources: [SOURCES.skatingNews] },
    ],
    officialLinks: [
      { label: "네이버 예약", url: "https://naver.me/GSDAGtzK", via: SOURCES.skatingNews },
      { label: "SEOUL ON ICE 인스타그램", url: "https://www.instagram.com/seoul_on_ice/", via: SOURCES.skatingNews },
      { label: "내 손안에 서울 스케이트장 안내", url: SOURCES.skatingNews.url },
      { label: "서울시 보도자료", url: SOURCES.skatingPress.url },
    ],
  },
  {
    slug: "seoul-new-year",
    name: "2026 제야의 종과 새해 해돋이",
    title: "2026 제야의 종 타종 시간·교통 | 서울 해돋이 명소",
    heading: "2026 제야의 종과 새해 해돋이: 보신각 타종 시간과 서울 해맞이 명소",
    description:
      "2026 제야의 종 타종행사는 12월 31일 23시 15분부터 다음 날 0시 25분까지 보신각 일대에서 무료로 열립니다. 가까운 역, 광화문 마켓 연장 운영, 1월 1일 서울 일출 시각(7시 47분)과 해맞이 명소를 정리했습니다.",
    period: {
      confirmed: true,
      startDate: "2026-12-31",
      endDate: "2027-01-01",
      // 운영 빌드가 07:30에 돌아 12월 31일 낮과 1월 1일 아침에도 이 안내가 보인다. 밤 행사라 "지금 열리고 있습니다"를 쓰지 않는다.
      ongoingNotice:
        "새해맞이 기간입니다. 제야의 종 타종행사는 12월 31일(목) 23:15부터 2027년 1월 1일(금) 00:25까지, 1월 1일 서울 해 뜨는 시각은 07:47입니다.",
      sources: [SOURCES.winterPrograms, SOURCES.winter2026Culture],
    },
    place: "보신각 일대와 서울 해맞이 명소",
    checkedAt: "2026-12-05",
    districtSlug: "jongno",
    eventId: "seoul-event-160382",
    relatedEventIds: [
      "seoul-event-160015",
      "seoul-event-159960",
      "seoul-event-159958",
      "seoul-event-159961",
      "seoul-event-160365",
    ],
    intro: [
      {
        text: "제야의 종 타종행사는 12월 31일 밤 종로 보신각에서 새해를 여는 서울시 행사입니다. 2026년 행사는 12월 31일(목) 밤 11시 15분부터 2027년 1월 1일(금) 0시 25분까지 보신각 일대에서 열리고, 누구나 무료로 볼 수 있습니다. 사전공연과 신년인사, 새해맞이 카운트다운에 이어 보신각 종을 33번 치고, 2027년 정미년 붉은 양의 해를 상징하는 미디어 파사드 연출과 축하공연이 이어집니다. 교통 통제와 지하철·버스 연장 운행은 12월 5일 현재 발표 전입니다.",
        endedText:
          "제야의 종 타종행사는 12월 31일 밤 종로 보신각에서 새해를 여는 서울시 행사입니다. 2026년 행사는 12월 31일(목) 밤 11시 15분부터 2027년 1월 1일(금) 0시 25분까지 보신각 일대에서 무료로 열렸습니다. 사전공연과 신년인사, 새해맞이 카운트다운에 이어 보신각 종을 33번 쳤고, 2027년 정미년 붉은 양의 해를 상징하는 미디어 파사드 연출과 축하공연이 이어졌습니다.",
        sources: [SOURCES.winterPrograms, SOURCES.winter2026Culture, SOURCES.bellCulture],
      },
      {
        text: "같은 밤 도심에서는 2026 서울윈터페스티벌의 다른 새해맞이 행사도 열립니다. 광화문광장 북측 야외무대에서는 밤 10시 45분부터 다음 날 0시 30분까지 '2027 광화문 신년 카운트다운'이 열립니다. 광화문 마켓은 다음 날 0시 30분까지, 청계천 서울빛초롱축제와 서울광장 스케이트장은 다음 날 1시까지, 서울시청 하늘전망대는 24시까지 운영합니다. 동대문디자인플라자(DDP)에서는 서울라이트 DDP 새해맞이 카운트다운으로 미디어파사드와 아티스트 공연, 불꽃쇼가 열리며, 시작 시각은 발표 전입니다.",
        endedText:
          "같은 밤 도심에서는 2026 서울윈터페스티벌의 다른 새해맞이 행사도 열렸습니다. 광화문광장 북측 야외무대에서는 밤 10시 45분부터 다음 날 0시 30분까지 '2027 광화문 신년 카운트다운'이 열렸습니다. 광화문 마켓은 다음 날 0시 30분까지, 청계천 서울빛초롱축제와 서울광장 스케이트장은 다음 날 1시까지, 서울시청 하늘전망대는 24시까지 문을 열었습니다. 동대문디자인플라자(DDP)에서는 서울라이트 DDP 새해맞이 카운트다운으로 미디어파사드와 아티스트 공연, 불꽃쇼가 열렸습니다.",
        sources: [SOURCES.countdownNews, SOURCES.marketAbout, SOURCES.lanternFaq, SOURCES.winter2026Culture, SOURCES.winterPrograms],
      },
      {
        text: "한국천문연구원 자료로 2027년 1월 1일 서울의 해 뜨는 시각은 오전 7시 47분입니다. 해발 0m 기준 값이라 높은 곳에서는 조금 더 일찍 보이고, 해발 100m에서는 약 2분 이릅니다. 서울시는 인왕산, 아차산, 응봉산, 하늘공원 같은 산과 공원 16곳을 해맞이 명소로 소개했고, 2026년 1월 1일에는 이곳에서 구청 해맞이 행사가 열렸습니다. 2027년 1월 1일 구청 해맞이 행사는 12월 5일 현재 발표 전입니다.",
        endedText:
          "한국천문연구원 자료로 2027년 1월 1일 서울의 해 뜨는 시각은 오전 7시 47분이었습니다. 해발 0m 기준 값이라 높은 곳에서는 조금 더 일찍 보였고, 해발 100m에서는 약 2분 일렀습니다. 서울시는 인왕산, 아차산, 응봉산, 하늘공원 같은 산과 공원 16곳을 해맞이 명소로 소개했고, 2026년 1월 1일에는 이곳에서 구청 해맞이 행사가 열렸습니다.",
        sources: [SOURCES.kasiSunrise, SOURCES.sunriseSpotsNews, SOURCES.sunriseSpots],
      },
    ],
    facts: [
      {
        label: "시간",
        text: "제야의 종 타종행사 2026년 12월 31일(목) 23:15 ~ 2027년 1월 1일(금) 00:25",
        sources: [SOURCES.winterPrograms, SOURCES.winter2026Culture, SOURCES.bellCulture],
      },
      {
        label: "장소",
        text: "보신각 일대 (서울 종로구)",
        sources: [SOURCES.winterPrograms, SOURCES.winter2026Culture, SOURCES.bellCulture],
      },
      { label: "요금", text: "무료, 누구나", sources: [SOURCES.bellCulture] },
      {
        label: "주요 내용",
        text: "사전공연, 신년인사, 33회 타종(미디어파사드), 축하공연",
        sources: [SOURCES.winterPrograms, SOURCES.winter2026Culture],
      },
      {
        label: "가까운 역",
        text: "1호선 종각역이 행사장에 가장 가깝습니다. 2026년 행사 때 종각역 무정차 통과 여부는 발표 전입니다",
        sources: [SOURCES.bell2025Traffic],
      },
      {
        label: "교통 통제",
        text: "발표 전 (2026년 12월 5일 확인)",
        sources: [SOURCES.pressReleases],
      },
      {
        label: "연장 운행",
        text: "지하철·버스 연장 운행은 발표 전 (2026년 12월 5일 확인)",
        sources: [SOURCES.pressReleases],
      },
      {
        label: "타종 인사",
        text: "발표 전 (2026년 12월 5일 확인)",
        sources: [SOURCES.pressReleases],
      },
      {
        label: "서울 일출",
        text: "2027년 1월 1일(금) 07:47, 해발 0m 기준. 해발 100m에서 약 2분 일찍 보입니다",
        sources: [SOURCES.kasiSunrise],
      },
      { label: "서울 일몰", text: "2026년 12월 31일(목) 17:23", sources: [SOURCES.kasiSunrise] },
      {
        label: "구청 해맞이",
        text: "2027년 1월 1일 구청 해맞이 행사는 발표 전 (2026년 12월 5일 확인). 행사는 날씨에 따라 바뀔 수 있습니다",
        sources: [SOURCES.sunriseSpots, SOURCES.sunriseSpotsNews],
      },
      { label: "문의", text: "02-120", sources: [SOURCES.bellCulture] },
    ],
    spots: {
      heading: "서울 해돋이 명소 16곳",
      items: [
        sunriseSpot({
          name: "인왕산(청운공원)",
          districtSlug: "jongno",
          place: "종로구 인왕산 청운공원·분수광장·대고각(청운동 3-55, 효자동 116-2)",
          lastEvent: "제25회 종로구 인왕산 해맞이 축제",
        }),
        sunriseSpot({
          name: "응봉산(팔각정)",
          districtSlug: "seongdong",
          place: "성동구 응봉산 팔각정(금호동4가 1540)",
          lastEvent: "병오년 응봉산 해맞이 축제",
        }),
        sunriseSpot({
          name: "아차산(어울림 광장)",
          districtSlug: "gwangjin",
          place: "광진구 아차산 어울림 광장(광장동 370-3). 서울시와 광진구가 서울에서 가장 먼저 해를 볼 수 있는 곳으로 소개한 명소입니다",
          lastEvent: "2026 아차산 해맞이 축제",
          extra: [SOURCES.achasanFestival],
        }),
        sunriseSpot({
          name: "배봉산",
          districtSlug: "dongdaemun",
          place: "동대문구 배봉산 근린공원(전농동 산32-20)",
          lastEvent: "2026 배봉산 해맞이 행사",
        }),
        sunriseSpot({
          name: "봉화산",
          districtSlug: "jungnang",
          place: "중랑구 봉화산 정상 일대(묵동 46-1)",
          lastEvent: "2026 중랑구 해맞이 행사",
        }),
        sunriseSpot({
          name: "개운산(운동장)",
          districtSlug: "seongbuk",
          place: "성북구 개운산 운동장(종암동 산 2-141)",
          lastEvent: "2026 병오년 성북 해맞이 행사",
        }),
        sunriseSpot({
          name: "북서울꿈의숲(청운답원)",
          districtSlug: "gangbuk",
          place: "강북구 북서울꿈의숲 청운답원",
          lastEvent: "2026 병오년 강북 해맞이 행사",
        }),
        sunriseSpot({
          name: "도봉산(천축사)",
          districtSlug: "dobong",
          place: "도봉구 도봉산 천축사(도봉동 549)",
          lastEvent: "2026 도봉산 해맞이 행사",
        }),
        sunriseSpot({
          name: "안산(봉수대)",
          districtSlug: "seodaemun",
          place: "서대문구 안산 봉수대 인근(봉원동 산1)",
          lastEvent: "2026 서대문구 안산 해맞이",
        }),
        sunriseSpot({
          name: "월드컵공원(하늘공원)",
          districtSlug: "mapo",
          place: "마포구 하늘공원 동측 정상(하늘공원로 95)",
          lastEvent: "2026 신년 해맞이 축제",
        }),
        sunriseSpot({
          name: "용왕산",
          districtSlug: "yangcheon",
          place: "양천구 용왕산 근린공원 용왕정과 운동장",
          lastEvent: "2026 용왕산 해맞이 축제",
        }),
        sunriseSpot({
          name: "개화산 해맞이공원",
          districtSlug: "gangseo",
          place: "강서구 개화산 해맞이공원(금낭화로17길 213)",
          lastEvent: "2026 개화산 해맞이 행사",
        }),
        sunriseSpot({
          name: "매봉산",
          districtSlug: "guro",
          place: "구로구 매봉산 정상(개봉동 45-2)",
          lastEvent: "2026 병오년 해맞이 행사",
        }),
        sunriseSpot({
          name: "서달산(해맞이 광장)",
          districtSlug: "dongjak",
          place: "동작구 서달산 해맞이 광장",
          lastEvent: "2026 신년 해맞이 행사",
        }),
        sunriseSpot({
          name: "삼성해맞이공원",
          districtSlug: "gangnam",
          place: "강남구 삼성해맞이공원(영동대로128길 39)",
          lastEvent: "2026 강남구 해맞이 축제",
        }),
        sunriseSpot({
          name: "올림픽공원(망월봉)",
          districtSlug: "songpa",
          place: "송파구 올림픽공원 몽촌토성 망월봉(올림픽로 424)",
          lastEvent: "2026 새해맞이 한마당",
        }),
      ],
    },
    officialLinks: [
      { label: "2026 서울윈터페스티벌 세부 축제", url: SOURCES.winterPrograms.url },
      { label: "서울시 2026 서울윈터페스티벌 안내", url: SOURCES.winter2026Culture.url },
      { label: "서울 해맞이 명소 16선", url: SOURCES.sunriseSpots.url },
      { label: "한국천문연구원 해/달 출몰시각", url: SOURCES.kasiSunrise.url },
    ],
  },
];

export function getSeasonHubPath(hub: Pick<SeasonHub, "slug">) {
  return `/seasons/${hub.slug}`;
}

export function getSeasonHubBySlug(slug: string, hubs: readonly SeasonHub[] = SEASON_HUBS): SeasonHub | null {
  return hubs.find((hub) => hub.slug === slug) ?? null;
}

// 정적 export라 상태는 빌드한 날(한국시간)로 정해진다. 운영 빌드는 매일 07:30(한국시간)에 돈다.
export function getSeasonHubStatus(hub: Pick<SeasonHub, "period">, today: string): SeasonHubStatus {
  if (today < hub.period.startDate) {
    return "upcoming";
  }
  return today <= hub.period.endDate ? "ongoing" : "ended";
}

// 종료한 허브도 종료 안내와 함께 색인·사이트맵에 남긴다. 종료 뒤 색인 방식은 주인이 따로 정한다.
export function getSeasonHubSitemapPaths(hubs: readonly SeasonHub[] = SEASON_HUBS): string[] {
  return hubs.map(getSeasonHubPath);
}

function byStartDate(a: SeasonHub, b: SeasonHub) {
  return a.period.startDate.localeCompare(b.period.startDate) || a.slug.localeCompare(b.slug);
}

export function getUnfinishedSeasonHubs(today: string, hubs: readonly SeasonHub[] = SEASON_HUBS): SeasonHub[] {
  return hubs.filter((hub) => getSeasonHubStatus(hub, today) !== "ended").sort(byStartDate);
}

export function getSeasonHubsForEvent(eventId: string, hubs: readonly SeasonHub[] = SEASON_HUBS): SeasonHub[] {
  return hubs.filter((hub) => hub.eventId === eventId || hub.relatedEventIds.includes(eventId)).sort(byStartDate);
}

export function getSeasonHubsForDistrict(
  districtSlug: string,
  hubs: readonly SeasonHub[] = SEASON_HUBS,
): SeasonHub[] {
  return hubs
    .filter((hub) => hub.districtSlug === districtSlug || hub.spots?.items.some((spot) => spot.districtSlug === districtSlug))
    .sort(byStartDate);
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function formatKoreanDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

export function formatHubDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${formatKoreanDate(date)}(${weekday})`;
}

export function formatHubPeriod({ startDate, endDate, note }: HubPeriodDates) {
  return `${formatHubDate(startDate)} ~ ${formatHubDate(endDate)}${note ? `, ${note}` : ""}`;
}

const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;

// 이름 끝 글자에 받침이 있으면 "은", 없으면 "는"
function withTopicParticle(name: string) {
  const code = name.charCodeAt(name.length - 1);
  if (code < HANGUL_FIRST || code > HANGUL_LAST) {
    return `${name}은(는)`;
  }
  return `${name}${(code - HANGUL_FIRST) % 28 === 0 ? "는" : "은"}`;
}

// 종료 문장은 허브의 이름·기간·장소로 만들어, 새 허브에 종료 문장이 빠질 수 없다.
// 확정 전 예정 기간이 지나면 실제로 열렸는지 모르므로 "열릴 예정이었습니다"라고 쓴다.
export function getSeasonHubEndedSentence(hub: Pick<SeasonHub, "name" | "period" | "place">) {
  const { startDate, endDate, confirmed } = hub.period;
  return `${withTopicParticle(hub.name)} ${formatKoreanDate(startDate)}부터 ${formatKoreanDate(endDate)}까지 ${hub.place}에서 ${confirmed ? "열렸습니다" : "열릴 예정이었습니다"}.`;
}

// 진행 전·중·후 안내 문장. 확정 전 예정 기간은 날짜를 사실처럼 말하지 않는다.
function getSeasonHubNotice(hub: Pick<SeasonHub, "name" | "period">, status: SeasonHubStatus) {
  const { period } = hub;
  const start = formatHubDate(period.startDate);
  const end = formatHubDate(period.endDate);
  switch (status) {
    case "upcoming":
      return period.confirmed ? `${start}에 시작합니다.` : `${start}에 시작할 예정입니다. 확정 일정은 발표 전입니다.`;
    case "ongoing":
      return (
        period.ongoingNotice ??
        (period.confirmed
          ? `지금 열리고 있습니다. ${end}까지입니다.`
          : "예정 기간입니다. 방문 전에 공식 누리집에서 실제 일정을 확인해 주세요.")
      );
    case "ended":
      return period.confirmed
        ? `${withTopicParticle(hub.name)} ${end}에 끝났습니다. 아래는 지난 행사 정보입니다. 다음 일정은 공식 누리집에서 확인해 주세요.`
        : `${withTopicParticle(hub.name)} ${end}까지 열릴 예정이었습니다. 아래는 지난 정보입니다. 실제 일정과 다음 일정은 공식 누리집에서 확인해 주세요.`;
  }
}

export interface SpotCopy extends SourcedText {
  name: string;
  districtSlug: District["slug"];
}

export interface SeasonHubCopy {
  description: string;
  notice: string;
  intro: SourcedText[];
  spots: SpotCopy[];
}

// description(메타·og·JSON-LD), 첫 안내 문장, 본문 문단, 장소 목록을 같은 상태로 고른다.
export function getSeasonHubCopy(
  hub: Pick<SeasonHub, "name" | "period" | "place" | "description" | "intro" | "spots">,
  status: SeasonHubStatus,
): SeasonHubCopy {
  const spots = hub.spots?.items ?? [];
  const notice = getSeasonHubNotice(hub, status);
  if (status !== "ended") {
    return { description: hub.description, notice, intro: hub.intro, spots };
  }
  return {
    description: `${getSeasonHubEndedSentence(hub)} 지난 행사의 시간·장소·가는 법과 공식 누리집 링크를 정리했습니다.`,
    notice,
    intro: hub.intro.flatMap(({ endedText, sources }) => (endedText === null ? [] : [{ text: endedText, sources }])),
    spots: spots.flatMap(({ name, districtSlug, endedText, sources }) =>
      endedText === null ? [] : [{ name, districtSlug, text: endedText, sources }],
    ),
  };
}

// 행사 데이터 제목에서 단독 행사 허브의 찾을 말을 찾는다. 띄어쓰기는 보지 않는다("여의도봄꽃축제"도 찾는다).
function withoutSpaces(text: string) {
  return text.replace(/\s+/g, "");
}

export interface SeasonHubEventCandidate {
  slug: string;
  eventId: string;
  title: string;
}

// eventId가 없는 허브의 행사가 행사 데이터에 들어왔는지 본다. 찾으면 허브에 eventId를 넣을 때다.
export function findSeasonHubEventCandidates(
  events: readonly { id: string; title: string }[],
  hubs: readonly SeasonHub[] = SEASON_HUBS,
): SeasonHubEventCandidate[] {
  return hubs.flatMap((hub) => {
    if (hub.eventId !== undefined) {
      return [];
    }
    const terms = hub.eventSearchTerms.map(withoutSpaces);
    return events
      .filter((event) => terms.some((term) => withoutSpaces(event.title).includes(term)))
      .map((event) => ({ slug: hub.slug, eventId: event.id, title: event.title }));
  });
}

export function formatSeasonHubEventCandidate({ slug, eventId, title }: SeasonHubEventCandidate) {
  return `${getSeasonHubPath({ slug })}/ 허브에 eventId가 없는데 행사 데이터에 "${title}"(${eventId})가 있습니다. 같은 행사면 허브에 eventId "${eventId}"를 넣어 행사 상세와 이어 주세요.`;
}
