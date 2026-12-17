import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SituationView, { buildSituationMetadata } from "@/components/pages/SituationView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getAllSituations, getSituationBySlug } from "@/lib/situations";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllSituations().map((situation) => ({
    slug: situation.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildSituationMetadata(DEFAULT_LOCALE, `/situations/${slug}/`);
}

export default async function SituationPage({ params }: PageProps) {
  const { slug } = await params;

  if (!getSituationBySlug(slug)) {
    notFound();
  }

  return <SituationView localeCode={DEFAULT_LOCALE} koreanPath={`/situations/${slug}/`} />;
}
