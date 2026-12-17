// 빌드 뒤 배포 폴더(out/)를 정리하고 파일 수를 센다. npm run build에서 next build 바로 뒤에 돈다.
// 1. 원본 항목 데이터(data/*/items)를 지운다. 화면과 검색은 index.json만 읽는다.
// 2. 외국어판이 없을 때 만든 빌드용 자리표시자 페이지를 지운다.
// 3. 페이지마다 .txt 파일을 설정 단계(src/lib/deploy-files.ts)에 맞춰 지운다.
// 4. 남은 파일이 최대 개수(Cloudflare Pages Free 한도의 90%)를 넘으면 실패한다.
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUILD_PLACEHOLDER_SEGMENT, DEPLOY_FILES, rscFilesLevel } from "../src/lib/deploy-files.ts";

const RAW_ITEM_DIRS = ["data/events/items", "data/benefits/items", "data/food/items"];
const SEGMENT_FILE = /^__next\..+\.txt$/;

export function countFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).reduce(
    (count, entry) => count + (entry.isDirectory() ? countFiles(path.join(dir, entry.name)) : 1),
    0,
  );
}

function listPageDirs(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const own = entries.some((entry) => entry.isFile() && entry.name === "index.html") ? [dir] : [];
  return [
    ...own,
    ...entries.filter((entry) => entry.isDirectory()).flatMap((entry) => listPageDirs(path.join(dir, entry.name))),
  ];
}

function toRoutePath(outDir, pageDir) {
  const relative = path.relative(outDir, pageDir).split(path.sep).join("/");
  return relative === "" ? "/" : `/${relative}/`;
}

export function pruneBuildOutput(outDir, settings = DEPLOY_FILES.rscFiles) {
  const removed = { rawItemDirs: 0, placeholder: false, segmentFiles: 0, indexTxt: 0 };

  for (const itemDir of RAW_ITEM_DIRS) {
    const target = path.join(outDir, itemDir);
    if (existsSync(target)) {
      rmSync(target, { recursive: true, force: true });
      removed.rawItemDirs += 1;
    }
  }

  const placeholder = path.join(outDir, BUILD_PLACEHOLDER_SEGMENT);
  if (existsSync(placeholder)) {
    rmSync(placeholder, { recursive: true, force: true });
    removed.placeholder = true;
  }

  for (const pageDir of listPageDirs(outDir)) {
    const level = rscFilesLevel(toRoutePath(outDir, pageDir), settings);
    if (level === undefined || level === "full") continue;
    for (const entry of readdirSync(pageDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (SEGMENT_FILE.test(entry.name)) {
        rmSync(path.join(pageDir, entry.name));
        removed.segmentFiles += 1;
      } else if (level === "html" && entry.name === "index.txt") {
        rmSync(path.join(pageDir, entry.name));
        removed.indexTxt += 1;
      }
    }
  }

  return { removed, totalFiles: countFiles(outDir) };
}

// 넘으면 실패 문구, 아니면 null
export function deployFileLimitError(totalFiles, maxFiles) {
  return totalFiles > maxFiles
    ? `[build-output] 배포 파일이 ${maxFiles}개를 넘습니다(${totalFiles}개). src/lib/deploy-files.ts의 .txt 설정을 줄이세요.`
    : null;
}

function main() {
  const outDir = path.resolve(process.argv[2] ?? "out");
  const { removed, totalFiles } = pruneBuildOutput(outDir);
  const { rscFiles, maxFiles } = DEPLOY_FILES;

  console.log(
    `[build-output] .txt 설정 한국어 ${rscFiles.korean}, 한국어 혜택 상세 ${rscFiles.koreanBenefitDetail}, 외국어 ${rscFiles.foreign}`,
  );
  console.log(
    `[build-output] 지움: 원본 데이터 폴더 ${removed.rawItemDirs}개, 조각 .txt ${removed.segmentFiles}개, index.txt ${removed.indexTxt}개${removed.placeholder ? ", 자리표시자 페이지" : ""}`,
  );
  console.log(`[build-output] 배포 파일 ${totalFiles}개 / 최대 ${maxFiles}개`);

  const limitError = deployFileLimitError(totalFiles, maxFiles);
  if (limitError) {
    console.error(limitError);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
