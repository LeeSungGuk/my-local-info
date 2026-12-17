import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/page-metadata";
import {
  GA_CROSS_BORDER_TRANSFER,
  GA_DATA_SHARING_NOTICE,
  GA_PROCESSING_ENTRUSTMENT,
  GA_RETENTION,
  PREVIOUS_PRIVACY_POLICY,
  PRIVACY_OFFICER_NAME,
  PRIVACY_POLICY_EFFECTIVE_DATE,
} from "@/lib/privacy-policy";

const contactEmail = "jin3137@gmail.com";
const contactEmailHref = `mailto:${contactEmail}`;
const correctionUrl = "https://github.com/LeeSungGuk/my-local-info/issues";
const gaOptOutUrl = "https://tools.google.com/dlpage/gaoptout";

export const metadata: Metadata = buildPageMetadata({
  title: "개인정보처리방침",
  description:
    "서울시티 서비스의 개인정보 처리 범위와 기술 로그 처리, Google Analytics 4 방문 통계와 국외 이전, 인프라 사용 기준을 안내합니다.",
});

export default function PrivacyPage() {
  return (
    <div className="site-page min-h-screen">
      <section className="border-b border-slate-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-700">
            개인정보처리방침
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            현재 운영 기준의 개인정보 처리 범위를
            <br />
            분명하게 안내합니다
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
            서울시티는 공공데이터 기반 정보 서비스로 운영되며, 현재 회원가입,
            댓글, 문의폼, 결제 기능을 두고 있지 않습니다. 이 문서는 현재 공개
            운영 기준에서 어떤 정보가 처리될 수 있는지와, 외부 인프라와 방문
            통계 도구 사용 범위를 함께 설명합니다.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-sm text-slate-500">
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
              시행일 {PRIVACY_POLICY_EFFECTIVE_DATE}
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
              최종 기준일 {PRIVACY_POLICY_EFFECTIVE_DATE}
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6 sm:py-16">
        <PolicySection
          title="1. 직접 수집하는 개인정보"
          description="현재 서비스는 이용자가 직접 입력하는 개인정보를 받지 않습니다."
        >
          <ul className="space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>회원가입, 로그인, 댓글, 문의폼, 결제 기능을 운영하지 않습니다.</li>
            <li>이용자 이름, 이메일, 전화번호, 주소를 직접 입력받지 않습니다.</li>
            <li>따라서 서울시티가 별도 데이터베이스에 이용자 개인정보를 저장하는 구조는 현재 없습니다.</li>
          </ul>
        </PolicySection>

        <PolicySection
          title="2. 기술적으로 처리될 수 있는 정보"
          description="다만 웹사이트 제공 과정에서 인프라 수준의 기술 정보가 생성될 수 있습니다."
        >
          <ul className="space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>접속 시각, IP 주소, 브라우저·기기 정보, 요청 URL, 오류 기록 같은 접속 로그가 호스팅 및 보안 목적 범위에서 생성될 수 있습니다.</li>
            <li>이 정보는 서비스 안정성 확보, 오류 대응, 비정상 접근 방지, 배포 점검 같은 운영 목적에 한해 제한적으로 처리됩니다.</li>
            <li>서울시티 운영자가 직접 수집하지 않더라도, 인프라 제공사 수준에서 기술 로그가 처리될 수 있습니다.</li>
          </ul>
        </PolicySection>

        <PolicySection
          title="3. 외부 서비스 및 국외 처리 가능성"
          description="현재 서비스는 다음 인프라를 사용하고 있습니다."
        >
          <ul className="space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>
              <strong>Cloudflare Pages</strong>: 정적 사이트 호스팅과 전송
              경로를 제공합니다.
            </li>
            <li>
              <strong>GitHub / GitHub Actions</strong>: 소스 저장소 관리와
              자동 배포, 데이터 동기화 작업에 사용됩니다.
            </li>
            <li>
              위 서비스는 해외 인프라를 포함할 수 있으므로, 접속 로그나 배포
              관련 기술 정보가 국외 서버를 거쳐 처리될 가능성이 있습니다.
            </li>
          </ul>
        </PolicySection>

        <PolicySection
          title="4. 방문 통계(Google Analytics 4)와 국외 이전"
          description="서울시티는 2026-04-17부터 모든 페이지에 Google Analytics 4(GA4) 태그를 넣어 방문 통계를 모으고 있습니다. 이 과정에서 아래 정보가 Google로 전송되며, 국외 서버에서 처리될 수 있습니다. 이 전송은 5절의 개인정보 처리업무 위탁에 따른 국외 처리위탁입니다."
        >
          <dl className="divide-y divide-slate-100 text-sm leading-7 sm:text-base">
            {GA_CROSS_BORDER_TRANSFER.map((item) => (
              <div key={item.label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="font-semibold text-slate-800">{item.label}</dt>
                <dd className="text-slate-600">{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-6 text-slate-500">
            차단 부가기능:{" "}
            <a
              href={gaOptOutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sky-700 underline underline-offset-4"
            >
              Google 애널리틱스 차단 브라우저 부가기능
            </a>
          </p>
        </PolicySection>

        <PolicySection
          title="5. 개인정보 처리업무의 위탁"
          description="서울시티는 방문 통계를 위해 아래와 같이 개인정보 처리업무를 위탁하고 있습니다."
        >
          <dl className="divide-y divide-slate-100 text-sm leading-7 sm:text-base">
            {GA_PROCESSING_ENTRUSTMENT.map((item) => (
              <div key={item.label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="font-semibold text-slate-800">{item.label}</dt>
                <dd className="text-slate-600">
                  {item.value}
                  {item.link && (
                    <>
                      {" "}
                      <a
                        href={item.link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-sky-700 underline underline-offset-4"
                      >
                        {item.link.label}
                      </a>
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>수탁자는 국외에 있습니다. 이전되는 정보, 국가, 시기와 방법, 보유·이용 기간은 4절에 적습니다.</li>
            <li>{GA_DATA_SHARING_NOTICE}</li>
            <li>위탁하는 업무의 내용이나 수탁자가 바뀌거나, GA4의 보관 기간이나 데이터 공유 설정을 바꾸면 이 방침을 바로 고쳐 공개합니다.</li>
          </ul>
        </PolicySection>

        <PolicySection
          title="6. 쿠키와 광고"
          description="현재 쿠키를 쓰는 분석·광고 도구는 GA4뿐이며, AdSense 광고와 제휴 링크는 운영하지 않습니다."
        >
          <ul className="space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>GA4는 방문자를 구분하고 방문 흐름을 이어 보기 위해 브라우저에 쿠키(_ga, _ga_로 시작하는 이름)를 저장합니다. Google이 정한 기본 만료 기간은 2년입니다.</li>
            <li>브라우저 설정에서 쿠키를 지우거나 차단할 수 있습니다.</li>
            <li>현재 사이트에는 제휴 링크가 없습니다.</li>
            <li>Google AdSense는 현재 실제 운영 기준으로 활성화하지 않았습니다.</li>
            <li>향후 AdSense 광고나 제휴 링크를 도입하면, 관련 쿠키 사용과 국외 이전 가능성을 포함해 이 방침을 먼저 갱신한 뒤 적용합니다.</li>
          </ul>
        </PolicySection>

        <PolicySection
          title="7. 보유기간과 파기"
          description="서울시티가 직접 보유하는 이용자 개인정보 저장소는 현재 없습니다."
        >
          <ul className="space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>직접 수집한 회원 정보나 문의 내역을 별도 보관하지 않습니다.</li>
            <li>기술 로그의 보유기간은 Cloudflare, GitHub 등 실제 인프라 제공사의 정책과 운영 환경에 따라 달라질 수 있습니다.</li>
            <li>GA4 방문 통계: {GA_RETENTION} (4절의 보유·이용 기간과 같습니다)</li>
            <li>향후 직접 수집 기능이 추가될 경우, 수집 항목과 보유기간을 이 방침에 구체적으로 반영합니다.</li>
          </ul>
        </PolicySection>

        <PolicySection
          title="8. 이용자 권리와 문의"
          description="개인정보 또는 데이터 정정 관련 요청은 공개 운영 기준에 맞게 접수합니다."
        >
          <ul className="space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>개인정보 관련 문의, 데이터 정정, 삭제 요청은 운영 이메일로 먼저 접수할 수 있습니다.</li>
            <li>공개 이슈는 보조 채널이므로, 이름, 연락처, 주민등록번호, 상세 주소 같은 개인정보를 남기지 마십시오.</li>
            <li>
              정정 요청 안내는{" "}
              <Link href="/contact" className="font-semibold text-sky-700 underline underline-offset-4">
                문의 및 정정 요청 페이지
              </Link>
              에서 함께 확인할 수 있습니다.
            </li>
          </ul>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            <p className="font-semibold text-slate-900">개인정보 보호책임자</p>
            <dl className="mt-2 grid grid-cols-[4rem_1fr] gap-x-4 gap-y-1">
              <dt className="text-slate-500">성명</dt>
              <dd>{PRIVACY_OFFICER_NAME}</dd>
              <dt className="text-slate-500">이메일</dt>
              <dd>
                <a
                  href={contactEmailHref}
                  className="font-semibold text-sky-700 underline underline-offset-4"
                >
                  {contactEmail}
                </a>
              </dd>
            </dl>
          </div>
          <div className="mt-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-sm leading-6 text-slate-700">
            운영 이메일:{" "}
            <a
              href={contactEmailHref}
              className="font-semibold text-sky-700 underline underline-offset-4"
            >
              {contactEmail}
            </a>
          </div>
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            보조 정정 채널:{" "}
            <a
              href={correctionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sky-700 underline underline-offset-4"
            >
              GitHub Issues
            </a>
          </div>
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
            광고·분석 도구 사용 현황과 도입 시 변경 기준은{" "}
            <Link
              href="/disclosure"
              className="font-semibold text-sky-700 underline underline-offset-4"
            >
              광고·분석 고지
            </Link>
            에서 안내합니다.
          </div>
        </PolicySection>

        <PolicySection
          title="9. 개인정보처리방침의 변경"
          description={`이 개인정보처리방침은 ${PRIVACY_POLICY_EFFECTIVE_DATE}부터 적용됩니다.`}
        >
          <p className="text-sm leading-7 text-slate-600 sm:text-base">
            이전의 개인정보처리방침은 아래에서 확인할 수 있습니다.
          </p>
          <ul className="mt-3 space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            <li>
              <Link
                href={PREVIOUS_PRIVACY_POLICY.path}
                className="font-semibold text-sky-700 underline underline-offset-4"
              >
                {PREVIOUS_PRIVACY_POLICY.startDate} ~ {PREVIOUS_PRIVACY_POLICY.endDate} 적용
              </Link>
            </li>
          </ul>
        </PolicySection>
      </section>
    </div>
  );
}

function PolicySection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
        {description}
      </p>
      <div className="mt-5">{children}</div>
    </section>
  );
}
