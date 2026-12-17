import type { Metadata } from "next";
import PostView, { buildPostMetadata } from "@/components/pages/PostView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getAllPosts } from "@/lib/posts";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateStaticParams() {
  const posts = getAllPosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildPostMetadata(DEFAULT_LOCALE, `/blog/${slug}/`);
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  return <PostView localeCode={DEFAULT_LOCALE} koreanPath={`/blog/${slug}/`} />;
}
