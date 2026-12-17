import type { Metadata } from "next";
import EventView, { buildEventMetadata } from "@/components/pages/EventView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getAllEvents } from "@/lib/seoul-events";

export async function generateStaticParams() {
  const events = await getAllEvents();
  return events.map((event) => ({
    id: event.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildEventMetadata(DEFAULT_LOCALE, `/events/${id}/`);
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EventView localeCode={DEFAULT_LOCALE} koreanPath={`/events/${id}/`} />;
}
