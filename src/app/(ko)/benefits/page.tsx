import BenefitsView, { buildBenefitsMetadata } from "@/components/pages/BenefitsView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildBenefitsMetadata(DEFAULT_LOCALE, "/benefits/");

export default function BenefitsPage() {
  return <BenefitsView localeCode={DEFAULT_LOCALE} koreanPath="/benefits/" />;
}
