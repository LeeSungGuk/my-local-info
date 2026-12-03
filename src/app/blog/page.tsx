import BlogPostList from "@/components/BlogPostList";
import { getAllPosts } from "@/lib/posts";
import { buildBlogListMetadata, getBlogPageCount, getBlogPagePosts } from "@/lib/blog-pagination";

export const metadata = buildBlogListMetadata(1);

export default function BlogListPage() {
  const posts = getAllPosts();
  return (
    <BlogPostList
      posts={getBlogPagePosts(posts, 1)}
      totalCount={posts.length}
      currentPage={1}
      pageCount={getBlogPageCount(posts.length)}
    />
  );
}
