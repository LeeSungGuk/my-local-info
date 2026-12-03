/* eslint-disable @typescript-eslint/no-require-imports */
// 기본 OG 이미지(public/og-default.png, 1200×630)와 사이트 로고(public/logo.png, 512×512)를 다시 만든다.
// 개발 환경에서 한 번 돌리고 결과 PNG를 커밋한다.
// 사용: node scripts/generate-site-images.js  (Chrome 경로가 다르면 CHROME_PATH로 지정)
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const fontPath = path.join(root, "public/fonts/pretendard/Pretendard-SemiBold.subset.woff2");
const chromePath = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const ogImageHtml = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: "Pretendard"; src: url("file://${fontPath}") format("woff2"); font-weight: 600; }
  html, body { margin: 0; width: 1200px; height: 630px; }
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

// 헤더 로고(src/components/Header.tsx)의 탑 아이콘을 정사각형으로 키운다.
const logoHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; width: 512px; height: 512px; background: #ffffff; }
  body { display: flex; align-items: center; justify-content: center; }
  .mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 448px;
    height: 448px;
    border-radius: 112px;
    background: #020617;
    color: #ffffff;
  }
</style>
</head>
<body>
  <div class="mark">
    <svg width="288" height="288" viewBox="0 0 24 24" fill="none">
      <path d="M12 3v4m-2-1h4m-2 2-2 9h4l-2-9Zm-5 12h10M5 22h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      <path d="m18 5 .5 1.5L20 7l-1.5.5L18 9l-.5-1.5L16 7l1.5-.5Z" fill="currentColor" />
    </svg>
  </div>
</body>
</html>`;

const images = [
  { output: "public/og-default.png", width: 1200, height: 630, html: ogImageHtml },
  { output: "public/logo.png", width: 512, height: 512, html: logoHtml },
];

for (const { output, width, height, html } of images) {
  const outputPath = path.join(root, output);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "site-image-"));
  const htmlPath = path.join(workDir, "image.html");
  fs.writeFileSync(htmlPath, html);

  try {
    execFileSync(chromePath, [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--allow-file-access-from-files",
      `--window-size=${width},${height}`,
      `--screenshot=${outputPath}`,
      `file://${htmlPath}`,
    ], { stdio: "inherit" });
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }

  const png = fs.readFileSync(outputPath);
  const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
  if (size[0] !== width || size[1] !== height) {
    throw new Error(`${output} 크기가 ${size.join("×")}입니다. ${width}×${height}이어야 합니다.`);
  }
  console.log(`${output} ${size.join("×")} ${png.length} bytes`);
}
