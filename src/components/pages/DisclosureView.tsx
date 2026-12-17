import type { Metadata } from "next";
import { DocumentHero, DocumentList, DocumentSection } from "@/components/pages/DocumentParts";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getTranslator } from "@/lib/i18n-store";

export const DISCLOSURE_PATH = "/disclosure/";

// 광고·분석 고지 페이지. 한국어 경로(src/app/(ko)/disclosure)와 외국어 경로(src/app/[lang])가 함께 쓴다.
export function buildDisclosureMetadata(localeCode: string): Metadata {
  const t = getTranslator(localeCode);
  return buildLocalizedPageMetadata(localeCode, DISCLOSURE_PATH, {
    title: t("disclosure.metaTitle"),
    description: t("disclosure.metaDescription"),
  });
}

export default function DisclosureView({ localeCode }: { localeCode: string }) {
  const t = getTranslator(localeCode);

  return (
    <div className="site-page min-h-screen">
      <DocumentHero
        borderClassName="border-blue-100"
        badgeBackgroundClassName="bg-blue-100"
        badgeTextClassName="text-blue-700"
        eyebrow={t("disclosure.eyebrow")}
        headingLines={[t("disclosure.headingLine1"), t("disclosure.headingLine2")]}
        lead={t("disclosure.lead")}
      />

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <DocumentSection title={t("disclosure.currentTitle")} description={t("disclosure.currentDescription")}>
          <DocumentList
            items={[
              t("disclosure.current1"),
              t("disclosure.current2"),
              t("disclosure.current3"),
              t("disclosure.current4"),
              t("disclosure.current5"),
              t("disclosure.current6"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("disclosure.futureTitle")} description={t("disclosure.futureDescription")}>
          <DocumentList items={[t("disclosure.future1"), t("disclosure.future2")]} />
        </DocumentSection>

        <DocumentSection title={t("disclosure.labelingTitle")} description={t("disclosure.labelingDescription")}>
          <DocumentList
            items={[
              t("disclosure.labeling1"),
              t("disclosure.labeling2"),
              t("disclosure.labeling3"),
              t("disclosure.labeling4"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("disclosure.updatesTitle")} description={t("disclosure.updatesDescription")}>
          <DocumentList
            items={[
              t("disclosure.update1"),
              t("disclosure.update2"),
              t("disclosure.update3"),
              t("disclosure.update4"),
              t("disclosure.update5"),
            ]}
          />
        </DocumentSection>
      </section>
    </div>
  );
}
