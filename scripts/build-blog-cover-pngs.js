/* eslint-disable @typescript-eslint/no-require-imports */
// 빌드 전에 public/blog-covers의 SVG 커버마다 같은 이름의 PNG(1200×630)를 만든다.
// PNG는 SVG에서 다시 만들 수 있어 git에 넣지 않는다(.gitignore). og:image·BlogPosting.image가 이 PNG를 쓴다.
const fs = require("node:fs");
const path = require("node:path");
const { renderBlogCoverPng } = require("./generate-blog-cover");
const { reportCollectionFailure } = require("./seoul-open-api.js");

const COVER_FILE = /^([A-Za-z0-9_-]+)\.(svg|png)$/;

async function buildBlogCoverPngs({ publicDir = path.join(__dirname, "..", "public") } = {}) {
  const directory = path.join(publicDir, "blog-covers");
  const result = { rendered: 0, removed: 0, failed: [] };

  if (!fs.existsSync(directory) || fs.lstatSync(directory).isSymbolicLink()) {
    return result;
  }

  const names = fs.readdirSync(directory).filter((name) => {
    return COVER_FILE.test(name) && fs.lstatSync(path.join(directory, name)).isFile();
  });
  const svgIds = new Set(names.filter((name) => name.endsWith(".svg")).map((name) => name.slice(0, -4)));

  for (const name of names.filter((name) => name.endsWith(".png"))) {
    if (!svgIds.has(name.slice(0, -4))) {
      fs.unlinkSync(path.join(directory, name));
      result.removed += 1;
    }
  }

  for (const id of [...svgIds].sort()) {
    const target = path.join(directory, `${id}.png`);
    try {
      const png = await renderBlogCoverPng(fs.readFileSync(path.join(directory, `${id}.svg`)));
      const temporary = `${target}.${process.pid}.tmp`;
      fs.writeFileSync(temporary, png);
      fs.renameSync(temporary, target);
      result.rendered += 1;
    } catch (error) {
      fs.rmSync(target, { force: true });
      result.failed.push({ id, reason: error.message });
    }
  }

  return result;
}

async function main() {
  const startedAt = Date.now();
  const result = await buildBlogCoverPngs();
  const { getAllPosts } = await import("../src/lib/posts.ts");
  const posts = getAllPosts();
  const missing = posts.filter((post) => !post.coverPngImage);

  console.log(
    `블로그 커버 PNG: 만든 파일 ${result.rendered}개, 지운 파일 ${result.removed}개, 실패 ${result.failed.length}개, ` +
      `PNG 커버가 있는 글 ${posts.length - missing.length}편, 없는 글 ${missing.length}편 (${Date.now() - startedAt}ms)`
  );

  if (result.failed.length > 0 || missing.length > 0) {
    reportCollectionFailure({
      title: "블로그 커버 PNG가 없는 글이 있습니다",
      details: [
        ...result.failed.map(({ id, reason }) => `${id}: PNG 변환 실패 (${reason})`),
        ...missing.map((post) => `${post.slug}: PNG 커버 없음, 기본 OG 이미지를 씁니다`),
      ],
    });
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`블로그 커버 PNG를 만들지 못했습니다: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { buildBlogCoverPngs };
