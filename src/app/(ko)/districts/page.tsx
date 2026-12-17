import DistrictsView, { buildDistrictsMetadata } from "@/components/pages/DistrictsView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildDistrictsMetadata(DEFAULT_LOCALE);

export default function DistrictsPage() {
  return <DistrictsView localeCode={DEFAULT_LOCALE} />;
}
