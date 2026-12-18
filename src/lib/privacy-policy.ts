export const PRIVACY_POLICY_EFFECTIVE_DATE = "2026-12-05";

export const PRIVACY_OFFICER_NAME = "이성국";

// 외국어판 개인정보처리방침 맨 위 안내. 번역하지 않고 언어마다 고정한다(번역문이 이 안내를 바꾸면 안 되므로).
// 뜻: "이 페이지는 참고용 번역입니다. 번역과 한국어판이 다르면 한국어판이 우선합니다." 링크는 한국어판으로 간다.
export const PRIVACY_TRANSLATION_NOTICES: Record<string, { text: string; link: string }> = {
  en: {
    text: "This page is a translation for reference only. If the translation differs from the Korean version, the Korean version prevails.",
    link: "Read the Korean version",
  },
  ja: {
    text: "このページは参考用の翻訳です。翻訳と韓国語版の内容が異なる場合は、韓国語版が優先されます。",
    link: "韓国語版を見る",
  },
  "zh-hans": {
    text: "本页面为参考译文。译文与韩文版内容不一致时，以韩文版为准。",
    link: "查看韩文版",
  },
  "zh-hant": {
    text: "本頁面為參考譯文。譯文與韓文版內容不一致時，以韓文版為準。",
    link: "查看韓文版",
  },
};

type PolicyLink = { label: string; href: string };

type GaTransferItem = {
  label: string;
  value: string;
  article28_8Paragraph2Item?: 1 | 2 | 3 | 4 | 5;
};

export const GA_TRUSTEE = "Google LLC";

export const GA_SETTINGS = {
  eventDataRetentionMonths: 2,
  userDataRetentionMonths: 14,
  dataProcessingTerms: {
    label: "Google Ads 데이터 처리 약관(Google Ads Data Processing Terms)",
    href: "https://business.safety.google/adsprocessorterms/",
  },
  dataProcessingTermsAcceptedOn: "2024-12-18",
  subprocessors: {
    label: "Google Ads Data Processing Terms - Subprocessor Information",
    href: "https://business.safety.google/adssubprocessors/",
  },
} as const satisfies {
  eventDataRetentionMonths: number;
  userDataRetentionMonths: number;
  dataProcessingTerms: PolicyLink;
  dataProcessingTermsAcceptedOn: string;
  subprocessors: PolicyLink;
};

export const GA_RETENTION = `방문자 구분 값(쿠키)에 연결된 사용자 단위 정보는 ${GA_SETTINGS.userDataRetentionMonths}개월, 페이지 조회 같은 이벤트 단위 정보는 ${GA_SETTINGS.eventDataRetentionMonths}개월이 지나면 Google이 매월 자동으로 삭제합니다. 같은 방문자가 다시 방문하면 그 방문자 구분 값의 보관 기간은 그때부터 다시 시작합니다. 합산된 방문 통계(GA4 표준 집계 보고서)는 이 보관 기간과 관계없이 남습니다.`;

export const GA_DATA_SHARING_NOTICE =
  "Google이 이 정보를 Google 자체 제품과 서비스 개선에 쓰도록 하는 GA4 데이터 공유 설정(“Google 제품 및 서비스”)은 끄고 있습니다.";

export const GA_CROSS_BORDER_TRANSFER: GaTransferItem[] = [
  {
    label: "국외 이전의 근거",
    value:
      "개인정보 보호법 제28조의8 제1항 제3호 가목(정보주체와의 계약의 체결 및 이행을 위하여 개인정보의 처리위탁·보관이 필요한 경우로서, 같은 조 제2항 각 호의 사항을 개인정보 처리방침에 공개한 경우)",
  },
  {
    label: "이전되는 정보",
    value:
      "방문한 페이지 주소와 제목, 직전에 본 페이지 주소(유입 경로), 방문 시각, IP 주소와 이를 바탕으로 추정한 대략적인 지역, 기기·브라우저·운영체제 종류, 화면 해상도, 언어 설정, 쿠키에 저장된 방문자 구분 값",
    article28_8Paragraph2Item: 1,
  },
  {
    label: "이전되는 국가",
    value:
      "Google은 전 세계에 서버를 두고 있어 이용자가 사는 나라 밖의 서버에서 정보를 처리할 수 있다고 밝히고 있습니다. 특정 국가는 공개하지 않습니다.",
    article28_8Paragraph2Item: 2,
  },
  {
    label: "이전 시기와 방법",
    value:
      "이용자가 서울시티 페이지를 열 때마다 브라우저가 Google 서버로 인터넷을 통해 전송합니다.",
    article28_8Paragraph2Item: 2,
  },
  {
    label: "이전받는 자",
    value: `${GA_TRUSTEE} (개인정보 문의: googlekrsupport@google.com)`,
    article28_8Paragraph2Item: 3,
  },
  { label: "이용 목적", value: "방문 통계와 이용 흐름 분석", article28_8Paragraph2Item: 4 },
  { label: "보유·이용 기간", value: GA_RETENTION, article28_8Paragraph2Item: 4 },
  {
    label: "거부 방법과 효과",
    value:
      "브라우저 설정에서 쿠키를 차단하거나 Google 애널리틱스 차단 브라우저 부가기능을 설치하면 전송을 막을 수 있습니다. 거부해도 서울시티의 모든 페이지를 그대로 이용할 수 있습니다.",
    article28_8Paragraph2Item: 5,
  },
];

type GaEntrustmentItem = {
  label: string;
  value: string;
  link?: PolicyLink;
  article26Paragraph2Item?: "수탁자" | "위탁하는 업무의 내용";
};

export const GA_PROCESSING_ENTRUSTMENT: GaEntrustmentItem[] = [
  {
    label: "위탁받는 자(수탁자)",
    value: `${GA_TRUSTEE} (4절의 이전받는 자와 같습니다)`,
    article26Paragraph2Item: "수탁자",
  },
  {
    label: "위탁하는 업무의 내용",
    value: "Google Analytics 4를 통한 방문 통계 수집과 분석",
    article26Paragraph2Item: "위탁하는 업무의 내용",
  },
  {
    label: "재수탁자와 재위탁 업무",
    value: "Google이 공개하는 하위 처리자 목록에서 확인할 수 있습니다.",
    link: GA_SETTINGS.subprocessors,
    article26Paragraph2Item: "수탁자",
  },
  {
    label: "위탁 문서",
    value: `${GA_SETTINGS.dataProcessingTermsAcceptedOn}에 Google의 데이터 처리 약관에 동의해 위탁 내용을 문서로 정했습니다. Google은 이 약관의 적용 서비스에 Google Analytics를 넣고 있습니다.`,
    link: GA_SETTINGS.dataProcessingTerms,
  },
];

export const PREVIOUS_PRIVACY_POLICY = {
  path: "/privacy/2026-04-14/",
  startDate: "2026-04-14",
  endDate: getPreviousDay(PRIVACY_POLICY_EFFECTIVE_DATE),
};

export function getPreviousDay(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
