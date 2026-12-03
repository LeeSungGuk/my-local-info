/* eslint-disable @typescript-eslint/no-require-imports */
// 기본 OG 이미지(public/og-default.png, 1200×630)를 다시 만든다. 개발 환경에서 한 번 돌리고 결과 PNG를 커밋한다.
// 사용: node scripts/generate-og-image.js  (Chrome 경로가 다르면 CHROME_PATH로 지정)
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const WIDTH = 1200;
const HEIGHT = 630;
const root = path.resolve(__dirname, "..");
const fontPath = path.join(root, "public/fonts/pretendard/Pretendard-SemiBold.subset.woff2");
const outputPath = path.join(root, "public/og-default.png");
const chromePath = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: "Pretendard"; src: url("file://${fontPath}") format("woff2"); font-weight: 600; }
  html, body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; }
  body {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 112px;
    background: #faf8f4;
    border: 20px solid #eeeae3;
    font-family: "Pretendard", sans-serif;
    font-weight: 600;
    color: #24221f;
    letter-spacing: -0.03em;
  }
  h1 { margin: 0; font-size: 136px; line-height: 1.1; font-weight: 600; }
  .bar { width: 112px; height: 10px; margin: 44px 0 40px; border-radius: 5px; background: #0ea5e9; }
  p { margin: 0; font-size: 52px; line-height: 1.3; color: #5b554e; }
</style>
</head>
<body>
  <h1>서울시티</h1>
  <div class="bar"></div>
  <p>서울 상황별 나들이 가이드</p>
</body>
</html>`;

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "og-image-"));
const htmlPath = path.join(workDir, "og.html");
fs.writeFileSync(htmlPath, html);

try {
  execFileSync(chromePath, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--allow-file-access-from-files",
    `--window-size=${WIDTH},${HEIGHT}`,
    `--screenshot=${outputPath}`,
    `file://${htmlPath}`,
  ], { stdio: "inherit" });
} finally {
  fs.rmSync(workDir, { recursive: true, force: true });
}

const png = fs.readFileSync(outputPath);
const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
if (size[0] !== WIDTH || size[1] !== HEIGHT) {
  throw new Error(`OG 이미지 크기가 ${size.join("×")}입니다. ${WIDTH}×${HEIGHT}이어야 합니다.`);
}
console.log(`${path.relative(root, outputPath)} ${size.join("×")} ${png.length} bytes`);
