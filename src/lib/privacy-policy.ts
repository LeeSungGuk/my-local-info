export const PRIVACY_POLICY_EFFECTIVE_DATE = "2026-12-04";

export const PREVIOUS_PRIVACY_POLICY = {
  path: "/privacy/2026-04-14/",
  startDate: "2026-04-14",
  endDate: getPreviousDay(PRIVACY_POLICY_EFFECTIVE_DATE),
};

export function getPreviousDay(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
