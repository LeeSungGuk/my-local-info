import Link from "@/components/SiteLink";
import { getListPagePath, getPaginationItems, type ListPages } from "@/lib/list-pagination";

interface ListPaginationProps {
  list: ListPages;
  currentPage: number;
  pageCount: number;
  label: string;
}

const pageLinkClass = "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors";

export default function ListPagination({ list, currentPage, pageCount, label }: ListPaginationProps) {
  return (
    <nav aria-label={label} className="mt-16 flex flex-wrap items-center justify-center gap-2">
      {currentPage > 1 ? (
        <Link href={getListPagePath(list, currentPage - 1)} rel="prev" className={`${pageLinkClass} text-sky-700 hover:bg-sky-50`}>
          <span aria-hidden="true">←</span>&nbsp;이전
        </Link>
      ) : null}
      {getPaginationItems(currentPage, pageCount).map((item) =>
        item.type === "gap" ? (
          <span key={item.key} aria-hidden="true" className="px-1 text-slate-400">…</span>
        ) : item.page === currentPage ? (
          <span key={item.page} aria-current="page" className={`${pageLinkClass} bg-sky-700 text-white`}>{item.page}</span>
        ) : (
          <Link key={item.page} href={getListPagePath(list, item.page)} aria-label={`${item.page}페이지`} className={`${pageLinkClass} text-slate-600 hover:bg-sky-50 hover:text-sky-700`}>
            {item.page}
          </Link>
        ),
      )}
      {currentPage < pageCount ? (
        <Link href={getListPagePath(list, currentPage + 1)} rel="next" className={`${pageLinkClass} text-sky-700 hover:bg-sky-50`}>
          다음&nbsp;<span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </nav>
  );
}
