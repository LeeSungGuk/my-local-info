import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SeasonHubView, { buildSeasonHubMetadata } from "@/components/pages/SeasonHubView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getSeasonHubBySlug, SEASON_HUBS } from "@/lib/season-hubs";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return SEASON_HUBS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildSeasonHubMetadata(DEFAULT_LOCALE, `/seasons/${slug}/`);
}

export default async function SeasonHubPage({ params }: PageProps) {
  const { slug } = await params;

  if (!getSeasonHubBySlug(slug)) {
    notFound();
  }

  return <SeasonHubView localeCode={DEFAULT_LOCALE} koreanPath={`/seasons/${slug}/`} />;
}
