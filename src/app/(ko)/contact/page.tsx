import type { Metadata } from "next";
import ContactView, { buildContactMetadata } from "@/components/pages/ContactView";

export const metadata: Metadata = buildContactMetadata("ko");

export default function ContactPage() {
  return <ContactView localeCode="ko" />;
}
