import EventsView, { buildEventsMetadata } from "@/components/pages/EventsView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildEventsMetadata(DEFAULT_LOCALE);

export default function EventsPage() {
  return <EventsView localeCode={DEFAULT_LOCALE} />;
}
