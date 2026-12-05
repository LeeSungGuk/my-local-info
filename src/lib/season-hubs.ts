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
  endedText: string;
}

// 기간은 상태(진행 전·진행 중·종료) 판정과 일정 표가 함께 쓰므로 날짜를 한 번만 적는다.
export interface HubPeriod {
  startDate: string;
  endDate: string;
  note?: string;
  // 하루짜리 밤 행사처럼 "지금 열리고 있습니다"가 낮에 틀리는 허브의 진행 중 안내
  ongoingNotice?: string;
  sources: OfficialSource[];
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

export interface SeasonHub {
  slug: string;
  name: string;
  title: string;
  heading: string;
  description: string;
  period: HubPeriod;
  // 종료 문장("…에서 열렸습니다")에 들어가는 짧은 장소
  place: string;
  // 공식 페이지를 직접 열어 사실을 대조한 날
  checkedAt: string;
  districtSlug: District["slug"];
  eventId: string;
  relatedEventIds: string[];
  intro: HubParagraph[];
  facts: HubFact[];
  spots?: HubSpotList;
  officialLinks: HubLink[];
}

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
} satisfies Record<string, OfficialSource>;

export const SEASON_HUBS: readonly SeasonHub[] = [
  {
    slug: "seoul-lantern-festival",
    name: "2026 서울빛초롱축제",
    title: "2026 서울빛초롱축제 일정·시간·가는 법 | 청계천 무료",
    heading: "2026 서울빛초롱축제: 청계천 빛 축제 일정과 가는 법",
    description:
      "2026 서울빛초롱축제는 12월 11일부터 2027년 1월 31일까지 매일 18시~23시 청계천(청계광장~삼일교)에서 무료로 열립니다. 일정, 가는 법, 함께 볼 겨울 행사를 정리했습니다.",
    period: {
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

export function formatHubPeriod({ startDate, endDate, note }: HubPeriod) {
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
export function getSeasonHubEndedSentence(hub: Pick<SeasonHub, "name" | "period" | "place">) {
  const { startDate, endDate } = hub.period;
  return `${withTopicParticle(hub.name)} ${formatKoreanDate(startDate)}부터 ${formatKoreanDate(endDate)}까지 ${hub.place}에서 열렸습니다.`;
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
  switch (status) {
    case "upcoming":
      return {
        description: hub.description,
        notice: `${formatHubDate(hub.period.startDate)}에 시작합니다.`,
        intro: hub.intro,
        spots,
      };
    case "ongoing":
      return {
        description: hub.description,
        notice: hub.period.ongoingNotice ?? `지금 열리고 있습니다. ${formatHubDate(hub.period.endDate)}까지입니다.`,
        intro: hub.intro,
        spots,
      };
    case "ended":
      return {
        description: `${getSeasonHubEndedSentence(hub)} 지난 행사의 시간·장소·가는 법과 공식 누리집 링크를 정리했습니다.`,
        notice: `${withTopicParticle(hub.name)} ${formatHubDate(hub.period.endDate)}에 끝났습니다. 아래는 지난 행사 정보입니다. 다음 일정은 공식 누리집에서 확인해 주세요.`,
        intro: hub.intro.map(({ endedText, sources }) => ({ text: endedText, sources })),
        spots: spots.map(({ name, districtSlug, endedText, sources }) => ({ name, districtSlug, text: endedText, sources })),
      };
  }
}
