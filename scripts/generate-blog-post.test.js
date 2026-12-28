/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const matter = require("gray-matter");

const {
  filterGeneratedTopics,
  loadTopicQueue,
  markTopicAsUsed,
  selectNextPendingTopic,
  shouldReplenishTopics,
} = require("./blog-topic-queue");
const {
  buildThinkingConfig,
  extractCandidateText,
  generateTopicCandidates,
  parseTopicCandidatesText,
} = require("./blog-topic-generator");
const {
  appendOfficialSourceLinks,
  createGeneratedPostMarkdown,
  generateBlogPost,
  getMissingOfficialPlaceNames,
  parseGeneratedBlogPostResponse,
  reportMissingOfficialPlaceSources,
  resolveOfficialPlaceLinks,
  savePost,
  shouldKeepExistingOnBlogGenerationFailure,
} = require("./generate-blog-post");

function createTempQueuePath() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-topic-queue-"));
  return {
    tempDir,
    queueFilePath: path.join(tempDir, "data", "seoul-blog-topic-queue.json"),
  };
}

function cleanupTempDir(tempDir) {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

test("saving a post uses the published title for a generated cover and preserves custom assets", () => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"post-cover-integration-"));
  const publicDir=path.join(root,"public"),postsDir=path.join(root,"posts");
  const topic={id:"integration-coffee",titleHint:"서울 카페",tags:["커피"],places:[]};
  const payload=JSON.stringify({title:"실제 게시 제목, 서울 커피 공간",summary:"커피 공간 소개",body:"### 커피 공간\n서울에서 커피를 즐깁니다.",filename:"2026-10-21-integration-coffee"});
  try {
    const result=savePost(payload,"2026-10-21",topic,{postsDir,posts:[],coverOptions:{publicDir}});
    const cover=path.join(publicDir,"blog-covers/integration-coffee.svg");
    assert.match(fs.readFileSync(cover,"utf8"),/<title[^>]*>실제 게시 제목, 서울 커피 공간<\/title>/);
    const {data}=matter(fs.readFileSync(result.filePath,"utf8"));
    assert.equal(data.coverImage,"/blog-covers/integration-coffee.svg");assert.equal(data.sourceId,topic.id);
    fs.writeFileSync(cover,"custom cover");
    savePost(payload,"2026-10-21",topic,{postsDir,posts:[],coverOptions:{publicDir}});
    assert.equal(fs.readFileSync(cover,"utf8"),"custom cover");
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});

test("loadTopicQueue seeds missing queue file and marks existing Seoul info posts as used", () => {
  const { tempDir, queueFilePath } = createTempQueuePath();

  try {
    const queue = loadTopicQueue({
      queueFilePath,
      seedTopics: [
        {
          id: "used-topic",
          titleHint: "이미 사용한 주제",
          topicCategory: "도심산책",
          angle: "이미 사용한 각도",
          places: ["정동길", "덕수궁"],
          tags: ["서울산책"],
        },
        {
          id: "pending-topic",
          titleHint: "아직 안 쓴 주제",
          topicCategory: "실내나들이",
          angle: "아직 안 쓴 각도",
          places: ["서울도서관", "서울식물원"],
          tags: ["서울실내"],
        },
      ],
      posts: [
        { sourceId: "used-topic", sourceType: "정보글", region: "서울" },
        { sourceId: "used-topic", sourceType: "행사", region: "서울" },
      ],
      nowIso: "2026-04-15T07:30:00+09:00",
    });

    assert.equal(queue.topics[0].status, "used");
    assert.equal(queue.topics[0].usedAt, "2026-04-15T07:30:00+09:00");
    assert.equal(queue.topics[1].status, "pending");
    assert.equal(selectNextPendingTopic(queue).id, "pending-topic");
    assert.equal(fs.existsSync(queueFilePath), true);
  } finally {
    cleanupTempDir(tempDir);
  }
});

test("shouldReplenishTopics returns true only when pending stock is below threshold", () => {
  assert.equal(shouldReplenishTopics({ topics: [{ status: "pending" }] }, 2), true);
  assert.equal(
    shouldReplenishTopics({ topics: [{ status: "pending" }, { status: "pending" }] }, 2),
    false
  );
});

test("filterGeneratedTopics removes duplicates by id, normalized title, and overlapping category/place mix", () => {
  const queue = {
    version: 1,
    topics: [
      {
        id: "queued-topic",
        titleHint: "서울 비 오는 날 실내 코스",
        topicCategory: "실내나들이",
        angle: "queue",
        places: ["서울도서관", "서울식물원", "DDP"],
        tags: ["서울실내"],
        origin: "seed",
        status: "pending",
        createdAt: "2026-04-15T07:30:00+09:00",
        usedAt: null,
      },
    ],
  };
  const posts = [{ sourceId: "used-topic", sourceType: "정보글", region: "서울" }];

  const filtered = filterGeneratedTopics({
    candidates: [
      {
        id: "fresh-topic",
        titleHint: "서울 무료 야경 산책 추천",
        topicCategory: "무료코스",
        angle: "fresh",
        places: ["낙산공원", "응봉산", "청계천"],
        tags: ["서울야경"],
      },
      {
        id: "used-topic",
        titleHint: "이미 사용된 아이디",
        topicCategory: "무료코스",
        angle: "dup id",
        places: ["낙산공원", "응봉산"],
        tags: ["서울야경"],
      },
      {
        id: "another-id",
        titleHint: "서울  비 오는 날  실내 코스",
        topicCategory: "실내나들이",
        angle: "dup title",
        places: ["코엑스", "DDP"],
        tags: ["서울실내"],
      },
      {
        id: "overlap-topic",
        titleHint: "서울 조용한 실내 피난처 추천",
        topicCategory: "실내나들이",
        angle: "dup places",
        places: ["서울식물원", "서울도서관", "코엑스 별마당도서관"],
        tags: ["서울실내"],
      },
    ],
    queue,
    posts,
  });

  assert.deepEqual(
    filtered.map((topic) => topic.id),
    ["fresh-topic"]
  );
});

test("markTopicAsUsed updates only the matching pending topic", () => {
  const updatedQueue = markTopicAsUsed(
    {
      version: 1,
      topics: [
        {
          id: "pending-topic",
          titleHint: "아직 안 쓴 주제",
          topicCategory: "실내나들이",
          angle: "angle",
          places: ["서울도서관"],
          tags: ["서울실내"],
          origin: "seed",
          status: "pending",
          createdAt: "2026-04-15T07:30:00+09:00",
          usedAt: null,
        },
        {
          id: "still-pending",
          titleHint: "다른 주제",
          topicCategory: "도심산책",
          angle: "angle",
          places: ["정동길"],
          tags: ["서울산책"],
          origin: "seed",
          status: "pending",
          createdAt: "2026-04-15T07:30:00+09:00",
          usedAt: null,
        },
      ],
    },
    "pending-topic",
    "2026-04-16T07:30:00+09:00"
  );

  assert.equal(updatedQueue.topics[0].status, "used");
  assert.equal(updatedQueue.topics[0].usedAt, "2026-04-16T07:30:00+09:00");
  assert.equal(updatedQueue.topics[1].status, "pending");
  assert.equal(updatedQueue.topics[1].usedAt, null);
});

test("parseTopicCandidatesText extracts a JSON array from fenced model output", () => {
  const topics = parseTopicCandidatesText(`\`\`\`json
[
  {
    "id": "fresh-topic",
    "titleHint": "서울 무료 야경 산책 추천",
    "topicCategory": "무료코스",
    "angle": "야경을 가볍게 즐기기 좋은 코스를 정리한다.",
    "places": ["낙산공원", "응봉산", "청계천"],
    "tags": ["서울야경", "무료명소"]
  }
]
\`\`\``);

  assert.equal(topics.length, 1);
  assert.equal(topics[0].id, "fresh-topic");
  assert.deepEqual(topics[0].places, ["낙산공원", "응봉산", "청계천"]);
});

test("parseGeneratedBlogPostResponse extracts blog fields from fenced JSON output", () => {
  const response = `\`\`\`json
{
  "title": "아이와 함께하는 서울 주말 나들이: 실내외 알찬 추천 코스 📍",
  "summary": "아이와 함께 반나절 동안 무리 없이 즐길 수 있는 서울 주말 코스를 추천합니다.",
  "body": "서울에서 아이와 하루를 보내려면 이동 부담과 체험 밀도를 함께 봐야 합니다.\\n\\n### 추천 코스\\n서울상상나라와 어린이대공원을 묶으면 실내외 균형이 좋습니다.",
  "filename": "2026-04-16-seoul-family-weekend-course"
}
\`\`\``;

  assert.deepEqual(parseGeneratedBlogPostResponse(response), {
    title: "아이와 함께하는 서울 주말 나들이: 실내외 알찬 추천 코스 📍",
    summary: "아이와 함께 반나절 동안 무리 없이 즐길 수 있는 서울 주말 코스를 추천합니다.",
    body: "서울에서 아이와 하루를 보내려면 이동 부담과 체험 밀도를 함께 봐야 합니다.\n\n### 추천 코스\n서울상상나라와 어린이대공원을 묶으면 실내외 균형이 좋습니다.",
    filename: "2026-04-16-seoul-family-weekend-course",
  });
});

test("parseGeneratedBlogPostResponse ignores model text after the first complete JSON object", () => {
  const response = `{
  "title": "서울 전통찻집에서 조용히 쉬는 법",
  "summary": "차분하게 쉬기 좋은 서울 전통찻집 코스를 정리합니다.",
  "body": "복잡한 일정 대신 따뜻한 차 한 잔으로 쉬는 코스입니다.",
  "filename": "2026-04-16-seoul-traditional-tea-and-calm"
}
{
  "note": "추가 설명"
}`;

  assert.deepEqual(parseGeneratedBlogPostResponse(response), {
    title: "서울 전통찻집에서 조용히 쉬는 법",
    summary: "차분하게 쉬기 좋은 서울 전통찻집 코스를 정리합니다.",
    body: "복잡한 일정 대신 따뜻한 차 한 잔으로 쉬는 코스입니다.",
    filename: "2026-04-16-seoul-traditional-tea-and-calm",
  });
});

test("parseGeneratedBlogPostResponse normalizes escaped body newlines and enforces today's filename prefix", () => {
  const response = JSON.stringify({
    title: "서울 전통찻집에서 조용히 쉬는 법",
    summary: "차분하게 쉬기 좋은 서울 전통찻집 코스를 정리합니다.",
    body: "첫 문단\\n\\n### 소제목\\n본문",
    filename: "2026-05-21-seoul-traditional-tea-and-calm",
  });

  assert.deepEqual(
    parseGeneratedBlogPostResponse(response, {
      fallbackFilename: "2026-05-30-seoul-traditional-tea-and-calm",
      today: "2026-05-30",
    }),
    {
      title: "서울 전통찻집에서 조용히 쉬는 법",
      summary: "차분하게 쉬기 좋은 서울 전통찻집 코스를 정리합니다.",
      body: "첫 문단\n\n### 소제목\n본문",
      filename: "2026-05-30-seoul-traditional-tea-and-calm",
    }
  );
});

test("generateBlogPost sends a JSON schema and rejects truncated Gemini responses", async () => {
  let requestUrl = "";
  let requestBody;

  await assert.rejects(
    () =>
      generateBlogPost(
        {
          id: "seoul-traditional-tea-and-calm",
          titleHint: "서울 전통찻집에서 조용히 쉬는 법",
          tags: ["서울찻집"],
        },
        "2026-04-16",
        {
          async fetchImpl(url, options) {
            requestUrl = url;
            requestBody = JSON.parse(options.body);
            return {
              ok: true,
              async json() {
                return {
                  candidates: [
                    {
                      finishReason: "MAX_TOKENS",
                      content: {
                        parts: [{ text: '{"title":"잘린 응답"}' }],
                      },
                    },
                  ],
                };
              },
            };
          },
        }
      ),
    /Gemini 응답이 정상 종료되지 않았습니다: MAX_TOKENS/
  );

  assert.match(requestUrl, /\/models\/gemini-helium:generateContent/);
  assert.equal(requestBody.generationConfig.responseMimeType, "application/json");
  assert.deepEqual(requestBody.generationConfig.thinkingConfig, {
    thinkingLevel: "medium",
  });
  assert.deepEqual(requestBody.generationConfig.responseSchema.required, [
    "title",
    "summary",
    "body",
    "filename",
  ]);
});

test("generateBlogPost asks for body headings that start at H2", async () => {
  let prompt = "";

  await assert.rejects(() =>
    generateBlogPost(
      { id: "seoul-traditional-tea-and-calm", titleHint: "서울 전통찻집에서 조용히 쉬는 법", tags: ["서울찻집"] },
      "2026-04-16",
      {
        async fetchImpl(_url, options) {
          prompt = JSON.parse(options.body).contents[0].parts[0].text;
          return { ok: true, async json() { return { candidates: [] }; } };
        },
      }
    )
  );

  assert.match(prompt, /\\n## 소제목\\n/);
  assert.doesNotMatch(prompt, /###/);
});

test("generateBlogPost retries retryable Gemini API failures before succeeding", async () => {
  let requestCount = 0;
  const retryDelays = [];

  const response = await generateBlogPost(
    {
      id: "seoul-global-village-trip",
      titleHint: "서울 속 세계 문화 산책",
      tags: ["서울산책"],
    },
    "2026-06-04",
    {
      retryCount: 1,
      retryBaseDelayMs: 1,
      retryMaxDelayMs: 1,
      sleepImpl(delayMs) {
        retryDelays.push(delayMs);
        return Promise.resolve();
      },
      async fetchImpl() {
        requestCount += 1;

        if (requestCount === 1) {
          return {
            ok: false,
            status: 429,
            statusText: "Too Many Requests",
            headers: {
              get(name) {
                return name.toLowerCase() === "retry-after" ? "1" : null;
              },
            },
            async text() {
              return '{"error":{"message":"quota exceeded"}}';
            },
          };
        }

        return {
          ok: true,
          async json() {
            return {
              candidates: [
                {
                  finishReason: "STOP",
                  content: {
                    parts: [{ text: '{"title":"서울 속 세계 문화 산책"}' }],
                  },
                },
              ],
            };
          },
        };
      },
    }
  );

  assert.equal(requestCount, 2);
  assert.deepEqual(retryDelays, [1]);
  assert.equal(response, '{"title":"서울 속 세계 문화 산책"}');
});

test("shouldKeepExistingOnBlogGenerationFailure enables only explicit keep-existing modes", () => {
  assert.equal(shouldKeepExistingOnBlogGenerationFailure("keep-existing"), true);
  assert.equal(shouldKeepExistingOnBlogGenerationFailure("keep_existing"), true);
  assert.equal(shouldKeepExistingOnBlogGenerationFailure("skip"), true);
  assert.equal(shouldKeepExistingOnBlogGenerationFailure("fail"), false);
  assert.equal(shouldKeepExistingOnBlogGenerationFailure(""), false);
  assert.equal(
    shouldKeepExistingOnBlogGenerationFailure(
      "keep-existing",
      new Error("Gemini API 오류: 429 Too Many Requests")
    ),
    true
  );
  assert.equal(
    shouldKeepExistingOnBlogGenerationFailure(
      "keep-existing",
      new Error("환경변수 GEMINI_API_KEY가 설정되지 않았습니다.")
    ),
    false
  );
});

test("createGeneratedPostMarkdown assembles frontmatter in code from JSON payload", () => {
  const markdown = createGeneratedPostMarkdown(
    {
      title: "아이와 함께하는 서울 주말 나들이: 실내외 알찬 추천 코스 📍",
      summary: "아이와 함께 반나절 동안 무리 없이 즐길 수 있는 서울 주말 코스를 추천합니다.",
      body: "서울에서 아이와 하루를 보내려면 이동 부담과 체험 밀도를 함께 봐야 합니다.\n\n### 추천 코스\n서울상상나라와 어린이대공원을 묶으면 실내외 균형이 좋습니다.",
      filename: "2026-04-16-seoul-family-weekend-course",
    },
    "2026-04-16",
    {
      id: "seoul-family-weekend-course",
      titleHint: "아이와 함께 가기 좋은 서울 주말 코스",
      tags: ["서울가족나들이", "아이와가볼만한곳", "주말코스"],
    },
    {
      coverImage: "/blog-covers/seoul-family-weekend-course.svg",
      coverAlt: "아이와 함께 가기 좋은 서울 주말 코스를 보여주는 커버 이미지",
    }
  );

  const parsed = matter(markdown);

  assert.match(markdown, /^---\n/);
  assert.equal(parsed.data.title, "아이와 함께하는 서울 주말 나들이: 실내외 알찬 추천 코스 📍");
  assert.equal(String(parsed.data.date), "2026-04-16");
  assert.equal(parsed.data.sourceId, "seoul-family-weekend-course");
  assert.equal(parsed.data.coverImage, "/blog-covers/seoul-family-weekend-course.svg");
  assert.equal(markdown.includes('"title"'), false);
  assert.match(parsed.content, /서울에서 아이와 하루를 보내려면 이동 부담과 체험 밀도를 함께 봐야 합니다\./);
});

test("resolveOfficialPlaceLinks matches known places and ignores missing places", () => {
  const links = resolveOfficialPlaceLinks(
    {
      places: ["서울도서관", "없는 장소", "청계천", "서울 도서관"],
    },
    {
      서울도서관: {
        label: "서울도서관 이용안내",
        url: "https://lib.seoul.go.kr/main/useInfo",
      },
      청계천: {
        label: "청계천 공식 안내",
        url: "https://www.sisul.or.kr/open_content/cheonggye/",
      },
    }
  );

  assert.deepEqual(links, [
    {
      place: "서울도서관",
      label: "서울도서관 이용안내",
      url: "https://lib.seoul.go.kr/main/useInfo",
    },
    {
      place: "청계천",
      label: "청계천 공식 안내",
      url: "https://www.sisul.or.kr/open_content/cheonggye/",
    },
  ]);
});

test("getMissingOfficialPlaceNames returns unique places without source records", () => {
  const missingPlaces = getMissingOfficialPlaceNames(
    {
      places: ["서울도서관", "없는 장소", "없는 장소", "서울 도서관", "다른 장소"],
    },
    {
      서울도서관: {
        label: "서울도서관 이용안내",
        url: "https://lib.seoul.go.kr/main/useInfo",
      },
    }
  );

  assert.deepEqual(missingPlaces, ["없는 장소", "다른 장소"]);
});

test("reportMissingOfficialPlaceSources writes an action log only when places are missing", () => {
  const warnings = [];
  const logger = {
    warn(message) {
      warnings.push(message);
    },
  };

  reportMissingOfficialPlaceSources(["없는 장소", "다른 장소"], logger);
  reportMissingOfficialPlaceSources([], logger);

  assert.deepEqual(warnings, ["⚠️ 공식 링크 사전에 없는 장소: 없는 장소, 다른 장소"]);
});

test("appendOfficialSourceLinks adds a source section only when links are available", () => {
  const body = "서울에서 무료로 쉬기 좋은 장소를 정리합니다.";
  const withLinks = appendOfficialSourceLinks(body, [
    {
      place: "서울도서관",
      label: "서울도서관 이용안내",
      url: "https://lib.seoul.go.kr/main/useInfo",
    },
  ]);

  assert.match(withLinks, /^## 공식 확인 링크$/m);
  assert.match(withLinks, /\[서울도서관 이용안내\]\(https:\/\/lib\.seoul\.go\.kr\/main\/useInfo\)/);
  assert.equal(appendOfficialSourceLinks(body, []), body);
});

test("createGeneratedPostMarkdown appends official links and source note from topic places", () => {
  const markdown = createGeneratedPostMarkdown(
    {
      title: "서울 무료 명소 추천",
      summary: "비용 부담 없이 다녀오기 좋은 서울 무료 명소를 정리했습니다.",
      body: "서울에서 무료로 쉬기 좋은 장소를 정리합니다.",
      filename: "2026-04-16-seoul-free-spot-guide",
    },
    "2026-04-16",
    {
      id: "seoul-free-spot-guide",
      titleHint: "돈 많이 안 들고 즐기는 서울 무료 명소 추천",
      places: ["서울도서관", "없는 장소", "청계천"],
      tags: ["서울무료"],
    },
    {
      coverImage: "",
      coverAlt: "",
    },
    {
      placeSources: {
        서울도서관: {
          label: "서울도서관 이용안내",
          url: "https://lib.seoul.go.kr/main/useInfo",
        },
        청계천: {
          label: "청계천 공식 안내",
          url: "https://www.sisul.or.kr/open_content/cheonggye/",
        },
      },
    }
  );

  const parsed = matter(markdown);

  assert.equal(
    parsed.data.sourceNote,
    "본문 하단의 공식 확인 링크를 참고해주세요. 운영 시간과 세부 시설은 방문 전 다시 확인하는 편이 안전합니다."
  );
  assert.match(parsed.content, /^## 공식 확인 링크$/m);
  assert.match(parsed.content, /서울도서관 이용안내/);
  assert.match(parsed.content, /청계천 공식 안내/);
  assert.equal(parsed.content.includes("없는 장소"), false);
});

test("buildThinkingConfig and extractCandidateText handle Gemini 4 thinking responses", () => {
  for (const model of ["gemini-helium", "gemini-4-hydrogen"]) {
    assert.deepEqual(buildThinkingConfig(model, "medium"), { thinkingLevel: "medium" });
  }
  assert.equal(buildThinkingConfig("gemini-3.5-flash-lite", "medium"), null);
  assert.equal(
    extractCandidateText({
      content: {
        parts: [
          { thought: true, text: "internal reasoning" },
          { text: '{"title":"서울 산책"}' },
        ],
      },
    }),
    '{"title":"서울 산책"}'
  );
});

test("generateTopicCandidates sends thinkingConfig for gemini-helium", async () => {
  let requestedUrl = "";
  let requestedBody = null;

  const candidates = await generateTopicCandidates({
    apiKey: "test-key",
    model: "gemini-helium",
    count: 1,
    existingTopics: [],
    thinkingLevel: "medium",
    async fetchImpl(url, init) {
      requestedUrl = url;
      requestedBody = JSON.parse(init.body);
      return {
        ok: true,
        async json() {
          return {
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: "thinking..." },
                    {
                      text: JSON.stringify([
                        {
                          id: "seoul-quiet-park",
                          titleHint: "서울 조용한 공원 산책",
                          topicCategory: "산책",
                          angle: "평일 오전",
                          places: ["서울숲"],
                          tags: ["서울산책"],
                        },
                      ]),
                    },
                  ],
                },
              },
            ],
          };
        },
      };
    },
  });

  assert.match(requestedUrl, /\/models\/gemini-helium:generateContent/);
  assert.deepEqual(requestedBody.generationConfig.thinkingConfig, {
    thinkingLevel: "medium",
  });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].id, "seoul-quiet-park");
});
