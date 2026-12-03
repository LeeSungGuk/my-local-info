# 서울시티

서울시티는 서울 생활 정보를 한곳에서 찾기 위한 Next.js App Router 프로젝트입니다. 행사, 공공 혜택, 먹거리, 블로그 정보글을 정적 사이트로 묶어 Cloudflare Pages에 배포합니다.

## 주요 기능

- 서울시 행사·축제 목록과 상세 페이지
- 공공데이터포털 기반 지원금·혜택 목록과 상세 페이지
- 서울 구별 먹거리 가이드와 카카오맵 검색 연결
- 구별 가이드와 상황별 코스 페이지
- 행사, 혜택, 먹거리, 블로그를 함께 찾는 통합 검색
- Markdown 기반 서울 생활 정보 블로그
- Cloudflare AI 기반 간단한 서울 정보 도우미 챗봇
- Google Analytics, AdSense, 쿠팡파트너스 운영 준비 설정

## 기술 스택

- Next.js App Router
- TypeScript
- React
- Tailwind CSS
- Markdown, `gray-matter`, `react-markdown`, `remark-gfm`
- Cloudflare Pages, Wrangler
- GitHub Actions 자동 수집 및 배포

## 프로젝트 구조

```text
src/app                 App Router 페이지와 레이아웃
src/components          공통 UI 컴포넌트
src/lib                 데이터 로더, 검색, 정렬, 요약 로직
src/content/posts       블로그 Markdown 파일
public/data/events      서울 행사 JSON 데이터
public/data/benefits    공공 혜택 JSON 데이터
public/data/food        서울 먹거리 JSON 데이터
public/data/search      통합 검색 인덱스
scripts                 데이터 수집, 검색 인덱스 생성, 블로그 생성 스크립트
functions/api           Cloudflare Functions API
design-templates        폴더별 디자인 템플릿 원본과 참고 자료
history                 날짜별 작업 기록
docs                    운영·SEO 관련 보조 문서
```

## 주요 페이지

| 경로 | 설명 |
| --- | --- |
| `/` | 홈, 상황별 코스, 추천 글, 오늘의 서울 요약, 행사·혜택 하이라이트 |
| `/events` | 서울 행사·축제 목록 |
| `/events/[id]` | 행사 상세 |
| `/benefits` | 지원금·혜택 목록 |
| `/benefits/[id]` | 혜택 상세 |
| `/food` | 서울 구별 먹거리 가이드 |
| `/districts` | 구별 가이드 목록 |
| `/districts/[slug]` | 구별 상세 가이드 |
| `/districts/[slug]/food` | 구별 먹거리 상세 가이드 |
| `/situations/[slug]` | 아이와, 비 오는 날, 무료·저비용 같은 상황별 가이드 |
| `/search` | 통합 검색 |
| `/blog` | 서울 생활 정보글 목록 |
| `/blog/[slug]` | 블로그 상세 |
| `/about`, `/notice`, `/privacy`, `/contact`, `/disclosure` | 서비스 소개와 운영 고지 |

## 데이터 소스

이 프로젝트는 두 종류의 콘텐츠를 함께 사용합니다.

1. 구조화 JSON 데이터
   - `public/data/events`: 서울 열린데이터광장 `서울시 문화행사 정보`
   - `public/data/benefits`: 공공데이터포털 `대한민국 공공서비스(혜택) 정보`
   - `public/data/food`: 서울 열린데이터광장 `서울시 일반음식점 인허가 정보`
   - `public/data/search/index.json`: 행사, 혜택, 먹거리, 블로그를 합친 통합 검색 인덱스

2. Markdown 블로그 글
   - `src/content/posts/*.md`
   - `src/lib/posts.ts`는 `.md` 파일만 읽습니다.
   - 공개 노출 대상은 frontmatter의 `region`이 `서울`, `sourceType`이 `정보글`인 글입니다.

## 로컬 실행

Node.js 22.18 이상이 필요합니다. 테스트 파일(`*.test.mts`)을 별도 옵션 없이 실행하기 위한 최소 버전이며, GitHub Actions는 Node 24를 사용합니다.

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다.

## Codex 프로젝트 설정

[`.codex/config.toml`](.codex/config.toml)은 이 저장소에서 사용할 플러그인을 지정합니다.

- 활성화: `engineering`, `design`, `github`, `browser`, `codex-security`, `superpowers`
- 나머지 현재 설치 플러그인(`data`, `postman` 등)은 명시적으로 비활성화합니다.
- `features.remote_plugin = false`로 원격 플러그인 카탈로그를 끄고, GitHub와 보안 플러그인도 설치된 로컬 버전을 사용합니다. 전역 설정과 다른 프로젝트의 구성은 변경하지 않습니다.
- `superpowers` 6.4.2는 설치된 패키지를 `.codex/plugins/superpowers`에 복사해 [프로젝트 마켓플레이스](.agents/plugins/marketplace.json)의 `superpowers@seoulcity-local`로 등록합니다. 패키지 복사본은 Git에서 제외하며, 설치 캐시는 `~/.codex/plugins/cache/seoulcity-local/superpowers/6.4.2`에 둡니다.
- 다른 환경에서는 같은 버전의 패키지를 위 소스·캐시 경로에 준비하고, `.codex/config.toml`의 `marketplaces.seoulcity-local.source`를 해당 저장소 경로로 맞춰야 합니다.
- 지원되는 Codex 클라이언트에서 저장소를 신뢰하고 새 세션을 시작하면 적용됩니다. 외부 서비스 계정 인증은 별도로 필요합니다.

프로젝트 폴더에서 `codex plugin list --json`으로 활성화 목록을 확인할 수 있습니다. 새 플러그인을 설치하면 이 로컬 설정의 허용 여부도 함께 확인하세요.

## 자주 쓰는 명령

```bash
npm run dev                 # 개발 서버 실행
npm run lint                # ESLint 검사
npm test                    # Node test runner 기반 테스트
npm run build:search-index  # 통합 검색 인덱스 생성
npm run build               # 검색 인덱스, 블로그 커버 PNG, 행사 포스터를 준비한 뒤 Next.js 정적 빌드
```

## 데이터 수집 명령

아래 명령은 API 키가 필요합니다. 실행하면 `public/data` 아래 JSON 파일이 대량으로 바뀔 수 있으니 목적을 확인한 뒤 실행하세요.

```bash
npm run fetch:seoul-events     # 서울 행사 데이터 수집
npm run fetch:public-benefits  # 공공 혜택 데이터 수집
npm run fetch:seoul-food       # 서울 먹거리 데이터 수집
```

검색 인덱스는 수집 데이터와 블로그 글을 합쳐 만듭니다.

```bash
npm run build:search-index
```

## 환경변수

민감한 값은 `.env.local` 또는 GitHub Actions secrets에만 둡니다. 코드, 문서, 예시 출력에 실제 키를 남기지 마세요.

| 변수 | 용도 |
| --- | --- |
| `SEOUL_OPEN_DATA_API_KEY` | 서울 열린데이터광장 행사·먹거리 수집 |
| `PUBLIC_DATA_API_KEY` | 공공데이터포털 혜택 수집 |
| `GEMINI_API_KEY` | 블로그 글 생성 |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 측정 ID |
| `NEXT_PUBLIC_ADSENSE_ID` | Google AdSense publisher ID |
| `NEXT_PUBLIC_ADSENSE_ENABLED` | AdSense 활성화 플래그 |
| `NEXT_PUBLIC_ADSENSE_SLOT_HOME` | 홈 광고 슬롯 |
| `NEXT_PUBLIC_ADSENSE_SLOT_BLOG` | 블로그 광고 슬롯 |
| `NEXT_PUBLIC_COUPANG_PARTNER_ID` | 쿠팡파트너스 제휴 ID |
| `CLOUDFLARE_API_TOKEN` | Cloudflare Pages 배포 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Pages 배포 |

Cloudflare Functions의 `/api/chat`은 `wrangler.toml`의 `AI` binding을 사용합니다.

## 빌드와 배포

`next.config.ts`는 정적 배포를 위해 다음 기준을 사용합니다.

- `output: "export"`
- `images.unoptimized: true`
- `trailingSlash: true`

운영 배포는 Cloudflare Pages 기준입니다.

```bash
npm run build
npx wrangler pages deploy out --project-name=my-local-info
```

`npm run build`는 Next.js 빌드 전에 공유·검색용 이미지를 준비합니다. 두 폴더 모두 git에 넣지 않습니다(`.gitignore`).

- `npm run build:blog-cover-pngs`: `public/blog-covers`의 SVG 커버마다 1200×630 PNG를 만듭니다. 블로그 글의 `og:image`·`twitter:image`·BlogPosting `image`가 이 PNG를 씁니다. 화면의 커버는 SVG 그대로입니다.
- `npm run build:event-posters`: 지금 보이는 행사의 포스터를 서울문화포털에서 받아 `public/event-posters`에 둡니다. 행사 Event JSON-LD `image`와 행사 상세 `og:image`가 이 주소를 씁니다. 원본 주소는 검색엔진이 열지 못해 쓰지 않습니다. 받지 못한 행사는 JSON-LD에서 `image`를 빼고 `og:image`는 기본 이미지를 씁니다. 받지 못해도 빌드는 계속되고, 못 받은 수를 빌드 로그와 Actions 경고에 남깁니다. 이미 받은 포스터는 다시 받지 않고, 끝난 행사의 포스터는 지웁니다.

응답 헤더는 `public/_headers`에서 정합니다. 빌드할 때 `out/_headers`로 복사되고 Cloudflare Pages가 정적 응답에 적용합니다. `/api/chat` 같은 Functions 응답에는 적용되지 않습니다.

- 모든 경로: HSTS(`max-age=15552000; includeSubDomains`, preload 없음), `X-Frame-Options: SAMEORIGIN`, `Content-Security-Policy: frame-ancestors 'self'`
- `/_next/static/*`: `Cache-Control: public, max-age=31536000, immutable`
- HTML·데이터·공개 파일 캐시는 Cloudflare 기본값을 유지합니다. 전체 CSP는 GA·AdSense 허용 목록을 정한 뒤 추가합니다.
- 기대값은 `scripts/cloudflare-headers.test.js`가 확인합니다.

GitHub Actions는 다음 흐름으로 동작합니다.

- `push` to `main`: lint, test, build, Cloudflare Pages 배포
- 매일 UTC 22:30, 한국시간 오전 7:30: 행사·혜택 수집, 블로그 글 생성, lint, test, build, 허용된 생성 경로(`public/data`, `public/blog-covers`, `src/content/posts`, `data/seoul-blog-topic-queue.json`)만 검증·커밋, Cloudflare Pages 배포. 먹거리는 한국시간 기준 이번 달에 성공한 수집이 없을 때만 함께 수집합니다(`scripts/resolve-food-sync.js`). 1일 수집이 실패하면 다음 날 다시 시도합니다.
- 서울 열린데이터광장 호출은 네트워크 오류, 응답 시간 초과, HTTP `429`·`5xx`에서 최대 5회까지 2초부터 두 배씩(최대 60초) 늘려 재시도합니다. 끝내 실패하면 기존 데이터를 유지하고 Actions 경고와 실행 요약(Step Summary)에 원인을 남깁니다.
- 행사 포스터 폴더(`public/event-posters`)는 Actions 캐시로 다음 실행에 이어 씁니다. 포스터 요청은 네트워크 오류, 응답 시간 초과, HTTP `429`·`5xx`에서 최대 3회까지 1초부터 두 배씩(최대 8초) 늘려 재시도합니다(`EVENT_POSTERS_REQUEST_*`로 바꿀 수 있음). 응답을 하나도 받지 못한 요청이 3번 이어지면 원본 서버가 막힌 것으로 보고 그 실행의 나머지 요청을 건너뜁니다. 이때 로그와 Actions 경고에 "원본 서버 연결 실패로 N건 건너뜀"을 남기고, 캐시에 있는 포스터는 그대로 씁니다. HTTP 오류(`404` 등)는 서버가 응답한 것이라 건너뛰기 기준에 들지 않습니다.
- 수동 실행: 먹거리를 포함해 같은 수집·생성·배포 흐름 실행

워크플로우 파일은 `.github/workflows/deploy.yml`입니다.

## 문서와 작업 기록

- [디자인 시스템](DESIGN.md): 색·글꼴·버튼·칩·아이콘 등 화면 디자인 규칙
- [디자인 템플릿 사용법](docs/DESIGN_TEMPLATES.md): 템플릿 보관과 폴더 이름으로 디자인 적용 요청
- 디자인 검사 후속 개선: [의도](docs/works/design_critique_fixes/intent.md), [명세](docs/works/design_critique_fixes/spec.md), [구현 계획](docs/works/design_critique_fixes/plan.md)
- 블로그 표지 다양화: [의도](docs/works/blog_cover_diversity/intent.md), [명세](docs/works/blog_cover_diversity/spec.md), [구현 계획](docs/works/blog_cover_diversity/plan.md)
- SEO 감사(2026-12-03): [감사 보고서 원본](docs/seo/2026-12-03/seoulcities-net-seo-analysis.md), [원인 분석](docs/seo/2026-12-03/root-cause-analysis.md)
- `history/`: 날짜별 작업 기록
- `change_log.md`: 주요 변경 기록
- `docs/prd/`: 제품 요구사항 문서
- `docs/srs/`: PRD에서 변환한 소프트웨어 요구사항 명세
- `docs/tasks/`: PRD·SRS 기반 실행 업무
- `docs/works/<작업명>/`: 아이디어 기반 작업의 `intent.md`, `spec.md`, `plan.md`
- `docs/seo/<감사일>/`: 외부 SEO 감사 보고서 원본과 코드 기준 원인 분석
- `.agents/rules/SECURITY_RULES.md`: 웹 개발 기본 보안 규칙
- `docs/`: SEO, 수집 워크플로우 등 보조 문서
- `AGENTS.md`: 에이전트 작업 원칙과 프로젝트 구조

## 작업 시 주의사항

- UI 문구는 기본적으로 한국어 톤을 유지합니다.
- 데이터 원천이 JSON인지 Markdown인지 먼저 확인한 뒤 수정합니다.
- 구조화 데이터(JSON-LD)는 `src/lib/json-ld.ts`의 `serializeJsonLd`로 직렬화합니다. `<`를 이스케이프해 데이터가 `script` 태그를 종료하지 않도록 합니다.
- `.env.local`과 API 키는 절대 노출하지 않습니다.
- 생성 산출물이나 의존성 디렉터리는 커밋하지 않습니다.
- `package-lock.json`은 의존성 변경이 있을 때만 수정합니다.
