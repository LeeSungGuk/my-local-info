export const PRIVACY_POLICY_EFFECTIVE_DATE = "2026-12-04";

export const PENDING_POLICY_VALUE = "확인 후 기재";

type GaTransferItem = {
  label: string;
  value: string;
  article28_8Paragraph2Item?: 1 | 2 | 3 | 4 | 5;
};

export const GA_TRUSTEE = "Google LLC";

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
  { label: "보유·이용 기간", value: PENDING_POLICY_VALUE, article28_8Paragraph2Item: 4 },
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
  { label: "재수탁자와 재위탁 업무", value: PENDING_POLICY_VALUE, article26Paragraph2Item: "수탁자" },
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
