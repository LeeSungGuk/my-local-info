import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { DocumentHero, DocumentList, DocumentSection } from "@/components/pages/DocumentParts";
import { fillMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata, localizedHref } from "@/lib/i18n-pages";
import { getTranslator } from "@/lib/i18n-store";

export const CONTACT_PATH = "/contact/";

const contactEmail = "jin3137@gmail.com";
const contactEmailHref = `mailto:${contactEmail}`;
const issuesUrl = "https://github.com/LeeSungGuk/my-local-info/issues";

const relatedLinkClassName =
  "inline-flex rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

// 문의 및 정정 요청 페이지. 한국어 경로(src/app/(ko)/contact)와 외국어 경로(src/app/[lang])가 함께 쓴다.
export function buildContactMetadata(localeCode: string): Metadata {
  const t = getTranslator(localeCode);
  return buildLocalizedPageMetadata(localeCode, CONTACT_PATH, {
    title: t("contact.metaTitle"),
    description: t("contact.metaDescription"),
  });
}

export default function ContactView({ localeCode }: { localeCode: string }) {
  const t = getTranslator(localeCode);

  return (
    <div className="site-page min-h-screen">
      <DocumentHero
        borderClassName="border-sky-100"
        badgeBackgroundClassName="bg-sky-100"
        badgeTextClassName="text-sky-700"
        eyebrow={t("contact.eyebrow")}
        headingLines={[t("contact.headingLine1"), t("contact.headingLine2")]}
        lead={t("contact.lead")}
      />

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <DocumentSection title={t("contact.channelsTitle")} description={t("contact.channelsDescription")}>
          <div className="space-y-3">
            <div className="rounded-2xl border border-sky-100 bg-sky-50/80 p-5 text-sm leading-7 text-slate-700 sm:text-base">
              {fillMessage(t("contact.officialEmail"), {
                email: (
                  <a key="email" href={contactEmailHref} className="font-semibold text-sky-700 underline underline-offset-4">
                    {contactEmail}
                  </a>
                ),
              })}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-700 sm:text-base">
              {fillMessage(t("contact.secondaryChannel"), {
                issues: (
                  <a
                    key="issues"
                    href={issuesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-sky-700 underline underline-offset-4"
                  >
                    GitHub Issues
                  </a>
                ),
              })}
            </div>
          </div>
        </DocumentSection>

        <DocumentSection title={t("contact.requestsTitle")} description={t("contact.requestsDescription")}>
          <DocumentList
            items={[t("contact.request1"), t("contact.request2"), t("contact.request3"), t("contact.request4")]}
          />
        </DocumentSection>

        <DocumentSection title={t("contact.detailsTitle")} description={t("contact.detailsDescription")}>
          <DocumentList items={[t("contact.detail1"), t("contact.detail2"), t("contact.detail3"), t("contact.detail4")]} />
        </DocumentSection>

        <DocumentSection title={t("contact.cautionTitle")} description={t("contact.cautionDescription")}>
          <DocumentList items={[t("contact.caution1"), t("contact.caution2"), t("contact.caution3")]} />
        </DocumentSection>

        <DocumentSection title={t("contact.relatedTitle")} description={t("contact.relatedDescription")}>
          <div className="flex flex-wrap gap-3">
            <Link href={localizedHref(localeCode, "/privacy")} className={relatedLinkClassName}>
              {t("nav.privacy")}
            </Link>
            <Link href={localizedHref(localeCode, "/notice")} className={relatedLinkClassName}>
              {t("nav.notice")}
            </Link>
            <Link href={localizedHref(localeCode, "/disclosure")} className={relatedLinkClassName}>
              {t("nav.disclosure")}
            </Link>
          </div>
        </DocumentSection>
      </section>
    </div>
  );
}
