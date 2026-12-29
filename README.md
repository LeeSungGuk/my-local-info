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
src/app/(ko)            한국어 페이지와 한국어 루트 레이아웃(주소에는 `(ko)`가 붙지 않음)
src/app/[lang]          외국어 페이지(`/en/`, `/ja/`, `/zh-hans/`, `/zh-hant/`)와 외국어 루트 레이아웃
src/app                 사이트맵, robots, RSS, 404(`global-not-found.tsx`), 공통 CSS
src/components          공통 UI 컴포넌트
src/lib                 데이터 로더, 검색, 정렬, 요약 로직
src/content/posts       블로그 Markdown 파일
data/i18n               고유명사 용어집(`glossary.json`), 다시 번역할 틀린 번역 표시(`corrections.json`), 언어별 번역 저장 파일(`<언어>.json`, 원문 해시 → 원문·번역문, 아직 없음). 번역 도구가 씀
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
| `/weekend` | 이번 주말 서울 행사·축제. 매일 빌드 때 다가오는 토·일 행사를 묶음별로 모음(한국어판만) |
| `/benefits` | 지원금·혜택 목록 |
| `/benefits/[id]` | 혜택 상세 |
| `/food` | 서울 구별 먹거리 가이드 |
| `/districts` | 서울 25개 구 목록(가이드 10개 구 + 행사·혜택 구 페이지 15개 구) |
| `/districts/[slug]` | 구 페이지. 가이드가 있는 10개 구는 상세 가이드, 나머지 15개 구는 소개 문장·구에서 열리는 행사·분야별 혜택(`noindex, follow`) |
| `/districts/[slug]/food` | 구별 먹거리 상세 가이드(가이드가 있는 10개 구) |
| `/situations/[slug]` | 아이와, 비 오는 날, 무료·저비용 같은 상황별 가이드 |
| `/search` | 통합 검색 |
| `/blog` | 서울 생활 정보글 목록 |
| `/blog/[slug]` | 블로그 상세 |
| `/about`, `/notice`, `/privacy`, `/contact`, `/disclosure` | 서비스 소개와 운영 고지 |
| `/en/...`, `/ja/...`, `/zh-hans/...`, `/zh-hant/...` | 외국어판. 번역이 준비된 페이지만 만듭니다(아래 "다국어") |

## 다국어

- 언어 목록은 `src/lib/i18n-locales.ts`에 있습니다. 한국어 주소는 그대로이고 외국어는 앞에 언어 경로가 붙습니다.
- 화면 글자 원문은 `src/lib/i18n-messages.ts`, 번역은 `data/i18n/<언어>.json`입니다. 번역은 원문 글자의 해시로 찾으므로 원문을 고치면 그 문장은 다시 번역해야 합니다.
- 고정 페이지와 구·시즌 허브·상황 페이지의 글자는 페이지마다 `src/lib/messages/` 파일에 두고 `i18n-messages.ts`가 합칩니다. 링크·날짜·숫자 같은 값은 `{email}`처럼 자리 표시로 쓰고 `fillMessage`·`formatMessage`로 채웁니다. 번역문도 같은 자리 표시를 지켜야 합니다.
- 데이터 파일에 있는 페이지 원문(개인정보 표, 구·시즌 허브·상황 안내 글)은 옮기지 않고 한국어 원문 그대로 번역 키로 씁니다(`getSourceTranslator`). 번역할 고정 글 전체 목록은 `src/lib/i18n-sources.ts`가 모읍니다.
- 고유명사 용어집 `data/i18n/glossary.json`에는 구 25개와 역·궁궐·시장·박물관·공연장·축제의 공식 외국어 이름, 출처 링크, 확인 날짜가 있습니다. 공식 표기가 없어 정한 표기(사이트 이름 `서울시티`, 서울도서관 `생각마루`의 일본어·중국어)는 note에 근거를 적습니다. 번역 도구가 이 이름을 그대로 쓰게 합니다. 형식 검사는 `src/lib/i18n-glossary.ts`입니다.
- 사이트 이름은 번역하지 않습니다. 언어마다 `src/lib/i18n-locales.ts`의 `siteName`(English·中文 `Seoulcity`, 日本語 `ソウルシティ`)에 고정하고 용어집 `서울시티` 표기와 같게 둡니다(테스트가 확인).
- 외국어판 개인정보처리방침 맨 위에는 "참고용 번역이며 한국어판과 다르면 한국어판이 우선한다"는 안내와 한국어판 링크가 있습니다. 이 문장은 번역하지 않고 `src/lib/privacy-policy.ts`(`PRIVACY_TRANSLATION_NOTICES`)에 언어마다 고정합니다.
- 외국어 페이지는 그 페이지에 필요한 글자(머리글·바닥글과 페이지 글자)가 모두 번역됐을 때만 만듭니다(`src/lib/i18n-pages.ts`). 번역이 없으면 외국어 페이지, 언어 메뉴, hreflang, 사이트맵 언어 항목이 모두 생기지 않습니다.
- 외국어판이 있는 페이지는 hreflang(ko, 외국어, x-default=한국어)과 언어별 canonical을 갖고, 사이트맵에도 같은 언어 항목이 들어갑니다. 한국어판이 noindex면 외국어판도 noindex이고 사이트맵에 넣지 않습니다(`src/lib/index-policy.ts`).
- 외국어판을 언어·페이지 종류별로 아직 색인하지 않는 설정은 `src/lib/index-policy-config.ts`의 `FOREIGN_INDEX_POLICY` 한 곳입니다. 지금은 외국어 행사 상세와 블로그 글을 noindex로 시작합니다. 여기서 끈 외국어판은 사이트맵과 hreflang(한국어판 쪽 포함)에서 빠지고, 사용자는 그대로 볼 수 있습니다. hreflang 쌍은 양쪽이 모두 색인 대상일 때만 넣습니다.
- 머리글의 국기 언어 메뉴와 첫 방문 카드는 페이지 head의 hreflang 링크로 이동할 주소를 정합니다. noindex라 hreflang에 없는 언어판은 메뉴만 읽는 meta(`seoulcity-language-versions`)에서 읽습니다. 고른 언어는 브라우저(`localStorage`)에 저장합니다.
- 행사·혜택 카드·먹거리·블로그 글처럼 매일 바뀌는 항목의 원문은 `src/lib/i18n-items.ts`가 모읍니다. 칸 목록(`EVENT_TEXT_FIELDS` 등)이 번역 도구와 외국어판 화면의 기준입니다.
- 외국어판 화면은 `src/components/pages/`의 View 하나를 한국어 경로와 외국어 경로(`src/app/[lang]/[[...path]]/page.tsx`)가 함께 씁니다. 지금 외국어판이 있는 페이지는 고정 페이지 4개(소개·문의·고지·개인정보), 공지, 구 목록, 구 25개, 시즌 허브, 상황 페이지, 행사 목록·행사 상세, 혜택 목록, 블로그 목록·블로그 글, 먹거리, 구 먹거리 10개, 홈, 통합 검색입니다(혜택 상세는 외국어판이 없습니다). 행사·혜택·블로그 카드와 음식점 후보는 번역된 항목만 보이고(`src/lib/i18n-view.ts`), 날짜는 언어별 형식으로 씁니다(`src/lib/i18n-dates.ts`). 외국어판 혜택 목록은 번역된 혜택만 24개씩 나누고, 필터는 빌드가 만든 `/{언어}/data/benefits.json`을 받습니다. 필터 값(구·분야)은 한국어 그대로입니다. 외국어판 블로그 목록도 카드가 번역된 글만 24개씩 나누고, 블로그 글은 본문(Markdown 통째)까지 번역된 글만 만듭니다. 카카오맵 검색은 외국어판에서도 한국어 원문으로 찾습니다. 외국어판 통합 검색은 빌드가 만든 `/{언어}/data/search.json`(번역된 행사·혜택·음식점·글만)에서 찾고, 한국어판처럼 noindex입니다. 외국어판이 아직 없는 페이지로 가는 링크는 한국어판으로 갑니다.
- 번역 도구 `scripts/translate-site.mts`가 원문을 `gemini-helium`으로 옮겨 `data/i18n/<언어>.json`에 쌓습니다(아래 "번역 명령"). 이미 번역한 원문은 건너뛰고, 번역문은 저장 전에 검사합니다(`src/lib/i18n-validate.ts`: 자리 표시, 주소, 숫자, 괄호 밖 한글, 생각 글, 문장 수, Markdown 구조). 검사에 걸리면 문제를 알려 주고 한 번 다시 번역하고, 또 걸리면 그 원문을 `failed`에 적고 외국어판에서 뺍니다.
- 번체 중국어는 대만 통용 표기를 따릅니다(예: 首爾). 용어집에 번체 이름이 없으면 간체 공식 이름을 대만 표기 번체로 바꾸게 지시합니다(`src/lib/i18n-gemini.ts`).
- 번역 파일이 깨져 있으면 그 언어는 번역이 없는 것으로 보고 한국어 빌드는 그대로 진행합니다.
- 검증 빌드용으로 `I18N_DATA_DIR`에 다른 번역 폴더를 줄 수 있습니다. 이 값으로 만든 번역 파일은 커밋하지 않습니다.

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
npm run build               # 검색 인덱스와 블로그 커버 PNG를 준비한 뒤 Next.js 정적 빌드, 마지막에 산출물 검사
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

## 번역 명령

번역은 유료 API(`GEMINI_API_KEY`)를 씁니다. 예상만 볼 때는 AI를 부르지 않는 `--estimate`를 쓰세요.

```bash
node scripts/translate-site.mts --estimate                              # 남은 번역의 예상 토큰·비용·시간
node scripts/translate-site.mts --max-units 300 --max-cost-usd 1 --max-minutes 10
node scripts/translate-site.mts --locales ja --groups messages,privacy  # 언어·원문 묶음 고르기
```

- 상한(`--max-units`, `--max-cost-usd`, `--max-minutes`)은 모든 언어 합입니다. 넘기 전에 멈추고 그때까지의 번역을 저장합니다.
- 요청 한도(429)에 걸리면 알려 준 시간만큼 기다렸다 이어 가고, 하루 한도이거나 여러 번 연달아 걸리면 저장하고 멈춥니다. 다시 실행하면 남은 원문부터 이어 갑니다.
- Gemini 월 지출 상한(429, 응답 문구에 `spending cap`)은 기다려도 풀리지 않아 기다리지 않고 바로 저장하고 멈춥니다(결과 표의 멈춘 까닭 `월 지출 상한`). 상한을 올린 뒤 다시 실행하면 이어 갑니다.
- 검사를 두 번 통과하지 못해 건너뛴 원문은 `--retry-failed`로 다시 번역합니다. 지금 원문 목록에 없는 번역은 실행할 때 지웁니다(`--no-prune`으로 끔).
- 아래 번역은 옵션 없이 다음 실행이 한 번 다시 번역합니다. `--estimate`가 언어·까닭별 원문 수와 비용을 보여 줍니다.
  - 용어집 표기 맞추기: 용어집 항목의 `retranslate`에 적은 언어에서 그 용어가 든 번역. 번역마다 맞춘 표기의 지문(`glossary`)을 남기므로 한 번 다시 번역하면 풀리고, 그 용어의 표기를 바꾸면 다시 번역합니다.
  - 틀렸다고 표시한 번역: `data/i18n/corrections.json`에 언어·키·틀린 조각(`wrong`)·이유를 적은 번역. 번역문에 틀린 조각이 남아 있는 동안 다시 번역하고, 이유를 번역기에 알려 줍니다. 틀린 조각이 사라지면 풀립니다(풀린 표시는 지워도 됩니다).
  - 고친 검사로 다시: 검사를 고친 뒤(`src/lib/i18n-validate.ts`의 `CHECK_CHANGES`) 그 검사의 문제로 예전에 실패한 원문. 실패 기록에 검사 판(`check`)을 남겨 같은 조건으로 다시 사지 않습니다.
  - 다시 번역하다 실패하면 예전 번역을 그대로 보여 주고 실패 기록을 남깁니다. 실패 기록에는 그때의 검사 판, 용어집 지문, 틀린 번역 표시의 지문(`corrections`)이 남습니다. 그래서 같은 조건으로는 다시 사지 않고, 그 뒤에 검사·표기·표시(틀린 조각이나 이유)를 새로 적거나 고친 것만 한 번 더 번역합니다.
- `--review 보고서.md`는 AI를 부르지 않고 검토 보고서를 씁니다: 언어별 번역·실패 수, 이번 실행의 새 번역·재번역·비용(`--result-json`), 용어집 이름이 번역문에 없는 곳, 검사 실패 원문, 원문과 모든 언어를 나란히 둔 표본 30개.

### 번역 되돌리기

- 매일 번역은 데이터 커밋과 따로 `자동 번역: 새 원문 번역` 커밋으로 남습니다. 찾기: `git log --oneline --grep "자동 번역" -- data/i18n`.
- 하루치를 되돌리려면 먼저 저장소 변수 `I18N_DAILY_TRANSLATION`을 `false`로 바꿔 같은 원문을 다음 날 다시 번역하지 않게 하고, 그 커밋을 `git revert`해 PR로 main에 넣습니다. 번역이 빠진 페이지는 외국어판이 사라지고 한국어판만 남습니다.
- 번역 캐시는 `data/i18n/<언어>.json` 하나입니다(따로 지울 캐시 없음). 특정 번역만 빼려면 `entries`에서 그 키를 지웁니다. 다시 번역하지 않게 막으려면 그 키를 `failed`로 옮깁니다(`{"source": 원문, "problems": ["사람이 뺌"], "failedOn": 날짜}`). 원문이 바뀌거나 `--retry-failed`를 주기 전에는 다시 번역하지 않습니다(그 원문에 용어집 `retranslate` 용어가 들었으면 한 번 다시 번역합니다).

## 환경변수

민감한 값은 `.env.local` 또는 GitHub Actions secrets에만 둡니다. 코드, 문서, 예시 출력에 실제 키를 남기지 마세요.

| 변수 | 용도 |
| --- | --- |
| `SEOUL_OPEN_DATA_API_KEY` | 서울 열린데이터광장 행사·먹거리 수집 |
| `PUBLIC_DATA_API_KEY` | 공공데이터포털 혜택 수집 |
| `GEMINI_API_KEY` | 블로그 글 생성, 번역 |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 측정 ID |
| `NEXT_PUBLIC_ADSENSE_ID` | Google AdSense publisher ID |
| `NEXT_PUBLIC_ADSENSE_ENABLED` | AdSense 활성화 플래그 |
| `NEXT_PUBLIC_ADSENSE_SLOT_HOME` | 홈 광고 슬롯 |
| `NEXT_PUBLIC_ADSENSE_SLOT_BLOG` | 블로그 광고 슬롯 |
| `NEXT_PUBLIC_COUPANG_PARTNER_ID` | 쿠팡파트너스 제휴 ID |
| `CLOUDFLARE_API_TOKEN` | Cloudflare Pages 배포 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Pages 배포 |
| `INDEXNOW_KEY` | IndexNow 키. GitHub Actions secrets에만 둡니다. 없으면 보내지 않고 배포는 그대로 합니다 |

Cloudflare Functions의 `/api/chat`은 `wrangler.toml`의 `AI` binding을 사용합니다.

블로그 새 글 자동 생성과 매일 번역은 GitHub Actions 저장소 변수(비밀값 아님)로 켭니다. 번역은 상한도 정합니다.

| 저장소 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `BLOG_DAILY_GENERATION` | 없음(꺼짐) | 정확히 `true`일 때만 매일 실행이 블로그 새 글을 만듭니다. 지금은 꺼 두었습니다 |
| `I18N_DAILY_TRANSLATION` | 없음(꺼짐) | `true`일 때만 매일 번역 단계가 돕니다. 첫 일괄 번역을 끝낸 뒤 켭니다 |
| `I18N_DAILY_MAX_UNITS` | `600` | 하루에 새로 번역할 원문 수 상한(모든 언어 합) |
| `I18N_DAILY_MAX_COST_USD` | `0.5` | 하루 번역 비용 상한(USD, 표준가 기준) |
| `INDEXNOW_DISABLED` | 없음(켜짐) | `true`면 배포 뒤 IndexNow로 주소를 보내지 않습니다 |

블로그 새 글 자동 생성은 글의 자료와 사실 확인 절차를 고치고 주인 승인을 받은 뒤 다시 켭니다. 켤 때는 저장소 Settings → Secrets and variables → Actions → Variables에서 `BLOG_DAILY_GENERATION`을 `true`로 만들고, 끌 때는 지우거나 `false`로 바꿉니다.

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

`npm run build`는 Next.js 빌드 전에 공유·검색용 이미지를 준비합니다. 만든 PNG는 git에 넣지 않습니다(`.gitignore`).

`npm run build`는 Next.js 빌드 뒤 `npm run prune:build-output`(`scripts/prune-build-output.mjs`)으로 배포 폴더를 줄입니다. 원본 항목 데이터(`out/data/*/items`)를 지우고, 페이지마다 `.txt` 파일을 `src/lib/deploy-files.ts`의 단계에 맞춰 지운 뒤 파일 수를 셉니다. Cloudflare Pages Free 한도(20,000개)의 90%인 18,000개를 넘으면 빌드가 실패합니다. 지금 단계는 한국어 페이지 `index.html`·`index.txt`만 두기, 외국어 페이지 `index.html`만 두기입니다.

- 사이트 안 링크는 `next/link` 대신 `@/components/SiteLink`를 씁니다(lint가 막음). SiteLink는 대상 페이지의 단계에 맞춰 미리 받기를 끄거나 일반 `<a>`로 바뀌어, 지운 `.txt`를 요청하지 않습니다. 그래서 한국어 페이지 클릭 이동은 그대로지만 링크를 미리 받지 않아 클릭 뒤 `index.txt`를 한 번 받습니다. 한국어와 외국어 사이 이동은 페이지를 새로 읽습니다.

`npm run build`는 마지막에 `npm run check:build-output`(`scripts/check-build-output.js`)으로 `out/`을 검사합니다. 사이트맵 주소에 페이지가 없거나 그 페이지가 noindex면 빌드가 실패합니다. 외국어판이 있는 페이지는 hreflang이 서로 맞는지, 사이트맵 언어 항목이 페이지와 같은지, hreflang 쌍이 색인 페이지끼리인지(noindex 페이지에 hreflang이 없고, 색인하는 외국어 페이지에는 있는지), 언어 메뉴 meta가 있는 페이지를 가리키는지도 확인합니다. 모든 HTML head에 RSS 링크가 없으면 실패합니다. 색인 기준(사이트맵 목록과 noindex 값)은 `src/lib/index-policy.ts` 한 곳에서 정합니다.

- `npm run build:blog-cover-pngs`: `public/blog-covers`의 SVG 커버마다 1200×630 PNG를 만듭니다. 블로그 글의 `og:image`·`twitter:image`·BlogPosting `image`가 이 PNG를 씁니다. 화면의 커버는 SVG 그대로입니다.
- 행사는 포스터를 이 사이트로 복사해 제공하지 않습니다(주인 결정으로 끔, 2026-12-04). 이용 조건이 분명하지 않아서입니다. 행사 Event JSON-LD에는 `image`를 넣지 않고, 행사 상세 `og:image`는 기본 OG 이미지를 씁니다. 화면의 포스터는 서울문화포털 원본 주소를 그대로 씁니다.

응답 헤더는 `public/_headers`에서 정합니다. 빌드할 때 `out/_headers`로 복사되고 Cloudflare Pages가 정적 응답에 적용합니다. `/api/chat` 같은 Functions 응답에는 적용되지 않습니다.

- 모든 경로: HSTS(`max-age=15552000; includeSubDomains`, preload 없음), `X-Frame-Options: SAMEORIGIN`, `Content-Security-Policy: frame-ancestors 'self'`
- `/_next/static/*`: `Cache-Control: public, max-age=31536000, immutable`
- HTML·데이터·공개 파일 캐시는 Cloudflare 기본값을 유지합니다. 전체 CSP는 GA·AdSense 허용 목록을 정한 뒤 추가합니다.
- 기대값은 `scripts/cloudflare-headers.test.js`가 확인합니다.

합쳐서 없앤 블로그 글의 옛 주소는 `public/_redirects`에서 남긴 글로 301로 보냅니다. 빌드할 때 `out/_redirects`로 복사되고, Cloudflare Pages가 파일보다 먼저 적용합니다.

- 옛 주소마다 끝 `/`가 있는 줄과 없는 줄을 넣고, 둘 다 끝 `/`가 있는 최종 주소로 보냅니다. 와일드카드는 쓰지 않습니다.
- 글을 합칠 때는 옛 주소로 가는 링크를 새 주소로 바꾸고, `scripts/seoul-blog-topics.js`에서 그 주제를 뺍니다. `data/seoul-blog-topic-queue.json`의 주제는 지우지 않고 `used`로 남깁니다. 그래야 자동 생성을 켜도 같은 주제가 다시 나오지 않습니다.
- `scripts/cloudflare-redirects.test.js`가 상태 번호, 도착할 글, 이동 횟수, 주제 상태를 확인합니다.

GitHub Actions는 다음 흐름으로 동작합니다.

- `push` to `main`: lint, test, build, Cloudflare Pages 배포
- 매일 UTC 15:17, 한국시간 00:17(정각과 30분은 예약 실행이 늦게 시작하기 쉬워 피함): 행사·혜택 수집, 블로그 글 생성(저장소 변수 `BLOG_DAILY_GENERATION`이 `true`일 때만), lint, test, build, 허용된 생성 경로(`public/data`, `public/blog-covers`, `src/content/posts`, `data/seoul-blog-topic-queue.json`)만 검증·커밋(`update-data` 작업), 그 뒤 Cloudflare Pages 배포(`deploy` 작업). 먹거리는 한국시간 기준 이번 달에 성공한 수집이 없을 때만 함께 수집합니다(`scripts/resolve-food-sync.js`). 1일 수집이 실패하면 다음 날 다시 시도합니다.
- 서울 열린데이터광장 호출은 네트워크 오류, 응답 시간 초과, HTTP `429`·`5xx`에서 최대 5회까지 2초부터 두 배씩(최대 60초) 늘려 재시도합니다. 끝내 실패하면 기존 데이터를 유지하고 Actions 경고와 실행 요약(Step Summary)에 원인을 남깁니다.
- 매일 실행의 번역 단계: 저장소 변수 `I18N_DAILY_TRANSLATION`이 `true`일 때만 test 뒤에 새 원문을 번역합니다(상한은 위 환경변수 표). 번역이 실패해도 배포는 계속하고, 새 번역을 넣은 빌드가 두 번 실패하면 새 번역을 버리고 다시 빌드합니다. 번역 파일(`data/i18n/<언어>.json`)은 데이터 커밋과 따로 `자동 번역: 새 원문 번역` 커밋으로 남깁니다(되돌리기는 "번역 명령" 참고).
- 수동 실행: 먹거리를 포함해 같은 수집·생성·배포 흐름 실행. main이 아닌 브랜치에서 실행하면 배포하지 않습니다.
- 배포 순서: Cloudflare Pages 배포는 push 실행과 매일·수동 실행 모두 `deploy` 작업 하나가 맡고, `pages-deploy` 묶음에서 한 번에 하나만 돕니다. 올리는 중인 배포는 끊지 않고, 기다리는 배포는 하나만 남깁니다(더 새 배포가 오면 기다리던 배포는 `cancelled`로 끝납니다). 배포 작업은 트리거 커밋이 아니라 시작한 순간의 main 최신을 받아 빌드하고, 빌드한 커밋을 실행 요약에 남깁니다. 그래서 마지막으로 끝나는 배포가 언제나 main 최신입니다. 데이터 커밋은 따로 `site-data-commit` 묶음에서 취소 없이 차례로 돕니다.
- 데이터 커밋이 겹칠 때: `update-data` 작업은 실행을 시작한 커밋이 아니라 실행한 브랜치의 최신 커밋을 받습니다. 수집하는 동안 다른 커밋이 먼저 올라가 push가 실패하면, 최신 커밋을 받아 이 실행의 데이터·번역 커밋만 그 위에 올리고 한 번만 더 push합니다. 같은 곳을 바꿔 충돌하거나 두 번째 push도 실패하면 실행이 실패로 끝나고 배포하지 않습니다. 충돌을 한쪽 값으로 덮어쓰지 않고, force push도 쓰지 않습니다. `scripts/deploy-data-push.test.js`가 임시 원격에서 확인합니다.
- 빌드 한 번 더: `update-data`·`deploy` 작업은 첫 빌드가 실패하면 60초 뒤 `out/`·`.next/`를 지우고 한 번 더 빌드합니다(`scripts/build-again.sh`, 일괄 번역과 같은 스크립트). Google Fonts가 가끔 주는 동적 글꼴 주소를 Next.js 16.1의 Turbopack이 읽지 못해 빌드가 깨질 수 있기 때문입니다. 두 번째 빌드도 실패하면 커밋·배포하지 않습니다(새 번역이 있으면 새 번역을 버리고 한 번 더 빌드합니다).
- 일괄 번역(`.github/workflows/translate.yml`, 수동 실행만): 비용·원문 수·시간 상한을 입력받아 번역하고, 번역 파일만 main이 아닌 검토 브랜치 `i18n/bulk-translation`에 커밋합니다. 번역하는 동안 10분마다, 그리고 번역이 끝나면(성공·실패·한도·취소 모두) 빌드 전에 검토 브랜치에 올리고, 번역 파일과 번역 결과(`i18n-result.json`)를 아티팩트 `i18n-bulk-translation`(14일 보관)에도 남깁니다. 그 뒤 빌드를 확인하고, 실패하면 60초 뒤 `out/`·`.next/`를 지우고 한 번 더 빌드합니다. 또 실패하면 검토 PR을 열지 않고 실행을 실패로 끝냅니다(번역은 브랜치와 아티팩트에 남습니다). 실행이 실패하거나 취소됐는데 이미 열린 검토 PR에 이번 실행의 커밋이 올라갔으면, 그 PR에 병합하지 말라는 댓글을 답니다. 빌드가 통과한 실행은 빌드한 커밋이 검토 브랜치 머리일 때 새로 올린 것이 없어도 "빌드 통과" 보고서를 답니다(머리를 조회하지 못하면 보고서 대신 경고와 실행 요약 한 줄을 남깁니다). 검토 보고서(표본 30개 포함)는 빌드 전에 실행 요약에 남기고, 빌드가 통과하면 검토 PR(`일괄 번역 검토`)에도 남깁니다. 사람이 표본을 보고 병합해야 사이트에 나갑니다. 품질이 나쁘면 PR을 닫고, 다시 시작할 때는 `restart`를 켭니다. 한도에 걸려 멈추면 다시 실행해 같은 브랜치에서 이어 갑니다. 지금 저장소 설정은 Actions의 PR 만들기를 막고 있어, 실행 요약에 남긴 주소에서 PR을 손으로 엽니다.
- 바뀐 주소 알리기: `deploy` 작업은 배포가 성공한 뒤 새로 생기거나 본문이 바뀌거나 없어진 주소만 IndexNow로 보냅니다(`scripts/indexnow.mjs`). 실패해도 배포는 성공이고, 보낸 개수와 응답 코드를 로그에 남깁니다. 모든 주소를 보내는 `indexnow-submit-all.yml`은 사람이 켤 때만 돕니다. 판단 기준, 키 등록·교체, 끄는 방법은 [IndexNow 명세](docs/works/indexnow/spec.md)에 있습니다.

워크플로우 파일은 `.github/workflows/deploy.yml`, `.github/workflows/translate.yml`, `.github/workflows/indexnow-submit-all.yml`입니다.

## 문서와 작업 기록

- [디자인 시스템](DESIGN.md): 색·글꼴·버튼·칩·아이콘 등 화면 디자인 규칙
- [디자인 템플릿 사용법](docs/DESIGN_TEMPLATES.md): 템플릿 보관과 폴더 이름으로 디자인 적용 요청
- 디자인 검사 후속 개선: [의도](docs/works/design_critique_fixes/intent.md), [명세](docs/works/design_critique_fixes/spec.md), [구현 계획](docs/works/design_critique_fixes/plan.md)
- 블로그 표지 다양화: [의도](docs/works/blog_cover_diversity/intent.md), [명세](docs/works/blog_cover_diversity/spec.md), [구현 계획](docs/works/blog_cover_diversity/plan.md)
- SEO 감사(2026-12-03): [감사 보고서 원본](docs/seo/2026-12-03/seoulcities-net-seo-analysis.md), [원인 분석](docs/seo/2026-12-03/root-cause-analysis.md)
- 네이버 색인 조사(2026-12-14): [원인 조사와 끝난 행사 처리 추천](docs/seo/2026-12-14/naver-indexing-investigation.md)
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
- 사이트 안 링크는 `@/components/SiteLink`를 씁니다.
- 구조화 데이터(JSON-LD)는 `src/lib/json-ld.ts`의 `serializeJsonLd`로 직렬화합니다. `<`를 이스케이프해 데이터가 `script` 태그를 종료하지 않도록 합니다.
- `.env.local`과 API 키는 절대 노출하지 않습니다.
- 생성 산출물이나 의존성 디렉터리는 커밋하지 않습니다.
- `package-lock.json`은 의존성 변경이 있을 때만 수정합니다.
