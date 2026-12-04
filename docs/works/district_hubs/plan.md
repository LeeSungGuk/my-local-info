# 나머지 15개 구 페이지(구 허브) 구현 계획

- 상태: PR 1 병합(#37, `6b96723cf`). PR 2 병합(#38, `8a997ce9c`). PR 3(소개 문장 15개) 로컬 구현·검증 완료, PR 리뷰 대기
- 작성일: 2026-12-04
- 상위 목록: [works 현황](../README.md)
- 입력: [SEO 10단계 계획](../../seo/2026-12-04/district-hubs-plan.md)(목적·조사·결정 기록. intent·spec 역할), [SRS](../../srs/seoulcity_srs.md) `REQ-FUNC-017`~`019`·`032`·`036`, [소개 문장과 출처](./intros.md)

## 진행 체크 요약

완료한 작업:

- [x] 계획 승인(2026-12-04, 방법 B와 색인 기준. [계획 7절](../../seo/2026-12-04/district-hubs-plan.md#7-결정-기록-2026-12-04))
- [x] PR 1 로컬 구현과 검증(아래 PR 1절)
- [x] PR 1 리뷰·병합(#37, `6b96723cf`)
- [x] PR 2 로컬 구현과 검증(아래 PR 2절)
- [x] PR 2 리뷰·병합(#38, `8a997ce9c`)
- [x] 소개 문장 15개 주인 승인(2026-12-04, [확정본과 출처](./intros.md))
- [x] PR 3 로컬 구현과 검증(아래 PR 3절)

남은 작업:

- [ ] PR 3 리뷰·병합
- [ ] PR 4 내부 링크와 관련 글 매칭
- [ ] PR 5 색인 기준 적용
- [ ] (운영자) 배포 2~4주 뒤 Search Console에서 새 구 주소 색인 상태와 노출 확인

## PR 1. 25개 구 목록으로 데이터 모델 정리

### 바뀐 것

| 대상 | 내용 |
| --- | --- |
| `src/lib/districts.ts` | `SEOUL_DISTRICTS` 한 목록에 25개 구(slug, 이름, 타일 `row`·`col`, 구청 주소 `officeUrl`)를 서울시 행정 순서로 둔다. 가이드 내용은 선택 필드 `guide`다. 가이드가 있는 10개 구만 `guide`를 갖도록 타입으로 막는다. `getGuidedDistricts()`는 기존 10개 순서를 지킨다 |
| `src/lib/district-map.ts` | `SEOUL_DISTRICT_TILES`를 지웠다. `buildDistrictMapEntries`는 구 목록을 받아 타일 순서(행, 열)로 정렬한다. 클라이언트 번들에 구 데이터가 실리지 않도록 목록은 서버 페이지가 넘긴다 |
| `src/lib/food.ts` | 25개 구 이름 목록(`seoulFoodDistrictNames`)을 지우고 `SEOUL_DISTRICTS`를 쓴다. 쓰지 않던 `getDistrictsWithFood`를 지웠다 |
| 구 페이지·먹거리·목록·사이트맵·관련 글 | `getAllDistricts`·`getDistrictBySlug`·`getDistrictSlugs`를 `getGuidedDistricts`·`getGuidedDistrictBySlug`로 옮겼다. 공식 확인 링크는 `officeUrl`과 `{구}청`으로 만든다 |

화면과 주소는 바뀌지 않는다. 페이지는 지금처럼 가이드가 있는 10개 구만 만든다.

### 구청 주소 확인 (2026-12-04)

"구청 주소"는 각 구청 공식 홈페이지 주소로 보고, `curl -L`로 최종 응답 200을 확인한 주소만 넣었다. 15개 구 모두 200이었다. 기존 10개 구 주소도 모두 200이다.

| 구 | 주소 | 결과 |
| --- | --- | --- |
| 동대문구 | https://www.ddm.go.kr | 200 |
| 중랑구 | https://www.jungnang.go.kr | 200 (리디렉션 1회) |
| 성북구 | https://www.sb.go.kr | 200 |
| 강북구 | https://www.gangbuk.go.kr | 200. 본문은 브라우저 확인용 스크립트라 curl로 제목을 보지 못했다 |
| 도봉구 | https://www.dobong.go.kr | 200 |
| 노원구 | https://www.nowon.kr | 200 (리디렉션 1회) |
| 은평구 | https://www.ep.go.kr | 200 (리디렉션 2회) |
| 양천구 | https://www.yangcheon.go.kr | 200 (리디렉션 1회) |
| 강서구 | https://www.gangseo.seoul.kr | 200 (리디렉션 1회) |
| 구로구 | https://www.guro.go.kr | 200 |
| 금천구 | https://www.geumcheon.go.kr | 200 |
| 동작구 | https://www.dongjak.go.kr | 200 (리디렉션 1회) |
| 관악구 | https://www.gwanak.go.kr | 200 (리디렉션 1회) |
| 서초구 | https://www.seocho.go.kr | 200 |
| 강동구 | https://www.gangdong.go.kr | 200 |

### 검증

- `npm run lint`, `npx tsc --noEmit`, `npm test`(217개. main은 212개), `npm run build` 통과.
- 새 테스트 `src/lib/districts.test.mts`: 25개 구가 한 번씩, 5×5 칸에 하나씩 있는지, 15개 slug, 구청 주소, 가이드 10개 순서, slug 조회.
- `out/` 확인(같은 데이터 커밋 `bd6db7d80`로 main과 PR을 빌드): HTML 1,522개, `out/districts/*/index.html` 10개, 먹거리 하위 10개, 사이트맵 414개·구 21개.
- main 빌드와 비교: `_next/` 밖 15,708개 파일 모두 같다. 빌드마다 바뀌는 값만 정규화했다(빌드 ID, 해시 파일명, RSC 행 순서와 행 번호, head의 async 스크립트 순서). 클라이언트 JS 합계도 725,241바이트로 같다.
- 기존 결정 유지: 혜택 상세 1,099개 모두 `noindex, follow`·사이트맵 0개, 구 페이지 행사 링크 80개 모두 `out/events/{id}/` 존재, 구 페이지 포스터 경로 0개, 구 페이지 `Event` JSON-LD 0개, 사이트맵 구 항목 `lastmod` 0개. `event-json-ld` 테스트(offers.url) 통과.

## PR 2. 구 허브 템플릿, 15개 구 `noindex, follow` 공개

### 바뀐 것

| 대상 | 내용 |
| --- | --- |
| `src/app/districts/[slug]/page.tsx` | 라우트 하나가 25개 구를 모두 만든다. 행사·혜택·관련 글·구청 링크·다른 구 계산은 한 벌이고, 가이드가 있으면 권역·상황·코스·먹거리 영역을 더 그린다. 가이드가 없는 구는 "{구} 다가오는 행사"(최대 6개), "{구} 생활 혜택 N건"(구 혜택 전체를 분야별로 묶고 분야마다 수와 마감·상시 표시), 관련 글, 구청 링크, 다른 구를 보인다. 소개 문장 자리는 비워 둔다(PR 3) |
| `src/lib/districts.ts` | `getDistrictBySlug`(25개 구), `isIndexedDistrict`(지금은 가이드가 있는 구만 `true`. PR 5에서 혜택 20건·소개 문장 기준으로 바꾼다), `getDistrictPageCopy`(가이드 없는 구는 H1과 title이 "{구} 행사·생활 혜택". 사이트 title 템플릿이 " \| 서울시티"를 붙인다) |
| `src/lib/benefit-utils.ts` | `groupBenefitsByField`. 많은 분야부터, 같은 수면 분야 이름순 |
| 메타데이터·사이트맵 | `isIndexedDistrict`가 `false`인 구는 `robots: { index: false, follow: true }`. 사이트맵은 `isIndexedDistrict` 구만 넣는다. canonical은 레이아웃 기본값으로 자기 주소 |
| `/districts/` | 가이드 10개 카드 아래 "나머지 15개 구의 행사와 혜택" 카드 15개(구 이름, 행사 수, 혜택 수). 구 페이지 수 표시를 25개로 |
| 홈 타일 지도 | 모든 구의 주요 버튼이 `/districts/{slug}`(가이드 구 "{구} 가이드 보기", 나머지 "{구} 행사·혜택 보기"). 행사·혜택 목록은 모든 구에서 보조 링크. 가이드 표시점은 10개 구만. [타일 지도 명세](../home_district_tile_map/spec.md) `MAP-02`, 6절, `AC-05` 갱신 |

하지 않은 것: 소개 문장(PR 3), 이웃 구 링크·행사·혜택 상세의 구 이름 링크·관련 글 매칭 수정(PR 4), 색인 기준 적용(PR 5). 15개 구에는 먹거리 하위 페이지를 만들지 않는다.

### 검증 (2026-12-04)

- `npm run lint`, `npx tsc --noEmit`, `npm test`(222개. main은 217개), `npm run build` 통과.
- 새·바뀐 테스트: `districts.test.mts`(25개 slug 조회, 색인 구 = 가이드 10개, H1·title 문구), `benefit-utils.test.mts`(분야 묶음 순서), `district-map.test.mts`(25개 구 주요 버튼이 모두 구 페이지, 행사 없는 구의 행사 링크 없음).
- `out/` 확인(main과 같은 데이터 커밋 `6b96723cf`, 행사 `collectedAt 2026-12-03T21:43Z`로 빌드)

| 항목 | 결과 |
| --- | --- |
| HTML 총수 | 1,537 (main 1,522 + 15) |
| 구 페이지 / 먹거리 하위 | 25 / 10 |
| 15개 구 `<meta name="robots" content="noindex, follow">` | 15 |
| 15개 구 canonical | 15개 모두 자기 주소(`https://seoulcities.net/districts/{slug}/`) |
| 15개 구 H1·title | 모두 "{구} 행사·생활 혜택"·"{구} 행사·생활 혜택 \| 서울시티" |
| 사이트맵 전체 / 구 항목 | 414 / 21 (main과 주소 집합이 같다. 구 항목 순서만 행정 순서로 바뀜) |
| 15개 slug로 가는 내부 링크 | 15 (모두 `/districts/` 목록, 구마다 1) |
| 혜택 상세 `noindex, follow` | 1,099 / 1,099, 사이트맵 0 |
| 구 페이지 행사 링크 | 71개 모두 `out/events/{id}/` 존재 |
| 구 페이지 포스터 경로 / `Event` JSON-LD / 사이트맵 구 `lastmod` | 0 / 0 / 0 |

15개 구 페이지의 혜택 수와 다가오는 행사 수(행사 카드는 최대 6개):

| 구 | 구 혜택 | 분야 | 다가오는 행사 | 무료 |
| --- | --- | --- | --- | --- |
| 동대문구 | 76 | 10 | 1 | 1 |
| 중랑구 | 21 | 8 | 0 | 0 |
| 성북구 | 60 | 9 | 3 | 2 |
| 강북구 | 26 | 8 | 2 | 0 |
| 도봉구 | 21 | 7 | 0 | 0 |
| 노원구 | 26 | 9 | 3 | 2 |
| 은평구 | 45 | 9 | 3 | 2 |
| 양천구 | 41 | 9 | 1 | 1 |
| 강서구 | 32 | 7 | 2 | 0 |
| 구로구 | 44 | 8 | 0 | 0 |
| 금천구 | 26 | 7 | 2 | 0 |
| 동작구 | 49 | 9 | 3 | 3 |
| 관악구 | 34 | 7 | 0 | 0 |
| 서초구 | 25 | 7 | 12 (카드 6) | 4 |
| 강동구 | 9 | 5 | 5 | 1 |

- main 빌드와 비교: main에 있던 HTML 1,522개 중 1,521개는 RSC 스크립트, 해시 파일명, 빌드 ID, React 텍스트 구분 주석(`<!-- -->`)만 정규화하면 같다. 다른 하나는 `/districts/`(15개 카드와 문구). 기존 10개 구 페이지와 먹거리 하위 10개는 보이는 HTML이 같다. 홈은 지도 데이터(`slug`·`hasGuide`)가 RSC 안에서만 바뀐다.

## PR 3. 소개 문장 15개

### 바뀐 것

| 대상 | 내용 |
| --- | --- |
| `src/lib/districts.ts` | 가이드가 없는 구의 타입(`HubDistrict`)에 `intro: string`을 필수로 두고, 주인이 승인한 확정본 15개를 `hubIntros`(`Record<HubDistrictSlug, string>`)에 넣었다. 문장은 확정본 표에서 스크립트로 옮겼고 글자 하나 바꾸지 않았다. 가이드가 있는 구는 `intro`를 가질 수 없다(`intro?: undefined`). 기존 10개 구의 `editorialIntro`는 그대로다 |
| `src/app/districts/[slug]/page.tsx` | 가이드가 없는 구 페이지의 H1 아래에 `intro`를 보인다. 가이드 구의 `editorialIntro`와 같은 글자 크기·간격이다 |
| [`intros.md`](./intros.md) | 확정본 표(구, slug, 문장, 글자 수, 사실별 출처, 우리 데이터 대조), 뺀 것, 구청 페이지를 읽지 못한 곳, 출처끼리 다른 곳, 승인 기록 |

PR 5를 위한 데이터 모양: 소개 문장은 가이드가 없는 구의 필수 필드라서 15개 구 모두 "소개 문장 있음"이다. PR 5의 색인 판정은 이 필드가 비어 있지 않은지와 구 혜택 수(20건 이상)로 할 수 있다. 판정 로직은 넣지 않았다. `isIndexedDistrict`는 지금처럼 가이드 구만 `true`다.

바꾸지 않은 것: 15개 구는 계속 `noindex, follow`이고 사이트맵에 없다. meta description은 그대로 "{구}에서 열리는 다가오는 행사와 {구}가 제공하는 생활 혜택을 분야별로 모았습니다."이고, WebPage JSON-LD의 description도 같은 문장이다. 소개 문장을 description에 쓸지는 정하지 않았다.

### 검증 (2026-12-04)

- `npm run lint`, `npx tsc --noEmit`, `npm test`(224개. main은 222개), `npm run build` 통과.
- 새 테스트(`districts.test.mts`): 15개 구 모두 소개 문장이 1~2문장, 100~150자, 문장마다 그 구 이름, 서로 다름. 코드의 소개 문장 15개가 [`intros.md`](./intros.md) 표의 문장과 글자 단위로 같음(문서 한 글자를 바꾸면 실패하는 것을 확인).
- `out/` 확인(main `8a997ce9c`와 PR을 같은 데이터로 빌드, 행사 `collectedAt 2026-12-04T11:12Z`). 확정본 표와의 비교와 main 대비 차이는 스크립트로 셌다.

| 항목 | 결과 |
| --- | --- |
| 15개 구 페이지에 소개 문장(H1 바로 아래 `<p>`) | 15 |
| 확정본과 글자 단위로 같은 문장 | 15 / 15 |
| 문장 수 / 그 구 이름이 있는 문장 | 30 / 30 (15개 구 모두 두 문장 다 구 이름 포함) |
| 15개 구 `<meta name="robots" content="noindex, follow">` | 15 |
| 15개 구 meta description | 15개 모두 PR 2 문구 그대로 |
| 사이트맵 전체 / 구 항목 | 433 / 21 (main 433 / 21, 주소 집합 같음, 15개 slug 0) |
| HTML 총수 | 1,556 (main 1,556, 파일 목록 같음) |
| main과 다른 HTML | 15개 구 페이지뿐이고, 소개 문장 `<p>` 하나를 빼면 main과 같다. 그 밖의 1,541개(기존 10개 구 페이지 포함)는 빌드 ID 주석, `_next` 경로, 스크립트 내용과 개수, React 텍스트 구분 주석을 정규화하면 같다 |
| 혜택 상세 `noindex, follow` | 1,099 / 1,099, 사이트맵 0 |
| 구 페이지 행사 링크 | 154개(서로 다른 행사 77개) 모두 `out/events/{id}/` 존재 |
| 구 페이지 포스터 경로 / `Event` JSON-LD / 사이트맵 구 `lastmod` | 0 / 0 / 0 |

사이트맵·HTML 총수가 계획 기준값(414·1,522)과 다른 것은 데이터 커밋이 달라서다(main도 같은 값).
