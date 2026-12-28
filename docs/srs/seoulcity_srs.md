# 서울시티 SRS

## 1. Document Control

| 항목 | 내용 |
| --- | --- |
| Source PRD path | `docs/prd/seoulcity_prd.md` |
| Generated date | 2026-05-21 |
| Output path | `docs/srs/seoulcity_srs.md` |
| Status | Draft |

## 2. References

- `docs/prd/seoulcity_prd.md`: 제품 범위, 사용자, 목표, 요구사항의 기준 문서
- `README.md`: 프로젝트 구조와 실행·배포 맥락을 확인하기 위한 보조 문서
- `.agents/workflow/prd_to_srs_prompt.md`: 이 SRS의 생성 기준 워크플로우

이 문서는 PRD를 제품 요구사항의 source of truth로 사용합니다. README와 워크플로우 문서는 저장 위치와 프로젝트 맥락을 확인하는 용도로만 참조했습니다.

## 3. Purpose and Scope

### 3.1 Purpose

서울시티 SRS의 목적은 서울시티 PRD의 제품 요구사항을 구현·검증 가능한 소프트웨어 요구사항으로 구조화하는 것입니다. 이 문서는 기능, 데이터, 인터페이스, 비기능 요구사항, 제약조건, 검증 계획, 추적성을 정리해 향후 구현·문서·검토 작업의 기준으로 사용합니다.

### 3.2 In Scope

- 홈, 행사, 혜택, 먹거리, 구별 가이드, 상황별 가이드, 블로그, 통합 검색, 운영 고지, 챗봇
- 서울 행사, 공공 혜택, 먹거리, 검색 인덱스 JSON 데이터
- Markdown 기반 블로그 정보글
- 공식 링크, 출처, 수집 시각, 정정 요청 경로
- 정적 사이트 배포, 검색 인덱스 생성, 기본 SEO와 신뢰 요구사항
- 한국어 UI 문구와 공공정보 안전 표현
- 한국어(기본)와 English·日本語·简体中文·繁體中文 외국어판, 언어 선택과 언어별 SEO(2026-12-17 추가)

### 3.3 Out of Scope

- 예약, 결제, 신청 대행
- 사용자 계정과 개인화 추천
- 실시간 위치 기반 추천
- 공공기관 원문을 대체하는 법적·행정적 안내
- 모든 서울 25개 구에 대한 동일 수준의 에디토리얼 가이드 보장
- 실시간 데이터 조회형 애플리케이션
- 혜택 상세 페이지의 외국어판

## 4. Product Context

### 4.1 User Groups

- 서울에서 주말이나 퇴근 후 갈 곳을 찾는 사용자
- 아이와 갈 만한 장소를 찾는 보호자
- 비 오는 날 실내 코스나 무료·저비용 코스를 찾는 사용자
- 서울시 또는 자치구 공공 혜택을 놓치고 싶지 않은 사용자
- 특정 구를 기준으로 행사, 혜택, 먹거리를 함께 보고 싶은 사용자
- 사이트 운영자와 데이터·콘텐츠 갱신을 관리하는 개발자
- 잘못된 정보나 오래된 정보를 제보하려는 사용자

### 4.2 Operating Context

서울시티는 Next.js App Router 기반 정적 사이트로 운영됩니다. 콘텐츠는 공공 데이터 JSON과 Markdown 블로그 글을 함께 사용하며, Cloudflare Pages 배포를 기준으로 합니다. 사용자는 상황별, 구별, 검색 기반 탐색을 통해 서울 생활 정보를 비교하고, 상세 페이지에서 공식 링크와 출처를 확인할 수 있어야 합니다.

### 4.3 Relevant Surfaces

- 홈: 서비스 목적, 통합 검색, 상황별 코스, 추천 글, 오늘의 서울 요약, 행사·혜택 하이라이트
- 행사: 행사 목록, 프리셋, 구별 필터, 행사 상세
- 혜택: 혜택 목록, 분야·지역 필터, 이번 주 마감 혜택, 혜택 상세
- 먹거리: 구별 먹거리 개요, 내부 상세 가이드, 카카오맵 연결, 공공데이터 후보 안내
- 구별 가이드: 주요 권역, 반나절 코스, 연결 행사·혜택·블로그·먹거리, 공식 확인 링크
- 상황별 가이드: 판단 기준, 체크리스트, 관련 글, 통합 검색 링크
- 블로그: Markdown 글 목록과 상세, AI 활용 안내, 공식 확인 안내
- 통합 검색: 행사, 혜택, 먹거리, 블로그 통합 검색과 필터
- 운영 고지: 소개, 개인정보처리방침, 서비스 안내, 광고·분석 고지, 문의 및 정정 요청
- 챗봇: Cloudflare AI 기반 간단한 서울 정보 도우미

## 5. Definitions

| 용어 | 정의 |
| --- | --- |
| 행사 | 서울 열린데이터광장 문화행사 정보를 기반으로 제공하는 서울 행사·축제 항목 |
| 혜택 | 공공데이터포털 대한민국 공공서비스 정보 중 서울시·자치구·서울 공공기관 관련 지원금·혜택 항목 |
| 먹거리 후보 | 서울 열린데이터광장 일반음식점 인허가 정보를 기반으로 정리한 참고용 음식점 후보 |
| 구별 가이드 | 특정 서울 자치구의 주요 권역, 코스 예시, 연결 정보, 공식 링크를 제공하는 가이드 |
| 상황별 가이드 | 아이와, 비 오는 날, 무료·저비용 같은 상황 기준으로 정보를 묶은 가이드 |
| 통합 검색 | 행사, 혜택, 먹거리, 블로그 정보글을 하나의 검색 경험에서 찾는 기능 |
| 공식 링크 | 원천 공공기관 또는 관련 공식 안내로 이동하는 링크 |
| 정정 요청 | 오래되거나 잘못된 정보에 대해 사용자가 수정 요청을 보내는 경로 |
| 공개 글 | `region: 서울`, `sourceType: 정보글` 기준을 만족해 블로그에 노출되는 Markdown 글 |
| 정적 배포 | 서버 런타임 의존 없이 빌드된 정적 산출물을 배포하는 운영 방식 |

## 6. Functional Requirements

### 6.1 홈

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-001 | 홈은 사용자가 서울시티의 목적을 바로 이해할 수 있는 소개 메시지를 표시해야 한다. | 8.1 | Must | Review | 홈 상단에서 서비스 목적과 서울 생활 정보 탐색 가치가 한국어로 명확히 표현된다. |
| REQ-FUNC-002 | 홈은 상단에서 행사, 혜택, 먹거리, 블로그를 함께 찾는 통합 검색 입력창을 제공해야 한다. | 8.1, 6.4 | Must | Test | 홈에서 검색어를 입력해 통합 검색 결과 화면으로 이동할 수 있다. |
| REQ-FUNC-003 | 홈은 상황별 코스, 추천 글, 오늘의 서울 요약, 행사·혜택 하이라이트를 표시해야 한다. | 8.1, 7 | Must | Inspection | 홈에 네 영역이 모두 표시되고 각 영역이 관련 탐색 경로로 연결된다. |
| REQ-FUNC-004 | 홈은 오늘 진행 중인 행사, 무료 행사, 실내 추천, 이번 주 마감 혜택처럼 빠른 탐색 단서를 제공해야 한다. "오늘 진행 중 행사" 수는 `/events/`의 "오늘 열리는 행사"와 같은 `isOpenOnDate`로 센다. | 6.1 | Should | Review, Test | 사용자가 홈에서 오늘 또는 이번 주 기준으로 볼 만한 정보를 찾을 수 있다. 쉬는 요일과 1월 1일에 홈의 수와 `/events/` 묶음의 수가 같은 것을 테스트한다. |
| REQ-FUNC-032 | 홈은 서울 25개 구 타일 지도를 제공하고, 선택한 구의 행사·혜택·먹거리 수와 대표 행사, 구 페이지와 구 필터 목록 링크를 표시해야 한다. | 8.1, 6.3 | Should | Test | 홈에서 구를 고르면 해당 구의 요약과 링크가 표시되며, 수치와 링크 규칙이 [홈 구별 타일 지도 명세](../works/home_district_tile_map/spec.md)와 일치한다. |

### 6.2 행사

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-005 | 사용자는 서울 행사·축제 목록을 볼 수 있어야 한다. 목록은 빌드한 날(한국시간) 기준으로 오늘 시작하는 행사, 오늘을 포함한 7일 안에 시작하는 행사(시작일 순), 이미 시작해 진행 중인 행사(끝나는 날이 가까운 순), 그 뒤에 시작하는 행사(시작일 순)의 차례로 놓고, 같은 묶음 안에서는 종료일, 구, 제목 순으로 놓는다. 홈 행사, 구 페이지 행사, 홈 구 지도 대표 행사도 같은 정렬 함수(`sortEventsForListing`)를 쓴다. | 8.2 | Must | Test | 행사 목록 페이지가 수집된 행사 항목을 표시한다. 오늘, 7일째, 8일째 시작, 어제 시작, 오늘 끝남, 달이 바뀌는 경계의 정렬 테스트가 있고, 빌드 산출물의 목록 카드 순서가 정렬 함수 결과와 같다. |
| REQ-FUNC-006 | 사용자는 진행 중, 무료, 실내 추천 프리셋으로 행사 목록을 좁힐 수 있어야 한다. | 8.2 | Must | Test | 각 프리셋 선택 시 조건에 맞는 행사 목록이 표시된다. |
| REQ-FUNC-007 | 사용자는 구별 필터로 행사를 탐색할 수 있어야 한다. | 8.2 | Must | Test | 구 선택 시 해당 구와 관련된 행사만 확인할 수 있다. |
| REQ-FUNC-037 | 시즌 허브는 `src/lib/season-hubs.ts`의 데이터 한 항목으로 `/seasons/{slug}/` 페이지 하나를 열어야 한다. 허브는 기간·시간·장소·요금 등 사실마다 공식 출처 링크(일반 `<a href>`, https, stolantern.com·winterfestival.co.kr·`*.go.kr` 등 공식 누리집)를 보이고, 공식 누리집이 아닌 링크(네이버 예약, 인스타그램 등)는 그 링크를 안내한 공식 페이지를 함께 보이고, 출처로 확인하지 못한 사실과 행사 포스터 이미지는 넣지 않는다. 상태(진행 전·진행 중·종료)는 빌드한 날(한국시간)로 정하고, 같은 상태로 description(메타·og·JSON-LD WebPage), 첫 안내 문장, 본문 문단을 함께 고른다. 종료한 허브는 허브 이름·기간·장소로 만든 종료 문장("…에서 열렸습니다")과 허브마다 적은 과거형 본문을 보이고, 다음 해 일정은 추측해 쓰지 않는다. title과 H1은 바꾸지 않는다. 허브는 색인 대상으로 사이트맵에 넣고(lastmod 없음), JSON-LD는 WebPage와 BreadcrumbList만 둔다. 허브는 대표 행사·함께 볼 행사의 상세를 빌드 때 상세가 있을 때(REQ-DATA-011의 끝나지 않은 행사)만 링크하고, 해당 구 페이지와 다른 허브를 링크한다. 그 행사 상세와 구 페이지는 허브를 링크하고, 행사 목록은 끝나지 않은 허브를 정적 링크로 보인다. 허브는 여러 구에 흩어진 장소 목록(해돋이 명소, 벚꽃 명소 등)을 선택으로 가질 수 있다. 목록 제목은 허브 데이터에서 받고, 장소마다 공식 출처, 구 페이지 링크, 종료 뒤에 보일 과거형 문장을 둔다. 장소 이름 옆에는 짧은 메모(예 "장소 바뀜")를 둘 수 있고, 메모는 종료 뒤에도 보인다. 사실 칸의 문장 아래에는 작은 표(예 타종 인사 이름과 소개)를 둘 수 있다. 장소가 있는 구 페이지도 허브를 링크한다. 하루짜리 밤 행사처럼 "지금 열리고 있습니다"가 맞지 않는 허브는 진행 중 안내 문장을 허브 데이터로 바꿀 수 있다. 행사 데이터에 없는 축제도 허브를 열 수 있다. 그런 허브는 대표 행사 ID 대신 행사 제목에서 찾을 말을 두고, 행사 데이터에 그 말이 든 행사가 들어오면 빌드 로그에 한 줄을 남기며 빌드는 실패하지 않는다. 일정이 확정되기 전 허브는 주최 측 예정 기간과 그 옆 메모(예 "예정, 개화 시기에 따라 바뀔 수 있음")를 보이고, 안내 문장은 날짜를 사실처럼 말하지 않는다. 지난해 기간은 따로 표시하고, 올해·지난해 값은 행마다 공식 출처가 붙은 비교 표로 보일 수 있다. 해마다 견주지 않는 안내는 값과 그 값의 연도를 보이는 한 칸 표로 보일 수 있다. 일정도 예정 기간도 발표 전인 허브는 기간을 비우고 기간 자리와 첫 안내에 허브 데이터의 안내 문구를 보이며, 상태는 언제나 진행 전이다. 그런 허브는 다시 볼 날짜를 두고, 빌드한 날(한국시간)이 그날 이후인데 기간이 비어 있으면 빌드 로그에 한 줄을 남기며 빌드는 실패하지 않는다. 장소 목록 허브는 대표 행사 ID도 찾을 말도 없이 장소 목록을 꼭 가진다. 그런 허브의 사실 표는 장소 행만 꼭 있고, 요금을 말하지 않는 사실 표 제목을 허브 데이터로 둔다. 장소 목록 아래에는 출처가 붙은 메모를 둘 수 있다. | 8.2, 11 | Should | Test | 빌드 산출물에 허브 HTML이 데이터 항목 수만큼 있고, 각 허브의 title은 `\| 서울시티`로 끝나며 60자 이하, H1 하나, canonical은 자기 주소, robots 메타가 없고, 사이트맵에 허브 주소가 있다. 허브 안의 공식 출처 링크가 모두 공식 누리집 https 주소이고, 공식 누리집이 아닌 공식 링크는 안내한 공식 페이지(`via`)가 있다. 테스트로 새 허브 한 항목을 더하면 경로·사이트맵·행사 상세·구 페이지 연결이 생기고, 종료일 다음 날 상태가 종료가 되는 것을 확인한다. 진행 전·진행 중·종료 세 상태의 description과 안내 문장, 시작일 0시와 종료일 다음 날 0시(한국시간) 경계를 테스트하고, 종료 문장이나 과거형 본문이 빠진 허브는 테스트가 실패한다. 장소 목록이 있는 가짜 허브 한 항목으로 목록 제목, 장소 구 페이지 연결, 종료 문장이 생기는 것을 테스트하고, 출처나 종료 문장이 빠진 장소는 테스트가 실패한다. 대표 행사 ID 없는 허브가 열리고, 확정 전 기간의 세 상태 안내 문장과 한국시간 경계, 기간 옆 메모, 비교 표 행마다 출처, 찾을 말이 든 행사가 있을 때 빌드 로그 한 줄과 종료 코드 0을 테스트한다. 기간이 빈 허브가 어느 날에도 진행 전이고 기간 자리에 안내 문구를 보이는 것, 다시 볼 날짜 전날·당일(한국시간)의 빌드 로그와 종료 코드 0, JSON-LD에 Event가 없는 것을 테스트한다. 장소 목록 허브가 대표 행사 없이 열리고 행사 후보를 찾지 않는 것, 사실 표 제목에 요금이 없는 것, 목록 아래 메모가 화면 원문·RSS·번역 원문에 들어가는 것을 테스트한다. |
| REQ-FUNC-038 | 행사 목록(`/events/`)은 히어로 아래에 "오늘·이번 주 서울 행사" 묶음을 정적 HTML로 보여야 한다. 빌드한 날(한국시간)을 오늘로 하고, "오늘 열리는 행사"는 시작일 ≤ 오늘 ≤ 끝나는 날이고 운영 시간에 그날 쉰다고 적히지 않은 행사 수(오늘 진행 중 프리셋과 같은 `isOpenOnDate`), "이번 주 새로 시작"은 내일부터 이번 주 일요일까지 시작하는 행사 수다. 일요일 빌드는 "이번 주 새로 시작"을 보이지 않는다. 먼저 볼 행사는 오늘 시작, 오늘 열고 이번 주에 끝남, 이번 주 시작 차례로 6건까지 제목, 기간, 구, 상세 링크로 보이고, 묶음 안은 REQ-FUNC-005 정렬 순서다. 분류가 "교육/체험"과 "기타"인 행사, 운영 시간에 오늘 날짜와 06:00 전 시각으로 끝난다고 적힌 행사(밤을 넘겨 새벽에 끝남)는 수에는 넣고 먼저 볼 행사에서만 뺀다. 6건보다 적으면 있는 만큼만 보이고, 0건이면 수와 링크만 보인다. 아래 전체 목록으로 가는 링크 하나를 둔다. 운영 시간은 자유 글이라 쉰다고 분명히 적힌 경우만 뺀다. 1월 1일에는 "1월 1일 휴관"과 "공휴일 휴관·휴무"도 쉬는 날로 보고, 설날과 다른 공휴일은 보지 않는다. 날짜나 날짜 기간 뒤에 휴관·휴무가 적혀 있거나 "휴관(2월7일, 8일)", "휴관일: 2월 7일"처럼 휴관에 괄호나 쌍점으로 날짜가 바로 묶여 있으면 그날도 쉬는 날로 본다. 공연 날짜, 전시 기간, 연장 운영 날짜는 휴관으로 보지 않고, 날짜나 요일 뒤의 "휴관일: 월요일"과 "휴관 없음"은 그 날짜나 요일에 쉰다는 말로 보지 않는다. 한국어판은 행사 수 아래에 "오늘 쉰다고 적힌 곳은 뺐습니다."를 보이고 H1은 "오늘 서울에서 열리는 행사와 축제"다. 한국어판에만 쓰는 글자는 번역 원문 목록에 넣지 않는다. 페이지 title은 "오늘·이번 주 서울 행사·축제 일정 \| 서울시티"이고 description은 실제 기능만 적는다. | 8.2, 6.1 | Should | Test | 월요일 휴관, 평일, 토요일(일요일 하루), 일요일(이번 주 없음), 빈 목록, 먼저 볼 행사가 6건보다 많거나 적거나 0건인 경계와 "오늘 열리는 행사"가 오늘 진행 중 수와 같은 것을 테스트한다. 1월 1일에 닫는 문구와 닫지 않는 문구, 날짜로 적은 휴관(해가 바뀌는 기간 포함)과 휴관이 아닌 날짜, 연장 시간만 적은 요일, 밤을 넘기는 행사의 시작한 날과 끝난 날을 테스트한다. 빌드 산출물 `/events/` HTML에 묶음 머리, 숫자 2개, 상세 링크 6개까지, 목록 링크가 있고, 390×844와 1440×900 첫 화면에 묶음 머리와 4줄이 스크롤 없이 보인다([작업 계획](../works/events_today_week/plan.md)). |
| REQ-FUNC-043 | "이번 주말 서울" 페이지(`/weekend/`)는 주소 하나로 빌드한 날(한국시간)의 주말 행사를 정적 HTML로 보여야 한다. 월~토 빌드는 다가오는(토요일 빌드는 그) 토·일, 일요일 빌드는 그 주말의 일요일만 고르고, 월요일 빌드부터 다음 주말로 넘어간다. 기간이 고르는 날과 겹치는 행사(진행 중 포함) 중 운영 시간 안내에 평일만 적혔거나 그 요일이나 그 날짜의 휴관이 적힌 행사는 빼고, 금요일에만 열리는 행사는 넣지 않는다. 기간 93일 이상이고 토요일 전에 시작한 행사는 긴 전시·상설 행사로 따로 두고, 이번 주말 행사가 8개 미만일 때만 아래에 12개까지 보인다. 묶음은 이번 시즌 서울 축제 안내, 무료 행사, 아이와 갈만한 곳, 실내 추천, 지역으로 빠르게 보기 순이고 이름은 기존 행사 목록·상황 카드 문구와 같으며 0개 묶음은 숨긴다. title과 H1은 "이번 주말 서울 행사·축제 (M월 D~D일)"이고 description과 소개 문단은 고른 실제 수만 적는다. 소개 문단 아래에는 "이번 주말에 열리는 축제:"(일요일 빌드는 "오늘 열리는 축제:"), "이번 주말에 끝나는 행사 {n}개:"(일요일 빌드는 "오늘 끝나는 행사 {n}개:"), "무료로 볼 전시와 공연:", "아이와 갈 곳:" 줄에 이름과 상세 링크를 적는다. 축제는 기간이 고르는 날과 겹치는 시즌 허브 모두(시작 전이면 시작일과 끝나는 날, 시작했으면 끝나는 날을 적는다), 나머지는 끝나는 날이 가까운 순서로 3개까지다. 적은 이름보다 끝나는 행사가 많으면 "{n}개 가운데:"로 쓴다. 아이와 줄은 대상에 "정회원"이나 "등록한"이 있는 행사를 빼고 "누구나"가 있는 행사를 맨 뒤에 둔다. 앞줄에 나온 행사는 뒷줄에 적지 않고, 운영 시간에 시각이 없는 행사는 이름을 적지 않으며, 이름이 없는 줄은 숨긴다. 행사 줄은 기간·장소 아래에 운영 시간을 자르지 않고 보이며, `REQ-DATA-017`의 공식 값이 있으면 그 값을 쓴다. 일요일 빌드에서 그날 행사가 없으면 소개 문단은 주말 전체가 아니라 오늘 행사가 없다고 쓴다(일요일 배포는 토요일에 끝난 행사를 지우므로). 페이지는 색인 대상으로 사이트맵에 넣고(lastmod 없음), JSON-LD는 CollectionPage·ItemList·BreadcrumbList다. 한국어판만 두어 외국어 경로·hreflang·언어 메뉴 meta를 만들지 않고 번역 원문 목록에 넣지 않는다. 홈, 행사 목록, 시즌 허브는 한국어판에서 이 페이지를 링크한다. | 8.2, 6.1, 11 | Should | Test | 월·금·토·일 빌드와 달·해가 바뀌는 주(12/31(목)→1월 2~3일, "1월 31일~2월 1일", "12월 31일~1월 1일")의 고르는 날과 날짜 형식, 운영 시간으로 빼는 경우와 빼지 않는 경우(홈페이지 참고 등, 휴관 말이 다음 요일 목록을 넘지 않음), 긴 전시·8개 기준과 긴 전시만 있는 주에 "행사 0개"를 쓰지 않음, 일요일 빌드에서 오늘 0개면 토요일 행사와 관계없이 "오늘" 문장이고 평일 빌드 0개는 "주말" 문장임, 묶음 이름이 기존 문구와 같음, description의 실제 수를 테스트한다. 답 줄의 순서, 3개 제한과 전체 수, 회원만 참여하는 행사, 대상이 누구나인 행사, 겹치지 않음, 시각 없는 행사, 0개인 줄, 일요일, 무료 0개, 빈 주말, 시작 전·확정 전 축제를 테스트한다. 빌드 산출물에 `weekend/index.html`이 있고, title은 60자 이하, H1 하나, canonical은 자기 주소, robots 메타와 hreflang이 없고, 사이트맵에 있다. 가짜 전체 번역 빌드에서도 외국어 `weekend/`가 없다. 390px에서 가로 넘침이 없다([작업 계획](../works/weekend_page/plan.md)). |
| REQ-FUNC-008 | 행사 상세는 일정, 장소, 요금, 문의, 출처, 공식 링크를 표시해야 한다. | 8.2, 6.5 | Must | Inspection | 행사 상세에서 모든 필수 상세 정보와 공식 확인 경로가 보인다. |

### 6.3 혜택

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-009 | 사용자는 서울시와 자치구, 서울 공공기관 관련 혜택 목록을 볼 수 있어야 한다. 필터를 쓰지 않은 목록은 정렬 순서대로 페이지당 24건씩 나누어 정적 HTML에 그리고, 1페이지는 `/benefits/`, 2페이지부터는 `/benefits/page/N/` 주소를 쓴다. 블로그 목록과 같은 나누기 모듈(`src/lib/list-pagination.ts`)과 페이지 이동 컴포넌트를 쓴다. 각 목록 페이지는 자기 주소를 canonical로 가지며 사이트맵에 들어간다. 전체 혜택 데이터는 HTML에 넣지 않고, 필터를 처음 쓸 때 `/data/benefits/index.json`을 받는다. | 8.3, 11 | Must | Test | 혜택 목록 페이지가 수집된 서울 관련 혜택을 표시한다. 빌드 산출물의 목록 페이지를 모두 합치면 모든 혜택 상세로 가는 링크가 한 번씩 있고, 목록 페이지마다 자기 주소 canonical과 사이트맵 항목이 있으며, "불러오는 중" 안내만 있는 페이지가 없다. |
| REQ-FUNC-010 | 사용자는 분야와 지역으로 혜택을 필터링할 수 있어야 한다. | 8.3 | Must | Test | 분야 또는 지역 선택 시 조건에 맞는 혜택 목록이 표시된다. |
| REQ-FUNC-033 | 혜택 목록은 주소의 지역 값(`?district=`)으로 지역 필터를 적용한 상태로 열려야 한다. | 8.3, 8.1 | Should | Test | 유효한 지역 값은 해당 지역 선택 상태로, 없는 값은 전체 지역으로 열리고, 지역 선택 시 주소가 갱신된다. |
| REQ-FUNC-011 | 사용자는 이번 주 마감 혜택을 빠르게 볼 수 있어야 한다. | 8.3, 6.1 | Should | Test | 이번 주 마감 기준의 혜택 탐색 경로가 제공된다. |
| REQ-FUNC-012 | 혜택 상세는 지원 대상, 신청 기한, 신청 방법, 지원 내용, 문의처, 공식 링크를 표시해야 한다. | 8.3, 6.5 | Must | Inspection | 혜택 상세에서 신청 판단에 필요한 필수 정보와 공식 확인 경로가 보인다. |

### 6.4 먹거리

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-013 | 사용자는 서울 구별 먹거리 개요를 볼 수 있어야 한다. | 8.4 | Must | Test | 먹거리 페이지가 구별 먹거리 탐색 정보를 표시한다. |
| REQ-FUNC-014 | 상세 가이드가 있는 구는 내부 상세 페이지로 이동할 수 있어야 한다. | 8.4 | Must | Test | 상세 가이드가 있는 구의 링크가 내부 페이지로 연결된다. |
| REQ-FUNC-015 | 상세 가이드가 없는 구는 카카오맵 검색으로 연결할 수 있어야 한다. | 8.4 | Must | Test | 상세 가이드가 없는 구의 링크가 외부 검색으로 안전하게 연결된다. |
| REQ-FUNC-016 | 음식점 후보는 추천 순위가 아니라 공공데이터 기반 참고 후보임을 명확히 알려야 한다. | 8.4, 9, 10 | Must | Review | 먹거리 후보 영역에 추천이 아닌 참고 정보라는 안내가 표시된다. |

### 6.5 구별·상황별 가이드

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-017 | 구별 가이드는 주요 권역과 반나절 코스 예시를 제공해야 한다. | 8.5, 6.3 | Must | Inspection | 손으로 쓴 가이드가 있는 10개 구의 상세에서 권역 설명과 코스 예시를 확인할 수 있다. 가이드가 없는 구는 REQ-FUNC-036를 따른다. |
| REQ-FUNC-018 | 구별 가이드는 해당 구와 연결되는 행사, 혜택, 블로그 글, 먹거리 정보를 함께 제공해야 한다. | 8.5, 6.3 | Must | Inspection | 구별 상세에서 관련 정보 묶음이 함께 표시된다. 행사·혜택은 `district`가 해당 구와 같은 항목만 보여주고, 상단 수치는 전체 개수이며, 서울 전체 대상 혜택은 수와 목록 링크를 따로 안내한다([디자인 검사 후속 개선 명세](../works/design_critique_fixes/spec.md)). 관련 블로그 글은 구 이름이 낱말 첫머리(`(?:^|[^가-힣]|서울){구 이름}`)에 나오는 글만 고르고 본문까지 보며, 제목·요약·태그 언급, 본문 언급 수, 최신 순으로 3편까지 보인다(`getDistrictRelatedPosts`). |
| REQ-FUNC-019 | 구 페이지는 구별 공식 확인 링크를 제공해야 한다. | 8.5, 6.5 | Must | Inspection | 25개 구 페이지 모두에서 공식 확인 링크가 보인다. 구청 링크는 25개 구 목록(`src/lib/districts.ts` `SEOUL_DISTRICTS`)의 구청 홈페이지 주소를 쓰고, 목록에는 curl 최종 응답 200을 확인한 주소만 둔다([SEO 10단계 구 허브 계획](../works/district_hubs/plan.md)). |
| REQ-FUNC-036 | 서울 25개 구 모두 `/districts/{slug}/` 구 페이지를 가져야 하고, 가이드가 없는 구의 페이지는 소개 문장, 구에서 열리는 행사(머리글 "{구}에서 열리는 행사"), 분야별로 묶은 구 혜택 전체, 구청 링크를 보여야 한다. | 8.5, 6.3, 11 | Must | Inspection | 빌드 산출물에 구 페이지 25개가 있다. 가이드가 없는 15개 구는 H1 "{구} 행사·생활 혜택", title "{구} 행사·생활 혜택 \| 서울시티", description은 그 구의 소개 문장, canonical은 자기 주소이고, JSON-LD는 WebPage와 BreadcrumbList만 둔다. H1 아래에 주인이 검토한 사실 위주 소개 문장(1~2문장, 문장마다 그 구 이름)을 보이며, 문장과 출처는 [구 소개 문장과 출처](../works/district_hubs/intros.md)와 같고 빌드 때 생성하지 않는다. 먹거리 하위 페이지는 가이드가 있는 10개 구만 둔다. `/districts/` 목록은 25개 구를 모두 링크한다. 구 페이지의 "다른 구"는 5×5 타일 배치에서 상하좌우로 맞닿은 구(2~4개)를 링크하고, 행사·혜택 상세의 구 이름은 25개 구 이름일 때 그 구 페이지로 링크한다("서울특별시" 등은 글자만). 색인 기준은 [SEO 10단계 계획](../seo/2026-12-04/district-hubs-plan.md) 3-1절을 따른다. 가이드가 있는 10개 구는 색인하고, 가이드가 없는 구는 구 혜택(구 페이지에 보이는 구 혜택과 같은 기준, "서울특별시" 제외) 20건 이상이고 소개 문장이 있으면 색인해 사이트맵에 넣으며, 아니면 `noindex, follow`(200 유지)이고 사이트맵에서 뺀다. 빌드 로그는 25개 구의 혜택 수와 판정을 남기고, 사이트맵의 구 페이지 주소는 색인하는 구와 같다. |
| REQ-FUNC-020 | 상황별 가이드는 아이와, 비 오는 날, 무료·저비용 같은 상황별 페이지를 제공해야 한다. | 8.6, 6.2 | Must | Test | 각 상황별 페이지가 접근 가능하다. |
| REQ-FUNC-021 | 상황별 페이지는 판단 기준, 체크리스트, 관련 글, 통합 검색 링크를 포함해야 한다. | 8.6 | Must | Inspection | 상황별 상세에서 네 요소가 모두 표시된다. |

### 6.6 블로그

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-022 | 사용자는 Markdown 기반 서울 생활 정보 블로그 목록을 볼 수 있어야 한다. 목록은 최신순으로 페이지당 24편씩 나누고, 1페이지는 `/blog/`, 2페이지부터는 `/blog/page/N/` 정적 주소를 쓴다. 각 목록 페이지는 이전·다음 링크와 페이지 번호를 두고, 자기 주소를 canonical로 가지며 사이트맵에 들어간다. | 7, 8.7, 11 | Must | Test | 블로그 목록에서 공개 기준을 만족한 글이 표시된다. 빌드 산출물에서 목록 페이지마다 글 24편 이하, 자기 주소 canonical, 사이트맵 항목이 있다. `/blog/?page=2` 같은 쿼리 주소는 `/blog/` canonical로 모인다. |
| REQ-FUNC-023 | 블로그 상세는 작성일, 최종 업데이트, 카테고리, 태그를 표시해야 한다. | 8.7 | Must | Inspection | 블로그 상세 헤더에서 네 가지 메타데이터를 확인할 수 있다. |
| REQ-FUNC-024 | 블로그 상세는 AI 활용 안내와 공식 확인 안내를 표시해야 한다. | 8.7, 10 | Must | Review | 블로그 상세 하단 또는 관련 영역에 AI 활용과 공식 확인 필요성이 안내된다. |
| REQ-FUNC-035 | 블로그 상세는 하단에 관련 글 4편을 보여야 한다. 관련 글은 빌드 시점에 제목·요약·태그의 같은 구, 같은 상황, 같은 태그가 많이 겹치는 순으로 고르고, 겹침이 같으면 링크를 덜 받은 글과 최신 글을 먼저 고른다. 본문 제목은 H2부터 시작하고 단계를 건너뛰지 않게 그린다. | 8.7, 11 | Should | Test | 빌드 산출물에서 목록 페이지를 빼고도 다른 페이지의 링크를 받지 못하는 글이 0편이다. 글 H1 다음 본문 제목이 H3로 건너뛰는 글이 0편이다. |

### 6.7 통합 검색

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-025 | 사용자는 하나의 검색어로 행사, 혜택, 먹거리, 블로그 정보글을 함께 찾을 수 있어야 한다. | 8.8, 6.4 | Must | Test | 하나의 검색 결과 화면에서 네 콘텐츠 유형의 결과를 확인할 수 있다. |
| REQ-FUNC-026 | 검색 결과는 유형, 지역, 현재 참고 가능 여부로 필터링할 수 있어야 한다. | 8.8 | Must | Test | 검색 결과에서 유형·지역·참고 가능 여부 필터가 동작한다. |
| REQ-FUNC-027 | 먹거리 결과처럼 외부로 이동하는 검색 결과는 외부 링크임을 안전하게 처리해야 한다. | 8.8 | Must | Inspection | 외부 이동 링크는 외부 링크 속성과 안전한 새 창 처리를 갖춘다. |
| REQ-FUNC-034 | 검색은 뜻을 좁히지 않는 말(서울, 곳, 갈만한 등)을 검색 단어에서 빼고, 모든 단어가 맞는 결과가 없으면 일부 단어가 맞는 결과를 많이 맞은 순서로 보여주며 그 사실을 알려야 한다. | 8.8, 6.4 | Should | Test | `서울 아이와 갈만한 곳`·`성동구 무료 전시` 검색 결과가 1건 이상이고, 일부 단어 결과일 때 검색 화면에 안내가 표시된다([디자인 검사 후속 개선 명세](../works/design_critique_fixes/spec.md)). |

### 6.8 운영 고지와 정정 요청

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-028 | 사용자는 서비스 소개, 개인정보처리방침, 서비스 안내, 광고·분석 고지, 문의 및 정정 요청 페이지에 접근할 수 있어야 한다. | 8.9 | Must | Test | 각 운영 고지 페이지가 링크와 직접 URL로 접근 가능하다. |
| REQ-FUNC-029 | 정정 요청 경로는 개인정보가 섞일 수 있는 요청과 공개 오류 제보를 구분해야 한다. | 8.9 | Must | Review | 문의/정정 안내에서 개인정보 포함 요청과 공개 제보의 주의사항이 분리되어 안내된다. |

### 6.9 챗봇

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-030 | 서비스는 Cloudflare AI 기반 간단한 서울 정보 도우미 챗봇을 제공해야 한다. | 7 | Should | Test | 챗봇 UI가 접근 가능하고 서울 정보 안내 목적에 맞게 동작한다. |
| REQ-FUNC-031 | 챗봇은 공공기관 원문을 대체하는 확정적 안내를 제공하지 않아야 한다. | 7, 10 | Must | Review | 챗봇 안내 문구 또는 응답 정책이 공식 확인 필요성을 보존한다. |

### 6.10 다국어

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-FUNC-039 | 한국어 주소는 그대로 두고, 외국어판은 `/en/`, `/ja/`, `/zh-hans/`, `/zh-hant/` 아래 같은 경로에 둔다. 외국어판은 그 페이지에 필요한 화면 글자와 내용이 모두 번역됐을 때만 만들고, 각 언어판의 `html lang`은 그 언어(`en`, `ja`, `zh-Hans`, `zh-Hant`)다. | 8.10 | Must | Test | 번역이 없으면 빌드 산출물에 외국어 페이지가 0개다. 번역이 준비된 페이지만 외국어 경로에 생기고 `html lang`이 맞다. 한국어 HTML은 언어 구조 전과 같다(404 제외). |
| REQ-FUNC-040 | 외국어판이 하나라도 있으면, 언어를 저장하지 않은 첫 방문 사용자에게 화면 일부를 덮는 언어 카드(모바일은 아래쪽 시트)를 보인다. 카드는 SVG 국기와 언어 이름을 보이고 브라우저 언어를 미리 고른다. 고르면 그 언어판으로 옮기고 브라우저에 저장하며, 닫으면 지금 언어를 저장한다. 자동으로 옮기지 않고 한국어 HTML에 카드를 넣지 않는다. | 8.10 | Must | Test | 390px에서 카드가 아래쪽 시트이고 가로 넘침이 없다. 고른 뒤 다시 오면 카드가 없다. 정적 HTML에는 카드가 없다. |
| REQ-FUNC-041 | 외국어판이 하나라도 있으면 모든 페이지 머리글에 국기 언어 메뉴를 둔다. 메뉴는 페이지 head의 hreflang 링크(noindex라 hreflang에 없는 언어판은 메뉴용 meta `seoulcity-language-versions`)로 같은 페이지의 다른 언어판으로 옮기고, 그 페이지의 언어판이 없으면 그 언어의 홈으로, 홈도 없으면 고를 수 없게 표시한다. 고른 언어는 저장한다. | 8.10 | Must | Test | 메뉴의 이동 주소가 hreflang과 같다. 없는 언어는 `aria-disabled`이고, 지금 언어는 `aria-current`다. |
| REQ-FUNC-042 | 매일 수집하는 글과 데이터는 배포 흐름에서 자동 번역하고 캐시한다. 이미 번역한 문장은 다시 번역하지 않고, 요청 한도에 걸리면 멈췄다가 이어서 한다. 번역 결과는 검증(자리 표시, URL·숫자, 괄호 밖 한글, 생각 글, 문장 수, Markdown 구조)하고, 실패하면 한 번 다시 번역한 뒤 또 실패하면 그 항목의 외국어판을 만들지 않는다. 매일 번역은 저장소 변수로 켤 때만 돌고 원문 수·비용·시간 상한을 넘으면 그날은 멈춘다. 번역이 실패해도 한국어 배포는 계속한다. 매일 번역은 따로 커밋해 그 커밋만 되돌릴 수 있다. 첫 일괄 번역은 수동 실행 작업으로 하고, 결과는 main이 아닌 검토 브랜치에 커밋해 사람이 표본(검토 보고서)을 확인하고 병합해야 사이트에 나간다. 문장 수 검사는 일본어·중국어 문장 끝(。, 한자·가나 앞의 !?)을 빈칸 없이도 센다. 옵션 없이 다음 번역 실행은 이미 번역한 문장 가운데 용어집에서 다시 맞추라고 한 용어(`retranslate`)가 든 번역, 사람이 틀렸다고 표시한 번역(`data/i18n/corrections.json`), 그 뒤에 고친 검사의 문제로 실패한 원문을 한 번 다시 번역한다. 다시 번역에 성공하면 표시가 풀리고, 또 실패하면 예전 번역을 그대로 두고 같은 조건으로 다시 사지 않는다. | 8.10 | Must | Test | 가짜 번역기 테스트가 캐시 건너뛰기, 한도 뒤 이어서 하기, 검증 실패 뒤 재번역·건너뛰기, 원문 수·비용·시간 상한을 확인한다. 검사 테스트가 일본어·중국어 문장 수와 한국어·영어 문장 수 유지를 확인한다. 가짜 번역기 테스트가 용어집 지문·틀린 번역 표시·고친 검사로 한 번 다시 번역하고 표시가 풀리는 것, 다시 실패하면 다시 사지 않는 것을 확인한다. 워크플로 테스트가 매일 단계의 켜기 조건·상한·대체 빌드·번역 따로 커밋과 일괄 번역의 수동 실행·검토 브랜치에만 push를 확인한다. 검토 보고서 테스트가 표본 고르기·고유명사 확인을 확인한다. |

## 7. Non-Functional Requirements

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-NF-001 | 서비스는 정적 배포 구조를 유지해야 한다. | 4, 12 | Must | Analysis | 일반 페이지가 정적 산출물로 배포 가능한 구조를 유지한다. |
| REQ-NF-002 | 빌드 전 통합 검색 인덱스를 생성해야 한다. | 12 | Must | Test | 빌드 흐름에서 검색 인덱스 생성 단계가 선행된다. |
| REQ-NF-003 | 외부 API 키가 없어도 일반 개발과 정적 페이지 확인은 가능해야 한다. | 12 | Must | Test | API 키 없이 로컬 페이지 렌더링과 정적 콘텐츠 확인이 가능하다. |
| REQ-NF-004 | 데이터 수집 스크립트는 API 키와 네트워크 실패를 운영자가 진단할 수 있게 해야 한다. | 12 | Should | Review | 수집 실패 시 원인 범주를 파악할 수 있는 메시지나 로그가 제공된다. |
| REQ-NF-005 | 민감한 값은 코드와 문서에 노출하지 않아야 한다. | 12 | Must | Inspection | 문서와 예시 출력에 실제 API 키 또는 `.env.local` 값이 없다. |
| REQ-NF-006 | 주요 페이지는 고유한 title과 description을 가지고, `og:title`·`og:description`·`twitter:title`·`twitter:description`도 같은 값을 써야 한다. 공유 미리보기에는 `twitter:card=summary_large_image`와 기본 OG 이미지(1200×630 PNG)를 쓰되, 블로그 글은 빌드 때 SVG 커버에서 만든 1200×630 PNG 커버를 쓴다. 행사 상세는 기본 OG 이미지를 쓴다(포스터 복사 제공은 주인 결정으로 끔, 2026-12-04). | 11 | Must | Inspection | 빌드 산출물에서 홈 외 페이지가 홈의 `og:title`을 물려받지 않고, title은 `\| 서울시티`로 끝나며 60자 이하다. 행사 상세의 description에는 일정과 구가 들어간다. |
| REQ-NF-007 | 사이트맵은 검색에 노출할 canonical URL만 포함해야 한다. 행사는 빌드 날짜(한국시간) 기준으로 끝나지 않은 것만 넣는다. | 11 | Must | Inspection | sitemap 항목이 색인 대상 URL로 제한되고, 모든 주소가 끝 슬래시를 포함해 리다이렉트 없이 응답한다. sitemap에 빌드 날짜 기준 끝난 행사가 없다. |
| REQ-NF-008 | `robots.txt`는 sitemap 위치를 제공해야 한다. | 11 | Must | Inspection | robots 응답 또는 파일에서 sitemap 위치를 확인할 수 있다. |
| REQ-NF-009 | 블로그 상세, 홈, 주요 가이드 페이지의 JSON-LD는 화면에 실제로 보이는 정보와 일치해야 한다. | 11 | Must | Review | 구조화 데이터가 보이는 콘텐츠와 충돌하지 않는다. |
| REQ-NF-010 | 검색 결과 URL과 필터 쿼리 URL은 별도 색인 정책을 가져야 한다. | 11, 15 | Should | Inspection | 빌드 산출물의 `/search/`가 `noindex, follow`이고 sitemap에 없으며, H1이 하나 있다. 필터 쿼리 URL은 canonical로 원래 목록 주소를 가리킨다. |
| REQ-NF-011 | UI 문구는 한국어를 기본으로 유지해야 한다. | 10 | Must | Review | 사용자에게 보이는 핵심 UI 문구가 자연스러운 한국어로 제공된다. |
| REQ-NF-012 | 공공정보는 과장하지 않고 참고용 안내로 표현해야 한다. | 10 | Must | Review | 공공 데이터 기반 정보가 확정적 추천이나 법적 안내처럼 표현되지 않는다. |
| REQ-NF-013 | 모든 페이지는 자기 주소를 가리키는 canonical과 `og:url`을 가져야 한다. | 11 | Must | Inspection | 빌드 산출물의 페이지 canonical과 `og:url`이 끝 슬래시를 포함한 자기 주소이고, 필터 쿼리 URL은 원래 목록 주소를 가리킨다. |
| REQ-NF-014 | 사이트맵 lastmod는 실제 콘텐츠 날짜만 사용해야 한다. | 11 | Must | Inspection | 수집 시각이나 빌드 시각이 lastmod로 쓰이지 않고, 근거 날짜가 없는 페이지는 lastmod가 생략된다. |
| REQ-NF-015 | 공공데이터 원문을 옮긴 혜택 상세 페이지는 색인 대상에서 제외해야 한다. | 11 | Must | Inspection | 혜택 상세가 `noindex, follow`이고 sitemap에 없으며, 혜택 목록은 색인 대상으로 남는다. |
| REQ-NF-017 | 외국어판이 있는 페이지는 hreflang(ko, 준비된 외국어, x-default=한국어)과 언어별 자기 canonical·`og:locale`을 갖고, 사이트맵에는 각 언어판 주소와 같은 언어 링크를 둔다. 색인 기준은 `src/lib/index-policy.ts` 하나를 따라 한국어판이 noindex면 외국어판도 noindex이고 사이트맵에 넣지 않는다. 외국어판은 언어·페이지 종류별 설정(`src/lib/index-policy-config.ts` `FOREIGN_INDEX_POLICY`)에서 아직 색인하지 않을 수 있고(처음에는 행사 상세·블로그 글), 그 외국어판은 noindex이며 사이트맵과 hreflang(한국어판 쪽 포함)에서 빠진다. hreflang은 양쪽이 모두 색인 대상인 쌍에만 넣는다. 언어판의 JSON-LD는 그 언어로 만든다. | 11 | Must | Inspection | 빌드 검사(`scripts/check-build-output.js`)가 외국어 페이지의 hreflang·x-default, 자기 주소, 대상 페이지 존재, 서로 같은 hreflang, 사이트맵 언어 링크와 페이지 hreflang 일치를 확인하고 어긋나면 실패한다. |
| REQ-NF-018 | 배포 파일 수는 Cloudflare Pages Free 한도(20,000개)의 90%인 18,000개 이하여야 한다. 빌드는 `.txt` 파일을 설정 단계(`src/lib/deploy-files.ts`)에 맞춰 지우고 남은 파일을 세며, 넘으면 실패한다. 사이트 안 링크는 지운 `.txt`를 요청하지 않아야 한다. | 12 | Must | Test | 18,001개면 빌드가 실패하고 18,000개면 통과한다. 운영 빌드에서 링크 클릭 이동은 `index.txt` 한 번이고, 이동과 스크롤 중 404 요청이 0건이다. |
| REQ-NF-016 | 빌드는 네이버 서치어드바이저 제출용 RSS 2.0 피드 `/rss.xml`과 `/favicon.ico`를 만들어야 한다. 피드는 UTF-8이고 channel에 title·link·description을 두며, item마다 title, 절대 주소 link, 본문 description, RFC 822 한국시간(+0900) pubDate, link와 같은 guid를 둔다. 끝나지 않은 시즌 허브, 최근 글, 최근 등록 행사를 종류별 정해진 수만큼 최신순으로 담고, 끝난 행사(REQ-DATA-011)와 끝난 허브는 넣지 않는다. 모든 HTML head는 `rel="alternate" type="application/rss+xml"`로 피드를 알린다. | 11 | Should | Test | 테스트가 끝난 행사·허브 제외, 종류별 개수, 최신순, pubDate 형식, XML 이스케이프, `favicon.ico`의 정사각형 16px 이상 이미지를 확인한다. 빌드 산출물 `out/rss.xml`이 XML 파서로 읽히고 모든 link가 noindex가 아닌 사이트맵 주소이며, `out/favicon.ico`가 있고, 모든 HTML에 RSS 링크가 있다. |
| REQ-NF-019 | 합쳐서 없앤 블로그 글의 옛 주소는 남긴 글로 301로 한 번에 이동해야 한다. 끝 `/`가 있는 주소와 없는 주소를 모두 `public/_redirects`에 적는다. 사이트 안 링크, 사이트맵, RSS, 검색 데이터는 새 주소만 쓴다. | 11 | Must | Test | 옛 주소가 301이고 도착 주소가 200이며 이동이 한 번이다. 빌드 산출물의 링크와 목록에 옛 주소가 없다. |
| REQ-NF-020 | 운영 배포가 성공한 뒤에만 새로 생기거나 본문이 바뀌거나 없어진 사이트맵 주소를 IndexNow로 보내야 한다. noindex 페이지와 날짜·빌드 번호만 바뀐 페이지는 보내지 않는다. 행사 목록과 이번 주말은 들어 있는 행사의 집합이 달라졌을 때 바뀐 것으로 센다. 견줄 기준이 없거나 깨졌으면 0개를 보내고 기준만 새로 만든다. 보내지 못한 주소는 다음 배포에서 다시 보낸다. 실패·지연은 배포 결과를 바꾸지 않고, 보낸 개수와 응답 코드를 로그에 남긴다. 키는 로그와 기준 파일에 적지 않는다. | 11 | Should | Test | 같은 커밋을 두 번 빌드하면 보낼 주소가 0개다. 키가 없거나 IndexNow가 4xx·5xx·시간 초과여도 배포 작업은 성공한다. main의 GitHub Actions가 아니면 보내지 않는다. |

## 8. Interface Requirements

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-IF-001 | 서비스는 홈, 행사, 혜택, 먹거리, 구별, 상황별, 검색, 블로그, 운영 고지 페이지로 사용자를 안내하는 웹 UI를 제공해야 한다. | 7, 8 | Must | Test | 주요 페이지가 내비게이션 또는 내부 링크로 연결된다. |
| REQ-IF-002 | 행사·혜택 상세 인터페이스는 공식 링크와 출처 확인 경로를 노출해야 한다. | 6.5, 8.2, 8.3 | Must | Inspection | 상세 화면에서 공식 정보 확인 링크가 사용자에게 보인다. |
| REQ-IF-003 | 먹거리 인터페이스는 상세 가이드가 없는 구를 카카오맵 검색 같은 외부 검색으로 연결할 수 있어야 한다. | 8.4 | Must | Test | 외부 링크가 안전한 속성으로 열리고 사용자가 외부 이동임을 인지할 수 있다. |
| REQ-IF-004 | 통합 검색 인터페이스는 검색어, 유형, 지역, 현재 참고 가능 여부를 사용자가 조작할 수 있게 해야 한다. | 8.8 | Must | Test | 검색 UI에서 입력과 필터 조합이 가능하다. |
| REQ-IF-005 | 문의 및 정정 요청 인터페이스는 개인정보 관련 요청과 공개 오류 제보의 차이를 안내해야 한다. | 8.9 | Must | Review | 정정 요청 화면에 개인정보 주의와 공개 제보 기준이 구분되어 있다. |
| REQ-IF-006 | SEO 인터페이스는 sitemap, robots, JSON-LD를 통해 검색 엔진에 노출 정책과 구조화 정보를 제공해야 한다. JSON-LD는 사이트 이름 `서울시티`와 끝 슬래시를 붙인 절대 주소를 공통 모듈에서 가져다 쓴다. 모든 페이지에 Organization(이름, 주소, 로고, GitHub 저장소)과 WebSite(`/search/?q=` SearchAction)를 넣고, 블로그 글의 author·publisher는 이 Organization이다. 행사 상세에는 Event(name, startDate, endDate, eventStatus, eventAttendanceMode, location의 장소명과 구·서울특별시·KR 주소, url, description, 주최가 있으면 organizer)를 넣는다. Event에는 image를 넣지 않는다(포스터 복사 제공은 주인 결정으로 끔, 2026-12-04). 원본 포스터 주소도 넣지 않는다. 블로그 글의 BlogPosting에는 PNG 커버의 절대 주소를 image로 넣는다. 시각은 운영 시간 문구가 시각 하나나 범위일 때만 `+09:00`으로 붙이고, offers는 무료(`0`)이거나 금액 하나로 읽히는 요금일 때만 KRW로 넣고, offers.url은 원본 행사 링크가 https 절대 주소이면 그 주소를, 아니면 이 사이트의 행사 상세 주소를 쓴다. 홈의 Event도 같은 빌더로 만들고, 홈의 Event·GovernmentService는 정적 HTML에 들어가는 `script` 태그로 넣는다. | 11 | Must | Inspection | sitemap, robots, JSON-LD가 PRD의 신뢰·SEO 요구와 일치한다. 빌드 산출물의 JSON-LD 안 사이트 페이지 주소가 모두 끝 슬래시로 끝나고, "서울시 생활 정보" 같은 다른 사이트 이름이 없다. 빌드 산출물의 모든 행사 상세 HTML에 파싱되는 Event가 하나씩 있고 name·startDate·location이 빠진 페이지가 없다, offers가 있는 Event에는 모두 offers.url이 있다. 빌드 산출물의 모든 블로그 글 BlogPosting의 image, `og:image`, `twitter:image`가 `https://seoulcities.net` 주소이고 그 파일이 산출물에 있다. 빌드 산출물의 Event에는 image가 없다. |
| REQ-IF-007 | 챗봇 인터페이스는 서울 정보 도우미 목적을 벗어나지 않도록 공식 확인 필요성을 보존해야 한다. | 7, 10 | Should | Review | 챗봇 UI 또는 응답 정책이 공식 확인 안내를 훼손하지 않는다. |

## 9. Data Requirements

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-DATA-001 | 행사 데이터는 서울 열린데이터광장 `서울시 문화행사 정보`를 주요 원천으로 사용해야 한다. | 9 | Must | Inspection | 행사 데이터 원천이 문서 또는 메타데이터로 확인된다. |
| REQ-DATA-002 | 행사 데이터는 `public/data/events/index.json`과 `public/data/events/items/*.json` 기준으로 저장되어야 한다. | 9 | Must | Inspection | 행사 인덱스와 개별 아이템 파일 구조가 존재한다. |
| REQ-DATA-003 | 혜택 데이터는 공공데이터포털 `대한민국 공공서비스(혜택) 정보`를 주요 원천으로 사용해야 한다. | 9 | Must | Inspection | 혜택 데이터 원천이 문서 또는 메타데이터로 확인된다. |
| REQ-DATA-004 | 혜택 데이터는 `public/data/benefits/index.json`과 `public/data/benefits/items/*.json` 기준으로 저장되어야 한다. | 9 | Must | Inspection | 혜택 인덱스와 개별 아이템 파일 구조가 존재한다. |
| REQ-DATA-005 | 먹거리 데이터는 서울 열린데이터광장 `서울시 일반음식점 인허가 정보`를 주요 원천으로 사용해야 한다. | 9 | Must | Inspection | 먹거리 데이터 원천이 문서 또는 메타데이터로 확인된다. |
| REQ-DATA-006 | 먹거리 데이터는 `public/data/food/index.json`과 `public/data/food/items/*.json` 기준으로 저장되어야 한다. | 9 | Must | Inspection | 먹거리 인덱스와 개별 아이템 파일 구조가 존재한다. |
| REQ-DATA-007 | 통합 검색 데이터는 `public/data/search/index.json`에 저장되어야 한다. | 9 | Must | Inspection | 검색 인덱스 파일이 행사, 혜택, 먹거리, 블로그 검색에 사용된다. |
| REQ-DATA-008 | 챗봇용 검색 데이터는 `public/data/search-index.json` 기준으로 제공되어야 한다. | 9 | Should | Inspection | 챗봇 검색 데이터 파일이 존재하거나 챗봇 범위 변경 시 문서화된다. |
| REQ-DATA-009 | 데이터는 수집 시각과 출처를 보존해야 한다. | 9 | Must | Inspection | 데이터 인덱스 또는 상세 데이터에서 수집 시각과 출처를 확인할 수 있다. |
| REQ-DATA-010 | 상세 페이지는 원본 식별자나 공식 링크를 가능한 범위에서 노출해야 한다. | 9, 6.5 | Must | Inspection | 행사·혜택 상세에서 원본 식별자 또는 공식 링크를 확인할 수 있다. |
| REQ-DATA-011 | 만료된 행사는 목록에서 숨겨야 한다. 종료일(없으면 시작일)이 한국시간 오늘보다 이전이면 끝난 행사이고, 수집 스크립트·검색 색인·화면·사이트맵이 같은 판단 함수(`src/lib/event-visibility.ts`)를 쓴다. 끝난 행사 상세는 수집 때 지워 404가 된다. 수집은 끝나지 않은 행사를 모두 남기며, 이미 시작해 진행 중인 행사도 포함한다. | 9 | Must | Test | 종료된 행사 데이터가 일반 목록에 노출되지 않는다. 한국시간 자정 경계에서 판단 날짜가 바뀌는 테스트가 있고, 빌드 산출물의 사이트맵과 내부 링크에 빌드 날짜(한국시간) 기준 끝난 행사가 없다. 어제 시작해 진행 중인 행사는 수집에 남고 끝난 행사는 빠지는 테스트가 있다. |
| REQ-DATA-012 | 혜택은 신청기한과 상시신청 여부를 구분해야 한다. | 9 | Must | Inspection | 혜택 데이터 또는 상세에서 기한형과 상시형 정보가 구분된다. |
| REQ-DATA-013 | 먹거리 데이터는 방문 추천이 아니라 공공데이터 기반 후보로 설명되어야 한다. | 9, 10 | Must | Review | 먹거리 데이터 설명이 추천 순위로 오해되지 않는다. |
| REQ-DATA-014 | 블로그 글은 `src/content/posts`의 Markdown 정보글을 원천으로 사용해야 한다. | 9, 8.7 | Must | Inspection | 블로그 글이 Markdown 파일로 관리된다. |
| REQ-DATA-015 | 공개 블로그 글은 `region: 서울`, `sourceType: 정보글` 기준을 만족해야 한다. | 8.7 | Must | Inspection | 공개 목록에 노출되는 글이 두 frontmatter 기준을 만족한다. |
| REQ-DATA-016 | AI 보조 작성 글은 AI 활용 사실과 공식 확인 필요성을 데이터 또는 표시 규칙으로 보존해야 한다. | 10 | Must | Review | 블로그 상세 또는 콘텐츠 안내에서 AI 활용과 공식 확인 안내가 보인다. |
| REQ-DATA-018 | 번역은 `data/i18n/<언어>.json`에 원문 글자의 해시(sha256 앞 16자)를 키로 원문과 번역문을 함께 저장한다. 원문이 바뀌면 그 번역은 쓰지 않는다. | 8.10, 9 | Must | Test | 테스트가 원문이 다른 항목과 빈 번역을 버리고 한국어로 돌아가는 것을 확인한다. |
| REQ-DATA-019 | 고유명사 용어집 `data/i18n/glossary.json`에 서울 25개 구와 역·궁궐·시장·박물관·공연장·광장·축제·음악가의 공식 외국어 이름을 두고, 항목마다 출처 링크와 확인 날짜를 남긴다. 공식 표기가 없어 정한 표기(사이트 이름 `서울시티` 등)는 근거를 note에 적는다. 번역은 용어집 이름을 그대로 쓴다. 용어를 넣기 전 번역이 표기와 다르면 그 용어의 `retranslate`에 언어를 적어 다음 실행에서 다시 맞춘다. 외국어판 머리글·제목의 사이트 이름은 번역하지 않고 언어마다 고정하며 용어집 `서울시티` 표기와 같다. | 8.10, 9 | Must | Test | 테스트가 출처·확인 날짜·https 주소, 한글 없는 이름, 중복 없는 한국어 이름, 25개 구와 국립극장 하늘극장·북서울꿈의숲아트센터·신인류·서울시티·서울도서관·생각마루 포함, `retranslate` 언어의 표기 유무, 언어별 사이트 이름과 용어집 `서울시티` 표기가 같은지를 확인한다. |
| REQ-DATA-020 | 화면 글자는 메시지 목록(`src/lib/i18n-messages.ts`, `src/lib/messages/`)에 두고 문장 안 값은 이름 있는 자리 표시로 채운다. 데이터 파일에 있는 페이지 원문은 한국어 원문을 그대로 번역 키로 쓰고, 번역할 고정 글 전체 목록은 `src/lib/i18n-sources.ts` 하나가 모은다. 데이터 원문을 쓰는 외국어판은 그 원문까지 번역됐을 때만 만든다. 외국어판 개인정보처리방침 맨 위에는 "참고용 번역이며 한국어판과 다르면 한국어판이 우선한다"는 안내와 한국어판 링크를 둔다. 이 안내는 번역하지 않고 언어마다 고정한 문장이다. | 8.10 | Must | Test | 테스트가 자리 표시 채우기와 값이 없을 때의 실패, 원문 목록의 중복·한글 여부, 개인정보 표 원문이 없으면 개인정보 외국어판이 생기지 않는 것, 모든 외국어에 한글 없는 개인정보 안내 문장이 있는 것을 확인한다. |
| REQ-DATA-017 | 수집한 행사 값이 공식 누리집과 달라 방문자가 헛걸음할 수 있으면, 수집 파일을 고치지 않고 `src/lib/event-overrides.ts`의 덮어쓰기(행사 ID, 항목, 적을 때의 수집 값, 공식 값, 공식 출처 URL, 확인 날짜)로 행사 상세의 값을 바꿔야 한다. 덮어쓰는 항목은 행사 상세에 보이는 운영 시간, 문의, 이용 대상으로 한정한다. 이번 주말 페이지(`REQ-FUNC-043`)의 운영 시간도 같은 공식 값을 보이고, 쉬는 날 계산은 수집 값을 쓴다. 행사 상세는 그 항목 옆에 공식 출처 링크와 확인 날짜를 보이며 JSON-LD Event도 덮어쓴 값으로 만든다. 빌드는 수집 값이 공식 값과 같아졌거나, 적어 둔 수집 값과 달라졌거나, 행사 상세가 없어진 덮어쓰기를 로그로 알리고 실패하지 않는다. | 8.2, 9 | Should | Test | 덮어쓴 행사 상세 HTML에 공식 값과 출처 링크가 나오고 수집 값이 없다. 테스트로 세 가지 빌드 알림과 알림·읽기 실패에도 종료 코드 0을 확인한다. |

## 10. Constraints

| ID | Requirement statement | Source PRD section | Priority | Verification method | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| REQ-CON-001 | 서비스는 예약, 결제, 신청 대행 기능을 제공하지 않아야 한다. | 7 | Must | Review | SRS와 구현 범위에 예약·결제·신청 대행이 포함되지 않는다. |
| REQ-CON-002 | 서비스는 사용자 계정과 개인화 추천을 제공하지 않아야 한다. | 7 | Must | Review | 계정 기반 개인화 요구사항이 포함되지 않는다. |
| REQ-CON-003 | 서비스는 실시간 위치 기반 추천을 제공하지 않아야 한다. | 7 | Must | Review | 위치 기반 실시간 추천 요구사항이 포함되지 않는다. |
| REQ-CON-004 | 서비스는 공공기관 원문을 대체하는 법적·행정적 안내로 동작하지 않아야 한다. | 7, 10 | Must | Review | 공식 원문 확인 필요성이 사용자 안내에 보존된다. |
| REQ-CON-005 | 서비스는 모든 서울 25개 구에 동일 수준의 에디토리얼 가이드를 보장하지 않아야 한다. | 7, 15 | Should | Review | 가이드 제공 범위가 PRD의 열린 질문을 넘어 확정되지 않는다. |
| REQ-CON-006 | 서비스는 실시간 데이터 조회형 애플리케이션으로 범위를 확장하지 않아야 한다. | 7 | Must | Review | 정적 데이터 기반 구조가 유지된다. |
| REQ-CON-007 | 제품 범위나 타깃 사용자가 바뀌면 PRD를 갱신해야 한다. | 14 | Must | Review | 범위 변경 시 PRD 변경이 선행 또는 동반된다. |
| REQ-CON-008 | 데이터 수집 방식이 바뀌면 데이터 파이프라인 문서를 함께 갱신해야 한다. | 14 | Should | Review | 수집 흐름 변경 사항이 운영 문서에 반영된다. |
| REQ-CON-009 | 실행·배포 방식이 바뀌면 README를 함께 갱신해야 한다. | 14 | Should | Review | 실행·배포 변경 시 README가 현재 방식과 일치한다. |
| REQ-CON-010 | 사용자에게 보이는 주요 변경은 `change_log.md`에 정리해야 한다. | 14 | Should | Review | release-level 변경이 change log에 기록된다. |

## 11. User Flow Diagrams

### 11.1 주요 사용자 목표 흐름

```mermaid
flowchart TD
  U[사용자] --> H[홈]
  H --> S[통합 검색]
  H --> SG[상황별 가이드]
  H --> DG[구별 가이드]
  H --> E[행사 목록]
  H --> B[혜택 목록]
  H --> F[먹거리 가이드]
  H --> P[블로그]
  S --> R[검색 결과 필터링]
  R --> D[상세 정보 확인]
  E --> D
  B --> D
  F --> K[내부 가이드 또는 카카오맵]
  D --> O[출처·공식 링크 확인]
  D --> C[정정 요청 경로 확인]
```

### 11.2 통합 검색 흐름

```mermaid
sequenceDiagram
  actor User as 사용자
  participant Home as 홈/검색 UI
  participant Index as 통합 검색 인덱스
  participant Results as 검색 결과 화면

  User->>Home: 검색어 입력
  Home->>Results: 검색어와 필터 전달
  Results->>Index: 행사·혜택·먹거리·블로그 검색
  Index-->>Results: 유형별 결과 반환
  Results-->>User: 결과, 유형 필터, 지역 필터, 참고 가능 여부 표시
```

### 11.3 공식 정보 확인 흐름

```mermaid
sequenceDiagram
  actor User as 사용자
  participant Detail as 행사/혜택 상세
  participant Source as 공식 출처
  participant Contact as 정정 요청 경로

  User->>Detail: 상세 페이지 열기
  Detail-->>User: 일정·장소·요금 또는 신청 정보 표시
  Detail-->>User: 출처, 수집 시각, 공식 링크 표시
  User->>Source: 공식 링크 확인
  User->>Contact: 오류 발견 시 정정 요청 확인
```

### 11.4 데이터 수집·빌드·배포 흐름

```mermaid
sequenceDiagram
  participant Operator as 운영자/자동화
  participant Fetch as 데이터 수집 스크립트
  participant Data as public/data JSON
  participant Search as 검색 인덱스 생성
  participant Build as 정적 빌드
  participant Deploy as Cloudflare Pages

  Operator->>Fetch: 수집 실행
  Fetch->>Data: 행사·혜택·먹거리 JSON 갱신
  Data->>Search: 통합 검색 인덱스 생성 입력 제공
  Search->>Data: public/data/search/index.json 생성
  Data->>Build: 정적 사이트 빌드 입력 제공
  Build->>Deploy: 정적 산출물 배포
```

### 11.5 블로그 게시 흐름

```mermaid
sequenceDiagram
  participant Author as 콘텐츠 작성자
  participant Post as Markdown 글
  participant Loader as 블로그 로더
  participant Blog as 블로그 UI
  participant User as 사용자

  Author->>Post: frontmatter와 본문 작성
  Post->>Loader: region/sourceType 기준 제공
  Loader->>Blog: 공개 글 목록과 상세 데이터 제공
  Blog-->>User: 작성일, 업데이트, 태그, AI 활용 안내, 공식 확인 안내 표시
```

### 11.6 챗봇 요청 흐름

```mermaid
sequenceDiagram
  actor User as 사용자
  participant Chat as 챗봇 UI
  participant API as Cloudflare Functions /api/chat
  participant Data as 챗봇용 검색 데이터
  participant AI as Cloudflare AI

  User->>Chat: 서울 정보 질문 입력
  Chat->>API: 질문 전달
  API->>Data: 참고 데이터 검색
  API->>AI: 답변 생성 요청
  AI-->>API: 답변 초안 반환
  API-->>Chat: 공식 확인 필요성을 포함한 안내 반환
  Chat-->>User: 답변 표시
```

### 11.7 콘텐츠 데이터 모델

```mermaid
erDiagram
  EVENT ||--o{ SEARCH_INDEX_ITEM : indexed_as
  BENEFIT ||--o{ SEARCH_INDEX_ITEM : indexed_as
  FOOD_PLACE ||--o{ SEARCH_INDEX_ITEM : indexed_as
  BLOG_POST ||--o{ SEARCH_INDEX_ITEM : indexed_as
  DISTRICT ||--o{ EVENT : groups
  DISTRICT ||--o{ BENEFIT : groups
  DISTRICT ||--o{ FOOD_PLACE : groups
  DISTRICT ||--o{ BLOG_POST : relates_to

  EVENT {
    string id
    string title
    string district
    date startDate
    date endDate
    string officialLink
  }
  BENEFIT {
    string id
    string title
    string region
    string deadline
    boolean alwaysOpen
    string officialLink
  }
  FOOD_PLACE {
    string id
    string district
    string category
    string externalSearchLink
  }
  BLOG_POST {
    string slug
    string title
    string region
    string sourceType
    date updatedAt
  }
  SEARCH_INDEX_ITEM {
    string type
    string title
    string region
    string href
  }
```

## 12. Traceability Matrix

| Requirement ID | Requirement | PRD Section | Source Artifact | User Scenario / Goal | Priority | Verification Method | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| REQ-FUNC-001 | 홈 목적 표시 | 8.1 | PRD | 제품 이해 | Must | Review |  |
| REQ-FUNC-002 | 홈 통합 검색 | 8.1, 6.4 | PRD | 통합 검색 | Must | Test |  |
| REQ-FUNC-003 | 홈 콘텐츠 섹션 | 8.1, 7 | PRD | 빠른 탐색 | Must | Inspection |  |
| REQ-FUNC-004 | 오늘/이번 주 탐색 단서 | 6.1 | PRD, works `events_today_week` | 오늘 서울 탐색 | Should | Review, Test | 2026-12-28 오늘 진행 중 수를 쉬는 날 규칙으로 |
| REQ-FUNC-005 | 행사 목록 | 8.2 | PRD, works `event_collection_scope` | 행사 탐색 | Must | Test | 2026-12-05 목록 정렬을 4묶음(오늘 시작, 7일 안 시작, 진행 중, 그 뒤 시작)으로 |
| REQ-FUNC-006 | 행사 프리셋 | 8.2 | PRD | 행사 좁히기 | Must | Test |  |
| REQ-FUNC-007 | 행사 구별 필터 | 8.2 | PRD | 구 기준 탐색 | Must | Test |  |
| REQ-FUNC-008 | 행사 상세 공식 정보 | 8.2, 6.5 | PRD | 공식 정보 확인 | Must | Inspection |  |
| REQ-FUNC-037 | 시즌 허브 템플릿 | 8.2, 11 | PRD, works `season_hubs` | 시즌 축제 탐색, SEO | Should | Test | 2026-12-05 추가. 첫 허브 2개(서울빛초롱축제, 광화문 마켓). 2026-12-05 종료 문구 자동 전환. 2026-12-05 서울광장 스케이트장 허브, 안내한 공식 페이지 표시. 2026-12-05 장소 목록과 서울 새해맞이 허브. 2026-12-18 행사 데이터 없는 허브, 확정 전 기간, 지난해 비교 표, 여의도 봄꽃축제 허브. 2026-12-18 일정 발표 전 허브, 다시 볼 날짜 빌드 로그, 한 칸 표, 석촌호수 벚꽃축제 허브. 2026-12-18 장소 목록 허브, 사실 표 제목, 목록 아래 메모, 서울 벚꽃 명소 허브. 2026-12-27 장소 이름 옆 메모, 사실 칸 아래 작은 표, 새해맞이 허브 서울시 발표 값 |
| REQ-FUNC-038 | 행사 목록 오늘·이번 주 묶음 | 8.2, 6.1 | PRD, works `events_today_week` | 오늘 서울 탐색 | Should | Test | 2026-12-05 추가. `/events/` title·description 교체. 2026-12-28 쉬는 날을 뺀 수, 먼저 볼 행사 6건(새벽에 끝난 행사 제외), 한국어판 H1·description 교체, 1월 1일 휴관, 날짜로 적은 휴관(휴관이 날짜 앞에 오는 글 포함) |
| REQ-FUNC-043 | 이번 주말 서울 페이지 | 8.2, 6.1, 11 | PRD, works `weekend_page` | 주말 행사 탐색, SEO, 쇼츠·카카오톡 도착 | Should | Test | 2026-12-18 추가. 한국어판만. 같은 날 소개 문단 숏티 문구·일요일 빈 날 문장. 2026-12-28 이름으로 답하는 줄과 운영 시간 |
| REQ-FUNC-009 | 혜택 목록 | 8.3 | PRD | 혜택 탐색 | Must | Test |  |
| REQ-FUNC-010 | 혜택 필터 | 8.3 | PRD | 혜택 좁히기 | Must | Test |  |
| REQ-FUNC-011 | 이번 주 마감 혜택 | 8.3, 6.1 | PRD | 빠른 혜택 확인 | Should | Test |  |
| REQ-FUNC-012 | 혜택 상세 공식 정보 | 8.3, 6.5 | PRD | 공식 정보 확인 | Must | Inspection |  |
| REQ-FUNC-013 | 구별 먹거리 개요 | 8.4 | PRD | 먹거리 탐색 | Must | Test |  |
| REQ-FUNC-014 | 내부 먹거리 상세 | 8.4 | PRD | 구별 탐색 | Must | Test |  |
| REQ-FUNC-015 | 카카오맵 검색 연결 | 8.4 | PRD | 외부 검색 연결 | Must | Test |  |
| REQ-FUNC-016 | 먹거리 후보 안내 | 8.4, 9, 10 | PRD | 신뢰 표현 | Must | Review |  |
| REQ-FUNC-017 | 구별 권역·코스 | 8.5, 6.3 | PRD | 구별 탐색 | Must | Inspection |  |
| REQ-FUNC-018 | 구별 연결 정보 | 8.5, 6.3 | PRD, works `design_critique_fixes`, `district_hubs` | 정보 비교 | Must | Inspection | 2026-11-02 구 이름 일치·전체 개수 기준 추가, 로컬 구현. 2026-12-04 관련 글을 구 이름 낱말 첫머리 규칙으로 바꿈(SEO 10단계 PR 4) |
| REQ-FUNC-019 | 구별 공식 링크 | 8.5, 6.5 | PRD, works `district_hubs` | 공식 확인 | Must | Inspection | 2026-12-04 25개 구 구청 주소를 한 목록으로 정리(SEO 10단계 PR 1). 2026-12-04 25개 구 페이지로 넓힘(PR 2) |
| REQ-FUNC-036 | 25개 구 페이지와 허브 | 8.5, 6.3, 11 | PRD, works `district_hubs` | 구별 탐색, SEO | Must | Inspection | 2026-12-04 추가(SEO 10단계 PR 2). 가이드 없는 15개 구 `noindex, follow`. 2026-12-04 소개 문장 15개 추가(PR 3). 2026-12-04 이웃 구 링크, 행사·혜택 상세의 구 이름 링크(PR 4). 2026-12-05 색인 기준 적용, 15개 구 description을 소개 문장으로(PR 5). 2026-12-05 25개 구 행사 머리글을 "{구}에서 열리는 행사"로(#47) |
| REQ-FUNC-020 | 상황별 페이지 | 8.6, 6.2 | PRD | 상황별 코스 | Must | Test |  |
| REQ-FUNC-021 | 상황별 판단 기준 | 8.6 | PRD | 상황별 코스 | Must | Inspection |  |
| REQ-FUNC-022 | 블로그 목록 | 7, 8.7, 11 | PRD, `docs/seo/2026-12-03` 원인 E | 정보글 탐색 | Must | Test | 2026-12-03 페이지당 24편 페이지네이션(7단계) |
| REQ-FUNC-023 | 블로그 메타데이터 | 8.7 | PRD | 글 신뢰 확인 | Must | Inspection |  |
| REQ-FUNC-024 | AI·공식 확인 안내 | 8.7, 10 | PRD | 글 신뢰 확인 | Must | Review |  |
| REQ-FUNC-025 | 통합 검색 | 8.8, 6.4 | PRD | 통합 검색 | Must | Test |  |
| REQ-FUNC-026 | 검색 필터 | 8.8 | PRD | 결과 좁히기 | Must | Test |  |
| REQ-FUNC-027 | 외부 링크 안전 처리 | 8.8 | PRD | 안전한 이동 | Must | Inspection |  |
| REQ-FUNC-028 | 운영 고지 접근 | 8.9 | PRD | 운영 신뢰 | Must | Test |  |
| REQ-FUNC-029 | 정정 요청 구분 | 8.9 | PRD | 정정 요청 | Must | Review |  |
| REQ-FUNC-030 | 서울 정보 챗봇 | 7 | PRD | 보조 안내 | Should | Test | 범위는 PRD 15의 열린 질문과 함께 관리 |
| REQ-FUNC-031 | 챗봇 공식 확인 보존 | 7, 10 | PRD | 안전 안내 | Must | Review |  |
| REQ-FUNC-039 | 언어 주소와 준비된 페이지만 외국어판 | 8.10 | PRD, works `multilingual` | 외국어 사용자 탐색 | Must | Test | 2026-12-17 추가, PR 2(구조, 외국어판 가능 페이지는 소개 하나). PR 3에서 문의·고지·공지·개인정보를 더함. 번역문은 PR 4. PR 5a에서 구 목록·구 25개·시즌 허브·상황(주소별 판정, 번역된 항목만). PR 5b에서 행사 목록·행사 상세·혜택 목록(혜택 상세 제외). PR 5c(#59)에서 블로그 목록·블로그 글·먹거리·구 먹거리. PR 5d(#60)에서 홈·통합 검색(검색은 한국어판처럼 noindex, 언어별 검색 색인은 번역된 항목만). PR #63에서 시즌 허브 카드는 번역된 카드만 보이고 페이지 판정에서 뺌(새 허브를 열어도 다른 페이지의 외국어판이 빠지지 않음) |
| REQ-FUNC-040 | 첫 방문 언어 카드 | 8.10 | PRD, works `multilingual` | 언어 선택 | Must | Test | 2026-12-17 추가, PR 2 |
| REQ-FUNC-041 | 머리글 국기 언어 메뉴 | 8.10 | PRD, works `multilingual` | 언어 전환 | Must | Test | 2026-12-17 추가, PR 2 |
| REQ-FUNC-042 | 매일 자동 번역·캐시·검증 | 8.10 | PRD, works `multilingual` | 외국어판 최신성 | Must | Test | 2026-12-17 추가. PR 4 번역 도구·워크플로(매일 단계는 꺼 둔 채 병합). 항목 외국어판 화면은 PR 5. 2026-12-18 보완(PR #71): 일본어·중국어 문장 수, 다시 번역 표시(용어집 지문·틀린 번역 표시·고친 검사) |
| REQ-FUNC-032 | 홈 구별 타일 지도 | 8.1, 6.3 | PRD, works `home_district_tile_map` | 구 기준 탐색 | Should | Test | 2026-10-30 추가, PR #8 병합·운영 배포. 2026-12-04 타일 배치를 25개 구 목록(`src/lib/districts.ts`)으로 옮김(SEO 10단계 PR 1). 2026-12-04 모든 구의 주요 버튼을 구 페이지로 바꿈(PR 2). 2026-12-05 타일을 구 페이지 링크로 바꿔 홈 정적 HTML에 25개 구 링크(PR 6) |
| REQ-FUNC-033 | 혜택 목록 지역 주소 필터 | 8.3, 8.1 | PRD, works `home_district_tile_map` | 구 기준 탐색 | Should | Test | 2026-10-30 추가, PR #8 병합·운영 배포 |
| REQ-FUNC-034 | 검색 군더더기 단어 제외·일부 단어 결과 | 8.8, 6.4 | PRD, works `design_critique_fixes` | 통합 검색 | Should | Test | 2026-11-02 추가, 로컬 구현 |
| REQ-FUNC-035 | 블로그 관련 글·본문 제목 단계 | 8.7, 11 | PRD, `docs/seo/2026-12-03` 원인 E | 정보글 탐색 | Should | Test | 2026-12-03 추가(7단계) |
| REQ-NF-001 | 정적 배포 유지 | 4, 12 | PRD | 안정 운영 | Must | Analysis |  |
| REQ-NF-002 | 검색 인덱스 선행 생성 | 12 | PRD | 검색 운영 | Must | Test |  |
| REQ-NF-003 | API 키 없는 일반 확인 | 12 | PRD | 개발 가능성 | Must | Test |  |
| REQ-NF-004 | 수집 실패 진단 | 12 | PRD | 운영 진단 | Should | Review |  |
| REQ-NF-005 | 민감값 비노출 | 12 | PRD | 보안 | Must | Inspection |  |
| REQ-NF-006 | 고유 메타데이터·공유 미리보기 | 11 | PRD, `docs/seo/2026-12-03` 원인 A | SEO | Must | Inspection | 2026-12-03 OG·Twitter·기본 이미지·title 템플릿 보완 |
| REQ-NF-007 | canonical sitemap | 11 | PRD | SEO | Must | Inspection |  |
| REQ-NF-008 | robots sitemap 위치 | 11 | PRD | SEO | Must | Inspection |  |
| REQ-NF-009 | JSON-LD 표시 정보 일치 | 11 | PRD | 신뢰 | Must | Review |  |
| REQ-NF-010 | 검색 URL 색인 정책 | 11, 15 | PRD | SEO | Should | Inspection | 필터 쿼리 URL은 canonical로 원래 주소 지정(2026-11-05, works `seo_indexing_fixes`). `/search/` 전체 noindex로 열린 질문 정리(2026-12-03, `docs/seo/2026-12-03/root-cause-analysis.md` 3단계). 2026-12-17부터 빌드 검사가 사이트맵의 noindex 페이지를 막음(works `multilingual` PR 1) |
| REQ-NF-011 | 한국어 UI | 10 | PRD | 콘텐츠 톤 | Must | Review |  |
| REQ-NF-012 | 공공정보 참고 표현 | 10 | PRD | 안전 표현 | Must | Review |  |
| REQ-NF-013 | 페이지별 canonical·og:url | 11 | PRD, works `seo_indexing_fixes` | SEO | Must | Inspection | 2026-11-05 추가, PR #20 병합·운영 배포 |
| REQ-NF-014 | 실제 날짜 lastmod | 11 | PRD, works `seo_indexing_fixes` | SEO | Must | Inspection | 2026-11-05 추가, PR #20 병합·운영 배포 |
| REQ-NF-015 | 혜택 상세 색인 제외 | 11 | PRD, works `seo_indexing_fixes` | SEO | Must | Inspection | 2026-11-05 추가, PR #20 병합·운영 배포. 2026-12-17부터 빌드 검사가 사이트맵의 noindex 페이지를 막음(works `multilingual` PR 1) |
| REQ-NF-017 | 언어별 hreflang·canonical·사이트맵 | 11 | PRD, works `multilingual` | SEO | Must | Inspection | 2026-12-17 추가, PR 2. 2026-12-18 외국어 색인 설정(키키 결정, #58): 외국어 행사 상세·블로그 글 noindex로 시작, hreflang은 색인 쌍만. 블로그 글 설정은 PR 5c에서 켬 |
| REQ-NF-018 | 배포 파일 18,000개 이하 | 12 | PRD, works `multilingual` | 안정 운영 | Must | Test | 2026-12-17 추가, PR 2(`.txt` 설정 D, 16,268→4,211) |
| REQ-NF-016 | 네이버 제출용 RSS·favicon.ico | 11 | PRD, works `seo_indexing_fixes` 6절 | SEO | Should | Test | 2026-12-14 추가, [네이버 색인 조사](../seo/2026-12-14/naver-indexing-investigation.md). 2026-12-17부터 빌드 검사가 모든 HTML의 RSS 링크를 확인(works `multilingual` PR 2) |
| REQ-NF-019 | 합친 글의 옛 주소 301 | 11 | PRD | SEO | Must | Test | 2026-12-21 추가, 겹치는 블로그 글 4개를 3개로 합침 |
| REQ-NF-020 | 바뀐 주소 IndexNow 알리기 | 11 | PRD, works `indexnow` | SEO | Should | Test | 2026-12-28 추가 |
| REQ-IF-001 | 주요 웹 UI | 7, 8 | PRD | 탐색 | Must | Test |  |
| REQ-IF-002 | 공식 링크 인터페이스 | 6.5, 8.2, 8.3 | PRD | 공식 확인 | Must | Inspection |  |
| REQ-IF-003 | 카카오맵 외부 연결 | 8.4 | PRD | 먹거리 탐색 | Must | Test |  |
| REQ-IF-004 | 검색 입력·필터 UI | 8.8 | PRD | 통합 검색 | Must | Test |  |
| REQ-IF-005 | 문의·정정 UI | 8.9 | PRD | 정정 요청 | Must | Review |  |
| REQ-IF-006 | SEO 인터페이스 | 11 | PRD, `docs/seo/2026-12-03` 원인 B | 검색 노출 | Must | Inspection | 2026-12-03 JSON-LD 공통 모듈·Organization·SearchAction 보완(4단계), 행사 Event JSON-LD(5단계), Event offers.url(리치 결과 테스트 후속) |
| REQ-IF-007 | 챗봇 인터페이스 | 7, 10 | PRD | 보조 안내 | Should | Review |  |
| REQ-DATA-001 | 행사 원천 | 9 | PRD | 데이터 신뢰 | Must | Inspection |  |
| REQ-DATA-002 | 행사 저장 구조 | 9 | PRD | 데이터 운영 | Must | Inspection |  |
| REQ-DATA-003 | 혜택 원천 | 9 | PRD | 데이터 신뢰 | Must | Inspection |  |
| REQ-DATA-004 | 혜택 저장 구조 | 9 | PRD | 데이터 운영 | Must | Inspection |  |
| REQ-DATA-005 | 먹거리 원천 | 9 | PRD | 데이터 신뢰 | Must | Inspection |  |
| REQ-DATA-006 | 먹거리 저장 구조 | 9 | PRD | 데이터 운영 | Must | Inspection |  |
| REQ-DATA-007 | 통합 검색 저장 구조 | 9 | PRD | 검색 운영 | Must | Inspection |  |
| REQ-DATA-008 | 챗봇 검색 데이터 | 9 | PRD | 챗봇 운영 | Should | Inspection |  |
| REQ-DATA-009 | 수집 시각·출처 | 9 | PRD | 데이터 신뢰 | Must | Inspection |  |
| REQ-DATA-010 | 원본 식별자·공식 링크 | 9, 6.5 | PRD | 공식 확인 | Must | Inspection |  |
| REQ-DATA-011 | 만료 행사 숨김 | 9 | PRD, works `event_collection_scope` | 목록 품질 | Must | Test | 2026-12-05 수집 범위를 끝나지 않은 행사 전체로(이미 시작한 행사 포함) |
| REQ-DATA-012 | 혜택 기한 구분 | 9 | PRD | 신청 판단 | Must | Inspection |  |
| REQ-DATA-013 | 먹거리 후보 표현 | 9, 10 | PRD | 안전 표현 | Must | Review |  |
| REQ-DATA-014 | Markdown 글 원천 | 9, 8.7 | PRD | 콘텐츠 운영 | Must | Inspection |  |
| REQ-DATA-015 | 공개 글 필터 | 8.7 | PRD | 콘텐츠 노출 | Must | Inspection |  |
| REQ-DATA-016 | AI·공식 확인 보존 | 10 | PRD | 콘텐츠 신뢰 | Must | Review |  |
| REQ-DATA-018 | 번역 저장 형식 | 8.10, 9 | PRD, works `multilingual` | 번역 운영 | Must | Test | 2026-12-17 추가, PR 2 |
| REQ-DATA-019 | 고유명사 용어집 | 8.10, 9 | PRD, works `multilingual` | 번역 품질 | Must | Test | 2026-12-17 추가, PR 3(75개, 번체 칸은 PR 4 지침). 2026-12-18 보완(PR #71): 서울시티·서울도서관·생각마루(78개), `retranslate`, 언어별 고정 사이트 이름 |
| REQ-DATA-020 | 메시지 목록과 번역 원문 목록 | 8.10 | PRD, works `multilingual` | 번역 운영 | Must | Test | 2026-12-17 추가, PR 3(고정 페이지·구·시즌·상황). 2026-12-18 보완(PR #71): 외국어 개인정보처리방침의 한국어판 우선 안내(고정 문장) |
| REQ-DATA-017 | 행사 공식 값 덮어쓰기 | 8.2, 9 | PRD, works `season_hubs` | 공식 정보 확인 | Should | Test | 2026-12-05 추가. 빛초롱·광화문 마켓 상세의 운영 시간과 문의 4건. 2026-12-05 스케이트장 운영 시간·이용 대상 2건. 2026-12-21 노들섬 전시 운영 시간 1건 |
| REQ-CON-001 | 예약·결제·신청 대행 제외 | 7 | PRD | 범위 제한 | Must | Review |  |
| REQ-CON-002 | 계정·개인화 제외 | 7 | PRD | 범위 제한 | Must | Review |  |
| REQ-CON-003 | 실시간 위치 추천 제외 | 7 | PRD | 범위 제한 | Must | Review |  |
| REQ-CON-004 | 법적·행정적 안내 대체 금지 | 7, 10 | PRD | 신뢰·안전 | Must | Review |  |
| REQ-CON-005 | 25개 구 동일 가이드 보장 제외 | 7, 15 | PRD | 범위 제한 | Should | Review |  |
| REQ-CON-006 | 실시간 조회형 앱 제외 | 7 | PRD | 범위 제한 | Must | Review |  |
| REQ-CON-007 | PRD 갱신 규칙 | 14 | PRD | 문서 운영 | Must | Review |  |
| REQ-CON-008 | 데이터 문서 갱신 규칙 | 14 | PRD | 문서 운영 | Should | Review |  |
| REQ-CON-009 | README 갱신 규칙 | 14 | PRD | 문서 운영 | Should | Review |  |
| REQ-CON-010 | change_log 기록 규칙 | 14 | PRD | 문서 운영 | Should | Review |  |

## 13. Verification Plan

| Requirement category | Verification approach | Notes |
| --- | --- | --- |
| Functional requirements | 페이지 접근, 검색·필터 조작, 상세 정보 표시, 외부 링크 동작을 테스트 또는 검사한다. | 구현이 존재할 때는 로컬 또는 정적 산출물 기준으로 확인한다. |
| Non-functional requirements | 빌드 흐름, 검색 인덱스 생성, 메타데이터, sitemap, robots, JSON-LD, 민감값 노출 여부를 검사한다. | 외부 API 키 없이 일반 페이지 확인이 가능한지 별도 확인한다. |
| Interface requirements | 주요 UI, 공식 링크, 카카오맵 링크, 정정 요청, SEO 인터페이스, 챗봇 UI를 점검한다. | 챗봇 범위는 PRD 열린 질문과 함께 관리한다. |
| Data requirements | `public/data` JSON, 검색 인덱스, Markdown frontmatter, 수집 시각, 출처, 공식 링크, 만료·기한 처리를 검사한다. | 실제 API 키나 `.env.local` 값은 검증 입력으로 사용하지 않는다. |
| Constraints | PRD 제외 범위와 문서 운영 규칙이 SRS·구현 범위에 반영됐는지 리뷰한다. | 범위 변경 시 PRD 갱신 여부를 확인한다. |

## 14. Assumptions

- 서울시티의 현재 배포 방향은 정적 사이트 구조를 유지하는 것입니다.
- SRS의 요구사항 ID 체계는 `.agents/workflow/prd_to_srs_prompt.md`의 `REQ-FUNC`, `REQ-NF`, `REQ-IF`, `REQ-DATA`, `REQ-CON` 형식을 따릅니다.
- README는 프로젝트 구조와 실행·배포 맥락을 확인하는 보조 문서이며, 제품 요구사항의 최종 기준은 PRD입니다.
- 정량 KPI의 목표값은 PRD에 확정되어 있지 않으므로 이 SRS는 KPI 후보를 추적 대상으로만 반영합니다.
- 챗봇은 PRD의 현재 포함 범위에 있으나, 확장 범위는 PRD의 열린 질문으로 남아 있습니다.

## 15. Open Questions

- 서울 25개 구 전체에 대해 내부 구별 가이드를 제공할 것인가?
- 챗봇은 블로그 기반 안내만 유지할 것인지, 행사·혜택·먹거리 검색까지 확장할 것인지 결정해야 합니다.
- 블로그는 보조 콘텐츠로 둘 것인지, SEO 유입의 핵심 채널로 키울 것인지 결정해야 합니다.
- 데이터 최신성 경고를 어떤 기준으로 사용자에게 노출할지 결정해야 합니다.
- 통합 검색 사용률, 상세 페이지 클릭률, 공식 링크 클릭률, 블로그 체류 시간, 데이터 수집 실패 빈도, 정정 요청 처리 시간의 목표값을 어떻게 설정할지 결정해야 합니다.
