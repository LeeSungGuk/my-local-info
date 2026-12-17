import BlogListView, { buildBlogListMetadata } from "@/components/pages/BlogListView";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";

export const metadata = buildBlogListMetadata(DEFAULT_LOCALE, "/blog/");

export default function BlogListPage() {
  return <BlogListView localeCode={DEFAULT_LOCALE} koreanPath="/blog/" />;
}
