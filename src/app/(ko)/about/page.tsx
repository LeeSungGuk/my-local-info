import type { Metadata } from "next";
import AboutView, { buildAboutMetadata } from "@/components/pages/AboutView";

export const metadata: Metadata = buildAboutMetadata("ko");

export default function AboutPage() {
  return <AboutView localeCode="ko" />;
}
