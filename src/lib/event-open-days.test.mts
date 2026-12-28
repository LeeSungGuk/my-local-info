import assert from "node:assert/strict";
import test from "node:test";
import { endsBeforeMorning, isClosedOnWeekday, isOpenOnDate } from "./event-open-days.ts";

// Date.getUTCDay 순서
const DAY_NAMES = "일월화수목금토";

function closedDays(timeText: string) {
  return [...DAY_NAMES].filter((_, weekday) => isClosedOnWeekday(timeText, weekday)).join("");
}

function isOpenOn(date: string, timeText: string) {
  return isOpenOnDate({ startDate: "2026-12-01", endDate: "2027-12-31", timeText }, date);
}

test("a closing day is read when dates or holidays share its list, or when the closing word comes first", () => {
  assert.equal(closedDays("화-일요일 10:00~17:00 ※ 월요일, 1월 1일, 설날과 추석 당일 휴관"), "월");
  assert.equal(closedDays("화-일요일 9:00~18:00 *17:30 입장마감 / 휴관일: 월요일, 1월 1일"), "월");
  assert.equal(closedDays("휴관일 : 매주 월요일"), "월");
});

test("a day closed by name stays closed even when a wider range includes it", () => {
  assert.equal(closedDays("평일 19:30 / 주말 15:00 / 월요일 공연없음"), "월");
  assert.equal(closedDays("화·목 19:30┃수·금 14:30, 19:30 토·공휴일 14:00, 19:00┃일 15:00 (월 공연 없음)"), "월");
});

test("a day opened by name stays open even when a closed range includes it", () => {
  assert.equal(closedDays("화-토 11:00~19:00 (일-월 휴무, 일 예약제)"), "월");
});

test("days that only carry longer hours are not a list of open days", () => {
  assert.equal(closedDays("10:00~21:30 (금,토 ~24:30)"), "");
  assert.equal(closedDays("18:00~22:00 / 금·토 12.24.(목)은 23시까지 연장운영"), "");
  assert.equal(closedDays("10:00~18:30 (30분전 입장마감) *매주 금요일 연장운영/ 매주 월요일 휴관"), "월");
});

test("a list of open days stays a list when longer hours follow it", () => {
  assert.equal(closedDays("화-일 10:00~18:00, 금요일 21:00까지 연장"), "월");
  assert.equal(closedDays("월-금 10:00~20:00, 토 ~18:00"), "일");
});

test("places that write a January 1 or public holiday closing are closed on January 1 of any year", () => {
  for (const timeText of [
    "화-일요일 10:00~17:00 ※ 월요일, 1월 1일, 설날과 추석 당일 휴관",
    "화-일요일 9:00~18:00 *17:30 입장마감 / 휴관일: 월요일, 1월 1일",
    "화-토 10:00-17:30 ※ 일·월요일, 공휴일 휴무",
    "화-토 10:00~18:00 (일·월요일 및 공휴일 휴관)",
  ]) {
    // 2027-01-01은 금요일, 이튿날은 토요일이다.
    assert.equal(isOpenOn("2027-01-01", timeText), false, timeText);
    assert.equal(isOpenOn("2027-01-02", timeText), true, timeText);
  }
  assert.equal(
    isOpenOnDate({ startDate: "2027-12-01", endDate: "2028-01-31", timeText: "10:00~18:00 (1월 1일 휴관)" }, "2028-01-01"),
    false,
  );
});

test("a public holiday that is only mentioned does not close January 1", () => {
  for (const timeText of [
    "10:00~18:00 (입장마감 17:30) , 매주 월요일 휴관(공휴일인 경우 다음날)",
    "10:00~18:00 매주 월요일 휴관, 공휴일인 경우 다음날 휴관",
    "평일(화-금) 10:00~20:00, 주말 및 공휴일 10:00~19:00",
    "화·수·목·토·일·공휴일 15:00 | 금 19:30",
    "화·목 19:30┃수·금 14:30, 19:30 토·공휴일 14:00, 19:00┃일 15:00 (월 공연 없음)",
    "10:00~18:00",
  ]) {
    assert.equal(isOpenOn("2027-01-01", timeText), true, timeText);
  }
});

test("holiday hours alone do not make a list of open days", () => {
  assert.equal(closedDays("10:00~18:00, 공휴일 10:00~15:00"), "");
});

test("the holiday closing is not used for Seollal or other public holidays", () => {
  // 2027-02-07(일)은 설날, 2027-03-01(월)은 삼일절이다.
  assert.equal(isOpenOn("2027-02-07", "10:00~18:00 (공휴일 휴관)"), true);
  assert.equal(isOpenOn("2027-03-01", "10:00~18:00 (공휴일 휴관)"), true);
});

// 행사 기간 안에서 쉬는 날을 "12-31"처럼 늘어놓는다.
function closedDates(timeText: string, startDate: string, endDate: string) {
  const dates: string[] = [];
  for (let time = Date.parse(startDate); time <= Date.parse(endDate); time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    if (!isOpenOnDate({ startDate, endDate, timeText }, date)) dates.push(date.slice(5));
  }
  return dates.join(" ");
}

test("dates written before a closing word are closed, and their weekdays stay open in other weeks", () => {
  // 2026-12-31은 목요일, 2027-01-02는 토요일이다.
  const doosan = "화-토 11:00~19:00 / 12.31.(목)-1.2.(토), 매주 일, 월 휴관";
  assert.equal(closedDays(doosan), "일월");
  assert.equal(closedDates(doosan, "2026-12-29", "2027-01-11"), "12-31 01-01 01-02 01-03 01-04 01-10 01-11");

  for (const timeText of [
    "10:00~18:00 / 12.31.(목)-1.2.(토) 휴관",
    "10:00~18:00 (2026.12.31.(목)~2027.1.2.(토) 휴무)",
    "10:00~18:00, 12월 31일~1월 2일은 휴관",
  ]) {
    assert.equal(closedDays(timeText), "", timeText);
    assert.equal(closedDates(timeText, "2026-12-24", "2027-01-09"), "12-31 01-01 01-02", timeText);
  }
  assert.equal(closedDates("10:00~18:00 (12월 25일 휴관)", "2026-12-18", "2027-01-01"), "12-25");
});

test("a closing date with a weekday is closed only in the year that has that weekday", () => {
  assert.equal(closedDates("10:00~18:00 / 7.4.(토) 휴관", "2026-07-01", "2027-07-31"), "07-04");
});

test("dates of shows, runs and longer hours are not closing dates", () => {
  const cases: [timeText: string, startDate: string, endDate: string, closed: string][] = [
    ["매일 18:00~23:00. 12월 24일, 12월 31일은 다음 날 01:00까지", "2026-12-18", "2027-01-09", ""],
    ["18:00~22:00 / 금·토 12.24.(목)은 23시까지 연장운영", "2026-12-17", "2026-12-31", ""],
    ["26. 12. 31.(목) 22:00 ~ 27.1.1.(금) 01:00", "2026-12-31", "2027-01-01", ""],
    ["평일 19:30 / 24,25,26일 15:30,18:30 / 27일 15:30 / 월요일 공연없음", "2026-12-24", "2026-12-25", ""],
    ["평일 19:30 / 24,25,26일 15:30,18:30 / 27일 15:30 / 월요일 공연없음", "2026-12-28", "2026-12-31", "12-28"],
    ["01.02(토) 1회차 18:00 / 01.03(일) 1회차 17:00", "2027-01-02", "2027-01-03", ""],
    ["화-일요일 9:00~18:00 / 휴관일: 월요일, 1월 1일", "2026-12-29", "2027-01-05", "01-01 01-04"],
  ];
  for (const [timeText, startDate, endDate, closed] of cases) {
    assert.equal(closedDates(timeText, startDate, endDate), closed, timeText);
  }
  assert.equal(isOpenOn("2027-01-06", "10:00~18:00 / 특별공연 1.6.(수), 매주 월 휴관"), true);
});

test("a run that is followed by a weekly closing day is not a closing period", () => {
  for (const timeText of ["11:00~19:00 / 12.9.(수)-1.30.(토), 매주 월 휴관", "11:00~19:00 / 12.9.(수)-12.30.(수), 매주 월 휴관"]) {
    assert.equal(closedDates(timeText, "2026-12-09", "2027-01-30"), "12-14 12-21 12-28 01-04 01-11 01-18 01-25", timeText);
  }
});

test("a run followed by a labelled closing day or by no closing day is not a closing period", () => {
  const mondays = "12-14 12-21 12-28 01-04 01-11 01-18 01-25";
  for (const timeText of [
    "12.9.(수)~1.30.(토) 휴관일: 월요일",
    "12.9.(수)~1.30.(토) 휴관일은 월요일",
    "12.9.(수)~1.30.(토) 10:00~18:00 / 휴관일: 매주 월요일",
  ]) {
    assert.equal(closedDates(timeText, "2026-12-09", "2027-01-30"), mondays, timeText);
  }
  for (const timeText of [
    "2026.12.9.~2027.1.30. 휴관 없음",
    "12.9.~1.30. 휴관일 없이 운영 10:00~18:00",
    "12.9.(수)~1.30.(토) 휴무 없음",
    "12.9.(수)~1.30.(토) 휴관일이 없습니다",
  ]) {
    assert.equal(closedDates(timeText, "2026-12-09", "2027-01-30"), "", timeText);
    assert.equal(closedDates(timeText, "2026-12-01", "2027-02-28"), "", timeText);
  }
});

test("weekdays before a closing label or before no closing day are not closed", () => {
  assert.equal(closedDays("화~일요일 / 휴관일: 월요일"), "월");
  assert.equal(closedDays("10:00~18:00, 월~일 휴관 없음"), "");
  assert.equal(closedDays("10:00~18:00, 월요일 휴관 없음"), "");
});

test("dates tied to a closing word before them are closed", () => {
  // 2027-02-07은 일요일이다. "8일"은 앞의 2월을 이어받는다.
  const chungmu = "매주 화-일 10:30~18:30 ※매주 월요일 휴관, 설연휴 휴관(2월7일, 8일)";
  assert.equal(closedDates(chungmu, "2027-02-02", "2027-02-16"), "02-07 02-08 02-15");

  const cases: [timeText: string, closed: string][] = [
    ["10:00~18:00 설연휴 휴관(2.6.(토)~2.8.(월))", "02-06 02-07 02-08"],
    ["10:00~18:00 / 휴관일: 2월 6일~8일, 10일", "02-06 02-07 02-08 02-10"],
    ["10:00~18:00 / 휴관일: 2.7.(일), 2.9.(화) / 무료", "02-07 02-09"],
    ["10:00~18:00 / 휴관일은 2월 9일, 매주 월요일", "02-08 02-09 02-15"],
    ["10:00~18:00 / 휴관(2월 15일(월), 16일(화))", "02-15 02-16"],
  ];
  for (const [timeText, closed] of cases) {
    assert.equal(closedDates(timeText, "2027-02-02", "2027-02-16"), closed, timeText);
  }
  assert.equal(closedDates("10:00~18:00 / 휴관(12월 31일, 1일)", "2026-11-25", "2027-01-31"), "12-31");
});

test("dates near a closing word stay open when it is not clear that they are closed", () => {
  const tuesdays = "12-15 12-22 12-29 01-05 01-12 01-19 01-26";
  const cases: [timeText: string, closed: string][] = [
    ["11:00~19:00 화요일 휴관 (1.5.~1.20.)", tuesdays],
    ["11:00~19:00 매주 화요일 휴관(1월 6일은 정상 운영)", tuesdays],
    ["11:00~19:00 휴관 (12.9.~1.30.)", ""],
    ["11:00~19:00 휴관(1월 5일 오후)", ""],
    ["11:00~19:00 / 휴관일: 1월 5일, 1월 9일 네트워킹", "01-05"],
    ["11:00~19:00 / 12월 31일~1일 휴관", ""],
    ["12.9.~1.30. 휴관하지 않습니다", ""],
  ];
  for (const [timeText, closed] of cases) {
    assert.equal(closedDates(timeText, "2026-12-09", "2027-01-30"), closed, timeText);
  }
});

test("a date with other notes next to a weekly closing day is not closed", () => {
  const cases: [timeText: string, closed: string][] = [
    ["화-일 10:00~18:00 ※ 월 휴관, 9.15.(화)부터 화,수,금,토,일 21:00까지", "08-31 09-07 09-14"],
    ["매주 월요일 휴무, 12:00~19:00, 9월 12일 네트워킹 프로그램", "08-31 09-07 09-14"],
    ["11:00~18:00, 매주 월요일 정기휴관 *2026.9.2(수) 휴관 *2026.9.3(목) 1F 관람제한", "08-31 09-02 09-07 09-14"],
  ];
  for (const [timeText, closed] of cases) {
    assert.equal(closedDates(timeText, "2026-08-28", "2026-09-17"), closed, timeText);
  }
  for (const timeText of ["화-일요일 9:00~18:00 *17:30 입장마감 / 휴관일: 월요일, 1월 1일", "화-일요일 10:00~17:00 ※ 월요일, 1월 1일, 설날과 추석 당일 휴관"]) {
    assert.equal(closedDates(timeText, "2026-12-18", "2027-01-12"), "12-21 12-28 01-01 01-04 01-11", timeText);
  }
});

test("an overnight event that ends before 06:00 is over by the morning of its last day", () => {
  const isOver = (timeText: string, date = "2027-01-01") =>
    endsBeforeMorning({ startDate: "2026-12-31", endDate: "2027-01-01", timeText }, date);

  assert.equal(isOver("2026.12.31.(목) 23:15 ~ 2027.1.1.(금) 00:25"), true);
  assert.equal(isOver("26. 12. 31.(목) 22:00 ~ 27.1.1.(금) 01:00"), true);
  assert.equal(isOver("12.31.(목) 22:00 ~ 1.1.(금) 05:59"), true);
  assert.equal(isOver("12.31.(목) 22:00 ~ 1.1.(금) 06:00"), false);
  assert.equal(isOver("2026.12.31.(목) 23:15 ~ 2027.1.1.(금) 00:25", "2026-12-31"), false);
});

test("an event that opens again in the daytime of its last day is not over by the morning", () => {
  const isOver = (timeText: string, endDate = "2027-01-01") =>
    endsBeforeMorning({ startDate: "2026-12-01", endDate, timeText }, "2027-01-01");

  for (const timeText of ["10:00~18:00", "00:00~24:00", "18:00 ~ 01:00", "12.1.(화) ~ 1.1.(금) 00:00~24:00", "12.1.(화) ~ 1.1.(금) 10:00~18:00", ""]) {
    assert.equal(isOver(timeText), false, timeText);
  }
  assert.equal(isOver("12.31.(목) 22:00 ~ 1.1.(금) 01:00", "2027-01-31"), false);
});
