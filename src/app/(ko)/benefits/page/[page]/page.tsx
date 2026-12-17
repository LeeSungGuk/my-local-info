import type { Metadata } from "next";
import BenefitsView, { buildBenefitsMetadata } from "@/components/pages/BenefitsView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { BENEFIT_LIST_PAGES, getExtraPageNumbers } from "@/lib/list-pagination";
import { getAllBenefits } from "@/lib/public-benefits";

interface PageProps {
  params: Promise<{ page: string }>;
}

export const dynamicParams = false;

export async function generateStaticParams() {
  const benefits = await getAllBenefits();
  return getExtraPageNumbers(BENEFIT_LIST_PAGES, benefits.length).map((page) => ({ page: String(page) }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { page } = await params;
  return buildBenefitsMetadata(DEFAULT_LOCALE, `/benefits/page/${page}/`);
}

export default async function BenefitsListPageN({ params }: PageProps) {
  const { page } = await params;
  return <BenefitsView localeCode={DEFAULT_LOCALE} koreanPath={`/benefits/page/${page}/`} />;
}
