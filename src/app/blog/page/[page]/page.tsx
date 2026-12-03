import type { Metadata } from "next";
import BlogPostList from "@/components/BlogPostList";
import { getAllPosts } from "@/lib/posts";
import {
  BLOG_LIST_PAGES,
  buildListPageMetadata,
  getExtraPageNumbers,
  getListPageItems,
  getPageCount,
} from "@/lib/list-pagination";

interface PageProps {
  params: Promise<{ page: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getExtraPageNumbers(BLOG_LIST_PAGES, getAllPosts().length).map((page) => ({ page: String(page) }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { page } = await params;
  return buildListPageMetadata(BLOG_LIST_PAGES, Number(page));
}

export default async function BlogListPageN({ params }: PageProps) {
  const { page } = await params;
  const posts = getAllPosts();
  const currentPage = Number(page);

  return (
    <BlogPostList
      posts={getListPageItems(BLOG_LIST_PAGES, posts, currentPage)}
      totalCount={posts.length}
      currentPage={currentPage}
      pageCount={getPageCount(BLOG_LIST_PAGES, posts.length)}
    />
  );
}
