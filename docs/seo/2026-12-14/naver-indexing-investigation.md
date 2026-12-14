# 네이버 색인 3개 원인 조사 (2026-12-14)

- 입력: 네이버 서치어드바이저 값(2026-12-14 운영자 확인). 등록·소유확인·사이트맵 제출 11/05, 수집 완료 344개, 서버 오류·robots 차단·타임아웃 0개, 색인 3개(11/05부터 그대로), 수집제한 11개(4xx, 대부분 끝난 행사 상세와 `/favicon.ico`), RSS 미제출. Google 색인 824개(11/30).
- 확인 기준: 운영 사이트 `https://seoulcities.net`(2026-12-14 16시대 KST, `curl`), `origin/main` `9985ec13c`의 코드와 `npm run build` 결과(`out/`), 네이버 서치어드바이저 웹마스터 가이드.
- 범위: 원인 조사와 끝난 행사 처리 추천. 조사 단계에서는 코드를 바꾸지 않았다. 같은 날 favicon·RSS만 고쳤다(5절).

## 1. 결론

- 기술 차단은 없다. Yeti와 일반 브라우저가 같은 응답을 받는다. 본문은 HTML에 있고, 색인 대상 페이지에는 noindex가 없으며 canonical은 자기 주소다.
- 네이버 `site:seoulcities.net` 검색(모바일)에 나오는 문서는 3개다. 홈(`/`), 행사 목록(`/events/`), 글 1편(`/blog/2026-07-06-seoul-early-morning-markets/`). `/events/` 설명은 12/05 전 문구라서, 네이버는 11월 초 반영 뒤 이 문서를 다시 반영하지 않았다.
- 가장 큰 원인은 콘텐츠 품질 판단으로 추정한다. 사이트맵의 행사 상세 235개는 공공데이터 값과 고정 문장으로 만든 페이지다. 글 235편은 하루 한 편 자동 생성한다. 네이버 공식 문서는 수집 문서가 모두 색인되지는 않는다고 하고, 같은 템플릿의 대량 발행·기계적 복사·운영자 관점이 없는 AI 글을 불이익 대상으로 든다.
- RSS 미제출과 `/favicon.ico` 404는 작은 원인이다. 이번 PR로 고쳤다. RSS는 새 글을 빨리 알리지만 품질 판단은 바꾸지 않는다(추정).

## 2. 원인 표

영향 크기는 "색인 3개"를 설명하는 정도다. "공식"은 아래 링크 문서에 적힌 내용이고, "추정"은 문서와 측정값으로 판단한 것이다.

| 항목 | 확인한 사실 | 근거 | 영향 |
| --- | --- | --- | --- |
| Yeti 차단 | `robots.txt`는 `User-Agent: *` `Allow: /`. Yeti UA(`Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)`)와 Chrome UA로 받은 17개 주소의 상태 코드, `X-Robots-Tag`, title, description, meta robots, canonical, 본문 크기가 모두 같다. 홈은 응답 헤더 전체도 같다. 본문 차이는 Cloudflare 이메일 보호 토큰뿐이다 | 공식: [검색엔진 최적화 기초 3항](https://searchadvisor.naver.com/guide/seo-basic-intro) | 없음 |
| 본문이 HTML에 있는지 | 정적 export라 본문이 HTML에 있다. `<main>` 텍스트: 홈 2,544자, `/events/` 5,364자, 행사 상세 683~745자, 시즌 허브 1,799~1,830자, 글 2,633~2,673자 | 공식: [기초 9항](https://searchadvisor.naver.com/guide/seo-basic-intro), [색인 효율성](https://searchadvisor.naver.com/guide/seo-advanced-indexing) | 없음 |
| meta robots·X-Robots-Tag | `X-Robots-Tag` 헤더는 어디에도 없다. noindex는 혜택 상세 1,101개, 강동구, `/search/`, 옛 개인정보, 404에만 있다. 사이트맵 571개 중 noindex 0개 | 공식: [기초 8·9항](https://searchadvisor.naver.com/guide/seo-basic-intro) | 없음 |
| canonical | 사이트맵 571개 모두 끝 슬래시를 포함한 자기 주소. 404 페이지만 `/_not-found/`를 가리킨다(404라 색인과 무관) | 추정(네이버 문서에 canonical 항목 없음) | 없음 |
| title·description | 사이트맵 571개: title 중복 0, description 없음 0, description 중복 6 | 공식: [기초 4항](https://searchadvisor.naver.com/guide/seo-basic-intro)(모든 페이지 제목을 같게 쓰지 않는다) | 작음 |
| 사이트맵·응답 | 571개 URL 모두 Yeti로 200. 끝난 행사 URL 없음 | 공식: [RSS 및 사이트맵 제출](https://searchadvisor.naver.com/guide/request-feed) | 없음 |
| 행사 상세와 공공데이터 원문 겹침 | 행사 상세 표본 20개: `<main>` 평균 688자 중 공공데이터 값 29%, 모든 상세에 같은 고정 문장 56%, 구 이름·대상 같은 값을 끼운 템플릿 문장과 날짜 15%. 운영자가 쓴 고유 문장은 없다. 235개 중 226개는 원문 설명(`description`)이 비어 있다 | 공식: [웹 콘텐츠 스팸사례](https://searchadvisor.naver.com/guide/content-abusing)의 "저품질 콘텐츠 대량 생성"(동일·유사 템플릿), "스크래핑". 이 사이트가 그 판정을 받았는지는 추정 | 큼(추정) |
| 자동 생성 글 | 글 235편. GitHub Actions가 매일 00:17에 Gemini로 1편을 만들고 봇이 커밋한다(글 폴더 커밋 252개 중 봇 243개). 색인된 3개 중 1개가 글이다 | 공식: [콘텐츠 작성시 권장 사항](https://searchadvisor.naver.com/guide/content-basic) ③ "AI 생성 콘텐츠를 그대로 게시하지 않고 운영자의 관점을 더했나요?" | 큼(추정) |
| 수집이 색인으로 이어지지 않음 | 수집 344개, 색인 3개 | 공식: [색인 효율성](https://searchadvisor.naver.com/guide/seo-advanced-indexing) "모든 수집된 문서가 색인되지 않으며" | 위 두 항목의 결과 |
| 반영 지연 | 11/05 제출 뒤 6주째 3개 그대로. `/events/` 스니펫은 12/05 전 description | 공식: [기초 7항](https://searchadvisor.naver.com/guide/seo-basic-intro) "방문한 뒤 최대 1주일 이내 반영". 6주라 지연만으로는 설명되지 않는다(추정) | 중간(추정) |
| noindex 혜택 상세 | 혜택 목록이 noindex 상세 1,101개를 링크한다. 수집 344개 중 일부가 이 페이지일 수 있다 | 추정 | 작음~중간(추정) |
| RSS 없음 | `/rss.xml` 404, 제출 없음 | 공식: [RSS 및 사이트맵 제출](https://searchadvisor.naver.com/guide/request-feed) "콘텐츠 노출량이 적다면 RSS 및 사이트맵 피드를 제출하는 것을 권장". [IndexNow 소개](https://searchadvisor.naver.com/guide/indexnow-about)는 변경 알림이 색인을 보장하지 않는다고 한다 | 작음~중간 |
| `/favicon.ico` 404 | head는 `favicon.svg`를 `shortcut icon`·`icon`으로 알린다. `/favicon.ico` 파일은 없었다 | 공식: [파비콘](https://searchadvisor.naver.com/guide/markup-favicon)(검색 결과 파비콘 표시 조건, 기본 아이콘은 `/favicon.ico`) | 없음(색인과 무관, 파비콘 표시만) |
| 끝난 행사 404 | 끝난 행사는 수집 때 지워 상세가 404가 된다. 수집제한 11개의 대부분이다 | 공식: [색인 효율성](https://searchadvisor.naver.com/guide/seo-advanced-indexing) "자료 없음, URL 잘못 입력, 옛날 URL : 404" | 없음 |

### 측정 방법

- 응답 비교: 홈, `/events/`, 행사 상세 3개(`seoul-event-156378`, `144670`, `149167`), 시즌 허브 2개(`seoul-lantern-festival`, `gwanghwamun-market`), 구 페이지 2개(색인 `dongdaemun`, noindex `gangdong`), 글 2편, `/blog/`, `/benefits/`, `/situations/kids/`, `robots.txt`, `sitemap.xml`, 끝난 행사 2개, `/favicon.ico`를 두 UA로 받았다.
- 원문 겹침: 행사 20개(무작위, 시드 고정)의 `<main>` 텍스트를 문장 단위로 나눴다. 표본의 절반 이상에 같은 문장은 "고정 문장", `public/data/events/items/<id>.json` 값과 같은 문장은 "공공데이터 값", 나머지는 "템플릿 문장과 날짜"로 셌다. 나머지를 눈으로 확인했고 모두 "{구} 일정과 함께 묶어 보기 쉬운 행사입니다." 같은 템플릿 문장과 기간이었다.
- 색인 문서: `m.search.naver.com`에서 `site:seoulcities.net`으로 검색했다. PC 검색은 `curl`에 403을 냈다.

## 3. 제안(이번 PR 범위 밖)

1. 글: 자동 생성 글에 운영자가 다녀온 경험, 사진, 판단을 더한다. 하루 한 편 자동 발행 속도를 다시 정한다. 네이버 문서 ③항의 기준이다.
2. 행사 상세: 상세마다 고유 정보(운영자 메모, 같은 장소의 다른 행사, 시즌 허브 연결)를 늘린다. 행사 상세를 noindex로 바꾸는 것은 권하지 않는다. Google 색인(824개)에 영향을 주고, 네이버 판단을 바꾼다는 근거가 없다.
3. 운영자 작업: PR 병합 뒤 RSS(`https://seoulcities.net/rss.xml`)를 제출한다. 시즌 허브와 최근 글은 서치어드바이저 "웹 페이지 수집" 요청을 보낸다.
4. 2주 뒤 서치어드바이저의 색인 수와 `site:` 결과를 다시 본다.

## 4. 끝난 행사 처리 추천

### 지금 동작

- 수집 스크립트가 끝난 행사를 지운다(`scripts/fetch-seoul-events.js`의 `isVisibleEvent` 필터, PR #47 규칙, SRS `REQ-DATA-011`).
- `src/app/events/[id]/page.tsx`의 `generateStaticParams`는 `public/data/events/index.json`의 행사만 만든다. 그래서 끝난 행사 주소는 `out/`에 파일이 없다.
- Cloudflare Pages는 파일이 없는 주소에 `out/404.html`을 상태 404로 보낸다([Not Found behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/)). 운영에서 `/events/seoul-event-160018/`, `160229`는 404, `cache-control: no-store`, `noindex` 페이지다.
- 사이트맵은 빌드 날짜로 다시 거른다(`src/app/sitemap.ts`). 운영 사이트맵 571개에 끝난 행사 주소는 없다. 키키가 준 예시 5개(160018, 160229, 160121, 158955, 160170)도 없다.

### 비교

| 방법 | Google 영향 | 네이버 영향 | 작업량 | PR #47 규칙과의 관계 |
| --- | --- | --- | --- | --- |
| A. 404 유지(지금) | 4xx는 모두 같게 처리하고 색인에서 뺀다([HTTP 상태 코드](https://developers.google.com/search/docs/crawling-indexing/http-network-errors)) | 문서가 "옛날 URL은 404"를 권한다. 수집제한 보고에 계속 남는다 | 없음 | 그대로 |
| B. 410 | 404와 같게 처리한다(위 문서: 429를 뺀 4xx는 같음) | 문서에 410 언급 없음. 404와 차이 근거 없음(추정) | 중간. `_redirects`는 301·302·303·307·308만 지원해서([Redirects](https://developers.cloudflare.com/pages/configuration/redirects/)) Pages Function이 끝난 행사 목록을 알아야 한다 | 수집이 지운 ID를 따로 남겨야 한다 |
| C. 목록·허브로 301 | 관련 없는 페이지로 보내면 soft 404로 본다(추정, Google 문서의 soft 404 설명) | "부적절한 리다이렉트"(질의와 상관없는 문서로 이동)에 걸릴 수 있다([스팸사례](https://searchadvisor.naver.com/guide/content-abusing)) | 중간. `_redirects`는 정적 2,000줄 한도라 매일 쌓이는 ID에 맞지 않다 | 수집이 지운 ID를 따로 남겨야 한다 |
| D. 종료 표시 페이지 유지 | 200 페이지가 계속 늘어난다. 지난 정보라 색인 가치가 낮다 | 2절의 템플릿 대량 페이지가 더 늘어난다(추정, 가장 큰 원인을 키운다) | 큼. 수집 보존 기간, 종료 화면, 사이트맵 정책을 새로 정해야 한다 | 규칙을 바꾼다(끝난 행사도 남김, `REQ-DATA-011` 변경) |

### 추천: A(404 유지)

- 두 검색엔진 문서가 모두 없어진 페이지에 404를 권하고, 410·301은 얻는 것이 없다.
- 작업이 없고 PR #47 규칙과 `REQ-DATA-011`을 그대로 둔다.
- D는 네이버 색인 문제의 가장 큰 원인(템플릿 대량 페이지)을 키운다. 해마다 다시 열리는 큰 행사는 지금처럼 시즌 허브(같은 주소, 종료 안내 유지)로 다룬다.
- 작은 보완(선택, 상태 코드는 그대로): 404 페이지에 행사 목록과 진행 중 시즌 허브 링크를 둔다. 404 페이지의 canonical(`/_not-found/`)을 뺀다.
- 서치어드바이저의 수집제한(4xx) 숫자는 앞으로도 끝난 행사만큼 늘어난다. 정상 동작이다.

## 5. 이번에 고친 것

- `/favicon.ico`: `public/favicon.svg`를 16·32·48px PNG로 그려 담은 ICO(801바이트)를 `public/favicon.ico`로 더했다. head 마크업은 바꾸지 않았다(같은 rel을 두 번 쓰지 않는다는 네이버 파비콘 안내).
- `/rss.xml`: 빌드 때 정적으로 만든다. 자세한 규칙과 검증 숫자는 [seo_indexing_fixes plan 6절](../../works/seo_indexing_fixes/plan.md#6-네이버-색인-후속-rss와-faviconico-2026-12-14)에 있다.
