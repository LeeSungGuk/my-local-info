import FoodView, { buildFoodMetadata } from "@/components/pages/FoodView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildFoodMetadata(DEFAULT_LOCALE, "/food/");

export default function FoodPage() {
  return <FoodView localeCode={DEFAULT_LOCALE} koreanPath="/food/" />;
}
