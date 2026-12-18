#!/usr/bin/env bash
# 긴 명령을 돌리는 동안 일정 간격으로 중간 저장 명령을 부른다. 일괄 번역이 산 번역을 중간에 검토 브랜치로 올리는 데 쓴다.
#
#   bash scripts/run-with-checkpoints.sh 간격(초) 중간저장명령 [인자...] -- 명령 [인자...]
#
# 중간 저장이 실패해도 명령은 계속 돈다(다음 중간 저장이나 다음 단계에서 다시 올린다).
# 명령이 끝나면 돌던 중간 저장이 끝나기를 기다린 뒤, 명령의 종료 코드로 끝난다.
set -uo pipefail

interval="${1:?간격(초)이 없습니다.}"
shift
checkpoint=()
while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do
  checkpoint+=("$1")
  shift
done
if [ "$#" -eq 0 ] || [ "${#checkpoint[@]}" -eq 0 ]; then
  echo "사용법: run-with-checkpoints.sh 간격(초) 중간저장명령 [인자...] -- 명령 [인자...]" >&2
  exit 2
fi
shift

"$@" &
main=$!

(
  elapsed=0
  while kill -0 "$main" 2>/dev/null; do
    sleep 1
    elapsed=$((elapsed + 1))
    if [ "$elapsed" -ge "$interval" ] && kill -0 "$main" 2>/dev/null; then
      "${checkpoint[@]}" || echo "::warning::중간 저장에 실패했습니다. 다음 중간 저장이나 다음 단계에서 다시 올립니다."
      elapsed=0
    fi
  done
) &
saver=$!

status=0
wait "$main" || status=$?
wait "$saver" || true
exit "$status"
