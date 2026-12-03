import type { Metadata } from "next";
import BlogPostList from "@/components/BlogPostList";
import { getAllPosts } from "@/lib/posts";
import {
  buildBlogListMetadata,
  getBlogExtraPageNumbers,
  getBlogPageCount,
  getBlogPagePosts,
} from "@/lib/blog-pagination";

interface PageProps {
  params: Promise<{ page: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return getBlogExtraPageNumbers(getAllPosts().length).map((page) => ({ page: String(page) }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { page } = await params;
  return buildBlogListMetadata(Number(page));
}

export default async function BlogListPageN({ params }: PageProps) {
  const { page } = await params;
  const posts = getAllPosts();
  const currentPage = Number(page);

  return (
    <BlogPostList
      posts={getBlogPagePosts(posts, currentPage)}
      totalCount={posts.length}
      currentPage={currentPage}
      pageCount={getBlogPageCount(posts.length)}
    />
  );
}
