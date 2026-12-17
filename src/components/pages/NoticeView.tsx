import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { DocumentHero, DocumentList, DocumentSection } from "@/components/pages/DocumentParts";
import { fillMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata, localizedHref } from "@/lib/i18n-pages";
import { getTranslator } from "@/lib/i18n-store";

export const NOTICE_PATH = "/notice/";

const contactEmail = "jin3137@gmail.com";
const contactEmailHref = `mailto:${contactEmail}`;
const correctionUrl = "https://github.com/LeeSungGuk/my-local-info/issues";

// 서비스 안내 페이지. 한국어 경로(src/app/(ko)/notice)와 외국어 경로(src/app/[lang])가 함께 쓴다.
export function buildNoticeMetadata(localeCode: string): Metadata {
  const t = getTranslator(localeCode);
  return buildLocalizedPageMetadata(localeCode, NOTICE_PATH, {
    title: t("notice.metaTitle"),
    description: t("notice.metaDescription"),
  });
}

export default function NoticeView({ localeCode }: { localeCode: string }) {
  const t = getTranslator(localeCode);
  const linkClassName = "font-semibold text-sky-700 underline underline-offset-4";

  return (
    <div className="site-page min-h-screen">
      <DocumentHero
        borderClassName="border-sky-100"
        badgeBackgroundClassName="bg-sky-100"
        badgeTextClassName="text-sky-700"
        eyebrow={t("notice.eyebrow")}
        headingLines={[t("notice.headingLine1"), t("notice.headingLine2")]}
        lead={t("notice.lead")}
      />

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <DocumentSection title={t("notice.servicesTitle")} description={t("notice.servicesDescription")}>
          <DocumentList
            items={[t("notice.service1"), t("notice.service2"), t("notice.service3"), t("notice.service4")]}
          />
        </DocumentSection>

        <DocumentSection title={t("notice.sourcesTitle")} description={t("notice.sourcesDescription")}>
          <DocumentList
            items={[
              t("notice.source1"),
              t("notice.source2"),
              t("notice.source3"),
              t("notice.source4"),
              t("notice.source5"),
              t("notice.source6"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("notice.blogTitle")} description={t("notice.blogDescription")}>
          <DocumentList items={[t("notice.blog1"), t("notice.blog2"), t("notice.blog3")]} />
        </DocumentSection>

        <DocumentSection title={t("notice.disclaimerTitle")} description={t("notice.disclaimerDescription")}>
          <DocumentList
            items={[
              t("notice.disclaimer1"),
              t("notice.disclaimer2"),
              t("notice.disclaimer3"),
              t("notice.disclaimer4"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("notice.attributionTitle")} description={t("notice.attributionDescription")}>
          <DocumentList items={[t("notice.attribution1"), t("notice.attribution2"), t("notice.attribution3")]} />
        </DocumentSection>

        <DocumentSection title={t("notice.correctionsTitle")} description={t("notice.correctionsDescription")}>
          <DocumentList items={[t("notice.correction1"), t("notice.correction2"), t("notice.correction3")]} />
          <div className="mt-5 rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-sm leading-6 text-slate-700">
            {fillMessage(t("notice.officialEmail"), {
              email: (
                <a key="email" href={contactEmailHref} className={linkClassName}>
                  {contactEmail}
                </a>
              ),
            })}
          </div>
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            {fillMessage(t("notice.contactGuide"), {
              contactPage: (
                <Link key="contactPage" href={localizedHref(localeCode, "/contact")} className={linkClassName}>
                  {t("notice.contactPageLink")}
                </Link>
              ),
              issues: (
                <a key="issues" href={correctionUrl} target="_blank" rel="noopener noreferrer" className={linkClassName}>
                  GitHub Issues
                </a>
              ),
            })}
          </div>
        </DocumentSection>
      </section>
    </div>
  );
}
