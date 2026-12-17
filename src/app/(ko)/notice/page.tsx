import type { Metadata } from "next";
import NoticeView, { buildNoticeMetadata } from "@/components/pages/NoticeView";

export const metadata: Metadata = buildNoticeMetadata("ko");

export default function NoticePage() {
  return <NoticeView localeCode="ko" />;
}
