#!/usr/bin/env bash
# Local CI: the same granular make targets as .github/workflows/ci.yml, in order, stopping at the
# first failure. Prints a PASS/FAIL/SKIP line per stage with timings. bash 3.2 safe (macOS).
set -u
cd "$(dirname "$0")/.."

# "stage:target target ..."
STAGES="db-up:db-up
lint:lint-api lint-web
typecheck:typecheck-api typecheck-web
types:types-check
test:test-api test-web
content-check:content-check
e2e:e2e"

summary=""
failed=""
total_start=$SECONDS

while IFS= read -r line; do
  stage=${line%%:*}
  targets=${line#*:}
  if [ -n "$failed" ]; then
    summary="${summary}$(printf '  %-14s SKIP' "$stage")
"
    continue
  fi
  printf '\n\033[1m==> %s\033[0m (%s)\n' "$stage" "$targets"
  start=$SECONDS
  status=PASS
  for t in $targets; do
    if ! make --no-print-directory "$t"; then
      status="FAIL at $t"
      failed=$t
      break
    fi
  done
  summary="${summary}$(printf '  %-14s %-24s %4ss' "$stage" "$status" "$((SECONDS - start))")
"
done <<EOS
$STAGES
EOS

printf '\n\033[1m==> make ci summary\033[0m\n%s' "$summary"
if [ -n "$failed" ]; then
  printf 'CI FAILED at %s (%ss total)\n' "$failed" "$((SECONDS - total_start))"
  exit 1
fi
printf 'CI PASSED (%ss total)\n' "$((SECONDS - total_start))"
