import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const projectRoot = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "export",
  turbopack: {
    root: projectRoot,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "culture.seoul.go.kr",
      },
    ],
  },
  trailingSlash: true,
  experimental: {
    // 한국어((ko))와 외국어([lang]) 루트 레이아웃이 둘이라 404 페이지를 따로 그린다(src/app/global-not-found.tsx).
    globalNotFound: true,
  },
};

export default nextConfig;
