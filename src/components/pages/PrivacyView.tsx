import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { DocumentHero, DocumentList, DocumentSection } from "@/components/pages/DocumentParts";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata, localizedHref } from "@/lib/i18n-pages";
import { getSourceTranslator, getTranslator } from "@/lib/i18n-store";
import {
  GA_CROSS_BORDER_TRANSFER,
  GA_DATA_SHARING_NOTICE,
  GA_PROCESSING_ENTRUSTMENT,
  GA_RETENTION,
  PREVIOUS_PRIVACY_POLICY,
  PRIVACY_OFFICER_NAME,
  PRIVACY_POLICY_EFFECTIVE_DATE,
  PRIVACY_TRANSLATION_NOTICES,
} from "@/lib/privacy-policy";

export const PRIVACY_PATH = "/privacy/";

const contactEmail = "jin3137@gmail.com";
const contactEmailHref = `mailto:${contactEmail}`;
const correctionUrl = "https://github.com/LeeSungGuk/my-local-info/issues";
const gaOptOutUrl = "https://tools.google.com/dlpage/gaoptout";
const linkClassName = "font-semibold text-sky-700 underline underline-offset-4";

// 개인정보처리방침 페이지. 한국어 경로(src/app/(ko)/privacy)와 외국어 경로(src/app/[lang])가 함께 쓴다.
// 국외 이전·위탁 표의 글은 privacy-policy.ts의 원문을 그대로 키로 번역한다(privacyTranslationSources).
export function buildPrivacyMetadata(localeCode: string): Metadata {
  const t = getTranslator(localeCode);
  return buildLocalizedPageMetadata(localeCode, PRIVACY_PATH, {
    title: t("privacy.metaTitle"),
    description: t("privacy.metaDescription"),
  });
}

export default function PrivacyView({ localeCode }: { localeCode: string }) {
  const t = getTranslator(localeCode);
  const tr = getSourceTranslator(localeCode);
  // 외국어판은 참고용 번역이며 한국어판이 우선한다는 안내(고정 문장, 번역하지 않음)
  const translationNotice = PRIVACY_TRANSLATION_NOTICES[localeCode];
  const emailLink = (
    <a key="email" href={contactEmailHref} className={linkClassName}>
      {contactEmail}
    </a>
  );

  return (
    <div className="site-page min-h-screen">
      <DocumentHero
        borderClassName="border-slate-200"
        badgeBackgroundClassName="bg-slate-100"
        badgeTextClassName="text-slate-700"
        eyebrow={t("privacy.eyebrow")}
        headingLines={[t("privacy.headingLine1"), t("privacy.headingLine2")]}
        lead={t("privacy.lead")}
      >
        {translationNotice ? (
          <p role="note" className="mt-6 max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            {translationNotice.text}{" "}
            <Link href={PRIVACY_PATH} hrefLang="ko" className={linkClassName}>
              {translationNotice.link}
            </Link>
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-2 text-sm text-slate-500">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
            {fillMessage(t("privacy.effectiveDate"), { date: PRIVACY_POLICY_EFFECTIVE_DATE })}
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
            {fillMessage(t("privacy.revisedDate"), { date: PRIVACY_POLICY_EFFECTIVE_DATE })}
          </span>
        </div>
      </DocumentHero>

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <DocumentSection title={t("privacy.directTitle")} description={t("privacy.directDescription")}>
          <DocumentList items={[t("privacy.direct1"), t("privacy.direct2"), t("privacy.direct3")]} />
        </DocumentSection>

        <DocumentSection title={t("privacy.technicalTitle")} description={t("privacy.technicalDescription")}>
          <DocumentList items={[t("privacy.technical1"), t("privacy.technical2"), t("privacy.technical3")]} />
        </DocumentSection>

        <DocumentSection title={t("privacy.infraTitle")} description={t("privacy.infraDescription")}>
          <DocumentList
            items={[
              fillMessage(t("privacy.infraCloudflare"), { service: <strong key="service">Cloudflare Pages</strong> }),
              fillMessage(t("privacy.infraGithub"), { service: <strong key="service">GitHub / GitHub Actions</strong> }),
              t("privacy.infraOverseas"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("privacy.analyticsTitle")} description={t("privacy.analyticsDescription")}>
          <dl className="divide-y divide-slate-100 text-sm leading-7 sm:text-base">
            {GA_CROSS_BORDER_TRANSFER.map((item) => (
              <div key={item.label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="font-semibold text-slate-800">{tr(item.label)}</dt>
                <dd className="text-slate-600">{tr(item.value)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-6 text-slate-500">
            {fillMessage(t("privacy.optOut"), {
              link: (
                <a key="link" href={gaOptOutUrl} target="_blank" rel="noopener noreferrer" className={linkClassName}>
                  {t("privacy.optOutLink")}
                </a>
              ),
            })}
          </p>
        </DocumentSection>

        <DocumentSection title={t("privacy.entrustmentTitle")} description={t("privacy.entrustmentDescription")}>
          <dl className="divide-y divide-slate-100 text-sm leading-7 sm:text-base">
            {GA_PROCESSING_ENTRUSTMENT.map((item) => (
              <div key={item.label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="font-semibold text-slate-800">{tr(item.label)}</dt>
                <dd className="text-slate-600">
                  {tr(item.value)}
                  {item.link && (
                    <>
                      {" "}
                      <a href={item.link.href} target="_blank" rel="noopener noreferrer" className={linkClassName}>
                        {tr(item.link.label)}
                      </a>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <DocumentList
            className="mt-4"
            items={[t("privacy.entrustmentOverseas"), tr(GA_DATA_SHARING_NOTICE), t("privacy.entrustmentChanges")]}
          />
        </DocumentSection>

        <DocumentSection title={t("privacy.cookiesTitle")} description={t("privacy.cookiesDescription")}>
          <DocumentList
            items={[
              t("privacy.cookies1"),
              t("privacy.cookies2"),
              t("privacy.cookies3"),
              t("privacy.cookies4"),
              t("privacy.cookies5"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("privacy.retentionTitle")} description={t("privacy.retentionDescription")}>
          <DocumentList
            items={[
              t("privacy.retention1"),
              t("privacy.retention2"),
              fillMessage(t("privacy.retentionAnalytics"), { retention: tr(GA_RETENTION) }),
              t("privacy.retentionFuture"),
            ]}
          />
        </DocumentSection>

        <DocumentSection title={t("privacy.rightsTitle")} description={t("privacy.rightsDescription")}>
          <DocumentList
            items={[
              t("privacy.rights1"),
              t("privacy.rights2"),
              fillMessage(t("privacy.rightsContact"), {
                contactPage: (
                  <Link key="contactPage" href={localizedHref(localeCode, "/contact")} className={linkClassName}>
                    {t("privacy.contactPageLink")}
                  </Link>
                ),
              }),
            ]}
          />
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            <p className="font-semibold text-slate-900">{t("privacy.officerTitle")}</p>
            <dl className="mt-2 grid grid-cols-[4rem_1fr] gap-x-4 gap-y-1">
              <dt className="text-slate-500">{t("privacy.officerName")}</dt>
              <dd>{PRIVACY_OFFICER_NAME}</dd>
              <dt className="text-slate-500">{t("privacy.officerEmail")}</dt>
              <dd>{emailLink}</dd>
            </dl>
          </div>
          <div className="mt-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-sm leading-6 text-slate-700">
            {fillMessage(t("privacy.operatorEmail"), { email: emailLink })}
          </div>
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            {fillMessage(t("privacy.correctionChannel"), {
              issues: (
                <a key="issues" href={correctionUrl} target="_blank" rel="noopener noreferrer" className={linkClassName}>
                  GitHub Issues
                </a>
              ),
            })}
          </div>
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            {fillMessage(t("privacy.disclosureGuide"), {
              disclosure: (
                <Link key="disclosure" href={localizedHref(localeCode, "/disclosure")} className={linkClassName}>
                  {t("nav.disclosure")}
                </Link>
              ),
            })}
          </div>
        </DocumentSection>

        <DocumentSection
          title={t("privacy.changesTitle")}
          description={formatMessage(t("privacy.changesDescription"), { date: PRIVACY_POLICY_EFFECTIVE_DATE })}
        >
          <p className="text-sm leading-7 text-slate-600 sm:text-base">{t("privacy.previousIntro")}</p>
          <DocumentList
            className="mt-3"
            items={[
              <Link
                key="previous"
                href={localizedHref(localeCode, PREVIOUS_PRIVACY_POLICY.path)}
                className={linkClassName}
              >
                {fillMessage(t("privacy.previousPeriod"), {
                  start: PREVIOUS_PRIVACY_POLICY.startDate,
                  end: PREVIOUS_PRIVACY_POLICY.endDate,
                })}
              </Link>,
            ]}
          />
        </DocumentSection>
      </section>
    </div>
  );
}
