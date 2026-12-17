import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import BenefitCardGrid from "@/components/BenefitCardGrid";
import BenefitsCatalog from "@/components/BenefitsCatalog";
import ListPagination from "@/components/ListPagination";
import { ALL_DISTRICTS, ALL_FIELDS, buildBenefitCatalog } from "@/lib/benefit-catalog";
import { getEndOfWeekInSeoul, getTodayInSeoul } from "@/lib/event-visibility";
import { isBenefitClosingThisWeek } from "@/lib/home-summary";
import { localizePath } from "@/lib/i18n-locales";
import { formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata, getLocaleLangTag, withLanguageAlternates } from "@/lib/i18n-pages";
import {
  benefitFilterLabels,
  getLocaleView,
  localizeBenefitList,
  pickMessages,
  type LocalizedBenefitCard,
} from "@/lib/i18n-view";
import {
  BENEFIT_LIST_PAGES,
  buildListPageMetadata,
  getListPageItems,
  getListPagePath,
  getPageCount,
} from "@/lib/list-pagination";
import { BENEFITS_CATALOG_KEYS } from "@/lib/messages/benefits";
import { getAllBenefits, type PublicBenefitSummary } from "@/lib/public-benefits";

// "/benefits/" → 1, "/benefits/page/3/" → 3
function pageFromPath(koreanPath: string) {
  const match = /\/page\/(\d+)\/?$/.exec(koreanPath);
  return match ? Number(match[1]) : 1;
}

// 쪽마다 자기 주소가 canonical이다. 외국어판은 그 언어의 쪽 주소("./")다.
export function buildBenefitsMetadata(localeCode: string, koreanPath: string): Metadata {
  const page = pageFromPath(koreanPath);
  const { isKorean, t } = getLocaleView(localeCode);

  if (isKorean) {
    return withLanguageAlternates(buildListPageMetadata(BENEFIT_LIST_PAGES, page), koreanPath);
  }

  const title = t("benefits.metaTitle");
  const description = t("benefits.metaDescription");
  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: page === 1 ? title : formatMessage(t("list.metaPageTitle"), { title, page }),
    description: page === 1 ? description : formatMessage(t("list.metaPageDescription"), { description, page }),
  });
}

// 혜택 목록(/benefits/, /benefits/page/{n}/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 번역된 혜택만 24개씩 나눠 보여 주고, 필터는 번역된 혜택 카드 파일(/{언어}/data/benefits.json)을 받는다.
export default async function BenefitsView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const L = getLocaleView(localeCode);
  const { t } = L;
  const currentPage = pageFromPath(koreanPath);
  const allBenefits = await getAllBenefits();
  const localized = L.isKorean ? null : localizeBenefitList(L, allBenefits);
  const benefits: Array<PublicBenefitSummary | LocalizedBenefitCard> = localized ?? allBenefits;
  const today = getTodayInSeoul();
  const weekEnd = getEndOfWeekInSeoul(today);
  const hasClosingBenefits = benefits.some((benefit) => isBenefitClosingThisWeek(benefit, today, weekEnd));
  const pageCount = getPageCount(BENEFIT_LIST_PAGES, benefits.length);
  const { total, fields, districts } = buildBenefitCatalog(benefits, { field: ALL_FIELDS, district: ALL_DISTRICTS });
  const pageBenefits = getListPageItems(BENEFIT_LIST_PAGES, benefits, currentPage);
  const listHref = L.href("/benefits");

  return (
    <div className="site-page min-h-screen">
      <section className="page-intro">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
            {t("benefits.eyebrow")}
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
            {t("benefits.headingLine1")}
            <br />
            {t("benefits.headingLine2")}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-gray-600 sm:text-lg">
            {t("benefits.introLine1")}
            <br />
            {t("benefits.introLine2")}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {hasClosingBenefits ? (
              <QuickLink href={L.href("/benefits?view=closing-this-week")} label={t("benefits.quickClosing")} />
            ) : null}
            <QuickLink href={listHref} label={t("benefits.quickAll")} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        {benefits.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-blue-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-gray-900">{t("benefits.emptyTitle")}</h2>
            <p className="mt-3 text-gray-600">
              {t("benefits.emptyBody")}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <QuickLink href={L.href("/events")} label={t("benefits.emptyEvents")} />
              <QuickLink href={L.href("/blog")} label={t("benefits.emptyBlog")} />
            </div>
          </div>
        ) : localized ? (
          <BenefitsCatalog
            facets={{ total, fields, districts }}
            locale={{
              text: pickMessages(t, BENEFITS_CATALOG_KEYS),
              labels: benefitFilterLabels(localized),
              dataUrl: localizePath(localeCode, "/data/benefits.json"),
              listPath: listHref,
              langTag: getLocaleLangTag(localeCode),
            }}
          >
            <BenefitCardGrid benefits={pageBenefits} text={pickMessages(t, BENEFITS_CATALOG_KEYS)} />
            {pageCount > 1 ? (
              <ListPagination
                list={BENEFIT_LIST_PAGES}
                currentPage={currentPage}
                pageCount={pageCount}
                label={t("benefits.paginationLabel")}
                text={{ prev: t("list.prev"), next: t("list.next"), pageLabel: t("list.pageLabel") }}
                pageHref={(page) => L.href(getListPagePath(BENEFIT_LIST_PAGES, page))}
              />
            ) : null}
          </BenefitsCatalog>
        ) : (
          <BenefitsCatalog facets={{ total, fields, districts }}>
            <BenefitCardGrid benefits={pageBenefits} />
            {pageCount > 1 ? (
              <ListPagination
                list={BENEFIT_LIST_PAGES}
                currentPage={currentPage}
                pageCount={pageCount}
                label={t("benefits.paginationLabel")}
              />
            ) : null}
          </BenefitsCatalog>
        )}
      </section>
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-full border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50"
    >
      {label}
    </Link>
  );
}
