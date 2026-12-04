# SEO 감사 원인 분석 (2026-12-03)

- 입력: [SEO 종합 감사 보고서](./seoulcities-net-seo-analysis.md) (2026-12-03 감사, 63/100, 원본 그대로 보관)
- 확인 기준: `origin/main` `04f0bfc41`의 코드와 `npm run build` 결과(`out/`), 운영 사이트 `https://seoulcities.net` (2026-12-03 09:50~10:30 KST에 `curl`로 확인)
- 범위: 원인 확인과 수정 방향 제안만 한다. 화면·스크립트·설정 코드는 바꾸지 않았다.
- 보고서가 말하는 `seoulcities.net-audit/raw`, `fixes/` 폴더는 받지 못했다. 보고서 본문만 근거로 삼았다.

## 1. 근본 원인 요약

보고서의 발견 사항은 아래 5가지 원인과 별도 설정 1건으로 설명된다.

| 원인 | 설명하는 발견 사항 |
| --- | --- |
| A. 페이지 메타데이터 공통 헬퍼가 없다 | 행사 OG/Twitter가 홈 값, og:image 없음, `twitter:card=summary`, 제목·설명 길이, 블로그 제목에 브랜드 없음, `/search/` 색인 |
| B. 구조화 데이터(JSON-LD)와 사이트 엔티티를 모아 둔 곳이 없다 | Event JSON-LD 없음, JSON-LD URL 끝 슬래시 없음, 브랜드명 혼용, BlogPosting `image` 없음, Organization·SearchAction 없음 |
| C. 정적 export에서 목록을 클라이언트에서만 그린다 | 혜택 1,099건 색인 불가, `/benefits/` 1.65MB, `/search/` H1 0개 |
| D. 빌드 시점 스냅샷과 손으로 쓴 구 가이드에 기댄다 | 지난 행사가 사이트맵에 남음, 25개 구 중 15개 404, 끝난 행사 상세의 404 |
| E. 블로그 생성 파이프라인과 글 템플릿이 링크·이미지·제목 구조를 만들지 않는다 | 블로그 내부 링크 구조, 커버 SVG, 헤딩 H1→H3, `/blog/` 809KB |
| 별도. 호스팅 헤더 설정 파일이 없다 | HSTS·CSP·X-Frame-Options 없음, HTML·정적 자산 캐시 |

### A. 페이지 메타데이터 공통 헬퍼가 없다

각 페이지가 `metadata`나 `generateMetadata`를 직접 쓴다. 루트 레이아웃에는 홈의 제목·설명이 담긴 `openGraph`가 있다(`src/app/layout.tsx:63-71`). Next.js는 `openGraph` 객체를 통째로 상속한다. 그래서 `openGraph`를 직접 쓰지 않은 페이지는 홈의 `og:title`·`og:description`을 그대로 받는다. `og:url`만 `"./"`라서 페이지마다 바뀐다. `twitter` 메타는 어디에도 없어서 Next.js가 상속된 `openGraph` 값을 복사한다. 이미지가 없으니 `twitter:card`는 `summary`가 된다.

빌드 결과에서 홈과 같은 `og:title`을 가진 색인 대상 페이지는 106개다. 행사 상세 85개, 구 먹거리 10개, 목록·정적 페이지 11개(`/about/`, `/benefits/`, `/blog/`, `/contact/`, `/disclosure/`, `/districts/`, `/events/`, `/food/`, `/notice/`, `/privacy/`, `/search/`)다.

레이아웃에 `title.template`이 없어서(`src/app/layout.tsx:56`) 페이지마다 `| 서울시티`를 손으로 붙인다. 블로그 상세(`src/app/blog/[slug]/page.tsx:44`)와 소개(`src/app/about/page.tsx:4`)는 이 접미사가 빠져 있다.

### B. 구조화 데이터와 사이트 엔티티를 모아 둔 곳이 없다

JSON-LD는 페이지마다 그 자리에서 만든다. 공통인 것은 직렬화 함수(`src/lib/json-ld.ts:1`)뿐이다. 그래서 다음 문제가 따로따로 생겼다.

- 주소를 `${SITE_URL}/blog/${slug}`처럼 직접 이어 붙여 끝 슬래시가 없다. 사이트맵은 `toSitemapEntry`에서 슬래시를 붙인다(`src/app/sitemap.ts:17-20`). 이 처리를 JSON-LD와 함께 쓰지 않는다.
- 블로그만 사이트 이름을 지역 상수 `"서울시 생활 정보"`로 둔다(`src/app/blog/[slug]/page.tsx:13`). 레이아웃 WebSite 이름은 `"서울시티"`다(`src/app/layout.tsx:24`).
- 행사 상세에는 JSON-LD가 아예 없다(`src/app/events/[id]/page.tsx` 전체). 사이트 엔티티(Organization)도 없다.

### C. 정적 export에서 목록을 클라이언트에서만 그린다

사이트는 `output: "export"`로 정적 HTML을 만든다(`next.config.ts:8`). `useSearchParams()`를 쓰는 클라이언트 컴포넌트를 `<Suspense>`로 감싸면, 빌드된 HTML에는 fallback만 들어가고 목록은 브라우저에서 그려진다. 데이터는 RSC 페이로드로 HTML에 함께 실린다.

- `/benefits/`: `src/app/benefits/page.tsx:60-62`의 Suspense 안에서 `BenefitsCatalog`가 `useSearchParams()`를 쓴다(`src/components/BenefitsCatalog.tsx:23`). 빌드 HTML은 1,651,328바이트이고 "혜택 목록을 불러오는 중입니다"만 보인다. 혜택 상세로 가는 `href`는 0개다.
- `/search/`: `src/app/search/page.tsx:13-22`의 Suspense 안에서 `SearchResultsView`가 `useSearchParams()`를 쓴다(`src/components/SearchResultsView.tsx:61`). H1은 이 컴포넌트 안에 있어서 빌드 HTML에는 없다.
- `/events/`는 같은 구조가 아니다. 빌드 HTML에 행사 상세 링크 24개가 들어 있다.

### D. 빌드 시점 스냅샷과 손으로 쓴 구 가이드에 기댄다

- 행사 데이터는 수집할 때 한 번만 "종료일 ≥ 오늘"로 거른다(`scripts/fetch-seoul-events.js:295-302`, `:401`). 사이트맵은 색인 파일의 행사를 다시 거르지 않고 모두 넣는다(`src/app/sitemap.ts:34-39`, `:60-63`). 배포는 매일 07:30 KST 한 번이다. 그래서 D일에 끝난 행사는 D+1일 07:30까지 사이트맵에 남는다. 수집이 실패해 기존 데이터를 유지(`keep-existing`)한 날에는 하루 더 남는다.
- 행사 상세는 색인 파일에 있는 행사만 만든다(`src/app/events/[id]/page.tsx:11-16`). 행사가 끝나 색인에서 빠지면 다음 배포부터 그 주소는 404가 된다. 보고서에는 없는 항목이다. Search Console의 11/9 "404" 알림과 관련 있을 수 있다(추정).
- 구 가이드는 `src/lib/districts.ts:46-448`에 손으로 쓴 10개 구뿐이다. 나머지 15개 구 주소는 페이지가 없어 404다.

### E. 블로그 생성 파이프라인과 글 템플릿이 링크·이미지·제목 구조를 만들지 않는다

- 글 상세 템플릿에는 관련 글 영역이 없다. 본문 밖 내부 링크는 `/blog/` 하나뿐이다(`src/app/blog/[slug]/page.tsx:250-251`).
- `/blog/` 목록은 모든 글을 한 페이지에 그린다(`src/app/blog/page.tsx:12`, `:30`). 빌드 HTML은 812,335바이트다.
- 커버는 SVG로만 만든다(`scripts/generate-blog-cover.js:55`, `src/lib/posts.ts:47-48`).
- 생성 프롬프트의 본문 예시가 `### 소제목`이다(`scripts/generate-blog-post.js:664`). 공식 확인 링크도 `###`로 붙인다(`:535`). 그래서 글 H1 다음이 H3다.

### 별도. 호스팅 헤더 설정 파일이 없다

`public/_headers`가 없다. 운영 응답 헤더는 Cloudflare Pages 기본값이다. `x-content-type-options: nosniff`, `referrer-policy`는 있다. HSTS·CSP·`X-Frame-Options`는 없다. HTML은 `max-age=0, must-revalidate`, 해시 파일명인 JS도 `max-age=14400, must-revalidate`다.

## 2. 발견 사항별 확인

판정은 맞음 / 틀림 / 일부다. 크기는 작음(파일 1~2개, 반나절 이내) / 중간(여러 파일이나 새 공통 모듈) / 큼(데이터·콘텐츠 작업이나 구조 변경)이다.

| 발견 사항 | 판정 | 원인 위치 | 고치는 방법 | 크기 |
| --- | --- | --- | --- | --- |
| 행사 페이지 OG/Twitter가 홈 값 | 맞음(범위는 더 넓음) | `src/app/events/[id]/page.tsx:30-33`에 `openGraph` 없음. `src/app/layout.tsx:63-71` 상속. 구 먹거리 `src/app/districts/[slug]/food/page.tsx:41-44`, 목록·정적 페이지도 같음 | 원인 A. `title`·`description`·`path`·`image`를 받아 `openGraph`·`twitter`까지 채우는 헬퍼를 만들고 모든 페이지에서 쓴다 | 작음~중간 |
| Event JSON-LD 없음 | 맞음 | `src/app/events/[id]/page.tsx`에 JSON-LD 없음 | 원인 B. 행사 데이터(`startDate`·`endDate`·`venue`·`fee`·`imageUrl`, `scripts/fetch-seoul-events.js:233-245`)로 `Event`를 만든다. Rich Results Test로 확인 후 배포 | 중간 |
| 혜택 1,099건이 클라이언트 렌더 + noindex | 맞음. 단 noindex는 의도한 결정 | 목록은 원인 C(`src/app/benefits/page.tsx:60-62`, `src/components/BenefitsCatalog.tsx:23`). 상세 noindex는 `src/app/benefits/[id]/page.tsx:32-33`, 2026-11-05 결정([plan 2절](../../works/seo_indexing_fixes/plan.md#2-결정)) | 목록 첫 화면과 상세 링크를 서버에서 그리고, 필터만 클라이언트에 둔다. noindex 해제는 본문 보강과 함께 제품 결정으로 다룬다 | 중간(목록) · 큼(색인 전환) |
| 25개 구 중 15개 404 | 일부 | `src/lib/districts.ts:46-448`에 10개 구만 있음 | 원인 D. 데이터만으로 만드는 최소 구 허브 페이지 템플릿을 두거나, 손으로 쓴 가이드를 늘린다 | 중간(템플릿) · 큼(가이드 15개) |
| 블로그 내부 링크 구조(인링크 중앙값 1) | 맞음(실제는 더 나쁨) | `src/app/blog/[slug]/page.tsx:250-251`, `src/app/blog/page.tsx:12`·`:30` | 원인 E. 글 하단에 같은 태그·지역·상황의 관련 글 3~4편, 목록 페이지네이션 | 중간 |
| og:image 없음 | 맞음 | 어떤 `metadata`에도 `images`가 없고 `opengraph-image` 파일도 없음 | 원인 A. 기본 OG 이미지 1장을 먼저 두고, 페이지 종류별 이미지는 다음 단계로 | 작음(기본 1장) · 중간(종류별) |
| 블로그 커버가 SVG | 맞음 | `scripts/generate-blog-cover.js:55`, `src/lib/posts.ts:47-48` | 원인 E. 커버 생성 때 PNG(1200×630)도 함께 만들어 `og:image`·`BlogPosting.image`에 쓴다 | 중간 |
| JSON-LD URL에 끝 슬래시 없음 | 맞음 | `src/app/blog/[slug]/page.tsx:89`·`:104`·`:110`, `src/app/districts/[slug]/page.tsx:454`·`:478`, `src/app/situations/[slug]/page.tsx:100`·`:104` | 원인 B. 사이트 절대 주소를 만드는 함수 하나를 사이트맵·JSON-LD가 함께 쓴다. 빌드 결과 237개 페이지가 해당 | 작음 |
| 브랜드명 "서울시 생활 정보"와 "서울시티" 혼용 | 맞음 | `src/app/blog/[slug]/page.tsx:13`·`:80-88` vs `src/app/layout.tsx:24` | 원인 B. 사이트 이름 상수를 `site-config.ts`에 두고 Organization 하나로 author·publisher를 맞춘다 | 작음 |
| 지난 행사가 사이트맵에 남음 | 일부 | `src/app/sitemap.ts:34-39`·`:60-63`이 다시 거르지 않음 | 원인 D. 사이트맵에서 `filterVisibleEvents`(`src/lib/event-visibility.ts:38`)로 거른다. 끝난 행사 상세를 404 대신 "종료" 표시로 남길지도 함께 정한다 | 작음(사이트맵) · 중간(종료 페이지) |
| 제목·설명이 짧음 | 일부 | 레이아웃 `title.template` 없음(`src/app/layout.tsx:56`), 정적 페이지 설명을 손으로 씀, 행사 설명은 `buildSummary`(`scripts/fetch-seoul-events.js:242`) | 원인 A. 템플릿과 헬퍼로 길이·브랜드를 맞추고, 행사 제목은 60자 안으로 자른다 | 작음 |
| `/search/` 색인 가능, H1 없음 | 맞음 | `src/app/search/page.tsx:4-7`에 `robots` 없음, H1은 `SearchResultsView` 안 | `robots: { index: false, follow: true }`와 Suspense 밖 H1 | 작음 |
| 보안 헤더 없음 | 맞음 | `public/_headers` 없음 | `public/_headers`에 HSTS, `frame-ancestors 'self'`. CSP는 GA·AdSense 허용 목록을 정한 뒤 | 작음 |
| 캐시 헤더 | 맞음 | `public/_headers` 없음 | `/_next/static/*`에 `max-age=31536000, immutable`. HTML 엣지 캐시는 Cloudflare 규칙으로 따로 판단 | 작음 |
| 사이트맵 lastmod 25개 없음 | 맞음. 단 의도한 결정 | `src/app/sitemap.ts:55-59` | 근거 날짜가 없는 페이지는 생략하기로 2026-11-05에 정했다. 보고서의 "빌드 시각 기록" 권고는 그때 버린 방식이다. 유지를 권한다 | - |
| 홈·구 페이지 H1에 키워드 없음 | 맞음 | `src/components/HomeHero.tsx:18`, `src/app/districts/[slug]/page.tsx:111-113`(`district.headline`) | 문구 변경이라 운영자 판단이 필요하다 | 작음 |
| 블로그 헤딩 H1→H3 | 맞음 | `scripts/generate-blog-post.js:664`·`:535` | 프롬프트 예시를 `##`로 바꾸거나, 렌더링 때 단계를 맞춘다. 기존 글 224편은 렌더링 쪽에서 처리하는 편이 싸다 | 작음 |
| 구 페이지 "강남구 에서" 문구 오류 | 틀림 | - | 화면에는 "강남구에서"로 나온다. 4절 참고 | - |
| llms.txt 없음 | 맞음 | `public/llms.txt` 없음 | 선택 사항. 사이트 구조와 허브 링크만 담는다 | 작음 |

## 3. 보고서와 다른 점

1. **OG 문제는 행사만이 아니다.** 보고서는 "블로그·구 페이지는 정상"이라고 했다. 빌드 결과로는 홈과 같은 `og:title`을 가진 페이지가 106개다. 행사 85개 외에 구 먹거리 10개와 목록·정적 페이지 11개가 같다.
2. **제목 60자 초과가 있다.** 보고서는 "60자 초과 0"이라고 했다. 빌드 결과 행사 상세 10개가 60자를 넘고 가장 긴 것은 84자다. 운영 `/events/seoul-event-160272/`의 제목은 72자다.
3. **블로그 인링크는 보고서보다 나쁘다.** 보고서의 중앙값 1은 `/blog/` 목록의 링크다. 목록을 빼면 224편 중 203편이 다른 페이지에서 링크를 받지 못한다(중앙값 0, 최대 6).
4. **15개 구 404는 깨진 링크가 아니다.** 빌드 결과에서 없는 구 주소(`/districts/guro/` 등)를 가리키는 내부 링크는 0개다. 홈 타일 지도는 가이드가 없는 구를 행사·혜택 필터 목록으로 보낸다(`src/lib/district-map.ts:186-190`). 사이트맵에도 없다. 문제는 링크 오류가 아니라 구 단위 페이지가 없다는 커버리지다.
5. **혜택 상세 noindex는 결함이 아니라 2026-11-05 결정이다.** 당시 혜택 상세는 본문 중앙값 253자였고, 공공데이터 원문 위주라 전체를 noindex로 두고 사이트맵에서 뺐다([seo_indexing_fixes plan](../../works/seo_indexing_fixes/plan.md)). 보고서의 "noindex 해제" 권고는 이 판단과 부딪힌다. 해제하려면 상세 본문 보강이 먼저다. 보고서가 말한 "혜택 상세 noindex 4개"는 크롤 상한 때문에 본 수이고, 실제로는 상세 1,099개 전부다.
6. **lastmod 생략도 의도한 결정이다.** 근거 날짜가 없는 페이지는 생략한다는 같은 날 결정에 따른 것이다.
7. **"강남구 에서" 문구 오류는 측정 도구의 착시다.** 코드는 `{district.name}에서`이고(`src/app/districts/[slug]/page.tsx:146`, `src/app/districts/[slug]/food/page.tsx:75`), HTML은 `강남구<!-- -->에서`다. React가 텍스트 조각 사이에 넣는 주석을 크롤러가 공백으로 바꿨다. 화면에는 "강남구에서"로 나온다.
8. **공식 출처 링크가 아예 없지는 않다.** 224편 중 25편에 생성기가 붙인 "공식 확인 링크"가 있다(`scripts/generate-blog-post.js:520-536`). 나머지 199편에 없는 것은 맞다.
9. **지난 행사 3건은 크롤 시각의 영향이 크다.** 크롤은 12/3 00:30~00:50 KST로, 07:30 배포 전이다. 2026-12-03 확인 때 운영 사이트맵의 행사 85개 중 종료된 것은 0개다. 원인(사이트맵이 다시 거르지 않음)은 실제로 있지만 영향은 작다.
10. **수치 차이.** 사이트맵은 보고서 324개, 확인 시점 338개다(블로그 225, 행사 86, 구 21, 상황 3, 기타 3). 하루 사이 데이터가 늘어난 차이다.
11. **보고서 안의 모순.** 4.1절 "잘 되는 것"에 "HSTS 없음"이 들어 있고, 같은 절 표에서는 HSTS 미전송을 Medium으로 감점한다. HSTS가 없는 것이 맞다.
12. **블로그 커버 alt.** 목록·홈 카드의 커버는 `alt=""`(`src/app/blog/page.tsx:35`, `src/components/HomeRecommendedPostsSection.tsx:45`)이고 바로 옆에 글 제목이 있다. 장식 이미지로 처리한 것이라 접근성 결함은 아니다. 글 상세의 커버는 `alt`가 있다(`src/app/blog/[slug]/page.tsx:192`).

## 4. 수정 순서 제안

효과가 크고 작업이 작은 것부터 둔다. 운영 코드 변경이라 각 단계는 별도 승인 후 진행한다.

1. **공통 메타데이터 헬퍼와 기본 OG 이미지**(원인 A, 작음~중간). 106개 페이지의 OG/Twitter, og:image, 제목 브랜드·길이를 한 번에 바로잡는다.
2. **`public/_headers`**(별도, 작음). HSTS, `frame-ancestors`, `/_next/static/*` 장기 캐시.
3. **`/search/` noindex와 H1**(작음).
4. **JSON-LD 공통 모듈**(원인 B, 작음). 끝 슬래시 URL 함수, 사이트 이름 상수, Organization으로 author·publisher 통일.
5. **행사 Event JSON-LD**(원인 B, 중간). 4번 모듈 위에 만들고 Rich Results Test로 확인한다.
6. **사이트맵 행사 재필터링과 종료 행사 처리 방식 결정**(원인 D, 작음~중간).
7. **블로그 관련 글과 목록 페이지네이션**(원인 E, 중간). 헤딩 단계도 함께 맞춘다.
8. **커버 PNG 생성과 `BlogPosting.image`**(원인 E, 중간). 함께 넣었던 행사 포스터 복사 제공은 주인 결정으로 끔(2026-12-04). 행사 Event에는 image를 넣지 않는다.
9. **혜택 목록 서버 렌더**(원인 C, 중간). 상세 noindex 해제는 본문 보강 계획과 함께 따로 결정한다(큼).
10. **나머지 15개 구 페이지**(원인 D, 중간~큼). 데이터만으로 만드는 허브 템플릿부터 검토한다.
