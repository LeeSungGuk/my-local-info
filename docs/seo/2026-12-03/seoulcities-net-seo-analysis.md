# seoulcities.net SEO 종합 감사 보고서

- **대상**: https://seoulcities.net (서울시티 — 서울 상황별 나들이 가이드)
- **감사 기준**: claude-seo v2.7.x 전체 사이트 감사(`/seo audit`) 워크플로 — Technical / On-Page / Content / Schema / Sitemap / Performance / Images / AI Search Readiness 8개 범주, 가중 점수표, Fix Kit 규칙
- **감사 시점**: 2026-12-03 (KST) · 크롤·측정은 2026-12-02 15:30~15:50 UTC
- **분석 산출물**: `seoulcities.net-audit/raw/` (crawl-summary.json, sitemap.xml, transport.json, pagechecks*.json, agentic.json 등), `seoulcities.net-audit/fixes/` (복붙용 수정 파일)

---

## 1. 총평 (Executive Verdict)

기술 기반은 튼튼합니다. HTTPS·리다이렉트·robots·사이트맵·캐노니컬·404 처리까지 기본기가 정상이고, 사이트맵 324개 URL 전부가 200으로 응답합니다. 콘텐츠도 하루 1편씩 223편이 쌓여 있고, 브랜드 검색("서울시티")과 "서울 구별 가이드"에서는 1위로 잡힙니다. **색인을 막는 치명적 결함은 없습니다.**

문제는 **"만들어 놓은 데이터가 검색에 노출되지 않는 구조"**입니다. 1,099건의 혜택 데이터는 클라이언트에서만 그려지고 상세 페이지는 noindex이며, 72개 행사 페이지에는 Event 구조화 데이터가 없고 SNS 공유 태그는 전부 홈페이지 것이 박혀 있습니다. 25개 구 중 15개 구는 가이드 페이지가 없고(404), 블로그 223편은 목록 1장에서만 링크되어 글당 내부 링크가 1개뿐입니다.

- **SEO Health Score: 63 / 100** (가중치 적용, 미측정 항목은 보수적으로 감점)
- **비즈니스 유형**: 로컬 정보·가이드 미디어(공공데이터 기반 디렉터리) — 트랜잭션 없음, 광고·제휴 수익형
- **가장 큰 레버**: 이미 보유한 공공데이터(행사 72건·혜택 1,099건·구 10곳)를 **색인 가능한 개별 페이지 + 구조화 데이터**로 바꾸는 것. 새 글을 더 쓰는 것보다 전환 효과가 큼
- **3대 블로커**
  1. 혜택 1,099건이 색인 불가(클라이언트 렌더 + 상세 noindex) — 데이터 자산 대비 검색 노출 0
  2. 행사 72개 페이지에 Event 스키마·개별 OG 태그 부재 — 리치 결과·공유 클릭 손실
  3. 내부 링크 구조 붕괴(글당 인링크 중앙값 1, 관련 글 없음) + 구 15곳 페이지 부재

---

## 2. 수집 범위와 한계 (Coverage & Data Limitations)

| 항목 | 결과 |
|---|---|
| 크롤 페이지 | 200 (200 OK 199 / 404 1 = Cloudflare 이메일 난독화 아티팩트) |
| 크롤 상태 | **부분 크롤** — `--max-pages 200` 상한 도달(`truncated: true`, 324개 중 141개 미크롤) |
| 사이트맵 URL | 324개, **전수 200 OK 확인 완료** |
| HTML 페이지 | 199 (블로그 174, 행사·구·혜택·코어 25) |
| 사용 도구 | `crawl_site.py`, `sitemap_discovery.py`, `page_checks.py`(47개 체크, 16개 URL), `transport_check.py`, `agentic_check.py`, `content_quality.py`, `commoncrawl_graph.py`, `domain_history.py`, 직접 HTTP/HTML 분석 |
| **사용 불가** | PageSpeed Insights(무키 쿼터 초과), CrUX, GSC, GA4, DataForSEO, Ahrefs/Moz, Playwright(Chromium 미설치) |
| 대체 측정 | TTFB, HTML/JS/CSS 전송량, 리소스 수, 캐시 헤더로 성능 프록시 측정 (LCP/INP/CLS 실측값 아님) |
| 키워드 지표 | 유료 도구·GSC 없음 → **검색량·난이도·순위 수치는 모두 `null` 처리**, SERP 정성 관찰만 기록 |
| 서치콘솔 | API 자격증명 없음. 다만 과거 알림 기록(11/9 404·리다이렉트·noindex 색인 미생성, 11/12 대체 페이지+캐노니컬, 11/13 이벤트 구조화 데이터)이 있어 아래 권고에 참고로 반영 |

---

## 3. 가중 점수표

| 범주 | 가중치 | 점수 | 가중 점수 | 한 줄 요약 |
|---|---|---|---|---|
| Technical SEO | 22% | 84 | 18.5 | 기본기 양호, 보안 헤더·HTML 캐싱·혜택 페이지 처리에서 감점 |
| Content Quality | 23% | 62 | 14.3 | 물량은 충분, 전문성·1차 경험·상호 링크가 약함 |
| On-Page SEO | 20% | 58 | 11.6 | 이벤트 OG 복사, 제목·설명 길이 미활용, H1 키워드 부재 |
| Schema / Structured Data | 10% | 45 | 4.5 | Event·Organization 없음, BlogPosting 필수 속성 누락 |
| Performance (CWV) | 10% | 70 | 7.0 | TTFB 우수, /benefits/ 1.65MB·/blog/ 809KB HTML이 발목 |
| AI Search Readiness | 10% | 55 | 5.5 | 서버 렌더·AI 크롤러 허용은 좋음, llms.txt·엔티티 없음 |
| Images | 5% | 35 | 1.8 | 커버 223장 전부 SVG + alt 없음, og:image 전무 |
| **합계** | 100% | — | **63.1** | **63 / 100** |

점수 산정 근거: 각 범주는 claude-seo 감사 규칙(치명 감점 −25, High −10, Medium −5, Low −2 수준)에 관측된 이슈를 대입하고, 미측정 항목(CWV 실측·백링크)은 중립값을 적용했습니다. 픽셀 단위 판정이 필요한 항목(터치 타깃, 명암비)은 렌더링 도구가 없어 **미검증**으로 남겼습니다.

---

## 4. 범주별 상세 발견

### 4.1 Technical SEO (22% · 84점)

**잘 되는 것**
- `http://` → `https://` 301 단일 홉. HSTS 없음·www 미해석(중복 호스트 없음).
- TLS 정상: CN `seoulcities.net`, Google Trust Services(WE1), 2027-02-13 만료(73일), TLSv1.3.
- `robots.txt`: `User-Agent: *` / `Allow: /` / `Sitemap:` 선언. 차단 경로 없음.
- 캐노니컬 전 페이지 self 지정. **쿼리 변형은 모두 기본 URL로 정규화**(`/events/?view=free` → `/events/`, `/blog/?page=2` → `/blog/`, `/search/?q=…` → `/search/`). 11/12 서치콘솔 "대체 페이지+캐노니컬" 알림과 일치하는 정상 동작.
- 404 페이지가 실제 404 상태로 응답. 사이트맵 URL 324/324 = 200.
- 이메일 난독화로 생기는 `/cdn-cgi/l/email-protection` 404는 **오류 아님**(Cloudflare 표준 동작). 크롤 결과의 "깨진 내부 링크" 항목은 이 아티팩트입니다.

**발견 사항**

| 심각도 | 항목 | 관측 근거 | 권고 |
|---|---|---|---|
| High | **/benefits/ HTML 1.65MB** | `curl` 실측: raw 1,651,567B / br 283,103B. 화면에는 "혜택 목록을 불러오는 중입니다"만 보이고 1,099건 데이터는 RSC 페이로드로 전송 → 본문 텍스트 미노출 | 목록을 서버에서 20~30건씩 렌더 + 페이지네이션. 데이터는 API로 분리 |
| Medium | HSTS 미전송 | `strict-transport-security` 없음 | `max-age=15552000; includeSubDomains` (프리로드 등록은 별도 판단) |
| Low | CSP·X-Frame-Options 미전송 | 헤더 부재 | 최소 `frame-ancestors 'self'`, `default-src 'self'`부터 |
| Low | HTML CDN 캐싱 없음 | `cache-control: public, max-age=0, must-revalidate`, `cf-cache-status: DYNAMIC` | 공개 페이지는 `s-maxage=60~300, stale-while-revalidate`로 엣지 캐싱 |
| Low | 3건의 지난 행사가 사이트맵에 잔존 | 72개 중 2026-12-02 이전 3건 | 빌드 시 `endDate < today` 제외 |
| Low | 사이트맵 25개 URL `lastmod` 없음 | `districts/*`, `food/` 등 | 빌드 시각 또는 데이터 갱신 시각 기록 |
| Low | `/search/` 색인 가능 | noindex 없음, H1 0개, 본문 48단어 | `noindex, follow` + H1 추가 |
| Info | 트레일링 슬래시 308 | `/about` → `/about/` 308 | 내부 링크는 이미 슬래시 사용 — 유지 |
| Info | www 서브도메인 미해석 | DNS NXDOMAIN | 조치 불필요(중복 호스트 없음) |

### 4.2 On-Page SEO (20% · 58점)

**발견 사항**

| 심각도 | 항목 | 관측 근거 | 권고 |
|---|---|---|---|
| **High** | **행사 72개 페이지의 OG/Twitter 태그가 홈페이지 값** | `/events/seoul-event-160311/` → `og:title="서울시티 \| 서울 상황별 나들이 가이드"`, `twitter:title` 동일. `og:url`만 개별 | 행사명 + 날짜 + 구를 og:title/description에 주입 (템플릿 버그로 보임 — 블로그·구 페이지는 정상) |
| High | 내부 링크 구조 | 블로그 글 인링크 중앙값 **1**(최대 3), 관련 글 링크 0, 본문 내부 링크 2개(둘 다 `/blog/`). 목록 1장(809KB)에 224편 전부 링크 | 글 하단 "관련 글 3~4편" + 상황·구 페이지에서 역링크. 목록은 20~30편 페이지네이션 |
| High | 25개 구 중 15개 구 404 | `/districts/guro/`·`gangseo`·`nowon`·`dobong`·`seongbuk`·`dongdaemun`·`jungnang`·`yangcheon`·`gangdong`·`geumcheon`·`gwanak`·`dongjak`·`seocho`·`eunpyeong`·`gangbuk` 모두 404. 홈은 "서울 25개 구" 타일 노출 | 최소 허브 1개 페이지로라도 200 응답, 데이터 있는 구부터 순차 개설 |
| Medium | 제목 길이 미활용 | 199페이지 중 **32개가 30자 미만**, 최대 53자(60자 초과 0). `/about`="소개"(2자), `/notice`="서비스 안내"(13자), `/districts/gangnam`="강남구 가이드 \| 서울시티"(14자) | 30~55자로 키워드+혜택+브랜드 조합 (4.7 표 참조) |
| Medium | 메타 설명 짧음 | 199페이지 설명 중앙값 **65자**, 137개가 70자 미만, 최대 93자 | 80~120자로 "무엇을·누구에게·왜" 채우기. 템플릿 단위 수정이 효율적 |
| Medium | 홈 H1이 키워드 없음 | H1 "오늘의 서울, 나만의 속도로." / title은 "서울시티 \| 서울 상황별 나들이 가이드" | H1에 "서울 나들이" 포함(예: "상황별로 고르는 서울 나들이") |
| Medium | 구 페이지 H1에 구 이름 없음 | `/districts/gangnam/` H1 "실내, 쇼핑, 전시, 교통 접근성을 우선할 때 보기 좋은 구" | "강남구 나들이 가이드" 형태로 구명 포함 |
| Low | 헤딩 레벨 건너뜀 | 블로그 글 H1 → H3(2단계 점프), `page_checks` `heading-level-skip` | 글 본문 소제목을 H2로 |
| Low | 문구 오류 | `/districts/gangnam/` H2 "강남구 **에서** 볼 만한 최신 행사", food H1 "강남구 **에서**, 산책과 한 끼." | 조사 처리 수정(UX·신뢰도) |
| Low | 브레드크럼 미노출 | JSON-LD에만 있고 화면엔 없음 | 글 상단에 홈 > 블로그 > 글 표시(내부 링크 + 사용자 이탈 감소) |

**잘 되는 것**: 페이지당 H1 1개(193/199), 앵커 텍스트 비어있는 링크 0, HTTPS 혼합 콘텐츠 0, 뷰포트·charset 정상, 중복 제목은 필터 쿼리 변형뿐.

### 4.3 Content Quality / E-E-A-T (23% · 62점)

**관측**
- 블로그 223편, 2026-04-14 ~ 2026-12-02 **매일 1편**(4월 18 · 5월 24 · 6월 27 · 7~9월 30± · 10~11월 30 · 12월 2). 글당 430~620단어.
- 구조는 일관됨: 도입 → 장소 5곳 → 추천 포인트 → 방문 팁 → 대상별 추천. `content_quality.py` 점수 89~92, 단 **"repetitive" 플래그**(템플릿 반복).
- 저자 표기가 스키마상 **"서울시 생활 정보"(Organization)** 이고 화면에는 바이라인 없음. 브랜드명 "서울시티"와 불일치.
- 글 본문에 **외부 공식 출처 링크가 없음**(내부 링크 2개뿐). 가격·운영시간은 "확인하라"는 안내로 대체.
- 신뢰 페이지는 갖춤: `/about`(170단어), `/notice`(427), `/disclosure`(293), `/contact`(248), `/privacy`(435) — 다만 about은 200단어 미만(thin).
- 구·상황 페이지는 검색 의도에 잘 맞는 편(예: "왜 구별 페이지가 필요한가요?" 섹션).

**권고**
1. 글마다 **공식 출처 1~2개 링크**(예: 서울 열린데이터광장 원본, 시설 공식 홈페이지) + 취재·확인 날짜 표기.
2. 저자 엔티티 통일: `서울시티`(또는 실명 필자)로 author/publisher 고정, `/about`에 편집 원칙·데이터 갱신 주기·정정 정책을 300단어 이상으로.
3. 500단어 목록형에서 **"내가 가본/확인한" 1차 정보**(사진, 동선 소요시간, 실제 혼잡도)를 최소 1개씩 추가 — 경쟁사(개인 블로그·데이터 사이트)와 차별화되는 지점.
4. 시즌 허브(12월·연말·크리스마스)는 날짜가 박힌 페이지로 매년 갱신.

### 4.4 Schema / Structured Data (10% · 45점)

**현황** (199페이지 기준)

| 타입 | 페이지 수 | 비고 |
|---|---|---|
| WebSite | 199 | `name`, `url`, `description`만. `potentialAction`(SearchAction) 없음 |
| BlogPosting | 174 | `image` 없음, `author`=Organization(이름 불일치), `publisher.logo` 없음 |
| BreadcrumbList | 174 (+구 페이지) | `item` URL이 **슬래시 없는 URL**(308 리다이렉트 대상) |
| CollectionPage | 3 | 상황 페이지 |
| WebPage | 구 페이지 | |
| **Event** | **0** | 행사 72개 페이지 전무 |
| Organization / Person | 0 | 사이트 엔티티 없음 |
| ItemList / Blog | 0 | 목록 페이지 없음 |

**발견 사항**

| 심각도 | 항목 | 근거 | 권고 |
|---|---|---|---|
| **High** | 행사 72개에 Event 스키마 없음 | `/events/seoul-event-160311/` JSON-LD = WebSite 1개뿐. 페이지에 날짜·장소·요금·공식 링크는 이미 있음 | `Event` + `offers` + `location` + `image` 생성. 과거 11/13 서치콘솔 "이벤트 구조화 데이터" 알림 이력이 있으므로 **Rich Results Test로 검증 후** 배포 |
| High | BlogPosting 필수에 가까운 속성 누락 | `image` 없음 → 아티클 리치 결과/디스커버 손실 | 글 커버(현재 SVG)를 1200×630 PNG/JPG로 생성해 `image`에 지정 |
| Medium | 브랜드 엔티티 불일치 | WebSite `name`="서울시티" vs BlogPosting author/publisher="서울시 생활 정보" | Organization 1개로 통일 + `sameAs`(GitHub `LeeSungGuk/my-local-info`) |
| Medium | JSON-LD URL이 캐노니컬과 불일치 | `mainEntityOfPage`·Breadcrumb `item` = `/blog/…-indoor`(슬래시 없음), canonical = `/blog/…-indoor/` | 슬래시 포함 URL로 통일 |
| Low | WebSite에 SearchAction 없음 | `/search/?q=` 실제 동작 | `potentialAction: SearchAction` 추가 |
| Low | 목록 페이지 ItemList/Blog 없음 | `/blog/`, `/events/` | 최신 20건 `ItemList` 부여 |

### 4.5 Sitemap & 인덱싱 (기술 범주 내)

- `/sitemap.xml` 324개: 블로그 224 · 행사 72 · 구 21 · 상황 3 · 코어 4. `robots.txt`에 선언됨.
- **전수 200 OK** — 사이트맵 품질 게이트 통과.
- `lastmod` 정확도 양호(수정된 글 1건만 발행일과 다름 → 실제 수정일 반영). 25개 무기록.
- noindex 페이지(혜택 상세 4개)는 사이트맵에 없음 — 일관성 OK.
- 지난 행사 3건 잔존, 쿼리 변형(17개)은 사이트맵에 없음(정상).

### 4.6 Performance (10% · 70점, 실측 CWV 없음)

| 측정 | 값 |
|---|---|
| TTFB | 홈 0.091s · /blog/ 0.100s · /events/ 0.113s · /districts/ 0.176s (한국→Cloudflare SEA 엣지) |
| 홈 HTML | 210KB raw / **31.6KB br** |
| /blog/ | **809KB raw / 86KB br** — 카드 224개 서버 렌더 |
| /benefits/ | **1.65MB raw / 283KB br** — 1,099건 페이로드 |
| JS | 12청크, **189KB br** (최대 70KB·36KB·41KB) |
| CSS | 4파일, **66KB br** |
| 폰트 | woff2 2개 52KB, preload 적용 |
| 정적 자산 캐시 | JS/CSS `max-age=14400, must-revalidate`, SVG `MISS` 발생 |

**판정**: 서버 응답·전송 압축은 우수. 감점 요인은 ① 혜택·블로그 목록의 거대 HTML, ② 첫 화면 이미지가 `loading="lazy"`(page_checks Medium — LCP 후보 지연), ③ 이미지 `width/height` 미지정(fill 레이아웃)으로 CLS 위험, ④ 정적 자산 4시간 캐시(해시 파일명이므로 `immutable, max-age=31536000` 가능).

**권고**: PSI API 키를 연결해 모바일 LCP/INP/CLS를 실측한 뒤 재평가. 그 전까지는 위 4개 항목만 고쳐도 체감 개선이 큼.

### 4.7 Images (5% · 35점)

- 전체 이미지 502개 중 **226개 alt 없음**(대부분 `alt=""` 장식 처리). 이벤트 포스터는 alt 정상.
- 블로그 커버 **223장 전부 SVG** → 구글 이미지 검색은 SVG 미지원. 파일명은 의미 있음(`seoul-rainy-day-indoor.svg`).
- **og:image 전 페이지 없음** → 카카오톡·X·슬랙 공유 시 미리보기 이미지 0. `twitter:card=summary`.
- 이벤트 포스터는 `culture.seoul.go.kr` **외부 핫링크** — 원본 차단·지연 시 빈 이미지.

**권고**: ① 대표 이미지 1장(1200×630)을 페이지 타입별로 생성해 `og:image`+`BlogPosting.image` 지정, ② 커버를 WebP/AVIF 래스터로 전환, ③ 이벤트 포스터는 자체 CDN에 캐시, ④ 장식이 아닌 이미지에 설명 alt.

### 4.8 AI Search Readiness (10% · 55점)

| 체크 | 결과 |
|---|---|
| JS 없이 본문 노출 | **통과** (801단어) |
| robots.txt 도달 | 통과, AI 크롤러(GPTBot·OAI-SearchBot·ChatGPT-User 등) 모두 `*` 그룹으로 **허용** |
| 404 처리 | 통과 |
| llms.txt | **404** (llms-full.txt 포함) |
| Content-Signal | 없음(선택) |
| WebMCP / AI 카탈로그 | 없음(현재 불필요) |
| 엔티티 일관성 | Organization·sameAs 없음, 브랜드명 2종 혼용 |

**권고**: `/llms.txt` 초안 게시(사이트 구조·핵심 허브 링크, `fixes/03-llms.txt`), Organization 스키마로 사이트↔GitHub 연결. AI 크롤러 정책은 현행 유지(노출 목적) 권장.

---

## 5. 키워드 기회 (검색량 미측정 — 정성 평가)

> 검색량·난이도·순위는 유료 도구/GSC 없이 **측정 불가**이므로 수치를 비웁니다. `관찰`은 2026-12-02 웹 검색 상위 결과 기준의 정성 스팟체크입니다.

| 키워드 | 의도 | 대상 URL | 관찰 | 기회 |
|---|---|---|---|---|
| 서울 비 오는 날 실내 | 정보 | `/situations/rainy-day/` + 블로그 | 상위 8위 내 **미관찰** (visitseoul·dayonekorea·seravi 등 점유) | High |
| 아이와 갈만한 곳 서울 | 정보 | `/situations/kids/` | 상위 8위 내 **미관찰** (withkid·goodaykiddo·airang 등) | High |
| 서울 12월 행사·축제 | 정보/시간 | `/events/` | **미관찰** (서울시 공식·seoulzine 564건·koreagenda 733건) | High |
| 서울 구별 가이드 | 정보 | `/districts/` | **1위 관찰** | Medium(유지) |
| 서울 무료 나들이 | 정보 | `/situations/free/` | 해당 쿼리 상위 미관찰, 블로그 글은 제목 일치 쿼리에서 3위 관찰 | Medium |
| 서울 야경 산책 코스 | 정보 | 블로그 글 | 미관찰 | Medium |
| 마포구 무료 행사 / 마포구 나들이 | 지역+정보 | **페이지 없음** | — | High(구 페이지 개설) |
| 서울 크리스마스 마켓 2026 | 시즌 | 페이지 없음 | — | High(시즌 허브) |
| 서울 청년 지원금 신청 | 정보 | `/benefits/` | 데이터는 있으나 색인 불가 | High(구조 전환 시) |
| 서울 한강 피크닉 | 정보 | 블로그 글 | 미관찰 | Medium |
| 서울 실내 박물관 무료 | 정보 | 블로그 글 | 미관찰 | Medium |
| 서울 나들이 (브랜드) | 정보 | `/` | 1위 관찰(브랜드 쿼리) | 유지 |

**질문(PAA 추정, `inferred_question`)**: "비 오는 날 서울 실내 어디 가지?", "아이랑 서울 주말 어디 가지?", "서울 무료로 갈 만한 곳?", "서울 12월 축제 뭐 있어?", "서울 구별로 뭐가 달라?", "서울 지원금 신청 조건?" — 사이트 내 답변 페이지: 상황 페이지 3곳과 `/notice`는 있으나 **FAQ/질문 블록이 없음**. 각 허브에 3~5개 Q&A 블록 추가 권장.

---

## 6. 경쟁 스냅샷과 콘텐츠 갭

| 차원 | 서울시티 | 경쟁 A: freeinseoul.com | 경쟁 B: visitseoul.net(서울시 공식) | 경쟁 C: seoulzine.com / koreagenda.com |
|---|---|---|---|---|
| 데이터 규모 | 행사 72 · 혜택 1,099 · 장소 페이지 0 | 무료 장소 **912곳**(751곳 입장료 0) | 서울 공식 관광 콘텐츠 전반 | 12월 행사 **564~733건** |
| 장소 단위 페이지 | 없음(블로그 목록형) | 있음(테마·구·역 단위) | 있음 | 행사 상세 |
| 구 단위 커버리지 | 10/25 (15개 404) | 구·역 필터 | 전 지역 | 지역 필터 |
| 행사 구조화 데이터 | **없음** | — | — | — |
| 최신성 | 매일 글 1편, 행사 매일 갱신 | — | 공식 | 월별 캘린더 |
| 신뢰 신호 | 공공데이터 출처 명시, 정정 절차 | — | 공식 기관 | 편집부 |

**콘텐츠 갭(우선순위 순)**
1. **장소(Place) 페이지 0** — 경쟁사는 장소 단위 페이지를 수백 개 보유. 블로그 5곳 묶음만으로는 "OO 박물관" 롱테일을 못 잡음.
2. **구 15곳 부재** — 홈에서 25개 구를 보여주지만 15개는 404. 구 쿼리가 실제 검색 행태("마포구 무료 행사")와 일치.
3. **행사 물량·최신성** — 72건 vs 500~700건. 필터(무료·실내·진행중)는 있으나 물량이 적어 롱테일 손실.
4. **혜택 색인화** — 1,099건이 검색에 안 잡힘. 가장 큰 미개척 자산.
5. **시즌 허브** — 12월·연말 이벤트는 검색 수요가 급증하는데 고정 페이지 없음.
6. **1차 경험 콘텐츠** — 사진·동선 실측·혼잡도 등 차별화 요소 부재.

---

## 7. 바로 적용할 수정 (Fix Kit)

전체 파일: `seoulcities.net-audit/fixes/`

### 7.1 행사 페이지 Event 구조화 데이터 (최우선)
`fixes/02-event-schema.jsonld` — 실제 관측값으로 만든 예시(손철주 그림공부, 2026-12-02, JCC크리에이티브센터, 30,000원). 템플릿화해서 72개 페이지에 주입:

```json
{
  "@context": "https://schema.org",
  "@type": "Event",
  "name": "손철주의 오래된 그림공부 [이런 그림 저런 해석]",
  "startDate": "2026-12-02T11:00:00+09:00",
  "eventStatus": "https://schema.org/EventScheduled",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "location": {
    "@type": "Place",
    "name": "JCC크리에이티브센터 스튜디오(B1층)",
    "address": { "@type": "PostalAddress", "addressLocality": "서울특별시 종로구", "addressCountry": "KR" }
  },
  "image": ["https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=a104a2f8162a4f15bb2ca8e0de3c14e4&thumb=Y"],
  "offers": {
    "@type": "Offer",
    "price": "30000",
    "priceCurrency": "KRW",
    "url": "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=160311&menuNo=200011"
  },
  "url": "https://seoulcities.net/events/seoul-event-160311/"
}
```
**주의(검증 게이트)**: `endDate`는 페이지에 없으므로 넣지 않습니다. 무료 행사는 `offers.price="0"`, 가격 미상은 `offers` 생략. `image`는 외부 핫링크이므로 자체 호스팅으로 바꾼 뒤 사용. 배포 전 Rich Results Test 필수(11/13 서치콘솔 알림 이력).

### 7.2 사이트 엔티티 Organization + WebSite SearchAction
`fixes/01-organization-schema.jsonld` — `name: 서울시티`, `sameAs: https://github.com/LeeSungGuk/my-local-info`. 검증되지 않은 설립연도·사업자 정보는 넣지 않았습니다.

### 7.3 제목·설명 개선안
`fixes/04-titles-and-descriptions.csv` — 홈·소개·혜택·구·행사 템플릿·블로그 템플릿 6행. 예:

| URL | 현재 | 제안 |
|---|---|---|
| `/` | 서울시티 \| 서울 상황별 나들이 가이드 (21자) | 서울 나들이 가이드: 아이와·비 오는 날·무료 코스 총정리 \| 서울시티 |
| `/about` | 소개 (2자) | 서울시티 소개: 서울 나들이 정보를 고르는 기준과 데이터 출처 |
| `/benefits` | 서울시 지원금·혜택 \| 서울시티 (17자) | 서울 지원금·혜택 1,099건: 청년·육아·주거 신청 조건 정리 \| 서울시티 |
| `/districts/gangnam` | 강남구 가이드 \| 서울시티 (14자) | 강남구 나들이 가이드: 코엑스·압구정·신사 실내 코스와 행사 \| 서울시티 |
| 행사 상세(템플릿) | 홈 OG 값 복사 | {행사명} · {M/D} {구} \| 서울시티 |

### 7.4 llms.txt 초안
`fixes/03-llms.txt` — 사이트 구조와 허브 링크만 담은 최소 버전. 게시 여부는 선택.

---

## 8. 실행 계획

### Quick Wins (1~7일) — 모두 코드/템플릿 수정
| # | 작업 | 표면 | 노력 | 검증 |
|---|---|---|---|---|
| 1 | 행사 페이지 OG 태그에 행사명·날짜·구 주입 | Codebase | Low | `curl`로 og:title 확인, 카카오 공유 미리보기 |
| 2 | 행사 72개 Event JSON-LD 추가 | Codebase | Medium | Rich Results Test 0 오류 |
| 3 | 전 페이지 og:image(1200×630) + BlogPosting.image | Codebase | Medium | OG 디버거, 카카오 미리보기 |
| 4 | 홈·소개·혜택·구 페이지 title/description 교체 | Codebase | Low | 30~55자/80~120자 확인 |
| 5 | 블로그 글 하단 "관련 글 3편" + 구·상황 페이지에서 역링크 | Codebase | Medium | 인링크 중앙값 1 → 4 이상 |
| 6 | `/search/` noindex + H1 | Codebase | Low | 메타 robots 확인 |
| 7 | 지난 행사 사이트맵 제외, lastmod 누락 25건 보완 | Codebase | Low | 사이트맵 재검증 |
| 8 | HSTS·frame-ancestors 헤더 | Hosting/CDN | Low | `curl -I` |

### Strategic (2~8주)
| # | 작업 | 표면 | 노력 | 기대 |
|---|---|---|---|---|
| 9 | 혜택 1,099건을 색인 가능한 상세 페이지로(서버 렌더 + 20~30건 페이지네이션 + noindex 해제) | Codebase | High | 최대 미개척 트래픽 |
| 10 | 구 15곳 페이지 개설(데이터 있는 구부터) | Codebase | Medium | "○○구 무료 행사" 롱테일 |
| 11 | 장소(Place) 페이지 템플릿 + 상위 100곳 | Codebase | High | 롱테일·이미지 검색 |
| 12 | 블로그 목록 페이지네이션(20~30편) + 카테고리 허브 | Codebase | Medium | 809KB → 100KB대 |
| 13 | 커버 SVG → WebP/AVIF 래스터, alt·크기 지정 | Codebase | Medium | 이미지 검색·CLS |
| 14 | 12월/연말 시즌 허브(날짜 고정 URL) | Codebase | Low | 시즌 검색 |
| 15 | Organization·저자 통일, `/about` 300단어+ 편집 정책 | Codebase | Low | E-E-A-T |
| 16 | 글마다 공식 출처 링크·확인일·1차 정보 1개 | Content | Medium | 신뢰·체류 |
| 17 | `/llms.txt` 게시, PSI API 연결해 CWV 실측 | Hosting/Codebase | Low | 측정 기반 개선 |

### 30일 후 재점검 (2027-01-02)
1. 행사 상세 5개를 Rich Results Test로 재검증(오류 0).
2. GSC(연결 시) 색인 수·발견됨–색인 안 됨 추이, 특히 `/benefits/*`.
3. 키워드 스팟체크 6개 재실행: "서울 비 오는 날 실내", "아이와 갈만한 곳 서울", "서울 12월 행사", "서울 구별 가이드", "마포구 무료 행사", "서울 무료 나들이".
4. `curl -I`로 HSTS·캐시 헤더 확인, `/benefits/` HTML 크기 재측정(목표 300KB 이하).
5. 블로그 글 인링크 중앙값 4 이상, 사이트맵 지난 행사 0건.

---

## 9. 부록: 검증 명령

```bash
# 사이트맵 전수 상태
python3 scripts/sitemap_discovery.py https://seoulcities.net --json

# 페이지 온페이지 체크(47개)
python3 scripts/page_checks.py --url https://seoulcities.net/events/seoul-event-160311/ --json

# 전송 계층(헤더·리다이렉트·인증서)
python3 scripts/transport_check.py https://seoulcities.net --json

# AI/에이전트 준비도
python3 scripts/agentic_check.py https://seoulcities.net/ --json
```

**미검증으로 남긴 것**: 모바일 실측 CWV(LCP/INP/CLS), 터치 타깃·명암비(WCAG), GSC 색인/클릭 데이터, 실제 백링크 목록(Common Crawl에 도메인 미등재 — 2026-03 등록 8개월 된 신규 도메인).
