import SearchView, { buildSearchMetadata } from "@/components/pages/SearchView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildSearchMetadata(DEFAULT_LOCALE);

export default function SearchPage() {
  return <SearchView localeCode={DEFAULT_LOCALE} />;
}
