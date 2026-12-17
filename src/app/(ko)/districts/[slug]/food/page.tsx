import type { Metadata } from "next";
import DistrictFoodView, { buildDistrictFoodMetadata } from "@/components/pages/DistrictFoodView";
import { getGuidedDistricts } from "@/lib/districts";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getGuidedDistricts().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildDistrictFoodMetadata(DEFAULT_LOCALE, `/districts/${slug}/food/`);
}

export default async function DistrictFoodPage({ params }: PageProps) {
  const { slug } = await params;
  return <DistrictFoodView localeCode={DEFAULT_LOCALE} koreanPath={`/districts/${slug}/food/`} />;
}
