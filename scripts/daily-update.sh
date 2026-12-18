#!/usr/bin/env bash
# Daily course, last-minute and webinar update. Stops at the first failed step
# and leaves nothing committed. Usage: bash scripts/daily-update.sh YYYY-MM-DD
# It commits locally; pushing is a separate step (see docs/course-sync.md).
set -euo pipefail
D="${1:?Pass the date as YYYY-MM-DD}"
export PLAYWRIGHT_MODULE="${PLAYWRIGHT_MODULE:-C:/Users/Max/Documents/ChatGPT/mvxim.pro/node_modules/playwright}"
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=false
MAX_FILES=120   # more changed files than this needs a person to look first

[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "STOP: uncommitted changes in the work tree"; exit 3; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "STOP: HEAD is not origin/main"; exit 4; }

node scripts/collect-official-courses.cjs --date="$D" | tail -1
node --test scripts/course-sync.test.cjs > /dev/null
node scripts/render-official-courses.cjs | tail -1
node scripts/verify-course-release.cjs > /dev/null
node scripts/stage-course-release.cjs --apply > /dev/null
node scripts/home-updates.cjs --date="$D"
node scripts/seo-course-enhance.cjs --date="$D" | tail -1
node scripts/seo-course-enhance.cjs --date="$D" | tail -1 | grep -q "Changed 0 files" || { echo "STOP: enhancer is not stable on the second run"; exit 5; }
node --test scripts/*.test.cjs > /dev/null

git add -u
N=$(git diff --cached --name-only | wc -l)
if [ "$N" -eq 0 ]; then echo "RESULT: no change"; exit 0; fi
if [ "$N" -gt "$MAX_FILES" ]; then echo "STOP: $N changed files, more than $MAX_FILES"; exit 6; fi
git commit -q -m "Daily course, last-minute and webinar update $D

Tested: collector without errors, release check, all script tests, enhancer stable on second run.
Risk: dates and prices follow newhorizons.de as collected today.
Undo: git revert this commit and push.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
echo "RESULT: committed $N files as $(git rev-parse --short HEAD)"
