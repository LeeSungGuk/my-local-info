import Link from "@/components/SiteLink";
import { formatMessage } from "@/lib/i18n-format";
import { getListPagePath, getPaginationItems, type ListPages } from "@/lib/list-pagination";
import { BENEFITS_MESSAGES } from "@/lib/messages/benefits";

export interface ListPaginationText {
  prev: string;
  next: string;
  // "{page}페이지"
  pageLabel: string;
}

const KOREAN_TEXT: ListPaginationText = {
  prev: BENEFITS_MESSAGES["list.prev"],
  next: BENEFITS_MESSAGES["list.next"],
  pageLabel: BENEFITS_MESSAGES["list.pageLabel"],
};

interface ListPaginationProps {
  list: ListPages;
  currentPage: number;
  pageCount: number;
  label: string;
  // 외국어판은 그 언어의 글자와 쪽 주소를 넘긴다. 없으면 한국어 글자와 한국어 주소다.
  text?: ListPaginationText;
  pageHref?: (page: number) => string;
}

const pageLinkClass = "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold transition-colors";

export default function ListPagination({ list, currentPage, pageCount, label, text = KOREAN_TEXT, pageHref }: ListPaginationProps) {
  const hrefOf = pageHref ?? ((page: number) => getListPagePath(list, page));

  return (
    <nav aria-label={label} className="mt-16 flex flex-wrap items-center justify-center gap-2">
      {currentPage > 1 ? (
        <Link href={hrefOf(currentPage - 1)} rel="prev" className={`${pageLinkClass} text-sky-700 hover:bg-sky-50`}>
          <span aria-hidden="true">←</span>{`\u00a0${text.prev}`}
        </Link>
      ) : null}
      {getPaginationItems(currentPage, pageCount).map((item) =>
        item.type === "gap" ? (
          <span key={item.key} aria-hidden="true" className="px-1 text-slate-400">…</span>
        ) : item.page === currentPage ? (
          <span key={item.page} aria-current="page" className={`${pageLinkClass} bg-sky-700 text-white`}>{item.page}</span>
        ) : (
          <Link
            key={item.page}
            href={hrefOf(item.page)}
            aria-label={formatMessage(text.pageLabel, { page: item.page })}
            className={`${pageLinkClass} text-slate-600 hover:bg-sky-50 hover:text-sky-700`}
          >
            {item.page}
          </Link>
        ),
      )}
      {currentPage < pageCount ? (
        <Link href={hrefOf(currentPage + 1)} rel="next" className={`${pageLinkClass} text-sky-700 hover:bg-sky-50`}>
          {`${text.next}\u00a0`}<span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </nav>
  );
}
