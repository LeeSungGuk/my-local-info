# 나머지 15개 구 페이지(구 허브) 구현 계획

- 상태: PR 1(25개 구 목록으로 데이터 모델 정리) 로컬 구현·검증 완료, PR 리뷰 대기
- 작성일: 2026-12-04
- 상위 목록: [works 현황](../README.md)
- 입력: [SEO 10단계 계획](../../seo/2026-12-04/district-hubs-plan.md)(목적·조사·결정 기록. intent·spec 역할), [SRS](../../srs/seoulcity_srs.md) `REQ-FUNC-017`~`019`·`032`

## 진행 체크 요약

완료한 작업:

- [x] 계획 승인(2026-12-04, 방법 B와 색인 기준. [계획 7절](../../seo/2026-12-04/district-hubs-plan.md#7-결정-기록-2026-12-04))
- [x] PR 1 로컬 구현과 검증(아래 PR 1절)

남은 작업:

- [ ] PR 1 리뷰·병합
- [ ] PR 2 구 허브 템플릿, 15개 구 `noindex, follow` 공개
- [ ] PR 3 소개 문장 15개(주인 검토 후)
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
