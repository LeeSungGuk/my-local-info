export interface OpenDaysEvent {
  startDate: string;
  endDate: string;
  timeText: string;
}

// ── 운영 시간 문구로 그 요일에 닫는지 보기 ──
// 운영 시간(timeText)은 서울시 데이터의 자유 문장이라, 그 요일에 닫는다고 분명히 적은 경우만 닫는 것으로 본다.
// 요일을 늘어놓고 그 요일이 없거나("매주 수요일"), 그 요일 뒤에 휴관·휴무가 붙은 경우다.
// "매일", "주말", "홈페이지 참고", "프로그램별 상이"처럼 다른 날이 있을 수 있는 문구는 연다고 본다.

// 범위("화-일")를 펼치는 요일 순서. 월=0 … 일=6
const DAY_ORDER = "월화수목금토일";
const SATURDAY = 5;
const SUNDAY = 6;
// "1월 1일"과 "공휴일"을 요일처럼 담는 칸. 해마다 1월 1일에만 쓰고, 설날과 다른 공휴일은 보지 않는다.
const NEW_YEARS_DAY = 7;
const HANGUL = /[가-힣]/;
const DIGIT = /\d/;
// 글에 적힌 날짜. "12.31.(목)-1.2.(토)", "2월7일, 8일"
const MONTH = String.raw`(?:\d{2,4}[.년]\s*)?(0?[1-9]|1[0-2])[.월]\s*`;
const DAY = String.raw`(0?[1-9]|[12]\d|3[01])(?!\d)`;
const DAY_END = String.raw`\s*(?:\(([월화수목금토일])\))?`;
const TO = String.raw`\s*[-~–]\s*`;
const AND = String.raw`\s*(?:,|·|및)\s*`;
const MONTH_DAY = `${MONTH}${DAY}[.일]?${DAY_END}`;
// 앞 날짜의 달을 이어받는 "8일"
const SAME_MONTH_DAY = `${DAY}일${DAY_END}`;
const DATES = `${MONTH_DAY}(?:${TO}(?:${MONTH_DAY}|${SAME_MONTH_DAY}))?(?:${AND}${SAME_MONTH_DAY}(?:${TO}${SAME_MONTH_DAY})?)*`;
const DATE_LIST = `${DATES}(?:${AND}${DATES})*`;
// "휴관일: 월요일"과 "휴관 없음"은 바로 앞에 적힌 날짜나 요일에 닫는다는 말이 아니다.
const CLOSED_LABEL = String.raw`휴[관무장]일?\s*[:：은는]`;
const NO_CLOSING = String.raw`휴[관무장]일?이?\s*없`;
const CLOSED_WORD = String.raw`(?!${CLOSED_LABEL}|${NO_CLOSING})휴[관무장]`;
// 요일 뒤에 숫자(시각) 없이 바로 휴관·휴무가 오면 닫는 날이다. "매주 월 정기휴무", "(※매주 일요일 휴관)", "일·월요일, 공휴일 휴무"
const CLOSED_AFTER = new RegExp(String.raw`^[^\d]{0,12}?(?:${CLOSED_WORD}|공연\s*없음)`);
// 닫는다는 말이 요일 앞에 온다. "휴관일: 월요일, 1월 1일", "휴관일은 월요일", "휴관일: 1월 1일, 매주 월요일"
const CLOSED_LABEL_BEFORE = new RegExp(String.raw`${CLOSED_LABEL}\s*(?:${DATE_LIST}${AND})?(?:매주\s*)?$`);
// "월요일 휴관 없음"은 월요일에만 연다는 말이 아니다.
const NO_CLOSING_AFTER = new RegExp(String.raw`^[^\d]{0,12}?${NO_CLOSING}`);
// 요일 뒤에 더 늦게까지 여는 시간만 적었다. "금,토 ~24:30", "매주 금요일 연장운영", "금·토 12.24.(목)은 23시까지 연장운영"
const LATE_UNTIL_AFTER = /^\s*~\s*\d/;
const EXTENDED_HOURS_AFTER = /^(?:(?!\d(?:시|분)?\s*[~\-–]\s*\d)[^/※*|])*연장/;
const RANGE_BETWEEN = /^\s*[-~–]\s*$/;
const LIST_BETWEEN = /^[\s,·・、/&및와과]*$/;
const EVERY_DAY = /매일|상시|연중|24시간/;
const UNCERTAIN = /홈페이지|참고|참조|상이|별도|변동|협의|문의/;

// ── 날짜로 적은 휴관 ──
// "12.31.(목)-1.2.(토) 휴관"처럼 날짜 바로 뒤에 휴관이 오거나,
// "/ 12.31.(목)-1.2.(토), 매주 일, 월 휴관"처럼 새 구절을 여는 날짜에 쉬는 요일이 이어지거나,
// "휴관(2월7일, 8일)"과 "휴관일: 2월 7일"처럼 휴관에 괄호나 쌍점으로 바로 묶인 경우다.
const WRITTEN_DATES = new RegExp(String.raw`(?<![\d:])${DATES}`, "g");
const DATE_OR_RANGE = new RegExp(`(?:${MONTH})?${DAY}[.일]?${DAY_END}(?:${TO}(?:${MONTH})?${DAY}[.일]?${DAY_END})?`, "g");

const CLOSED_RIGHT_AFTER = new RegExp(String.raw`^\s*[은는]?\s*${CLOSED_WORD}`);
const CLOSED_WITH_WEEKDAYS = new RegExp(String.raw`^\s*(?:,|및)\s*(?:매주\s*)?[월화수목금토일요,·및\-~\s]+${CLOSED_WORD}`);
const PHRASE_START = /(?:^|[/※*|(])\s*$/;
const CLOSED_THEN_DATES = new RegExp(
  String.raw`휴[관무장]\s*\(\s*${DATE_LIST}\s*\)|${CLOSED_LABEL}\s*${DATE_LIST}(?=\s*(?:$|[,/※*|)]))`,
  "g",
);
// "월요일 휴관 (1.5.~1.20.)"의 날짜는 쉬는 날이 아니라 월요일마다 쉬는 기간일 수 있다.
const WEEKDAY_BEFORE = /(?:요일|(?<![가-힣\d])[월화수목금토일])\)?\s*(?:정기\s*)?$/;

interface ClosedDates {
  // "12-31"
  from: string;
  to: string;
  // from에 적힌 요일. "목"
  weekday?: string;
  // 전시 기간일 수도 있는 모양. "12.9.(수)-1.30.(토), 매주 월 휴관"
  mayBeRun: boolean;
}

// "2월7일, 8일" → 02-07, 02-08. 달이 없는 날이 앞날보다 이르면("12월 31일, 1일") 어느 달인지 몰라 읽지 않는다.
function readDates(written: string, mayBeRun = false): ClosedDates[] {
  let month = "";
  let previous = "";
  return [...written.matchAll(DATE_OR_RANGE)].flatMap(([, startMonth, day, weekday, endMonth, endDay = day]) => {
    const from = `${(startMonth ?? month).padStart(2, "0")}-${day.padStart(2, "0")}`;
    month = endMonth ?? startMonth ?? month;
    const to = `${month.padStart(2, "0")}-${endDay.padStart(2, "0")}`;
    if ((!startMonth && from < previous) || (!endMonth && to < from)) return [];
    previous = to;
    return [{ from, to, weekday, mayBeRun }];
  });
}

function findClosedDates(text: string): ClosedDates[] {
  const datesThenClosed = [...text.matchAll(WRITTEN_DATES)].flatMap(({ 0: written, index }) => {
    const after = text.slice(index + written.length);
    if (CLOSED_RIGHT_AFTER.test(after)) return readDates(written);
    return CLOSED_WITH_WEEKDAYS.test(after) && PHRASE_START.test(text.slice(0, index)) ? readDates(written, true) : [];
  });
  const closedThenDates = [...text.matchAll(CLOSED_THEN_DATES)].flatMap(({ 0: written, index }) =>
    WEEKDAY_BEFORE.test(text.slice(0, index)) ? [] : readDates(written),
  );
  return [...datesThenClosed, ...closedThenDates];
}

// date는 행사 기간 안의 날이다. 적히지 않은 연도는 date에서 얻고, 적힌 요일이 맞는 해만 본다.
function isClosedOnWrittenDate(event: OpenDaysEvent, date: string) {
  const year = Number(date.slice(0, 4));
  return findClosedDates(event.timeText).some(({ from, to, weekday, mayBeRun }) =>
    [year - 1, year].some((startYear) => {
      const start = `${startYear}-${from}`;
      const end = `${to < from ? startYear + 1 : startYear}-${to}`;
      if (date < start || date > end) return false;
      if (weekday && DAY_ORDER[(weekdayOf(start) + 6) % 7] !== weekday) return false;
      // 행사 기간 전체를 쉴 수는 없다. 그런 날짜는 전시 기간이다.
      const reachesFirst = start <= firstDay(event);
      const reachesLast = end >= lastDay(event);
      return mayBeRun ? !reachesFirst && !reachesLast : !reachesFirst || !reachesLast;
    }),
  );
}

// 휴관·휴무를 적은 글에서 날짜에 붙은 "(목)"은 매주 쉬거나 여는 요일이 아니다.
const DATE_WEEKDAY = /((?:[.월]\s*\d{1,2}[.일]?|\d일)\s*)\([월화수목금토일]\)/g;
function withoutDateWeekdays(text: string) {
  return /휴[관무장]/.test(text) ? text.replace(DATE_WEEKDAY, "$1") : text;
}

interface DayToken {
  day: number;
  start: number;
  end: number;
}

// 낱말 안의 글자("평일", "1월", "일반")가 아닌 요일 글자. 뒤에 "요일"이 붙으면 함께 읽는다.
function findDayTokens(text: string): DayToken[] {
  const tokens: DayToken[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const day = DAY_ORDER.indexOf(text[index]);
    if (day < 0) continue;
    const prev = text[index - 1] ?? "";
    const next = text[index + 1] ?? "";
    if (HANGUL.test(prev) || DIGIT.test(prev)) continue;
    if (HANGUL.test(next) && next !== "요" && next !== "휴") continue;
    tokens.push({ day, start: index, end: text.startsWith("요일", index + 1) ? index + 3 : index + 1 });
  }
  return tokens;
}

function expandDayRange(from: number, to: number) {
  const days = [from];
  for (let day = from; day !== to; ) {
    day = (day + 1) % 7;
    days.push(day);
  }
  return days;
}

interface DaySpan {
  days: number[];
  isSingleDay?: boolean;
  start: number;
  end: number;
}

// 요일 묶음과 그 위치. "화-일"은 한 묶음이다.
function groupDayTokens(text: string, tokens: DayToken[]) {
  const groups: DaySpan[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (next && RANGE_BETWEEN.test(text.slice(token.end, next.start))) {
      groups.push({ days: expandDayRange(token.day, next.day), start: token.start, end: next.end });
      index += 1;
    } else {
      groups.push({ days: [token.day], isSingleDay: true, start: token.start, end: token.end });
    }
  }
  return groups;
}

// 요일 묶음과 "주말", "평일·주중", 요일과 함께 늘어놓는 공휴일·명절을 글 순서대로
function findDaySpans(text: string) {
  const spans = groupDayTokens(text, findDayTokens(text));
  const addWord = (pattern: RegExp, days: number[]) => {
    for (const match of text.matchAll(pattern)) spans.push({ days, start: match.index, end: match.index + match[0].length });
  };
  addWord(/주말/g, [SATURDAY, SUNDAY]);
  addWord(/평일|주중/g, [0, 1, 2, 3, 4]);
  // "공휴일인 경우 다음날"은 공휴일에 닫는다는 말이 아니다.
  addWord(/(?<!\d)1월\s*1일|공휴일(?![인이])/g, [NEW_YEARS_DAY]);
  // 날짜로 판정하지 않는다. "월요일, 1월 1일, 설날과 추석 당일 휴관"이 한 목록으로 이어지게만 한다.
  addWord(/설날|추석/g, []);
  return spans.sort((a, b) => a.start - b.start);
}

interface DayRules {
  open: Set<number>;
  openSingly: Set<number>;
  closed: Set<number>;
  listsOpenDays: boolean;
}

function readDayRules(timeText: string): DayRules {
  const text = withoutDateWeekdays(timeText);
  const rules: DayRules = { open: new Set(), openSingly: new Set(), closed: new Set(), listsOpenDays: false };
  const spans = findDaySpans(text);

  // 구분 기호로만 이어진 요일("토·일", "일·월요일", "토요일과 일요일")은 한 목록이다.
  // 휴관·휴무는 바로 앞 목록에만 붙는다. 다음 요일이 나오면 거기서 끊어 "화~토 운영 / 일·월 휴관"의 토요일을 닫지 않는다.
  let listStart = 0;
  for (let index = 0; index < spans.length; index += 1) {
    const { end } = spans[index];
    const next = spans[index + 1];
    if (next && LIST_BETWEEN.test(text.slice(end, next.start))) continue;
    const list = spans.slice(listStart, index + 1);
    listStart = index + 1;

    const tail = text.slice(end, next ? next.start : text.length);
    if (CLOSED_AFTER.test(tail) || CLOSED_LABEL_BEFORE.test(text.slice(0, list[0].start))) {
      for (const span of list) for (const day of span.days) rules.closed.add(day);
      continue;
    }

    const mayOpenOtherDays = LATE_UNTIL_AFTER.test(tail) || EXTENDED_HOURS_AFTER.test(text.slice(end)) || NO_CLOSING_AFTER.test(tail);
    for (const span of list) {
      for (const day of span.days) {
        rules.open.add(day);
        if (span.isSingleDay) rules.openSingly.add(day);
        if (!mayOpenOtherDays && day !== NEW_YEARS_DAY) rules.listsOpenDays = true;
      }
    }
  }

  return rules;
}

// weekday: 0=일 … 6=토 (Date.getUTCDay)
export function isClosedOnWeekday(timeText: string, weekday: number): boolean {
  const text = timeText ?? "";
  const target = (weekday + 6) % 7;
  const { open, openSingly, closed, listsOpenDays } = readDayRules(text);

  // 따로 적은 요일이 묶음보다 먼저다. "평일 19:30 / 월요일 공연없음"의 월요일은 닫는다.
  if (openSingly.has(target)) return false;
  if (closed.has(target)) return true;
  if (open.has(target)) return false;
  // 요일을 늘어놓았는데 그 요일이 없으면 닫는 날이다. 다른 날이 있을 수 있는 문구면 연다고 본다.
  return listsOpenDays && !EVERY_DAY.test(text) && !UNCERTAIN.test(text);
}

function isClosedOnNewYearsDay(timeText: string) {
  return readDayRules(timeText ?? "").closed.has(NEW_YEARS_DAY);
}

export function weekdayOf(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function firstDay(event: Pick<OpenDaysEvent, "startDate" | "endDate">) {
  return event.startDate || event.endDate;
}

export function lastDay(event: Pick<OpenDaysEvent, "startDate" | "endDate">) {
  return event.endDate || event.startDate;
}

// 그날이 행사 기간 안이고, 운영 시간 문구가 그날이나 그 요일이나 1월 1일에 닫는다고 하지 않으면 연다.
export function isOpenOnDate(event: OpenDaysEvent, date: string) {
  const first = firstDay(event);
  const last = lastDay(event);
  if (!first || first > date || last < date) return false;
  if (date.endsWith("-01-01") && isClosedOnNewYearsDay(event.timeText)) return false;
  if (isClosedOnWrittenDate(event, date)) return false;
  return !isClosedOnWeekday(event.timeText, weekdayOf(date));
}

// 끝나는 날짜와 시각을 함께 적은 기간. "2026.12.31.(목) 23:15 ~ 2027.1.1.(금) 00:25"
// 시각 뒤에 "~"가 또 오면 끝나는 시각이 아니라 날마다 여는 시각이다. "12.1.(화) ~ 1.1.(금) 00:00~24:00"
const DATED_END = /~\s*(?:\d{2,4}\.\s*)?(\d{1,2})\.\s*(\d{1,2})\.?\s*(?:\([월화수목금토일]\))?\s*(\d{1,2}):\d{2}(?!\s*[~\-–])/;
const MORNING_HOUR = 6;

// 밤을 넘겨 그날 새벽에 끝난 행사. 기간에는 그날이 들어 있지만 아침에는 이미 끝났다.
export function endsBeforeMorning(event: OpenDaysEvent, date: string) {
  const end = DATED_END.exec(event.timeText);
  if (!end || lastDay(event) !== date) return false;
  const [, month, day, hour] = end;
  return `${month.padStart(2, "0")}-${day.padStart(2, "0")}` === date.slice(5) && Number(hour) < MORNING_HOUR;
}
