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
  // 칸의 문장 아래에 붙는 작은 표(타종 인사 이름과 한 줄 소개). 출처는 칸의 출처와 같다.
  details?: { label: string; text: string }[];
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
export type HubDatedPeriod = HubPeriodDates & {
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

// 일정 발표 전이라 날짜도 예정 기간도 없는 기간. 상태는 늘 진행 전이다.
// 지난해 날짜를 넣으면 축제를 앞둔 페이지가 "종료"가 되므로 날짜 칸을 비운다.
export interface HubUnannouncedPeriod {
  confirmed: false;
  startDate?: never;
  endDate?: never;
  // 기간 자리와 첫 안내에 보이는 말("2027 일정 발표 전"). 연도는 코드가 아니라 허브 데이터에 둔다.
  text: string;
  // 다시 볼 날짜(YYYY-MM-DD). 빌드한 날(한국시간)이 이 날이 됐는데 기간이 아직 비어 있으면 빌드 로그에 한 줄을 남긴다.
  revisitOn: string;
  // 일정이 없음을 확인한 공식 페이지
  sources: OfficialSource[];
}

export type HubPeriod = HubDatedPeriod | HubUnannouncedPeriod;

export function hasHubDates(period: HubPeriod): period is HubDatedPeriod {
  return period.startDate !== undefined;
}

// 지난해 기간. 올해 기간과 섞지 않도록 라벨("지난해")을 붙여 따로 보인다. 상태 판정에는 쓰지 않는다.
export interface HubPastPeriod extends HubPeriodDates {
  label: string;
}

// "2027"과 "지난해(2026)" 두 칸을 한 줄씩 견주는 표. 두 해의 값을 한 칸에 섞지 않는다.
// 출처는 행마다 둔다. 두 칸 모두 사실이 없는 행("발표 전", "공식 안내에서 찾지 못함")만 출처 없이 둘 수 있다(테스트).
export interface HubComparisonRow {
  label: string;
  current: string;
  previous: string;
  sources: OfficialSource[];
}

export interface HubComparisonTable {
  kind: "compare";
  heading: string;
  rows: HubComparisonRow[];
  // 표 아래 안내 문장
  footnote?: SourcedText;
}

// 해마다 견주지 않는 안내(가는 길, 개화 기준)는 값 한 칸으로 보인다.
// basis는 그 값이 어느 해·어느 자료의 것인지 밝힌다("2024년 서울시 자료"). 열 이름은 표의 basisLabel("연도")이다.
export interface HubInfoRow extends HubFact {
  basis?: string;
}

export interface HubInfoTable {
  kind: "info";
  heading: string;
  basisLabel?: string;
  rows: HubInfoRow[];
  footnote?: SourcedText;
}

export interface HubComparison {
  // 두 칸 표의 열 이름("2027", "지난해(2026)")
  currentLabel: string;
  previousLabel: string;
  tables: (HubComparisonTable | HubInfoTable)[];
}

// 해돋이·벚꽃 명소처럼 여러 구에 흩어진 장소. 그해 행사 시각처럼 지나가는 사실은 종료 뒤 endedText로 바꾼다.
export interface HubSpot extends HubParagraph {
  name: string;
  districtSlug: District["slug"];
  // 장소 이름 옆에 붙는 짧은 말("장소 바뀜")
  memo?: string;
}

export interface HubSpotList {
  heading: string;
  items: HubSpot[];
  // 목록 아래 안내 문장("꽃이 피는 날은 해마다 다릅니다…")
  footnote?: SourcedText;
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
  // 사실 표 제목. 없으면 "일정·장소·요금"(확정 기간이 끝나면 "지난 행사 일정·장소·요금")이다.
  // 요금 행이 없는 장소 목록 허브는 요금을 말하지 않는 제목을 둔다(테스트).
  factsHeading?: string;
  facts: HubFact[];
  comparison?: HubComparison;
  spots?: HubSpotList;
  officialLinks: HubLink[];
}

// 행사 연결 허브는 행사 데이터의 대표 행사(eventId) 상세로 링크한다.
// 행사 데이터에 없는 단독 행사 허브는 eventId 대신 행사 제목에서 찾을 말을 둔다. 그 말이 든 행사가
// 행사 데이터에 들어오면 빌드 로그가 알리고(scripts/report-season-hubs.mjs), eventId를 넣으면 행사 연결 허브가 된다.
// 장소 목록 허브(벚꽃 명소처럼 여러 구의 장소를 모은 허브)는 대표 행사가 없어 둘 다 두지 않고, 장소 목록을 꼭 둔다.
export type SeasonHubEventLink =
  | { eventId: string; eventSearchTerms?: never }
  | { eventId?: never; eventSearchTerms: readonly string[] }
  | { eventId?: never; eventSearchTerms?: never; spots: HubSpotList };

export type SeasonHub = SeasonHubContent & SeasonHubEventLink;

export type SeasonHubStatus = "upcoming" | "ongoing" | "ended";

export const SEASON_HUB_STATUS_LABELS: Record<SeasonHubStatus, string> = {
  upcoming: "진행 전",
  ongoing: "진행 중",
  ended: "종료",
};

// 2026-12-05에 직접 열어 대조한 공식 페이지. 확인 기록은 docs/works/season_hubs/spec.md 5·10절.
// 새해맞이 허브의 2026년 타종행사·2027년 해맞이 출처(bell2026, ddp*, sunrise2027*)는 2026-12-27에 읽었다(23절).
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
  bell2026: { label: "서울시 제야의 종 타종행사", url: "https://www.seoul.go.kr/story/bell/pc.html" },
  ddpCountdown: { label: "내 손안에 서울 2026-12-15", url: "https://mediahub.seoul.go.kr/archives/2020369" },
  ddpCountdownNews: { label: "내 손안에 서울 2026-12-24", url: "https://mediahub.seoul.go.kr/archives/2020428" },
  countdownNews: { label: "내 손안에 서울 2026-12-03", url: "https://mediahub.seoul.go.kr/archives/2020235" },
  bell2025Traffic: { label: "내 손안에 서울 2025-12-30 타종행사 교통", url: "https://mediahub.seoul.go.kr/archives/2016628" },
  pressReleases: { label: "서울시 보도자료", url: "https://www.seoul.go.kr/news/news_report.do" },
  sunriseSpotsNews: { label: "내 손안에 서울 2025-12-30 해맞이 명소", url: "https://mediahub.seoul.go.kr/archives/2016654" },
  sunrise2027: {
    label: "정원도시 서울 공지 2026-12-23(첨부 파일)",
    url: "https://parks.seoul.go.kr/story/news/detailView.do?key=2604070028&bIdx=3900",
  },
  sunrise2027Seongdong: {
    label: "성동구 공지 2026-12-19",
    url: "https://www.sd.go.kr/main/selectBbsNttView.do?bbsNo=183&nttNo=364394&key=1472",
  },
  sunrise2027Gwangjin: { label: "광진구 누리집 첫 화면 알림", url: "https://www.gwangjin.go.kr/portal/main/main.do" },
  sunrise2027Songpa: { label: "송파구 누리집 첫 화면 알림", url: "https://www.songpa.go.kr/www/index.do" },
  kasiSunrise: { label: "한국천문연구원 해/달 출몰시각(서울)", url: "https://astro.kasi.re.kr/life/pageView/6" },
  achasanFestival: {
    label: "광진구 아차산 해맞이 축제",
    url: "https://www.gwangjin.go.kr/portal/bbs/B0000211/view.do?nttId=139522&menuNo=201077&pageIndex=1",
  },
  // 여의도 봄꽃축제: 숏티가 2026-12-18에 직접 열어 읽은 공식 페이지(docs/works/season_hubs/spec.md 15절)
  ydpFestival: { label: "영등포구 축제소개", url: "https://www.ydp.go.kr/tour/contents.do?key=6107" },
  ydpFaq: { label: "영등포구 자주하는 질문", url: "https://www.ydp.go.kr/tour/selectBbsNttList.do?bbsNo=598&key=6116" },
  ydpFaq2: {
    label: "영등포구 자주하는 질문 2쪽",
    url: "https://www.ydp.go.kr/tour/selectBbsNttList.do?bbsNo=598&key=6116&pageIndex=2",
  },
  ydpBloom: { label: "영등포구 역대 벚꽃개화", url: "https://www.ydp.go.kr/tour/contents.do?key=6112" },
  ydpcfSponsor2027: {
    label: "영등포문화재단 2027 협찬사 모집 공고(2026-11-06)",
    url: "https://www.ydpcf.or.kr/postview.do?bid=1&pid=2872",
  },
  ydpcfSponsor2025: {
    label: "영등포문화재단 협찬 공고(2024-11-22)",
    url: "https://www.ydpcf.or.kr/postview.do?bid=1&pid=1927",
  },
  ydpcf2026: { label: "영등포문화재단 2026 봄꽃축제", url: "https://www.ydpcf.or.kr/festival/?ty=2026" },
  ydpcf2025: { label: "영등포문화재단 2025 봄꽃축제", url: "https://www.ydpcf.or.kr/festival/?ty=2025" },
  ydpcfFestival: { label: "영등포문화재단 봄꽃축제", url: "https://www.ydpcf.or.kr/festival/" },
  hangangYeouidoFestival: {
    label: "미래한강본부 행사 정보",
    url: "https://hangang.seoul.go.kr/www/eventMng/detail.do?evntSn=383&mid=538",
  },
  hangangYeouidoParking: { label: "미래한강본부 여의도한강공원 주차장", url: "https://hangang.seoul.go.kr/www/contents/752.do?mid=475" },
  kmaBloom2026: {
    label: "수도권기상청 보도자료 2026-03-29",
    url: "https://www.kma.go.kr/kma/flexer/html/press/2026/03/29/ATC202603291603412_b86c30ac-d966-46d4-94a2-02c312fb8a7f.hwp.files/Sections1.html",
  },
  kmaSpringFlower: {
    label: "기상청 봄꽃 개화 현황",
    url: "https://www.weather.go.kr/w/theme/seasonal-observation/spring-flower.do",
  },
  // 석촌호수 벚꽃축제: 숏티가 2026-12-18에 직접 열어 읽은 공식 페이지(docs/works/season_hubs/spec.md 17절)
  songpaFestival: {
    label: "송파구 호수벚꽃축제",
    url: "https://www.songpa.go.kr/culture/detailInfo.do?key=3794&resrceCd=CT0155-1000031",
  },
  songpaPressList: { label: "송파구 보도자료", url: "https://www.songpa.go.kr/www/selectBbsNttList.do?bbsNo=96&key=2781" },
  songpaPress20260326: {
    label: "송파구 보도자료 2026-03-26",
    url: "https://www.songpa.go.kr/www/selectBbsNttView.do?bbsNo=96&nttNo=19275406&key=2781",
  },
  songpaPress20260327: {
    label: "송파구 보도자료 2026-03-27",
    url: "https://www.songpa.go.kr/www/selectBbsNttView.do?bbsNo=96&nttNo=19275453&key=2781",
  },
  songpaPress20260504: {
    label: "송파구 보도자료 2026-05-04",
    url: "https://www.songpa.go.kr/www/selectBbsNttView.do?bbsNo=96&nttNo=19276265&key=2781",
  },
  songpaLake: {
    label: "송파구 석촌호수 소개",
    url: "https://www.songpa.go.kr/culture/detailInfo.do?resrceCd=TR0147-1000053&sc1=TR0147&rcpp=6&key=3822",
  },
  songpaParking: { label: "송파구 공영주차장 현황", url: "https://www.songpa.go.kr/culture/contents.do?key=5273" },
  lakeFestivalCulture: {
    label: "서울문화포털 호수벚꽃축제",
    url: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=157113&menuNo=200010",
  },
  seoulTraffic2024: { label: "서울시 교통 소식(2024)", url: "https://news.seoul.go.kr/traffic/archives/512200" },
  seokchonPark: {
    label: "서울의 공원 송파나루근린공원",
    url: "https://parks.seoul.go.kr/park/detailView.do?pIdx=118&tabTarget=1&key=2604070019",
  },
  kmaPress2016: {
    label: "기상청 보도자료 2016-02-11",
    url: "https://www.kma.go.kr/kma/flexer/html/press/2016/02/11/ATC201602111019131_eab6c714-482c-4e54-810c-1727b7b8b5cb.hwp.files/Sections1.html",
  },
  // kmaBloom2026과 같은 보도자료를 날씨누리 주소로 연다(숏티 초안의 주소).
  weatherBloom2026: {
    label: "기상청 보도자료 2026-03-29",
    url: "https://www.weather.go.kr/kma/flexer/html/press/2026/03/29/ATC202603291603412_b86c30ac-d966-46d4-94a2-02c312fb8a7f.hwp.files/Sections1.html",
  },
  weatherSpringFlower: {
    label: "기상청 날씨누리 봄꽃개화현황",
    url: "https://www.weather.go.kr/w/forecast/life/seasonal-observation/spring-flower.do",
  },
  // 서울 벚꽃 명소: 숏티가 2026-12-18에 직접 열어 읽은 공식 페이지(docs/works/season_hubs/spec.md 19절)
  springFlowerList: { label: "서울 봄꽃길 175선 목록", url: "https://www.seoul.go.kr/storyw/springflowerway/list.do" },
  springFlowerPress: { label: "서울시 보도자료 2026-03-27", url: "https://www.seoul.go.kr/news/news_report.do?nttNo=455070" },
  springFlowerNews: { label: "내 손안에 서울 2026-03-27", url: "https://mediahub.seoul.go.kr/archives/2017589" },
  springFlowerMap: { label: "스마트서울맵 봄꽃길 지도(2026)", url: "https://map.seoul.go.kr/smgis2/short/6PGtZ" },
  funSeoul: { label: "펀서울(서울 축제 포털)", url: "https://festival.seoul.go.kr/festival/main/festivalMain.do" },
  funSeoulYeouido: {
    label: "펀서울 영등포구 여의도 봄꽃축제",
    url: "https://festival.seoul.go.kr/festival/main/festivalView.do?festacode=587",
  },
  funSeoulLake: { label: "펀서울 호수벚꽃축제", url: "https://festival.seoul.go.kr/festival/main/festivalView.do?festacode=580" },
  funSeoulSeodaemun: {
    label: "펀서울 서대문 봄빛축제",
    url: "https://festival.seoul.go.kr/festival/main/festivalView.do?festacode=566",
  },
  funSeoulDongdaemun: {
    label: "펀서울 동대문구 봄꽃축제",
    url: "https://festival.seoul.go.kr/festival/main/festivalView.do?festacode=510",
  },
  yangjaeFestivalCulture: {
    label: "서울문화포털 양재천 벚꽃 등(燈) 축제",
    url: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=157095&menuNo=200010",
  },
  seodaemunFestivalCulture: {
    label: "서울문화포털 서대문 봄빛축제",
    url: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=157195&menuNo=200010",
  },
  seochoYangjaeNotice: {
    label: "서초구 행사안내 2026-03-15",
    url: "https://www.seocho.go.kr/site/seocho/ex/bbs/View.do?cbIdx=59&bcIdx=408004",
  },
} satisfies Record<string, OfficialSource>;

// 해맞이 명소는 서울시가 안내한 2027년 1월 1일 구청 해맞이 행사 15곳이다(정원도시 서울 공지의 첨부 파일).
// 첨부 파일에는 시간이 없어, 구청 공지로 확인한 시간과 통제만 notice에 넣는다.
function sunriseSpot({
  name,
  districtSlug,
  place,
  event,
  programs,
  contact,
  notice,
  movedFrom,
  extra = [],
}: {
  name: string;
  districtSlug: District["slug"];
  place: string;
  event: string;
  programs: string;
  contact: string;
  notice?: SourcedText;
  // 2026년 구청 행사 장소. 올해 장소가 바뀐 곳만 넣는다.
  movedFrom?: string;
  extra?: OfficialSource[];
}): HubSpot {
  const moved = movedFrom ? ` 2026년 행사는 ${movedFrom}에서 열렸습니다.` : "";
  return {
    name,
    districtSlug,
    text: `${place}. 2027년 1월 1일(금) 구청 행사는 '${event}'입니다.${notice ? ` ${notice.text}` : ""} 주요 프로그램은 ${programs} 등입니다. 문의는 ${contact}입니다.${moved}`,
    endedText: `${place}. 2027년 1월 1일(금) 구청 해맞이 행사 장소였습니다. 행사 이름은 '${event}'입니다.${moved}`,
    sources: [SOURCES.sunrise2027, ...(notice?.sources ?? []), ...(movedFrom ? [SOURCES.sunriseSpotsNews] : []), ...extra],
    ...(movedFrom ? { memo: "장소 바뀜" } : {}),
  };
}

// 벚꽃 명소는 서울시 '서울 봄꽃길 175선'(2026)에서 구마다 한 곳씩 고른 20곳이다(숏티 초안 2026-12-18).
// about은 지난 사실과 해마다 같은 사실만 쓴 문장이고, 그대로 종료 뒤 문장이 된다. 2027년 안내가 나오면 고친다.
function cherrySpot({
  name,
  districtSlug,
  about,
  extra = [],
}: {
  name: string;
  districtSlug: District["slug"];
  about: string;
  extra?: OfficialSource[];
}): HubSpot {
  return {
    name,
    districtSlug,
    text: `${about} 2027년 안내는 발표 전입니다.`,
    endedText: about,
    sources: [SOURCES.springFlowerList, ...extra],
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
      "2026 제야의 종 타종행사는 12월 31일 23시 15분부터 다음 날 0시 25분까지 보신각 일대에서 무료로 열립니다. 교통 통제, 지하철·버스 막차 연장, 종각역 무정차, 1월 1일 일출 시각(7시 47분)과 구청 해맞이 15곳을 정리했습니다.",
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
    checkedAt: "2026-12-27",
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
        text: "제야의 종 타종행사는 12월 31일 밤 종로 보신각에서 새해를 여는 서울시 행사입니다. 2026년 행사는 12월 31일(목) 밤 11시 15분부터 2027년 1월 1일(금) 0시 25분까지 보신각 일대에서 열리고, 누구나 무료로 볼 수 있습니다. 사전공연과 신년인사, 새해맞이 카운트다운에 이어 보신각 종을 33번 치고, 2027년 정미년 붉은 양의 해를 상징하는 미디어 파사드 연출과 축하공연이 이어집니다. 행사장 주변 종로·청계천로·우정국로는 12월 31일 18시부터 다음 날 7시까지 전면 통제합니다. 지하철 1~9호선(서울교통공사 구간)·우이신설선·신림선과 행사장 주변 버스 44개 노선은 막차를 다음 날 2시까지 연장합니다. 1호선 종각역은 23시부터 행사가 끝날 때까지 무정차 통과합니다.",
        endedText:
          "제야의 종 타종행사는 12월 31일 밤 종로 보신각에서 새해를 여는 서울시 행사입니다. 2026년 행사는 12월 31일(목) 밤 11시 15분부터 2027년 1월 1일(금) 0시 25분까지 보신각 일대에서 무료로 열렸습니다. 사전공연과 신년인사, 새해맞이 카운트다운에 이어 보신각 종을 33번 쳤고, 2027년 정미년 붉은 양의 해를 상징하는 미디어 파사드 연출과 축하공연이 이어졌습니다.",
        sources: [SOURCES.winterPrograms, SOURCES.winter2026Culture, SOURCES.bellCulture, SOURCES.bell2026],
      },
      {
        text: "같은 밤 도심에서는 2026 서울윈터페스티벌의 다른 새해맞이 행사도 열립니다. 광화문광장 북측 야외무대에서는 밤 10시 45분부터 다음 날 0시 30분까지 '2027 광화문 신년 카운트다운'이 열립니다. 광화문 마켓은 다음 날 0시 30분까지, 청계천 서울빛초롱축제와 서울광장 스케이트장은 다음 날 1시까지, 서울시청 하늘전망대는 24시까지 운영합니다. 동대문디자인플라자(DDP) 어울림광장과 전면부에서는 밤 11시부터 다음 날 1시까지 서울라이트 DDP 새해맞이 카운트다운 '2027 First Light'가 무료로 열리고, 자정 카운트다운에 맞춰 불꽃쇼가 펼쳐집니다.",
        endedText:
          "같은 밤 도심에서는 2026 서울윈터페스티벌의 다른 새해맞이 행사도 열렸습니다. 광화문광장 북측 야외무대에서는 밤 10시 45분부터 다음 날 0시 30분까지 '2027 광화문 신년 카운트다운'이 열렸습니다. 광화문 마켓은 다음 날 0시 30분까지, 청계천 서울빛초롱축제와 서울광장 스케이트장은 다음 날 1시까지, 서울시청 하늘전망대는 24시까지 문을 열었습니다. 동대문디자인플라자(DDP)에서는 서울라이트 DDP 새해맞이 카운트다운으로 미디어파사드와 아티스트 공연, 불꽃쇼가 열렸습니다.",
        sources: [
          SOURCES.countdownNews,
          SOURCES.marketAbout,
          SOURCES.lanternFaq,
          SOURCES.winter2026Culture,
          SOURCES.winterPrograms,
          SOURCES.ddpCountdown,
          SOURCES.ddpCountdownNews,
        ],
      },
      {
        text: "한국천문연구원 자료로 2027년 1월 1일 서울의 해 뜨는 시각은 오전 7시 47분입니다. 해발 0m 기준 값이라 높은 곳에서는 조금 더 일찍 보이고, 해발 100m에서는 약 2분 이릅니다. 2027년 1월 1일에는 인왕산, 아차산, 응봉산, 하늘공원 등 서울의 산과 공원 15곳에서 구청 해맞이 행사가 열립니다. 집에서는 서울시의 온라인 '랜선 해맞이'로 15곳 가운데 한 곳을 골라 해맞이를 체험할 수 있습니다.",
        endedText:
          "한국천문연구원 자료로 2027년 1월 1일 서울의 해 뜨는 시각은 오전 7시 47분이었습니다. 해발 0m 기준 값이라 높은 곳에서는 조금 더 일찍 보였고, 해발 100m에서는 약 2분 일렀습니다. 서울시는 2027년 1월 1일 구청 해맞이 행사 장소로 인왕산, 아차산, 응봉산, 하늘공원 등 서울의 산과 공원 15곳을 안내했습니다.",
        sources: [SOURCES.kasiSunrise, SOURCES.sunrise2027],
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
        text: "1호선 종각역이 행사장에 가장 가깝습니다. 귀가할 때 이용할 역은 안국역, 종로3가역, 을지로입구역, 광화문역입니다",
        sources: [SOURCES.bell2026, SOURCES.bell2025Traffic],
      },
      {
        label: "종각역 무정차",
        text: "2026년 12월 31일(목) 23:00 ~ 행사 종료 시점, 무정차 통과와 출입구 통제. 끝나는 시각은 현장 상황에 따라 바뀔 수 있습니다",
        sources: [SOURCES.bell2026],
      },
      {
        label: "교통 통제",
        text: "전면 통제 2026년 12월 31일(목) 18:00 ~ 2027년 1월 1일(금) 07:00. 종로(세종대로사거리~종로2가사거리), 청계천로(청계광장~청계2가사거리), 우정국로(공평로터리~광교사거리). 해제 시각은 행사 뒤 철거 상황에 따라 바뀔 수 있습니다",
        sources: [SOURCES.bell2026],
      },
      {
        label: "지하철 연장",
        text: "1~9호선(서울교통공사 구간)·우이신설선·신림선 12월 31일(목) 막차를 다음 날 02:00까지 연장, 10~30분 간격으로 99회 추가 운행. 주요 역의 막차 시간은 또타앱과 TOPIS 누리집에서 안내합니다",
        sources: [SOURCES.bell2026],
      },
      {
        label: "버스 연장",
        text: "행사장 주변을 지나는 44개 노선 12월 31일(목) 막차를 다음 날 02:00까지 연장",
        sources: [SOURCES.bell2026],
      },
      {
        label: "버스 우회",
        text: "서울 시내버스 56개, 마을버스 2개, 공항·투어버스 4개, 경기버스 36개 노선 2026년 12월 31일(목) 18:00 ~ 2027년 1월 1일(금) 07:00 임시 우회. 우회 구간은 전면 통제하는 종로·청계천로·우정국로와 남대문로(을지로1가~한국은행 앞)",
        sources: [SOURCES.bell2026],
      },
      {
        label: "폐쇄 정류소",
        text: "버스 정류소 25곳 임시 폐쇄. 이 가운데 7곳은 명동 쪽 중구 카운트다운 행사 구간",
        sources: [SOURCES.bell2026],
      },
      {
        label: "따릉이",
        text: "대여소 15곳 2026년 12월 31일(목) 09:00 ~ 2027년 1월 1일(금) 09:00 임시 폐쇄",
        sources: [SOURCES.bell2026],
      },
      {
        label: "공유 PM·전기자전거",
        text: "공유 개인형이동장치(PM)와 전기자전거 2026년 12월 31일(목) 18:00 ~ 2027년 1월 1일(금) 09:00 통제 구간에서 대여·반납 중지",
        sources: [SOURCES.bell2026],
      },
      {
        label: "타종 인사",
        text: "배우 정준호(서울시 명예시장), 양궁 김우진 선수, 배우 김민 등 시민대표 12명",
        details: [
          { label: "정준호", text: "배우, 서울특별시 명예시장. 오랜 나눔·자선 활동" },
          { label: "금기숙", text: "패션아트 작가, 홍대 교수(서울시민상 문화상)" },
          { label: "이현정", text: "바이올리니스트. 국제 콩쿠르 최연소 우승·결선 진출" },
          { label: "김우진", text: "양궁 선수(청주시청). 대한민국 역대 올림픽 최다 금메달(5개), 2026 아이치·나고야 아시안게임 남자 단체전 금메달" },
          { label: "박인순", text: "자원봉사자(서울시민상 봉사상). 30여 년 어르신 이미용 봉사" },
          { label: "홍영기·박성순", text: "종로구 창신동 '동행식당 옛촌' 대표 부부. 쪽방촌 주민 식사 나눔" },
          { label: "하충식", text: "창원한마음병원 이사장, 의사. 소외계층 아동 진료·기부" },
          { label: "나한희", text: "개인택시 운수종사자. 야간 운행과 함께 이웃 돌봄 봉사" },
          { label: "김광연", text: "은평소방서 의용소방대원(서울시민상 안전상). 차량 화재 초기 진압" },
          { label: "황인창", text: "금천경찰서 경감. 보이스피싱 피해금 전액 회수" },
          { label: "김민", text: "배우. 강원 고성 임야 화재 때 신고·초기 진화·대피 유도" },
        ],
        sources: [SOURCES.bell2026],
      },
      {
        label: "서울 일출",
        text: "2027년 1월 1일(금) 07:47, 해발 0m 기준. 해발 100m에서 약 2분 일찍 보입니다",
        sources: [SOURCES.kasiSunrise],
      },
      { label: "서울 일몰", text: "2026년 12월 31일(목) 17:23", sources: [SOURCES.kasiSunrise] },
      {
        label: "구청 해맞이",
        text: "2027년 1월 1일(금) 서울의 산과 공원 15곳. 시간과 프로그램은 구마다 다르고 해당 구청이 안내합니다",
        sources: [SOURCES.sunrise2027],
      },
      { label: "문의", text: "02-120", sources: [SOURCES.bell2026, SOURCES.bellCulture] },
    ],
    spots: {
      heading: "2027 서울 해맞이 행사 15곳",
      items: [
        sunriseSpot({
          name: "인왕산(청운공원)",
          districtSlug: "jongno",
          place: "종로구 인왕산 청운공원(청운동 3-55)",
          event: "제26회 종로구 인왕산 해맞이 축제",
          programs: "풍물패 길놀이, 난타·성악 민요공연, 새해 소원지 달기, 일출 관람",
          contact: "청운효자동 02-2148-5002",
        }),
        sunriseSpot({
          name: "응봉산(팔각정)",
          districtSlug: "seongdong",
          place: "성동구 응봉산 팔각정(금호동4가 1540)",
          event: "2027 정미년 응봉산 해맞이 축제",
          programs: "새해 첫 북 타고, 축하공연, 소원지 작성, 일출 감상",
          contact: "문화체육과 02-2286-5203",
          notice: {
            text: "시간은 07:00입니다. 행사장 주변은 차량이 진입할 수 없어 대중교통을 이용해야 합니다. 팔각정 일대에 사람이 몰리면 행사장 진입을 통제할 수 있습니다.",
            sources: [SOURCES.sunrise2027Seongdong],
          },
        }),
        sunriseSpot({
          name: "아차산(어울림 광장)",
          districtSlug: "gwangjin",
          place: "광진구 아차산 어울림광장(광장동 370-3). 서울시와 광진구가 서울에서 가장 먼저 해를 볼 수 있는 곳으로 소개한 명소입니다",
          event: "2027 광진구 아차산 새해맞이 축제",
          programs: "축하공연, 일출 감상, 새해 덕담, 체험부스",
          contact: "문화예술과 02-450-7596",
          notice: {
            text: "시간은 06:00~10:00입니다. 동의초~어울림정원 삼거리는 00:00~09:00에 차량 통행을 금지하고, 어울림정원 삼거리~광진숲나루와 워커힐호텔 일대는 03:00~09:00에 주정차를 단속합니다. 누적 입산객이 6천여 명을 넘으면 입산을 통제할 수 있습니다(통제 예상 06:30~07:30).",
            sources: [SOURCES.sunrise2027Gwangjin],
          },
          extra: [SOURCES.sunriseSpotsNews, SOURCES.achasanFestival],
        }),
        sunriseSpot({
          name: "배봉산",
          districtSlug: "dongdaemun",
          place: "동대문구 배봉산 근린공원(전농동 산32-20)",
          event: "2027 배봉산 해맞이 행사",
          programs: "새해 기념 타징, 새해 희망 기원 공연, 일출 감상",
          contact: "문화관광과 02-2127-4711",
        }),
        sunriseSpot({
          name: "용마산(5보루)",
          districtSlug: "jungnang",
          place: "중랑구 용마산 5보루(면목동 산 1-2)",
          event: "2027 중랑 해맞이 행사",
          programs: "축하공연, 구민 건강·행복 기원 퍼포먼스, 양띠 인형탈과 포토존, 전통놀이, 소원지 작성",
          contact: "문화관광과 02-2094-1823",
          movedFrom: "봉화산 정상 일대",
        }),
        sunriseSpot({
          name: "개운산(운동장)",
          districtSlug: "seongbuk",
          place: "성북구 개운산 운동장(종암동 산 2-141)",
          event: "2027 정미년 성북 해맞이",
          programs: "해맞이, 길놀이, 축하공연, 새해맞이 퍼포먼스, 따뜻한 차·어묵 나눔",
          contact: "문화체육과 02-2241-2602",
        }),
        sunriseSpot({
          name: "북한산(도선사)",
          districtSlug: "gangbuk",
          place: "강북구 북한산 도선사(도선사길 278)",
          event: "2027 정미년 강북 해맞이 행사",
          programs: "새해 덕담 나눔, 캘리그라피 퍼포먼스, 해맞이 카운트다운, 타종행사, 일출 감상",
          contact: "자치행정과 02-901-6098",
          movedFrom: "북서울꿈의숲 청운답원",
        }),
        sunriseSpot({
          name: "도봉산(천축사)",
          districtSlug: "dobong",
          place: "도봉구 도봉산 천축사(도봉동 549)",
          event: "2027 도봉산 해맞이 행사",
          programs: "사물놀이, 해맞이 카운트다운, 만세삼창, 구호 동시 제창, 떡국 나눔(천축사)",
          contact: "문화체육과 02-2091-2533",
        }),
        sunriseSpot({
          name: "안산(봉수대)",
          districtSlug: "seodaemun",
          place: "서대문구 안산 봉수대 인근(봉원동 산1)",
          event: "2027 서대문 안산 해맞이",
          programs: "온차·핫팩 나눔, 새해 덕담, 만세삼창, 일출 감상, 포토존, 대북 타고, 윷으로 보는 신년운세",
          contact: "문화체육과 02-330-1364",
        }),
        sunriseSpot({
          name: "월드컵공원(하늘공원)",
          districtSlug: "mapo",
          place: "마포구 하늘공원 동측 정상(하늘공원로 95)",
          event: "2027 신년 해맞이 축제",
          programs: "일출 감상, 대북 타고, 축하공연, 새해 소망 해맞이 퍼포먼스, 포토존",
          contact: "문화예술과 02-3153-8353",
        }),
        sunriseSpot({
          name: "용왕산",
          districtSlug: "yangcheon",
          place: "양천구 용왕산 일대(용왕정길 41)",
          event: "2027년 용왕산 해맞이 축제",
          programs: "퓨전 국악, 대북 타고, 해돋이 관람",
          contact: "총무과 02-2620-3060",
        }),
        sunriseSpot({
          name: "개화산 해맞이공원",
          districtSlug: "gangseo",
          place: "강서구 개화산 해맞이공원(금낭화로17길 213)",
          event: "2027 개화산 해맞이 행사",
          programs: "해맞이 퍼포먼스, 대북 타고, 길놀이, 팝페라 공연, 윷놀이 체험, 디지털 타투, 에어벌룬 소망 쓰기",
          contact: "문화예술과 02-2600-6634",
        }),
        sunriseSpot({
          name: "매봉산",
          districtSlug: "guro",
          place: "구로구 매봉산 정상(개봉동 45-2)",
          event: "2027 정미년 해맞이 행사",
          programs: "신년 덕담, 대북 타고, 축하공연",
          contact: "총무과 02-860-3308",
        }),
        sunriseSpot({
          name: "삼성해맞이공원",
          districtSlug: "gangnam",
          place: "강남구 삼성해맞이공원(영동대로128길 39)",
          event: "2027 강남구 해맞이 축제",
          programs: "해맞이 퍼포먼스 공연, 소원지 쓰기, 신년운세",
          contact: "문화도시과 02-3423-5944",
        }),
        sunriseSpot({
          name: "올림픽공원(망월봉)",
          districtSlug: "songpa",
          place: "송파구 올림픽공원 몽촌토성 망월봉(올림픽로 424)",
          event: "2027 새해맞이 한마당",
          programs: "축하공연, 주민 새해 소망 영상 감상, 희망의 종 타종, 소원지 작성, 신년휘호 작성",
          contact: "문화예술과 02-2147-2800",
          notice: {
            text: "본행사는 07:00~08:30, 부대행사는 06:30~08:30입니다. 주차 공간이 좁아 송파구는 대중교통 이용을 권합니다.",
            sources: [SOURCES.sunrise2027Songpa],
          },
        }),
      ],
    },
    officialLinks: [
      { label: "서울시 제야의 종 타종행사", url: SOURCES.bell2026.url },
      { label: "2026 서울윈터페스티벌 세부 축제", url: SOURCES.winterPrograms.url },
      { label: "서울시 2026 서울윈터페스티벌 안내", url: SOURCES.winter2026Culture.url },
      { label: "정원도시 서울 해맞이 명소 15곳 공지", url: SOURCES.sunrise2027.url },
      { label: "한국천문연구원 해/달 출몰시각", url: SOURCES.kasiSunrise.url },
    ],
  },
  {
    slug: "yeouido-spring-flower-festival",
    name: "2027 영등포 여의도 봄꽃축제",
    title: "여의도 벚꽃축제 2027 일정·교통 통제·가는 길 | 윤중로 봄꽃축제",
    heading: "여의도 벚꽃축제(영등포 여의도 봄꽃축제): 2027 일정, 교통 통제, 가는 길",
    description:
      "영등포 여의도 봄꽃축제는 해마다 4월 초 여의서로 벚꽃길(윤중로)에서 열립니다. 2027년 확정 일정은 발표 전이고 주최 측은 4월 1일~5일을 예정하고 있습니다. 지난해 교통 통제와 가는 길, 윤중로 벚꽃 개화일을 정리했습니다.",
    // 1/30 공개 때 2027 확정 일정이 없다(2월 공개 예정). 주최 측 예정 기간을 넣고 "예정"이라고 밝힌다(키키 결정 2026-12-18).
    period: {
      confirmed: false,
      startDate: "2027-04-01",
      endDate: "2027-04-05",
      memo: "예정, 개화 시기에 따라 바뀔 수 있음",
      remark: {
        text: "2025년에는 주최 측 예정 기간(4월 2일~6일)과 실제 축제 기간(4월 8일~12일)이 달랐습니다.",
        sources: [SOURCES.ydpcfSponsor2025, SOURCES.ydpcf2025],
      },
      sources: [SOURCES.ydpcfSponsor2027],
    },
    previousPeriod: {
      label: "지난해",
      startDate: "2026-04-03",
      endDate: "2026-04-07",
      note: "5일",
      sources: [SOURCES.ydpFestival, SOURCES.hangangYeouidoFestival],
    },
    place: "여의서로 벚꽃길과 한강공원 일대",
    checkedAt: "2026-12-18",
    districtSlug: "yeongdeungpo",
    eventSearchTerms: ["여의도 봄꽃축제", "여의도 벚꽃축제"],
    relatedEventIds: ["seoul-event-149167"],
    intro: [
      {
        text: "영등포 여의도 봄꽃축제는 영등포구와 영등포문화재단이 해마다 4월 초에 여는 봄 축제입니다. 2005년에 처음 열렸고 2026년이 20회째였습니다. 축제는 국회 뒤편 여의서로 벚꽃길과 한강공원 일대에서 열립니다. 기상청은 이 벚꽃길을 '여의도 윤중로'라고 부르고 서울의 대표 벚꽃 군락지로 정해 개화를 관측합니다. 영등포구에 따르면 여의도에는 벚나무 1,886주와 진달래, 개나리, 철쭉 등 13종 87,859주의 봄꽃이 있습니다.",
        // 해마다 같은 사실이라 축제가 끝나도 그대로 둔다(숏티 초안). 2027년 회차가 발표되면 "2026년이 20회째였습니다"를 고친다.
        endedText:
          "영등포 여의도 봄꽃축제는 영등포구와 영등포문화재단이 해마다 4월 초에 여는 봄 축제입니다. 2005년에 처음 열렸고 2026년이 20회째였습니다. 축제는 국회 뒤편 여의서로 벚꽃길과 한강공원 일대에서 열립니다. 기상청은 이 벚꽃길을 '여의도 윤중로'라고 부르고 서울의 대표 벚꽃 군락지로 정해 개화를 관측합니다. 영등포구에 따르면 여의도에는 벚나무 1,886주와 진달래, 개나리, 철쭉 등 13종 87,859주의 봄꽃이 있습니다.",
        sources: [SOURCES.ydpFestival, SOURCES.ydpcf2026, SOURCES.kmaBloom2026],
      },
      {
        text: "2027년 축제의 확정 일정은 아직 발표 전입니다. 영등포구는 축제 일정을 2월 중에 공개한다고 안내합니다. 영등포문화재단은 2026년 11월 6일 협찬사 모집 공고에 2027년 4월 1일(목)부터 5일(월)까지를 예정 기간으로 적었습니다. 이 기간은 벚꽃이 피는 때에 따라 바뀔 수 있습니다. 2025년에도 주최 측 예정 기간(4월 2일~6일)과 실제 축제 기간(4월 8일~12일)이 달랐습니다. 확정 일정과 교통 통제가 발표되면 이 페이지를 고칩니다.",
        // 2027년 확정 일정이 나온 뒤에 쓴다. 지금 쓰면 추측이다(숏티 초안).
        endedText: null,
        sources: [SOURCES.ydpFaq, SOURCES.ydpcfSponsor2027, SOURCES.ydpcfSponsor2025, SOURCES.ydpcf2025],
      },
      {
        text: "지난해(2026년) 축제는 4월 3일(금)부터 7일(화)까지 5일 동안 열렸습니다. 차량 통제는 축제보다 길어서 4월 1일(수) 낮 12시부터 8일(수) 오후 2시까지 이어졌습니다. 프로그램은 오전 11시 30분부터 밤 9시 30분까지 운영했습니다. 벚꽃길은 프로그램 운영시간과 상관없이 언제든 걸을 수 있습니다. 지난해 영등포구는 축제 기간에 대중교통을 이용해 달라고 안내했습니다. 가장 가까운 역은 9호선 국회의사당역(1·6번 출구, 걸어서 400m)입니다.",
        // 2027년 값이 나오면 "지난해" 값을 고쳐 쓴다(숏티 초안).
        endedText: null,
        sources: [SOURCES.ydpFestival, SOURCES.ydpcf2026, SOURCES.ydpFaq],
      },
      {
        text: "2026년 여의도 윤중로 벚꽃은 3월 29일에 피었습니다. 평년(4월 6일)보다 8일 빨랐습니다. 꽃이 가장 많이 핀 만발일은 4월 3일이었습니다. 개화일은 관측 나무의 한 가지에 꽃이 세 송이 이상 활짝 핀 날입니다. 영등포구는 벚꽃 예보는 민간 기상업체가 내고 기상청은 3월부터 5월까지 개화 현황을 알린다고 안내합니다. 2027년 개화 예상은 12월 18일 현재 공식 발표가 없습니다.",
        // 2027년 개화일이 나오면 고쳐 쓴다(숏티 초안).
        endedText: null,
        sources: [SOURCES.kmaBloom2026, SOURCES.ydpBloom, SOURCES.ydpFaq2, SOURCES.kmaSpringFlower],
      },
    ],
    facts: [],
    comparison: {
      currentLabel: "2027",
      previousLabel: "지난해(2026)",
      tables: [
        {
          kind: "compare",
          heading: "일정·장소",
          rows: [
            {
              label: "축제 이름",
              current: "2027 영등포 여의도 봄꽃축제",
              previous: "2026 제20회 영등포 여의도 봄꽃축제",
              sources: [SOURCES.ydpcfSponsor2027, SOURCES.ydpcf2026],
            },
            {
              label: "일정",
              current: "확정 발표 전. 주최 측 예정: 2027-04-01(목) ~ 04-05(월). 벚꽃 개화 시기에 따라 바뀔 수 있음",
              previous: "2026-04-03(금) ~ 04-07(화), 5일",
              sources: [SOURCES.ydpcfSponsor2027, SOURCES.ydpFestival, SOURCES.hangangYeouidoFestival],
            },
            {
              label: "일정 공개 시기",
              current: "2월 중 공개(영등포구 안내)",
              previous: "-",
              sources: [SOURCES.ydpFaq],
            },
            {
              label: "장소",
              current: "주최 측 예정: 여의서로 벚꽃길, 한강공원 국회 주차장",
              previous: "여의서로 벚꽃길, 한강둔치 국회관리용 축구장, 주차장",
              sources: [SOURCES.ydpcfSponsor2027, SOURCES.ydpFestival],
            },
            { label: "프로그램 운영시간", current: "발표 전", previous: "11:30 ~ 21:30", sources: [SOURCES.ydpcf2026] },
            {
              label: "벚꽃길",
              current: "프로그램 운영시간과 상관없이 언제든 갈 수 있음(영등포구 상시 안내)",
              previous: "같음",
              sources: [SOURCES.ydpFaq],
            },
            { label: "요금", current: "발표 전", previous: "무료", sources: [SOURCES.hangangYeouidoFestival] },
            {
              label: "주최",
              current: "발표 전",
              previous: "영등포구, 영등포문화재단",
              sources: [SOURCES.ydpFestival, SOURCES.ydpcf2026],
            },
            {
              label: "주요 내용",
              current: "발표 전",
              previous: "개막 퍼레이드, 무대·거리 공연, 아트큐브 전시·체험, 푸드존, 블랙이글스 축하비행",
              sources: [SOURCES.ydpFestival, SOURCES.hangangYeouidoFestival],
            },
            { label: "문의", current: "영등포구 문화예술과 02-2670-3128", previous: "같음", sources: [SOURCES.ydpFestival] },
          ],
        },
        {
          kind: "compare",
          heading: "교통 통제·가는 길·주차",
          rows: [
            {
              label: "교통 통제 기간",
              current: "발표 전",
              previous: "2026-04-01(수) 12:00 ~ 04-08(수) 14:00, 8일",
              sources: [SOURCES.ydpFestival, SOURCES.hangangYeouidoFestival],
            },
            {
              label: "전면 통제 구간",
              current: "발표 전",
              previous: "서강대교 남단 공영주차장 입구 → 여의하류IC. 여의서로 벚꽃길(서강대교 남단 ↔ 국회5문 ↔ 국회3문)",
              sources: [SOURCES.ydpFestival, SOURCES.hangangYeouidoFestival],
            },
            {
              label: "부분 통제 구간",
              current: "발표 전",
              previous: "여의하류IC → 국회3문 ↔ 의원회관 사거리",
              sources: [SOURCES.ydpFestival],
            },
            {
              label: "가까운 역",
              current: "발표 전",
              previous: "9호선 국회의사당역 1·6번 출구, 걸어서 400m",
              sources: [SOURCES.ydpFestival],
            },
            {
              label: "버스",
              current: "발표 전",
              previous: "1002 / 간선 163, 461, 463, 753 / 지선 5615, 5618, 5713, 6623, 6713, 7613",
              sources: [SOURCES.ydpFestival],
            },
            {
              label: "대중교통 안내",
              current: "발표 전",
              previous: "\"축제기간에는 가급적 대중교통을 이용하여 주세요\"",
              sources: [SOURCES.ydpFestival],
            },
            {
              label: "축제 주차",
              current: "발표 전",
              previous: "축제용 주차 안내 없음. 축제 장소에 국회 주차장이 들어감",
              sources: [SOURCES.ydpFestival, SOURCES.ydpcf2026],
            },
            {
              label: "여의도한강공원 주차장(평소)",
              current: "축제 기간 운영은 발표 전",
              previous: "5곳, 1,782면, 06:00~24:00. 최초 30분 2,000원, 10분마다 300원, 하루 최고 15,000원(2026-12-18 확인 값)",
              sources: [SOURCES.hangangYeouidoParking],
            },
            {
              label: "자전거·킥보드",
              current:
                "행사장 모든 구역에서 자전거와 킥보드(유아용 포함) 금지. 축제 기간 벚꽃길 구간 따릉이 대여소는 모두 닫음(영등포구 상시 안내)",
              previous: "같음",
              sources: [SOURCES.ydpFaq],
            },
            {
              label: "야간 조명",
              current: "발표 전",
              previous: "공식 안내에 없음",
              sources: [SOURCES.ydpFestival, SOURCES.ydpcf2026],
            },
          ],
        },
        {
          kind: "compare",
          heading: "윤중로 벚꽃 개화",
          rows: [
            {
              label: "개화 예상",
              current: "발표 전(기상청·공식 기관 예보 없음, 12/18 현재)",
              previous: "-",
              sources: [SOURCES.ydpFaq2, SOURCES.kmaSpringFlower],
            },
            {
              label: "여의도 윤중로 개화일",
              current: "발표 전",
              previous: "2026-03-29(일). 평년(4월 6일)보다 8일 빠름",
              sources: [SOURCES.kmaBloom2026],
            },
            { label: "여의도 윤중로 만발일", current: "발표 전", previous: "2026-04-03", sources: [SOURCES.ydpBloom] },
            {
              label: "서울 개화일(서울기상관측소)",
              current: "발표 전",
              previous: "2026-03-29(일). 평년(4월 8일)보다 10일 빠름",
              sources: [SOURCES.kmaBloom2026],
            },
            {
              label: "관측 나무",
              current: "국회6문과 7문 사이 벚꽃길의 관측표준목(영등포구 수목 관리번호 118~120번)",
              previous: "같음",
              sources: [SOURCES.ydpBloom, SOURCES.kmaBloom2026],
            },
            {
              label: "개화 기준",
              current: "관측 나무의 한 가지에 꽃이 세 송이 이상 활짝 핀 날",
              previous: "같음",
              sources: [SOURCES.kmaBloom2026, SOURCES.ydpBloom],
            },
          ],
          footnote: {
            text: "축제는 벚꽃이 필 것으로 보이는 때에 맞춰 열립니다. 하지만 개화일과 축제 일정이 맞지 않을 수 있습니다. 벚꽃이 피지 않아도 축제는 예정대로 열립니다.",
            sources: [SOURCES.ydpFaq2],
          },
        },
      ],
    },
    officialLinks: [
      { label: "영등포구 여의도 봄꽃축제", url: SOURCES.ydpFestival.url },
      { label: "영등포문화재단 봄꽃축제", url: SOURCES.ydpcfFestival.url },
      { label: "기상청 봄꽃 개화 현황", url: SOURCES.kmaSpringFlower.url },
    ],
  },
  {
    slug: "seokchon-cherry-blossom-festival",
    name: "2027 석촌호수 벚꽃축제",
    // "석촌호수 벚꽃"은 축제 이름보다 검색이 많다(숏티 초안, 네이버 2026-12-18). title에서 빼지 않는다(테스트).
    title: "2027 석촌호수 벚꽃축제 일정·개화 시기·가는 법",
    heading: "2027 석촌호수 벚꽃축제: 일정은 발표 전, 지난해 일정과 가는 길",
    description:
      "2027 석촌호수 벚꽃축제 일정은 아직 발표 전입니다. 지난해(2026년) 호수벚꽃축제는 4월 3일부터 11일까지 석촌호수 동호·서호 일대에서 무료로 열렸습니다. 가까운 역, 주차, 야간 경관조명, 서울 벚꽃 개화 시기를 정리했습니다.",
    // 2027 일정도 주최 측 예정 기간도 없다. 1/30에 열고 기간 칸을 비운다. 지난해 날짜를 넣으면 축제를 앞둔 페이지가
    // "종료"가 된다(키키 결정 2026-12-18). 송파구는 2026년 축제를 3월 26일, 2025년 축제를 3월 27일에 알렸다.
    // 3월 20일부터 기간이 비어 있으면 빌드 로그가 알린다(라온 결정). 발표되면 날짜를 넣는다(spec 17절).
    period: {
      confirmed: false,
      text: "2027 일정 발표 전",
      revisitOn: "2027-03-20",
      sources: [SOURCES.songpaFestival, SOURCES.songpaPressList],
    },
    previousPeriod: {
      label: "지난해(2026)",
      startDate: "2026-04-03",
      endDate: "2026-04-11",
      note: "9일",
      sources: [SOURCES.songpaFestival, SOURCES.lakeFestivalCulture, SOURCES.songpaPress20260326],
    },
    place: "석촌호수 동호·서호 일대",
    checkedAt: "2026-12-18",
    districtSlug: "songpa",
    // 2026년 행사는 행사 데이터에 "[송파구청] 아름다운 봄, 벚꽃이야기 호수벚꽃축제"(seoul-event-157113)로 있었다.
    eventSearchTerms: ["호수벚꽃축제", "석촌호수 벚꽃"],
    relatedEventIds: [],
    intro: [
      {
        text: "석촌호수 벚꽃축제는 송파구가 해마다 봄에 석촌호수에서 여는 벚꽃 축제입니다. 공식 이름은 '아름다운 봄, 벚꽃이야기 호수벚꽃축제'입니다. 석촌호수는 둘레 2.5km의 호수공원이고 송파대로를 사이에 두고 동호와 서호로 나뉩니다. 봄이면 호숫가 산책로를 따라 벚꽃이 핍니다. 송파구는 석촌호수를 서울에서 호수를 배경으로 벚꽃을 볼 수 있는 유일한 곳으로 소개합니다.",
        // 해마다 같은 사실이라 축제가 끝나도 그대로 둔다.
        endedText:
          "석촌호수 벚꽃축제는 송파구가 해마다 봄에 석촌호수에서 여는 벚꽃 축제입니다. 공식 이름은 '아름다운 봄, 벚꽃이야기 호수벚꽃축제'입니다. 석촌호수는 둘레 2.5km의 호수공원이고 송파대로를 사이에 두고 동호와 서호로 나뉩니다. 봄이면 호숫가 산책로를 따라 벚꽃이 핍니다. 송파구는 석촌호수를 서울에서 호수를 배경으로 벚꽃을 볼 수 있는 유일한 곳으로 소개합니다.",
        sources: [SOURCES.songpaLake, SOURCES.songpaPress20260326],
      },
      {
        text: "2027년 축제 일정은 12월 18일 현재 발표 전입니다. 지난해(2026년) 축제는 4월 3일(금)부터 11일(토)까지 9일 동안 동호와 서호 일대에서 무료로 열렸습니다. 첫날 저녁 6시에는 동호 수변무대에서 개막 점등식이 열렸고 마지막 날 저녁 6시에는 벚꽃만개 콘서트가 열렸습니다. 축제 기간에는 프리마켓, 푸드트럭, 체험 부스가 11시부터 20시까지 문을 열었습니다. 송파구는 지난해 벚꽃 시즌 17일 동안 석촌호수와 주변 상권에 901만 명이 다녀갔다고 밝혔습니다. 2027년 일정이 발표되면 이 페이지를 고칩니다.",
        // 종료 뒤 문장은 2027년 일정이 나온 뒤 숏티가 다시 쓴다. 지금 쓰면 추측이다(숏티 초안).
        endedText: null,
        sources: [SOURCES.songpaFestival, SOURCES.lakeFestivalCulture, SOURCES.songpaPress20260326, SOURCES.songpaPress20260504],
      },
      {
        text: "지난해 송파구는 밤에도 벚꽃을 볼 수 있게 산책로 전 구간(2.5km)에 경관조명을 달았습니다. 축제 시작 일주일 전인 3월 27일부터 4월 2일까지는 롯데와 함께 핑크 경관조명도 켰습니다. 2027년 조명 계획과 점등 시간은 발표 전입니다.",
        endedText: null,
        sources: [SOURCES.songpaPress20260326, SOURCES.songpaPress20260504],
      },
      {
        text: "석촌호수는 잠실역(2·8호선)과 석촌역(8·9호선) 가까이에 있습니다. 서울시는 2024년 축제 때 두 역을 혼잡·안전 관리 대상 역으로 정했습니다. 호수 둘레의 송파구 공영주차장은 서호1, 서호2, 서울놀이마당 3곳이고 모두 합쳐 50면입니다. 서울시 공원 안내는 대중교통 이용을 권합니다. 2027년 교통 통제는 발표 전입니다.",
        endedText: null,
        sources: [SOURCES.seoulTraffic2024, SOURCES.songpaParking, SOURCES.seokchonPark],
      },
      {
        text: "서울의 벚꽃 개화일은 기상청이 종로구 서울기상관측소의 관측표준목(왕벚나무)을 보고 정합니다. 2026년 서울 벚꽃은 3월 29일에 피어 평년(4월 8일)보다 10일 빨랐습니다. 기상청은 2016년부터 개화 예상 시기를 내지 않고 꽃이 핀 날을 관측해 발표합니다. 그래서 2027년 개화 예상은 아직 공식 값이 없습니다. 지난해 송파구는 3월 27일부터 4월 10일까지 매일 오후 2시에 인스타그램과 유튜브로 석촌호수 개화 상황을 알렸습니다.",
        endedText: null,
        sources: [SOURCES.weatherBloom2026, SOURCES.kmaPress2016, SOURCES.songpaPress20260327],
      },
    ],
    facts: [],
    comparison: {
      currentLabel: "2027",
      previousLabel: "지난해(2026)",
      tables: [
        {
          kind: "compare",
          heading: "석촌호수 벚꽃축제: 일정·장소·요금",
          rows: [
            {
              label: "행사명",
              current: "발표 전",
              previous: "아름다운 봄, 벚꽃이야기 호수벚꽃축제(2026 호수벚꽃축제)",
              sources: [SOURCES.songpaFestival, SOURCES.songpaPress20260326],
            },
            {
              label: "기간",
              current: "발표 전",
              previous: "2026-04-03(금) ~ 2026-04-11(토), 9일. 2025년 5일에서 늘림",
              sources: [SOURCES.songpaFestival, SOURCES.lakeFestivalCulture, SOURCES.songpaPress20260326],
            },
            {
              label: "장소",
              current: "발표 전",
              previous: "석촌호수 동호 및 서호 일대(서울 송파구). 축제 안내 주소 송파나루길 206",
              sources: [SOURCES.lakeFestivalCulture, SOURCES.songpaFestival],
            },
            { label: "요금", current: "발표 전", previous: "무료", sources: [SOURCES.lakeFestivalCulture] },
            { label: "주최·주관", current: "발표 전", previous: "송파구청(후원 우리은행)", sources: [SOURCES.songpaFestival] },
            {
              label: "개막",
              current: "발표 전",
              previous: "4/3(금) 18:00 동호 수변무대, 벚꽃맞이 개막 점등식과 축하공연",
              sources: [SOURCES.songpaFestival],
            },
            {
              label: "낮 공연",
              current: "발표 전",
              previous: "4/4(토) ~ 4/10(금) 14:00 ~ 19:00(날마다 다름) 동호 수변무대, 벚꽃라이브공연·벚꽃극장",
              sources: [SOURCES.songpaFestival],
            },
            {
              label: "폐막",
              current: "발표 전",
              previous: "4/11(토) 18:00 동호 수변무대, 벚꽃만개 콘서트",
              sources: [SOURCES.songpaFestival],
            },
            {
              label: "프리마켓·푸드트럭·체험부스",
              current: "발표 전",
              previous: "11:00 ~ 20:00, 동호 행사장",
              sources: [SOURCES.songpaFestival],
            },
            {
              label: "안전 인력",
              current: "발표 전",
              previous: "공식 행사 다음 날인 4/12(일)까지 배치",
              sources: [SOURCES.songpaPress20260326],
            },
            {
              label: "방문객",
              current: "-",
              previous:
                "벚꽃 시즌 17일(3/27~4/12) 901만 명(내국인 875만, 외국인 26만). 석촌호수와 주변 상권, 롯데월드몰 일원 포함. 송파구 빅데이터 분석",
              sources: [SOURCES.songpaPress20260504],
            },
            {
              label: "문의",
              current: "발표 전",
              previous: "송파구청 문화예술과 문화진흥팀 02-2147-2800",
              sources: [SOURCES.songpaFestival],
            },
          ],
        },
        {
          kind: "info",
          heading: "가는 길·가까운 역·주차·교통 통제",
          basisLabel: "연도",
          rows: [
            {
              label: "위치",
              text: "석촌호수, 서울 송파구 잠실동 47. 둘레 2.5km. 송파대로를 사이에 두고 동호와 서호로 나뉨",
              basis: "현재 안내",
              sources: [SOURCES.songpaLake],
            },
            {
              label: "가까운 역",
              text: "잠실역(2·8호선), 석촌역(8·9호선). 서울시가 석촌호수 벚꽃축제 때 혼잡·안전 관리 대상으로 정한 역",
              basis: "2024년 서울시 자료",
              sources: [SOURCES.seoulTraffic2024],
            },
            {
              label: "지하철 혼잡 관리",
              text: "2027: 발표 전. 2024년에는 잠실역·석촌역에서 상황실 운영과 안전요원 추가 배치",
              basis: "2024년 서울시 자료",
              sources: [SOURCES.seoulTraffic2024],
            },
            {
              label: "교통 통제",
              text: "2027: 발표 전. 지난해(2026) 송파구 안내에는 차량 통제 안내가 없었음",
              basis: "2026",
              sources: [SOURCES.songpaPress20260326],
            },
            {
              label: "주차(호수 둘레 공영)",
              text: "서호1(석촌호수로 197) 15면, 서호2(잠실로 148) 18면, 서울놀이마당(삼학사로 136) 17면. 모두 5분 500원",
              basis: "송파구 공영주차장 현황(최종 수정 2025-12-30)",
              sources: [SOURCES.songpaParking],
            },
            {
              label: "주차(잠실역 환승)",
              text: "잠실역환승(신천동 29) 357면, 5분 440원",
              basis: "송파구 공영주차장 현황(최종 수정 2025-12-30)",
              sources: [SOURCES.songpaParking],
            },
            {
              label: "축제 기간 주차",
              text: "2027: 발표 전. 지난해(2026) 축제 안내에는 주차 안내가 없었음",
              basis: "2026",
              sources: [SOURCES.songpaFestival],
            },
            {
              label: "이용 안내",
              text: "\"대중교통을 이용해 주세요\"(송파나루근린공원(석촌호수) 이용 시 참고사항)",
              basis: "현재 안내",
              sources: [SOURCES.seokchonPark],
            },
          ],
        },
        {
          kind: "compare",
          heading: "야간 조명",
          rows: [
            {
              label: "경관조명",
              current: "발표 전",
              previous: "산책로 전 구간(2.5km) 경관조명 \"꽃 빛 터널\", 벚꽃 게이트, 투광등 수백 개",
              sources: [SOURCES.songpaPress20260326],
            },
            {
              label: "핑크 경관조명",
              current: "발표 전",
              previous: "3/27 ~ 4/2, 롯데와 협업, 축제 시작 일주일 전부터",
              sources: [SOURCES.songpaPress20260504],
            },
            // 두 칸 모두 사실이 없어 출처가 없다(숏티 초안 "-"). 펀서울의 18:00~22:00은 2025년 표 값이라 쓰지 않는다.
            { label: "점등 시간", current: "발표 전", previous: "공식 안내에서 찾지 못함", sources: [] },
          ],
        },
        {
          kind: "info",
          heading: "벚꽃 개화 시기",
          rows: [
            {
              label: "2027 개화 예상",
              text: "발표 전. 기상청은 2016년부터 개화 예상 시기를 내지 않음(관측만 발표)",
              sources: [SOURCES.kmaPress2016],
            },
            {
              label: "지난해(2026) 서울 개화",
              text: "3월 29일(일). 2025년보다 6일, 평년보다 10일 빠름",
              sources: [SOURCES.weatherBloom2026],
            },
            { label: "평년", text: "개화 4월 8일, 만발 4월 10일", sources: [SOURCES.weatherBloom2026] },
            {
              label: "최근 서울 개화일",
              text: "2022년 4월 4일, 2023년 3월 25일, 2024년 4월 1일, 2025년 4월 4일, 2026년 3월 29일",
              sources: [SOURCES.weatherBloom2026],
            },
            {
              label: "관측 기준",
              text: "서울기상관측소(종로구 송월길 52)의 관측표준목(왕벚나무). 한 가지에 세 송이 이상 활짝 피면 개화. 석촌호수 나무가 기준은 아님",
              sources: [SOURCES.weatherBloom2026],
            },
            {
              label: "실시간 현황",
              text: "기상청 날씨누리 봄꽃개화현황. 3월 초순 ~ 5월 하순에만 제공",
              sources: [SOURCES.weatherSpringFlower],
            },
            {
              label: "석촌호수 개화 중계",
              text: "2027: 발표 전. 지난해(2026)에는 송파구가 3/27 ~ 4/10 매일 14:00 인스타그램·유튜브로 \"벚꽃 개화 카운트다운\"(5단계 지수) 중계",
              sources: [SOURCES.songpaPress20260327],
            },
          ],
        },
      ],
    },
    // 초안에 공식 링크 목록이 따로 없어, 초안이 "확인할 곳"으로 든 공식 페이지에서 골랐다.
    officialLinks: [
      { label: "송파구 호수벚꽃축제", url: SOURCES.songpaFestival.url },
      { label: "송파구 보도자료", url: SOURCES.songpaPressList.url },
      { label: "기상청 날씨누리 봄꽃개화현황", url: SOURCES.weatherSpringFlower.url },
    ],
  },
  {
    slug: "seoul-cherry-blossom",
    name: "서울 벚꽃 명소",
    // "벚꽃 개화시기"는 이 허브 키워드 가운데 검색이 가장 많다(숏티 초안, 네이버 2026-12-18). title에서 빼지 않는다(테스트).
    title: "서울 벚꽃 명소 20곳 | 벚꽃 개화시기·서울 벚꽃축제",
    heading: "서울 벚꽃 명소 20곳: 서울시 봄 꽃길 175선의 벚꽃길과 개화시기",
    description:
      "이 페이지는 서울시가 2026년 '봄 꽃길 175선'에 실은 벚꽃길 20곳을 구마다 한 곳씩 모았습니다. 여의도 윤중로, 석촌호수, 양재천, 안산 등입니다. 2027년 개화 예상은 발표 전입니다. 지난해 서울 벚꽃은 3월 29일에 피었습니다(기상청).",
    // 2027 봄 꽃길 안내, 개화 예상, 벚꽃축제 일정이 모두 발표 전이다. 석촌호수 허브처럼 기간을 비우고 1/30에 연다(키키 결정 2026-12-18).
    // "공식 개화 예상"은 기상청 예보가 아니다. 기상청은 2016년부터 개화 예상을 내지 않는다(석촌호수 허브). 초안은 산림청
    // '봄꽃 개화 예측지도'(2026년은 2월 24일 보도, 추정)를 기다린다. 여의도·석촌호수 허브도 12/18 현재 공식 값이 없다고 적는다.
    // 그 예상이 나올 때에 맞춰 3월 1일부터 기간이 비어 있으면 빌드 로그가 알린다(키키 결정).
    period: {
      confirmed: false,
      text: "2027 일정 발표 전",
      revisitOn: "2027-03-01",
      sources: [SOURCES.springFlowerList, SOURCES.weatherSpringFlower, SOURCES.funSeoul],
    },
    place: "서울 20개 구의 벚꽃길",
    checkedAt: "2026-12-18",
    // 장소가 20개 구에 있어 구 페이지 20곳이 이 허브를 보인다. 대표 구는 목록 첫 장소(여의도 윤중로)의 구다.
    districtSlug: "yeongdeungpo",
    relatedEventIds: [],
    intro: [
      {
        text: "서울시는 2026년 3월 27일에 '서울 봄 꽃길 175선'을 발표했습니다. 서울 곳곳의 꽃길 251km를 도심 속 꽃길, 공원 꽃길, 물길 꽃길, 산책로 꽃길로 나눴습니다. 이 가운데 100곳은 주요 봄꽃에 벚꽃이 들어갑니다. 이 페이지는 그중 20곳을 20개 구에서 한 곳씩 골라 모았습니다. 서울시가 보도자료에서 이름을 든 여의도 윤중로, 석촌호수(송파나루공원), 안양천, 구로구 거리공원, 워커힐길, 금천구 벚꽃로를 먼저 넣었습니다. 2027년 봄 꽃길 안내는 12월 18일 현재 발표 전입니다.",
        endedText:
          "서울시는 2026년 3월 27일에 '서울 봄 꽃길 175선'을 발표했습니다. 서울 곳곳의 꽃길 251km를 도심 속 꽃길, 공원 꽃길, 물길 꽃길, 산책로 꽃길로 나눴습니다. 이 가운데 100곳은 주요 봄꽃에 벚꽃이 들어갑니다. 이 페이지는 그중 20곳을 20개 구에서 한 곳씩 골라 모았습니다. 서울시가 보도자료에서 이름을 든 여의도 윤중로, 석촌호수(송파나루공원), 안양천, 구로구 거리공원, 워커힐길, 금천구 벚꽃로를 먼저 넣었습니다.",
        sources: [SOURCES.springFlowerPress, SOURCES.springFlowerList, SOURCES.springFlowerNews],
      },
      {
        text: "서울 벚꽃이 피는 날은 기상청이 관측해 발표합니다. 기준은 종로구 송월길 서울기상관측소 안의 왕벚나무 표준목입니다. 한 가지에 꽃이 세 송이 이상 활짝 피면 '개화'로 봅니다. 2026년 서울 벚꽃은 3월 29일에 피었습니다. 평년(4월 8일)보다 10일, 2025년(4월 4일)보다 6일 일렀습니다. 기상청이 벚꽃 군락지로 관측하는 여의도 윤중로도 같은 날 피었습니다. 2027년 공식 개화 예상은 12월 18일 현재 발표 전입니다.",
        endedText:
          "서울 벚꽃이 피는 날은 기상청이 관측해 발표합니다. 기준은 종로구 송월길 서울기상관측소 안의 왕벚나무 표준목입니다. 한 가지에 꽃이 세 송이 이상 활짝 피면 '개화'로 봅니다. 2026년 서울 벚꽃은 3월 29일에 피었습니다. 평년(4월 8일)보다 10일, 2025년(4월 4일)보다 6일 일렀습니다. 기상청이 벚꽃 군락지로 관측하는 여의도 윤중로도 같은 날 피었습니다.",
        sources: [SOURCES.weatherBloom2026],
      },
      {
        // 여의도 축제 이름은 여의도 허브·펀서울의 이름(영등포 여의도 봄꽃축제)과 맞췄다(라온 결정).
        text: "2026년 봄에는 서울 곳곳에서 벚꽃축제가 열렸습니다. 양재천 벚꽃 등(燈) 축제는 3월 30일부터 4월 19일까지, 영등포 여의도 봄꽃축제는 4월 3일부터 7일까지, 석촌호수 호수벚꽃축제는 4월 3일부터 11일까지 열렸습니다. 서대문 봄빛축제는 4월 3일부터 5일까지, 동대문구 봄꽃축제는 4월 4일부터 5일까지 열렸습니다. 2027년 축제 일정은 12월 18일 현재 모두 발표 전입니다. 발표되면 아래 목록도 고칩니다.",
        endedText:
          "2026년 봄에는 서울 곳곳에서 벚꽃축제가 열렸습니다. 양재천 벚꽃 등(燈) 축제는 3월 30일부터 4월 19일까지, 영등포 여의도 봄꽃축제는 4월 3일부터 7일까지, 석촌호수 호수벚꽃축제는 4월 3일부터 11일까지 열렸습니다. 서대문 봄빛축제는 4월 3일부터 5일까지, 동대문구 봄꽃축제는 4월 4일부터 5일까지 열렸습니다.",
        sources: [
          SOURCES.yangjaeFestivalCulture,
          SOURCES.funSeoulYeouido,
          SOURCES.funSeoulLake,
          SOURCES.funSeoulSeodaemun,
          SOURCES.funSeoulDongdaemun,
        ],
      },
    ],
    // 장소 목록 허브라 행사 하나의 시간·요금이 없다. "시간"은 운영 시간으로 읽혀 "개화 시기"로 쓰고, 요금 행은 두지 않는다.
    // 꽃길 자체의 요금 안내가 서울시 자료에 없다. 지난해 축제 두 곳이 무료였다는 사실은 그 장소 문장에만 쓴다(라온 결정).
    factsHeading: "일정·개화 시기·장소",
    facts: [
      {
        label: "개화 시기",
        text: "2027년 서울 벚꽃 개화 예상은 발표 전 (2026년 12월 18일 확인). 지난해(2026) 서울 벚꽃은 3월 29일에 피었습니다",
        sources: [SOURCES.weatherBloom2026, SOURCES.weatherSpringFlower],
      },
      {
        label: "장소",
        text: "서울 20개 구의 벚꽃길 20곳(아래 목록). 서울시 '서울 봄꽃길 175선'(2026)에 실린 곳입니다",
        sources: [SOURCES.springFlowerList, SOURCES.springFlowerPress],
      },
      {
        label: "개화 기준",
        text: "서울기상관측소(종로구 송월길 52) 안의 왕벚나무 표준목. 한 가지에 세 송이 이상 활짝 피면 개화",
        sources: [SOURCES.weatherBloom2026],
      },
      { label: "평년 개화일", text: "서울 4월 8일, 여의도 윤중로 4월 6일", sources: [SOURCES.weatherBloom2026] },
      {
        label: "개화 현황",
        text: "기상청 날씨누리 '봄꽃개화현황'. 3월 초순부터 5월 하순까지만 제공",
        sources: [SOURCES.weatherSpringFlower],
      },
      { label: "벚꽃축제", text: "2027년 일정은 발표 전 (2026년 12월 18일 확인)", sources: [SOURCES.funSeoul] },
      { label: "교통 통제", text: "2027년 발표 전 (2026년 12월 18일 확인)", sources: [SOURCES.pressReleases] },
      {
        label: "꽃길 지도",
        text: "스마트서울맵 '봄꽃길' 테마지도에서 노선을 볼 수 있습니다(2026년 안내)",
        sources: [SOURCES.springFlowerPress, SOURCES.springFlowerMap],
      },
    ],
    spots: {
      heading: "서울 벚꽃 명소 20곳",
      items: [
        cherrySpot({
          name: "여의도 윤중로(여의 동·서로)",
          districtSlug: "yeongdeungpo",
          about:
            "영등포구 여의도 국회 둘레의 여의 동·서로(윤중로) 6.9km 벚꽃길입니다. 서울시는 해마다 '한강 여의도 봄꽃축제'가 열리는 곳으로 소개했습니다. 기상청은 2000년부터 이곳을 벚꽃 군락지로 정해 관측하며, 2026년에는 3월 29일에 꽃이 피었습니다. 2026년 영등포 여의도 봄꽃축제는 4월 3일부터 7일까지 열렸습니다.",
          extra: [SOURCES.springFlowerPress, SOURCES.weatherBloom2026, SOURCES.funSeoulYeouido],
        }),
        cherrySpot({
          name: "석촌호수(송파나루공원)",
          districtSlug: "songpa",
          about:
            "송파구 석촌호수를 두른 송파나루공원 2.5km 꽃길입니다. 서울시는 호숫가를 따라 벚꽃 터널이 물에 비치는 곳으로 소개했습니다. 벚꽃과 철쭉, 야생화가 핍니다. 2026년 호수벚꽃축제는 4월 3일부터 11일까지 열렸습니다.",
          extra: [SOURCES.springFlowerPress, SOURCES.funSeoulLake],
        }),
        cherrySpot({
          name: "양재천",
          districtSlug: "seocho",
          about:
            "서초구 양재천변 2.5km 산책로입니다. 개나리와 벚꽃을 함께 봅니다. 2026년 양재천 벚꽃 등(燈) 축제는 3월 30일부터 4월 19일까지 영동1교~영동2교 구간에서 무료로 열렸습니다. 서초구청은 개막식과 벚꽃 점등식을 안내했습니다. 강남구 쪽 양재천 제방 2.5km도 175선에 실렸습니다.",
          extra: [SOURCES.yangjaeFestivalCulture, SOURCES.seochoYangjaeNotice],
        }),
        cherrySpot({
          name: "안산(안산문화쉼터 벚꽃길)",
          districtSlug: "seodaemun",
          about:
            "서대문구 안산도시자연공원 입구의 안산문화쉼터 벚꽃길 2.0km입니다. 서울시는 왕벚나무가 만개할 때 드라마 촬영지로 알려진 곳으로 소개했습니다. 2026년 서대문 봄빛축제는 4월 3일부터 5일까지 안산~홍제천 일대에서 무료로 열렸습니다. 경관조명과 포토존은 4월 1일부터 30일까지 두었습니다.",
          extra: [SOURCES.seodaemunFestivalCulture, SOURCES.funSeoulSeodaemun],
        }),
        cherrySpot({
          name: "안양천 제방(양화교~오금교)",
          districtSlug: "yangcheon",
          about:
            "양천구 안양천 제방 양화교~오금교 2km입니다. 제방 위 산책로에 벚꽃과 살구꽃이 핍니다. 서울시는 안양천 벚꽃길을 머리 위를 덮는 하얀 벚꽃 지붕으로 소개했습니다. 구로구(신정교~고척교)와 영등포구(신정교~양평교)의 안양천 제방도 175선에 실렸습니다.",
          extra: [SOURCES.springFlowerPress, SOURCES.springFlowerNews],
        }),
        cherrySpot({
          name: "서울숲(생태숲·군마상)",
          districtSlug: "seongdong",
          about: "성동구 서울숲의 생태숲과 군마상 둘레 0.7km입니다. 서울시는 연분홍 벚꽃과 화사한 튤립이 돋보이는 곳으로 소개했습니다.",
          extra: [SOURCES.springFlowerNews],
        }),
        cherrySpot({
          name: "남산공원 순환로",
          districtSlug: "jung",
          about: "중구 남산공원 순환로 5km입니다. 서울시는 연분홍 벚꽃길로 소개했습니다.",
        }),
        cherrySpot({
          name: "경의선숲길(공덕역~대흥역)",
          districtSlug: "mapo",
          about: "마포구 경의선숲길 공덕역~대흥역 0.8km입니다. 산책로를 따라 핀 벚꽃이 여러 나무와 어우러집니다.",
        }),
        cherrySpot({
          name: "불광천(응암역~DMC역)",
          districtSlug: "eunpyeong",
          about:
            "불광천변 응암역~DMC역 2.9km입니다. 은평구청이 안내하는 구간입니다. 벚꽃과 튤립, 야생화가 함께 핍니다. 서대문구 쪽 불광천변(증산교~응암로5길) 1.5km도 175선에 실렸습니다.",
        }),
        cherrySpot({
          name: "워커힐길",
          districtSlug: "gwangjin",
          about: "광진구 워커힐길 1.5km입니다. 서울시는 연분홍 벚꽃과 아차산 경관이 어우러져 드라이브하기 좋은 길로 소개했습니다.",
          extra: [SOURCES.springFlowerPress, SOURCES.springFlowerNews],
        }),
        cherrySpot({
          name: "거리공원",
          districtSlug: "guro",
          about: "구로구 거리공원 바깥 산책로 1.0km입니다. 서울시는 고층 빌딩과 대비되는 벚꽃 물결로 소개했습니다.",
          extra: [SOURCES.springFlowerPress, SOURCES.springFlowerNews],
        }),
        cherrySpot({
          name: "벚꽃로(독산역~가산디지털단지역)",
          districtSlug: "geumcheon",
          about: "금천구 벚꽃로 독산역~가산디지털단지역 3.4km입니다. 철길 옆 길을 따라 십 리에 이르는 벚꽃길입니다.",
          extra: [SOURCES.springFlowerPress],
        }),
        cherrySpot({
          name: "망우리공원",
          districtSlug: "jungnang",
          about:
            "중랑구 망우리공원(망우로91길 2)의 순환산책로 2.4km입니다. 서울시는 산책로를 따라 핀 벚꽃이 여러 나무와 어우러지는 곳으로 소개했습니다.",
          extra: [SOURCES.springFlowerNews],
        }),
        cherrySpot({
          name: "성북천",
          districtSlug: "seongbuk",
          about: "성북구 성북천변 2.5km입니다. 조팝나무 꽃과 왕벚나무 꽃을 함께 봅니다.",
          extra: [SOURCES.springFlowerNews],
        }),
        cherrySpot({
          name: "북서울꿈의숲(월영지)",
          districtSlug: "gangbuk",
          about: "강북구 북서울꿈의숲 월영지 둘레 4.0km입니다. 연분홍 벚꽃이 월영지, 월광폭포와 어우러집니다.",
        }),
        cherrySpot({
          name: "경춘선숲길(화랑대역~화랑대사거리)",
          districtSlug: "nowon",
          about: "노원구 경춘선숲길 2구간, 화랑대역 2번 출구~화랑대사거리 0.4km입니다. 철길을 따라 난 벚꽃길입니다.",
        }),
        cherrySpot({
          name: "중랑천 제방(장안동)",
          districtSlug: "dongdaemun",
          about:
            "동대문구 장안동 중랑천 제방의 공원녹지순환길 3km입니다. 벚꽃과 개나리가 핍니다. 2026년 동대문구 봄꽃축제는 4월 4일부터 5일까지 장안1 수변공원에서 열렸습니다.",
          extra: [SOURCES.funSeoulDongdaemun],
        }),
        cherrySpot({
          name: "국립서울현충원(현충로)",
          districtSlug: "dongjak",
          about: "동작구 국립서울현충원 안 현충로 2.5km입니다. 국가유공자의 충의를 상징하는 수양벚꽃과 개나리, 영산홍이 핍니다.",
        }),
        cherrySpot({
          name: "통인시장~필운대로",
          districtSlug: "jongno",
          about: "종로구 통인시장에서 필운대로까지 1km 벚꽃길입니다. 서울시는 주민과 함께하는 청운효자동 봄맞이 축제가 열리는 길로 소개했습니다.",
        }),
        cherrySpot({
          name: "우이천(한전병원~신화초)",
          districtSlug: "dobong",
          about: "도봉구 우이천변 한전병원~신화초 1.2km입니다. 우이천을 따라 벚꽃과 개나리가 어우러집니다.",
        }),
      ],
      footnote: {
        text: "꽃이 피는 날은 해마다 다릅니다. 가기 전에 기상청 날씨누리 봄꽃개화현황과 해당 구청 누리집을 확인하세요.",
        sources: [SOURCES.weatherSpringFlower],
      },
    },
    officialLinks: [
      { label: "서울 봄꽃길 175선(2026)", url: SOURCES.springFlowerList.url },
      { label: "스마트서울맵 봄꽃길 지도(2026)", url: SOURCES.springFlowerMap.url },
      { label: "기상청 날씨누리 봄꽃개화현황", url: SOURCES.weatherSpringFlower.url },
      { label: "펀서울(서울 축제 포털)", url: SOURCES.funSeoul.url },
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
// 일정 발표 전(날짜 없음)이면 늘 진행 전이다. 그대로 두지 않게 다시 볼 날짜에 빌드 로그가 알린다.
export function getSeasonHubStatus(hub: Pick<SeasonHub, "period">, today: string): SeasonHubStatus {
  const { period } = hub;
  if (!hasHubDates(period) || today < period.startDate) {
    return "upcoming";
  }
  return today <= period.endDate ? "ongoing" : "ended";
}

// 허브가 가질 수 있는 상태. 일정 발표 전 허브는 진행 전뿐이다(번역 원문 모으기가 쓴다).
export function getSeasonHubStatuses(hub: Pick<SeasonHub, "period">): readonly SeasonHubStatus[] {
  return hasHubDates(hub.period) ? ["upcoming", "ongoing", "ended"] : ["upcoming"];
}

// 종료한 허브도 종료 안내와 함께 색인·사이트맵에 남긴다. 종료 뒤 색인 방식은 주인이 따로 정한다.
export function getSeasonHubSitemapPaths(hubs: readonly SeasonHub[] = SEASON_HUBS): string[] {
  return hubs.map(getSeasonHubPath);
}

// 날짜가 없는 허브(일정 발표 전)는 날짜가 있는 허브 뒤에 둔다.
function byStartDate(a: SeasonHub, b: SeasonHub) {
  const start = (hub: SeasonHub) => hub.period.startDate ?? "9999-12-31";
  return start(a).localeCompare(start(b)) || a.slug.localeCompare(b.slug);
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

// 기간 자리에 보이는 말. 일정 발표 전이면 허브 데이터의 안내 문구("2027 일정 발표 전")다.
export function getSeasonHubPeriodText(period: HubPeriod) {
  return hasHubDates(period) ? formatHubPeriod(period) : period.text;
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
export function getSeasonHubEndedSentence(hub: Pick<SeasonHub, "name" | "place"> & { period: HubDatedPeriod }) {
  const { startDate, endDate, confirmed } = hub.period;
  return `${withTopicParticle(hub.name)} ${formatKoreanDate(startDate)}부터 ${formatKoreanDate(endDate)}까지 ${hub.place}에서 ${confirmed ? "열렸습니다" : "열릴 예정이었습니다"}.`;
}

// 진행 전·중·후 안내 문장. 확정 전 예정 기간은 날짜를 사실처럼 말하지 않는다.
function getSeasonHubNotice(hub: Pick<SeasonHub, "name"> & { period: HubDatedPeriod }, status: SeasonHubStatus) {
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
  memo?: string;
}

export interface SeasonHubCopy {
  description: string;
  notice: string;
  intro: SourcedText[];
  spots: SpotCopy[];
  // 비교 표. 확정 전 기간이 끝나면 "발표 전" 칸이 낡으므로 보이지 않는다(null).
  comparison: HubComparison | null;
  // 확정 기간이 끝나 이미 열린 행사를 말하는 페이지인지. 확정 전 기간은 끝나도 열렸다고 말하지 않는다.
  pastEvent: boolean;
}

// description(메타·og·JSON-LD), 첫 안내 문장, 본문 문단, 장소 목록, 비교 표를 같은 상태로 고른다.
export function getSeasonHubCopy(
  hub: Pick<SeasonHub, "name" | "period" | "place" | "description" | "intro" | "spots" | "comparison">,
  status: SeasonHubStatus,
): SeasonHubCopy {
  const spots = hub.spots?.items ?? [];
  const comparison = hub.comparison ?? null;
  const { period } = hub;
  if (!hasHubDates(period)) {
    // 날짜가 없으면 진행 중·종료가 될 수 없다(getSeasonHubStatuses).
    if (status !== "upcoming") {
      throw new Error(`${hub.name}: 일정 발표 전 허브는 진행 전만 있습니다(${status})`);
    }
    return { description: hub.description, notice: period.text, intro: hub.intro, spots, comparison, pastEvent: false };
  }
  const dated = { ...hub, period };
  const notice = getSeasonHubNotice(dated, status);
  if (status !== "ended") {
    return { description: hub.description, notice, intro: hub.intro, spots, comparison, pastEvent: false };
  }
  const { confirmed } = period;
  return {
    description: `${getSeasonHubEndedSentence(dated)} ${
      confirmed ? "지난 행사의 시간·장소·가는 법과 공식 누리집 링크를 정리했습니다." : "예정 기간과 공식 누리집 링크를 정리했습니다."
    }`,
    notice,
    intro: hub.intro.flatMap(({ endedText, sources }) => (endedText === null ? [] : [{ text: endedText, sources }])),
    spots: spots.flatMap(({ endedText, ...spot }) => (endedText === null ? [] : [{ ...spot, text: endedText }])),
    comparison: confirmed ? comparison : null,
    pastEvent: confirmed,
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

// eventId가 없는 단독 행사 허브의 행사가 행사 데이터에 들어왔는지 본다. 찾으면 허브에 eventId를 넣을 때다.
// 행사 연결 허브와 장소 목록 허브는 찾을 말이 없어 보지 않는다.
export function findSeasonHubEventCandidates(
  events: readonly { id: string; title: string }[],
  hubs: readonly SeasonHub[] = SEASON_HUBS,
): SeasonHubEventCandidate[] {
  return hubs.flatMap((hub) => {
    if (hub.eventSearchTerms === undefined) {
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

export interface SeasonHubRevisit {
  slug: string;
  text: string;
  revisitOn: string;
}

// 일정 발표 전 허브의 다시 볼 날짜가 됐는지 본다(그날부터). 됐는데 기간이 아직 비어 있으면 빌드 로그가 알린다.
export function findSeasonHubsToRevisit(today: string, hubs: readonly SeasonHub[] = SEASON_HUBS): SeasonHubRevisit[] {
  return hubs.flatMap(({ slug, period }) =>
    !hasHubDates(period) && today >= period.revisitOn ? [{ slug, text: period.text, revisitOn: period.revisitOn }] : [],
  );
}

export function formatSeasonHubRevisit({ slug, text, revisitOn }: SeasonHubRevisit) {
  return `${getSeasonHubPath({ slug })}/ 허브의 다시 볼 날짜(${revisitOn})가 됐는데 기간이 아직 비어 있습니다("${text}"). 공식 일정을 확인해 기간을 넣거나 다시 볼 날짜를 고쳐 주세요.`;
}
