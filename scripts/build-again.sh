#!/usr/bin/env bash
# 첫 빌드가 실패했을 때 저장소 루트에서 한 번 더 빌드한다. deploy.yml(update-data·deploy)과 translate.yml이 함께 쓴다.
#
#   bash scripts/build-again.sh
#
# 빌드는 Google Fonts에서 글꼴 주소를 받아 온다. Google이 가끔 주는 동적 글꼴 주소(/l/font?kit=…&skey=…)를
# Next.js 16.1의 Turbopack이 읽지 못해 빌드가 깨진다(2026-12-18 실행). 뿌리 수정은 Next.js 16.5.0(vercel/next.js#100158).
# 60초 기다리고, 첫 빌드가 남긴 산출물(out/, .next/)을 지운 뒤 다시 빌드한다. 두 번째 빌드의 종료 코드로 끝난다.
set -euo pipefail

echo "::warning::첫 빌드가 실패해 60초 뒤 한 번 더 빌드합니다."
sleep 60
rm -rf out .next
npm run build
