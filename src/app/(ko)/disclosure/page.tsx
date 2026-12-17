import type { Metadata } from "next";
import DisclosureView, { buildDisclosureMetadata } from "@/components/pages/DisclosureView";

export const metadata: Metadata = buildDisclosureMetadata("ko");

export default function DisclosurePage() {
  return <DisclosureView localeCode="ko" />;
}
