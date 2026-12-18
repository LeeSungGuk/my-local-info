import type { Metadata } from "next";
import WeekendView, { buildWeekendMetadata } from "@/components/pages/WeekendView";

// 이번 주말 서울. 한국어판만 있어 외국어 경로([lang])에는 만들지 않는다.
export function generateMetadata(): Promise<Metadata> {
  return buildWeekendMetadata();
}

export default function WeekendPage() {
  return <WeekendView />;
}
