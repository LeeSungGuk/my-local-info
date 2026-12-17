import HomeView, { buildHomeMetadata } from "@/components/pages/HomeView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildHomeMetadata();

export default function Home() {
  return <HomeView localeCode={DEFAULT_LOCALE} />;
}
