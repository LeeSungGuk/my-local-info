// 개인정보처리방침 페이지(/privacy/) 글자. 국외 이전·위탁 표의 글은 src/lib/privacy-policy.ts에 있다.
export const PRIVACY_MESSAGES = {
  "privacy.metaTitle": "개인정보처리방침",
  "privacy.metaDescription":
    "서울시티 서비스의 개인정보 처리 범위와 기술 로그 처리, Google Analytics 4 방문 통계와 국외 이전, 인프라 사용 기준을 안내합니다.",
  "privacy.eyebrow": "개인정보처리방침",
  "privacy.headingLine1": "현재 운영 기준의 개인정보 처리 범위를",
  "privacy.headingLine2": "분명하게 안내합니다",
  "privacy.lead":
    "서울시티는 공공데이터 기반 정보 서비스로 운영되며, 현재 회원가입, 댓글, 문의폼, 결제 기능을 두고 있지 않습니다. 이 문서는 현재 공개 운영 기준에서 어떤 정보가 처리될 수 있는지와, 외부 인프라와 방문 통계 도구 사용 범위를 함께 설명합니다.",
  "privacy.effectiveDate": "시행일 {date}",
  "privacy.revisedDate": "최종 기준일 {date}",

  "privacy.directTitle": "1. 직접 수집하는 개인정보",
  "privacy.directDescription": "현재 서비스는 이용자가 직접 입력하는 개인정보를 받지 않습니다.",
  "privacy.direct1": "회원가입, 로그인, 댓글, 문의폼, 결제 기능을 운영하지 않습니다.",
  "privacy.direct2": "이용자 이름, 이메일, 전화번호, 주소를 직접 입력받지 않습니다.",
  "privacy.direct3": "따라서 서울시티가 별도 데이터베이스에 이용자 개인정보를 저장하는 구조는 현재 없습니다.",

  "privacy.technicalTitle": "2. 기술적으로 처리될 수 있는 정보",
  "privacy.technicalDescription": "다만 웹사이트 제공 과정에서 인프라 수준의 기술 정보가 생성될 수 있습니다.",
  "privacy.technical1":
    "접속 시각, IP 주소, 브라우저·기기 정보, 요청 URL, 오류 기록 같은 접속 로그가 호스팅 및 보안 목적 범위에서 생성될 수 있습니다.",
  "privacy.technical2":
    "이 정보는 서비스 안정성 확보, 오류 대응, 비정상 접근 방지, 배포 점검 같은 운영 목적에 한해 제한적으로 처리됩니다.",
  "privacy.technical3": "서울시티 운영자가 직접 수집하지 않더라도, 인프라 제공사 수준에서 기술 로그가 처리될 수 있습니다.",

  "privacy.infraTitle": "3. 외부 서비스 및 국외 처리 가능성",
  "privacy.infraDescription": "현재 서비스는 다음 인프라를 사용하고 있습니다.",
  "privacy.infraCloudflare": "{service}: 정적 사이트 호스팅과 전송 경로를 제공합니다.",
  "privacy.infraGithub": "{service}: 소스 저장소 관리와 자동 배포, 데이터 동기화 작업에 사용됩니다.",
  "privacy.infraOverseas":
    "위 서비스는 해외 인프라를 포함할 수 있으므로, 접속 로그나 배포 관련 기술 정보가 국외 서버를 거쳐 처리될 가능성이 있습니다.",

  "privacy.analyticsTitle": "4. 방문 통계(Google Analytics 4)와 국외 이전",
  "privacy.analyticsDescription":
    "서울시티는 2026-04-17부터 모든 페이지에 Google Analytics 4(GA4) 태그를 넣어 방문 통계를 모으고 있습니다. 이 과정에서 아래 정보가 Google로 전송되며, 국외 서버에서 처리될 수 있습니다. 이 전송은 5절의 개인정보 처리업무 위탁에 따른 국외 처리위탁입니다.",
  "privacy.optOut": "차단 부가기능: {link}",
  "privacy.optOutLink": "Google 애널리틱스 차단 브라우저 부가기능",

  "privacy.entrustmentTitle": "5. 개인정보 처리업무의 위탁",
  "privacy.entrustmentDescription": "서울시티는 방문 통계를 위해 아래와 같이 개인정보 처리업무를 위탁하고 있습니다.",
  "privacy.entrustmentOverseas": "수탁자는 국외에 있습니다. 이전되는 정보, 국가, 시기와 방법, 보유·이용 기간은 4절에 적습니다.",
  "privacy.entrustmentChanges":
    "위탁하는 업무의 내용이나 수탁자가 바뀌거나, GA4의 보관 기간이나 데이터 공유 설정을 바꾸면 이 방침을 바로 고쳐 공개합니다.",

  "privacy.cookiesTitle": "6. 쿠키와 광고",
  "privacy.cookiesDescription": "현재 쿠키를 쓰는 분석·광고 도구는 GA4뿐이며, AdSense 광고와 제휴 링크는 운영하지 않습니다.",
  "privacy.cookies1":
    "GA4는 방문자를 구분하고 방문 흐름을 이어 보기 위해 브라우저에 쿠키(_ga, _ga_로 시작하는 이름)를 저장합니다. Google이 정한 기본 만료 기간은 2년입니다.",
  "privacy.cookies2": "브라우저 설정에서 쿠키를 지우거나 차단할 수 있습니다.",
  "privacy.cookies3": "현재 사이트에는 제휴 링크가 없습니다.",
  "privacy.cookies4": "Google AdSense는 현재 실제 운영 기준으로 활성화하지 않았습니다.",
  "privacy.cookies5":
    "향후 AdSense 광고나 제휴 링크를 도입하면, 관련 쿠키 사용과 국외 이전 가능성을 포함해 이 방침을 먼저 갱신한 뒤 적용합니다.",

  "privacy.retentionTitle": "7. 보유기간과 파기",
  "privacy.retentionDescription": "서울시티가 직접 보유하는 이용자 개인정보 저장소는 현재 없습니다.",
  "privacy.retention1": "직접 수집한 회원 정보나 문의 내역을 별도 보관하지 않습니다.",
  "privacy.retention2":
    "기술 로그의 보유기간은 Cloudflare, GitHub 등 실제 인프라 제공사의 정책과 운영 환경에 따라 달라질 수 있습니다.",
  "privacy.retentionAnalytics": "GA4 방문 통계: {retention} (4절의 보유·이용 기간과 같습니다)",
  "privacy.retentionFuture": "향후 직접 수집 기능이 추가될 경우, 수집 항목과 보유기간을 이 방침에 구체적으로 반영합니다.",

  "privacy.rightsTitle": "8. 이용자 권리와 문의",
  "privacy.rightsDescription": "개인정보 또는 데이터 정정 관련 요청은 공개 운영 기준에 맞게 접수합니다.",
  "privacy.rights1": "개인정보 관련 문의, 데이터 정정, 삭제 요청은 운영 이메일로 먼저 접수할 수 있습니다.",
  "privacy.rights2":
    "공개 이슈는 보조 채널이므로, 이름, 연락처, 주민등록번호, 상세 주소 같은 개인정보를 남기지 마십시오.",
  "privacy.rightsContact": "정정 요청 안내는 {contactPage}에서 함께 확인할 수 있습니다.",
  "privacy.contactPageLink": "문의 및 정정 요청 페이지",
  "privacy.officerTitle": "개인정보 보호책임자",
  "privacy.officerName": "성명",
  "privacy.officerEmail": "이메일",
  "privacy.operatorEmail": "운영 이메일: {email}",
  "privacy.correctionChannel": "보조 정정 채널: {issues}",
  "privacy.disclosureGuide": "광고·분석 도구 사용 현황과 도입 시 변경 기준은 {disclosure}에서 안내합니다.",

  "privacy.changesTitle": "9. 개인정보처리방침의 변경",
  "privacy.changesDescription": "이 개인정보처리방침은 {date}부터 적용됩니다.",
  "privacy.previousIntro": "이전의 개인정보처리방침은 아래에서 확인할 수 있습니다.",
  "privacy.previousPeriod": "{start} ~ {end} 적용",
} as const;
