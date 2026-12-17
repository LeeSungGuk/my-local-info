import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Imported design references are separate from the application source.
    "design-templates/**",
  ]),
  // 링크는 배포 파일 설정(src/lib/deploy-files.ts)을 따르는 SiteLink를 쓴다.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/SiteLink.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "next/link", message: "@/components/SiteLink를 쓰세요. 지운 .txt를 미리 받지 않게 합니다." }] },
      ],
    },
  },
]);

export default eslintConfig;
