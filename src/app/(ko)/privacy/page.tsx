import type { Metadata } from "next";
import PrivacyView, { buildPrivacyMetadata } from "@/components/pages/PrivacyView";

export const metadata: Metadata = buildPrivacyMetadata("ko");

export default function PrivacyPage() {
  return <PrivacyView localeCode="ko" />;
}
