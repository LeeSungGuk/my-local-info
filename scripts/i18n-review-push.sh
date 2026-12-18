#!/usr/bin/env bash
# 일괄 번역 파일을 검토 브랜치에 커밋해 올린다. 번역 중 중간 저장과 번역 뒤 저장(빌드 전)이 함께 쓴다.
#
#   bash scripts/i18n-review-push.sh "커밋 메시지"
#
# 환경 변수:
#   REVIEW_BRANCH  올릴 검토 브랜치. main에는 올리지 않는다.
#   RESTART        true면 검토 브랜치를 덮어쓴다(닫은 검토 PR의 브랜치를 main 기준으로 새로 시작할 때).
#   PUSH_MARKER    올리면 이 파일을 만든다(이번 실행에서 올린 것이 있는지 다음 단계가 본다).
#
# 언어별 번역 파일(data/i18n/{en,ja,zh-hans,zh-hant}.json)만 커밋한다. 다른 파일이 스테이징돼 있거나 번역 파일이 JSON으로 읽히지 않으면 커밋하지 않고 멈춘다.
set -euo pipefail

message="${1:?커밋 메시지가 없습니다.}"
if [ -z "${REVIEW_BRANCH:-}" ] || [ "$REVIEW_BRANCH" = "main" ]; then
  echo "::error::검토 브랜치가 없거나 main입니다. 번역은 main에 올리지 않습니다."
  exit 1
fi

for file in data/i18n/en.json data/i18n/ja.json data/i18n/zh-hans.json data/i18n/zh-hant.json; do
  if [ -e "$file" ]; then git add -- "$file"; fi
done
unexpected="$(git -c core.quotepath=false diff --cached --name-only | grep -vE '^data/i18n/(en|ja|zh-hans|zh-hant)\.json$' || true)"
if [ -n "$unexpected" ]; then
  echo "::error::번역 파일 밖의 변경이 스테이징돼 있어 커밋하지 않습니다."
  echo "$unexpected"
  exit 1
fi
# 번역 도구는 임시 파일에 쓴 뒤 바꿔 끼우므로(src/lib/i18n-store.ts) 쓰다 만 파일은 생기지 않는다.
# 그래도 스테이징한 번역 파일이 JSON으로 읽히지 않으면 이번 회차는 커밋하지 않는다(다음 회차나 빌드 전 저장에서 다시 본다).
while IFS= read -r file; do
  if ! git show ":$file" | node -e 'JSON.parse(require("node:fs").readFileSync(0, "utf8"))' 2> /dev/null; then
    echo "::error::${file}이 JSON으로 읽히지 않아 이번에는 커밋하지 않습니다."
    exit 1
  fi
done < <(git diff --cached --name-only --diff-filter=d)
if ! git diff --cached --quiet; then
  git commit -q -m "$message"
fi

if [ -z "$(git log --oneline origin/main..HEAD)" ]; then
  echo "검토할 새 번역이 없습니다."
  exit 0
fi
# 검토 브랜치가 이미 지금 커밋이면 올리지 않는다. 처음 올린 뒤에는 push가 origin/$REVIEW_BRANCH도 옮긴다.
if [ "$(git rev-parse HEAD)" = "$(git rev-parse -q --verify "origin/$REVIEW_BRANCH" || true)" ]; then
  echo "검토 브랜치에 이미 올라가 있습니다."
  exit 0
fi
# 모든 push는 검토 브랜치로만 간다. restart면 닫은 PR의 브랜치를 main 기준으로 덮어쓴다.
if [ "${RESTART:-}" = "true" ]; then
  git push --force origin "HEAD:refs/heads/$REVIEW_BRANCH"
else
  git push origin "HEAD:refs/heads/$REVIEW_BRANCH"
fi
if [ -n "${PUSH_MARKER:-}" ]; then touch "$PUSH_MARKER"; fi
echo "검토 브랜치 ${REVIEW_BRANCH}에 올렸습니다: $(git rev-parse --short HEAD)"
