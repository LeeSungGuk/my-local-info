import BlogPostList from "@/components/BlogPostList";
import { getAllPosts } from "@/lib/posts";
import { BLOG_LIST_PAGES, buildListPageMetadata, getListPageItems, getPageCount } from "@/lib/list-pagination";

export const metadata = buildListPageMetadata(BLOG_LIST_PAGES, 1);

export default function BlogListPage() {
  const posts = getAllPosts();
  return (
    <BlogPostList
      posts={getListPageItems(BLOG_LIST_PAGES, posts, 1)}
      totalCount={posts.length}
      currentPage={1}
      pageCount={getPageCount(BLOG_LIST_PAGES, posts.length)}
    />
  );
}
