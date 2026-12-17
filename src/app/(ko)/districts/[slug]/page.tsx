import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DistrictView, { buildDistrictMetadata } from "@/components/pages/DistrictView";
import { getDistrictBySlug, SEOUL_DISTRICTS } from "@/lib/districts";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return SEOUL_DISTRICTS.map(({ slug }) => ({
    slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildDistrictMetadata(DEFAULT_LOCALE, `/districts/${slug}/`);
}

export default async function DistrictDetailPage({ params }: PageProps) {
  const { slug } = await params;

  if (!getDistrictBySlug(slug)) {
    notFound();
  }

  return <DistrictView localeCode={DEFAULT_LOCALE} koreanPath={`/districts/${slug}/`} />;
}
