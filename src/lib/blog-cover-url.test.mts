import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { getBlogCoverPngUrl, getVersionedBlogCoverUrl } from "./blog-cover-url.ts";
import { getAllPosts, getPostBySlug } from "./posts.ts";

function createFixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "blog-cover-url-"));
  const covers = path.join(directory, "blog-covers");
  fs.mkdirSync(covers);
  const file = path.join(covers, "sample.svg");
  fs.writeFileSync(file, "<svg>old cover</svg>");
  return { directory, covers, file };
}

test("cover URLs remain stable when only file timestamps change", (t) => {
  const { directory, file } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const first = getVersionedBlogCoverUrl("/blog-covers/sample.svg", directory);
  fs.utimesSync(file, new Date("2020-01-01"), new Date("2020-01-01"));

  assert.match(first, /^\/blog-covers\/sample\.svg\?v=[a-f0-9]{12}$/);
  assert.equal(getVersionedBlogCoverUrl("/blog-covers/sample.svg", directory), first);
});

test("replacing a cover changes its URL even at the same size and timestamp", (t) => {
  const { directory, file } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const first = getVersionedBlogCoverUrl("/blog-covers/sample.svg", directory);
  const before = fs.statSync(file);
  fs.writeFileSync(file, "<svg>new cover</svg>");
  fs.utimesSync(file, before.atime, before.mtime);

  assert.equal(fs.statSync(file).size, before.size);
  assert.notEqual(getVersionedBlogCoverUrl("/blog-covers/sample.svg", directory), first);
});

test("versioning preserves other query parameters and fragments without duplicating versions", (t) => {
  const { directory } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const value = getVersionedBlogCoverUrl("/blog-covers/sample.svg?theme=cream&v=old&v=older#art", directory);
  const url = new URL(value, "https://example.test");
  assert.equal(url.pathname, "/blog-covers/sample.svg");
  assert.equal(url.searchParams.get("theme"), "cream");
  assert.equal(url.hash, "#art");
  assert.equal(url.searchParams.getAll("v").length, 1);
  assert.notEqual(url.searchParams.get("v"), "old");
  assert.equal(getVersionedBlogCoverUrl(value, directory), value);
});

test("external, custom, missing, and invalid image paths keep their original URLs", (t) => {
  const { directory } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  for (const value of [
    "", "/custom/sample.svg", "https://example.test/blog-covers/sample.svg",
    "//example.test/blog-covers/sample.svg", "/blog-covers/missing.svg",
    "/blog-covers/../sample.svg", "/blog-covers/%2e%2e/sample.svg",
    "/blog-covers/nested/sample.svg", "/blog-covers/sample\\other.svg",
  ]) {
    assert.equal(getVersionedBlogCoverUrl(value, directory), value);
  }
  assert.equal(getVersionedBlogCoverUrl("/blog-covers/sample.svg", path.join(directory, "missing")), "/blog-covers/sample.svg");
});

test("versioning never follows a cover file or directory symlink", (t) => {
  const { directory, covers, file } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  const outside = path.join(directory, "outside.svg");
  fs.writeFileSync(outside, "private file");
  fs.unlinkSync(file);
  fs.symlinkSync(outside, file);
  assert.equal(getVersionedBlogCoverUrl("/blog-covers/sample.svg", directory), "/blog-covers/sample.svg");

  fs.rmSync(covers, { recursive: true });
  const outsideDirectory = path.join(directory, "outside");
  fs.mkdirSync(outsideDirectory);
  fs.writeFileSync(path.join(outsideDirectory, "sample.svg"), "private file");
  fs.symlinkSync(outsideDirectory, covers);
  assert.equal(getVersionedBlogCoverUrl("/blog-covers/sample.svg", directory), "/blog-covers/sample.svg");
});

test("list and detail loaders version every post cover consistently", () => {
  const posts = getAllPosts();
  assert.ok(posts.length > 0);

  for (const post of posts) {
    assert.match(post.coverImage, /^\/blog-covers\/[A-Za-z0-9_-]+\.svg\?v=[a-f0-9]{12}$/);
    assert.equal(getPostBySlug(post.slug)?.coverImage, post.coverImage);
  }
});

// 지금은 coverImage가 없는 글이 없어 임시 글로 확인한다. 로더는 불러올 때의 작업 폴더를 읽으므로 따로 실행한다.
test("list and detail loaders version the generated cover of a post without coverImage", (t) => {
  const { directory } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const postsDirectory = path.join(directory, "src/content/posts");
  fs.mkdirSync(postsDirectory, { recursive: true });
  fs.cpSync(path.join(directory, "blog-covers"), path.join(directory, "public/blog-covers"), { recursive: true });
  fs.writeFileSync(
    path.join(postsDirectory, "no-cover.md"),
    "---\ntitle: 표지 없는 글\ndate: '2026-01-01'\nregion: 서울\nsourceType: 정보글\nsourceId: sample\n---\n본문\n",
  );

  const script = `
    const { getAllPosts, getPostBySlug } = await import(${JSON.stringify(new URL("./posts.ts", import.meta.url).href)});
    console.log(JSON.stringify([getAllPosts()[0]?.coverImage, getPostBySlug("no-cover")?.coverImage]));
  `;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: directory, encoding: "utf8" });
  const [listCover, detailCover] = JSON.parse(output);
  assert.match(listCover, /^\/blog-covers\/sample\.svg\?v=[a-f0-9]{12}$/);
  assert.equal(detailCover, listCover);
});

test("the share image is the versioned PNG next to an SVG cover, and empty without one", (t) => {
  const { directory, covers } = createFixture();
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  assert.equal(getBlogCoverPngUrl("/blog-covers/sample.svg?v=old", directory), "");

  fs.writeFileSync(path.join(covers, "sample.png"), "png bytes");
  assert.match(getBlogCoverPngUrl("/blog-covers/sample.svg?v=old", directory), /^\/blog-covers\/sample\.png\?v=[a-f0-9]{12}$/);

  for (const value of ["", "/custom/sample.svg", "https://example.test/blog-covers/sample.svg", "/blog-covers/sample.png"]) {
    assert.equal(getBlogCoverPngUrl(value, directory), "", value);
  }
});
