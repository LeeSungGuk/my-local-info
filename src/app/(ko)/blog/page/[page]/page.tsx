import type { Metadata } from "next";
import BlogListView, { buildBlogListMetadata } from "@/components/pages/BlogListView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { BLOG_LIST_PAGES, getExtraPageNumbers } from "@/lib/list-pagination";
import { getAllPosts } from "@/lib/posts";

interface PageProps {
  params: Promise<{ page: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getExtraPageNumbers(BLOG_LIST_PAGES, getAllPosts().length).map((page) => ({ page: String(page) }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { page } = await params;
  return buildBlogListMetadata(DEFAULT_LOCALE, `/blog/page/${page}/`);
}

export default async function BlogListPageN({ params }: PageProps) {
  const { page } = await params;
  return <BlogListView localeCode={DEFAULT_LOCALE} koreanPath={`/blog/page/${page}/`} />;
}
