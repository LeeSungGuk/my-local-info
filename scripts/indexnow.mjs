// 운영 배포에서 새로 생기거나 바뀌거나 없어진 주소를 IndexNow로 검색엔진에 알린다. 설명은 docs/works/indexnow/에 있다.
//
//   node scripts/indexnow.mjs plan        보낼 목록만 출력한다. 네트워크를 쓰지 않는다(--baseline <파일>, --write-baseline <파일>).
//   node scripts/indexnow.mjs key-file    배포 직전에 out/에 키 파일을 만든다(deploy.yml).
//   node scripts/indexnow.mjs deploy      배포가 성공한 뒤 바뀐 주소를 보내고 기준을 새로 쓴다(deploy.yml).
//   node scripts/indexnow.mjs submit-all  운영 사이트맵의 주소 목록을 출력한다. --send면 모두 보낸다(indexnow-submit-all.yml).
//
// 키는 비밀값 INDEXNOW_KEY로만 받는다. 키와 키 파일 주소는 로그, 오류 문장, 기준 파일에 적지 않는다.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { SITE_URL } from "../src/lib/site-config.ts";
import { checkSitemapRobots, listHtmlFiles, toUrlPath } from "./check-build-output.js";
import { readPageContent, RULES_VERSION } from "./indexnow-content.mjs";

const REPOSITORY = "LeeSungGuk/my-local-info";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const DEFAULT_BASELINE = ".indexnow/baseline.json";

// 본문이 바뀐 페이지가 이보다 많으면 공용 문구나 템플릿을 고친 배포로 보고 그 페이지들은 보내지 않는다.
export const TEXT_CHANGE_LIMIT = 100;
// IndexNow가 한 번에 받는 최대 주소 수
const MAX_URLS_PER_REQUEST = 10_000;

const NETWORK = {
  requestTimeoutMs: 10_000,
  totalTimeoutMs: 120_000,
  keyAttempts: 5,
  keyWaitMs: 5_000,
  submitAttempts: 3,
  submitWaitMs: 5_000,
  maxRetryAfterMs: 30_000,
};

// 기준에서 "보내지 못한 변경"을 뜻하는 값. 어떤 본문 해시와도 달라 다음 배포에서 다시 바뀐 것으로 나온다.
const UNSENT = "unsent";

const log = (message) => console.log(`[indexnow] ${message}`);
const warn = (message) => console.log(`::warning::[indexnow] ${message}`);

// 비밀값이 없으면 GitHub Actions는 빈 문자열을 넘긴다.
export function readKey(env) {
  const key = (env.INDEXNOW_KEY ?? "").trim();
  if (!key) return { problem: "비밀값 INDEXNOW_KEY가 없습니다" };
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) return { problem: "INDEXNOW_KEY 형식이 틀립니다(8~128자, a-z A-Z 0-9 -)" };
  return { key };
}

export function writeKeyFile(outDir, env) {
  const { key, problem } = readKey(env);
  if (problem) return log(`키 파일을 만들지 않습니다: ${problem}.`);
  try {
    writeFileSync(path.join(outDir, `${key}.txt`), key);
    log("키 파일을 배포 폴더에 만들었습니다.");
  } catch (error) {
    // 오류 문장에는 파일 경로(키)가 들어 있어 코드만 적는다.
    warn(`키 파일을 만들지 못했습니다(${error.code}).`);
  }
}

// 페이지마다 색인 대상(indexed), noindex, 사이트맵에만 없는 페이지(unlisted: 끝난 행사 등)를 나눈다.
// 색인 대상은 사이트맵 그대로다(src/lib/index-policy.ts). 여기서 기준을 새로 정하지 않는다.
export function readBuild(outDir) {
  const { sitemapPaths, noindexPages } = checkSitemapRobots(outDir);
  const indexed = new Set(sitemapPaths);
  const noindex = new Set(noindexPages);
  return new Map(
    listHtmlFiles(outDir).map((file) => {
      const urlPath = toUrlPath(outDir, file);
      if (indexed.has(urlPath)) {
        try {
          return [urlPath, { role: "indexed", ...readPageContent(readFileSync(file, "utf8"), urlPath) }];
        } catch (error) {
          throw new Error(`${urlPath} 본문을 읽지 못했습니다: ${error.message}`);
        }
      }
      return [urlPath, { role: noindex.has(urlPath) ? "noindex" : "unlisted" }];
    }),
  );
}

// 기준: 검색엔진에 마지막으로 알린 상태. pages는 { 주소: 본문 해시 | null }이고, null은 색인 대상이 아닌 페이지다.
export function readBaseline(file) {
  let raw;
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    return { problem: "저장된 기준이 없습니다(첫 배포이거나 저장 기간이 지났습니다)" };
  }
  try {
    const { rules, pages } = JSON.parse(raw);
    const valid =
      pages && typeof pages === "object" && Object.entries(pages).length > 0 &&
      Object.entries(pages).every(([key, hash]) => key.startsWith("/") && (hash === null || typeof hash === "string"));
    if (!valid) return { problem: "저장된 기준이 깨졌습니다" };
    if (rules !== RULES_VERSION) return { problem: "본문을 읽는 규칙이 바뀌었습니다" };
    return { pages };
  } catch {
    return { problem: "저장된 기준이 깨졌습니다" };
  }
}

export function planChanges(known, build, textChangeLimit = TEXT_CHANGE_LIMIT) {
  const isNewPage = (urlPath) => build.has(urlPath) && !Object.hasOwn(known, urlPath);
  const plan = { added: [], textChanged: [], listChanged: [], removed: [], overLimit: [], noindexed: [], unlisted: [] };

  for (const [urlPath, page] of build) {
    const before = known[urlPath];
    if (page.role !== "indexed") {
      if (before) plan[page.role === "noindex" ? "noindexed" : "unlisted"].push(urlPath);
    } else if (!before) plan.added.push(urlPath);
    else if (page.links.some(isNewPage) || (page.isEventList && before !== page.hash)) plan.listChanged.push(urlPath);
    else if (before !== page.hash) plan.textChanged.push(urlPath);
  }
  for (const [urlPath, before] of Object.entries(known)) {
    if (before && !build.has(urlPath)) plan.removed.push(urlPath);
  }
  // 지난번에 보내지 못한 주소는 그때 상한을 지났으므로 다시 세지 않는다.
  const changedNow = plan.textChanged.filter((urlPath) => known[urlPath] !== UNSENT);
  if (changedNow.length > textChangeLimit) {
    plan.overLimit = changedNow;
    plan.textChanged = plan.textChanged.filter((urlPath) => known[urlPath] === UNSENT);
  }
  return plan;
}

export function urlsToSubmit({ added, textChanged, listChanged, removed }) {
  return [...added, ...textChanged, ...listChanged, ...removed].sort();
}

// 이번 배포가 끝난 뒤의 기준. 보내지 못한 주소는 다음 배포에서 다시 바뀐 것으로 나오게 적는다.
export function nextBaseline(known, build, unsent = []) {
  const pages = {};
  for (const [urlPath, page] of build) {
    // 사이트맵에서만 빠진 페이지는 옛 상태를 지켜, 나중에 정말 없어질 때 알린다.
    pages[urlPath] = page.role === "indexed" ? page.hash : page.role === "unlisted" ? (known[urlPath] ?? null) : null;
  }
  for (const urlPath of unsent) {
    if (!build.has(urlPath)) pages[urlPath] = known[urlPath];
    else if (known[urlPath]) pages[urlPath] = UNSENT;
    else delete pages[urlPath];
  }
  return { rules: RULES_VERSION, pages };
}

function writeBaseline(file, baseline) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(baseline));
}

function logPlan(plan) {
  const urls = urlsToSubmit(plan);
  log(
    `보낼 주소 ${urls.length}개: 새로 생김 ${plan.added.length}, 본문 바뀜 ${plan.textChanged.length}, ` +
      `목록 바뀜 ${plan.listChanged.length}, 없어짐 ${plan.removed.length}`,
  );
  log(
    `보내지 않는 주소: noindex로 바뀜 ${plan.noindexed.length}, 사이트맵에서만 빠짐 ${plan.unlisted.length}, ` +
      `본문 바뀜 상한(${TEXT_CHANGE_LIMIT}개) 넘음 ${plan.overLimit.length}`,
  );
  if (plan.overLimit.length > 0) {
    warn(`본문이 바뀐 페이지가 ${plan.overLimit.length}개라 템플릿을 고친 배포로 보고 보내지 않습니다.`);
  }
  for (const [label, paths] of [
    ["새로 생김", plan.added],
    ["본문 바뀜", plan.textChanged],
    ["목록 바뀜", plan.listChanged],
    ["없어짐", plan.removed],
    ["noindex로 바뀜(보내지 않음)", plan.noindexed],
  ]) {
    if (paths.length === 0) continue;
    console.log(`::group::${label} ${paths.length}개`);
    for (const urlPath of paths) console.log(`  ${urlPath}`);
    console.log("::endgroup::");
  }
}

// 실제로 보내는 곳은 main의 GitHub Actions뿐이다. 로컬, PR, 다른 브랜치, 포크에서는 까닭을 돌려준다.
export function sendingBlockedReason(env) {
  if (env.GITHUB_ACTIONS !== "true") return "GitHub Actions가 아닙니다";
  if (env.GITHUB_REPOSITORY !== REPOSITORY) return "운영 저장소가 아닙니다";
  if (env.GITHUB_REF !== "refs/heads/main") return "main 브랜치가 아닙니다";
  return null;
}

function errorName(error) {
  return error.name === "TimeoutError" ? "시간 초과" : `연결 실패${error.cause?.code ? ` ${error.cause.code}` : ""}`;
}

function retryAfterMs(response) {
  const value = response.headers.get("retry-after");
  if (!value) return undefined;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}

function createClient(network) {
  const deadline = AbortSignal.timeout(network.totalTimeoutMs);
  return {
    fetch: (url, init) =>
      fetch(url, { ...init, redirect: "manual", signal: AbortSignal.any([deadline, AbortSignal.timeout(network.requestTimeoutMs)]) }),
    wait: (ms) => sleep(ms, true, { signal: deadline }).catch(() => false),
  };
}

// 운영 키 파일이 200이고 내용이 키와 같은지 본다. 배포가 퍼지는 동안을 위해 몇 번 다시 본다.
async function checkLiveKeyFile(client, { siteUrl, key, network }) {
  let result;
  for (let attempt = 1; attempt <= network.keyAttempts; attempt += 1) {
    try {
      const response = await client.fetch(`${siteUrl}/${key}.txt`);
      const body = await response.text();
      if (response.status === 200 && body.trim() === key) return null;
      result = response.status === 200 ? "내용이 키와 다릅니다" : `응답 ${response.status}`;
    } catch (error) {
      result = errorName(error);
    }
    if (attempt < network.keyAttempts && !(await client.wait(network.keyWaitMs))) break;
  }
  return `운영 키 파일을 확인하지 못했습니다(${result})`;
}

async function postUrls(client, { endpoint, siteUrl, key, network }, urls) {
  const body = JSON.stringify({ host: new URL(siteUrl).host, key, urlList: urls });
  let result;
  for (let attempt = 1; attempt <= network.submitAttempts; attempt += 1) {
    let waitMs = network.submitWaitMs * attempt;
    let retry = true;
    try {
      const response = await client.fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body,
      });
      await response.body?.cancel();
      result = `응답 코드 ${response.status}`;
      if (response.status === 200 || response.status === 202) return { sent: true, result };
      retry = response.status === 429 || response.status >= 500;
      waitMs = retryAfterMs(response) ?? waitMs;
    } catch (error) {
      result = errorName(error);
    }
    log(`보내기 ${attempt}번째: ${result}`);
    if (!retry || attempt === network.submitAttempts || waitMs > network.maxRetryAfterMs) break;
    if (!(await client.wait(waitMs))) break;
  }
  return { sent: false, result };
}

// 보내지 못한 주소를 돌려준다.
async function submit(urls, target) {
  const client = createClient(target.network);
  const keyProblem = await checkLiveKeyFile(client, target);
  if (keyProblem) {
    warn(`보낸 주소 0개: ${keyProblem}.`);
    return urls;
  }
  const unsent = [];
  for (let start = 0; start < urls.length; start += MAX_URLS_PER_REQUEST) {
    const batch = urls.slice(start, start + MAX_URLS_PER_REQUEST);
    const { sent, result } = await postUrls(client, target, batch.map((urlPath) => `${target.siteUrl}${urlPath}`));
    if (sent) log(`보낸 주소 ${batch.length}개, ${result}`);
    else {
      warn(`보낸 주소 0개(${batch.length}개 실패), ${result}`);
      unsent.push(...batch);
    }
  }
  return unsent;
}

function disabledReason(env) {
  if (env.INDEXNOW_DISABLED === "true") return "저장소 변수 INDEXNOW_DISABLED로 껐습니다";
  return readKey(env).problem ?? null;
}

// 돌려주는 값은 기준을 새로 썼는지다.
export async function runDeploy({ outDir, baselineFile, env, endpoint, siteUrl, network }) {
  const blocked = sendingBlockedReason(env);
  const build = readBuild(outDir);
  const { pages: known, problem } = readBaseline(baselineFile);

  if (problem) {
    log(`보낸 주소 0개: ${problem}. 기준만 새로 만듭니다.`);
    if (blocked) return false;
    writeBaseline(baselineFile, nextBaseline({}, build));
    return true;
  }

  const plan = planChanges(known, build);
  const urls = urlsToSubmit(plan);
  logPlan(plan);
  if (blocked) {
    log(`보낸 주소 0개: ${blocked}. 목록만 출력했습니다.`);
    return false;
  }

  // 꺼 두었거나 키가 없는 동안의 변경은 나중에도 보내지 않는다. 기준만 앞으로 간다.
  const disabled = disabledReason(env);
  let unsent = [];
  if (disabled) log(`보낸 주소 0개: ${disabled}.`);
  else if (urls.length === 0) log("보낸 주소 0개: 바뀐 주소가 없습니다.");
  else unsent = await submit(urls, { endpoint, siteUrl, key: readKey(env).key, network });

  if (unsent.length > 0) log(`보내지 못한 주소 ${unsent.length}개는 다음 배포에서 다시 보냅니다.`);
  writeBaseline(baselineFile, nextBaseline(known, build, unsent));
  return true;
}

export async function runSubmitAll({ send, env, endpoint, siteUrl, network }) {
  const response = await fetch(`${siteUrl}/sitemap.xml`, { signal: AbortSignal.timeout(network.requestTimeoutMs) });
  if (!response.ok) throw new Error(`운영 사이트맵 응답 ${response.status}`);
  const urls = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname);
  if (urls.length === 0) throw new Error("운영 사이트맵에 주소가 없습니다.");

  log(`운영 사이트맵의 주소 ${urls.length}개`);
  for (const urlPath of urls) console.log(`  ${urlPath}`);

  const reason = send ? (sendingBlockedReason(env) ?? disabledReason(env)) : "시험 실행입니다";
  if (reason) return log(`보낸 주소 0개: ${reason}.`);
  const unsent = await submit(urls, { endpoint, siteUrl, key: readKey(env).key, network });
  if (unsent.length > 0) process.exitCode = 1;
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: "string", default: "out" },
      baseline: { type: "string", default: DEFAULT_BASELINE },
      "write-baseline": { type: "string" },
      send: { type: "boolean", default: false },
    },
  });
  const live = { env: process.env, endpoint: ENDPOINT, siteUrl: SITE_URL, network: NETWORK };

  switch (positionals[0]) {
    case "key-file":
      return writeKeyFile(values.out, process.env);
    case "deploy": {
      const written = await runDeploy({ ...live, outDir: values.out, baselineFile: values.baseline });
      if (written && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, "baseline=updated\n");
      return;
    }
    case "submit-all":
      return runSubmitAll({ ...live, send: values.send });
    case "plan": {
      const build = readBuild(values.out);
      const { pages: known, problem } = readBaseline(values.baseline);
      if (problem) log(`보낼 주소 0개: ${problem}.`);
      else logPlan(planChanges(known, build));
      if (values["write-baseline"]) writeBaseline(values["write-baseline"], nextBaseline(known ?? {}, build));
      return;
    }
    default:
      throw new Error("쓰는 법: node scripts/indexnow.mjs plan|key-file|deploy|submit-all");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
