#!/usr/bin/env bash
# Weekly citation refresh, run by a systemd user timer on Tianyu's own machine
# (Google Scholar answers 403 to GitHub's servers, so this cannot run in Actions).
#
# Runs in a separate clone so it never touches a working copy with unsaved edits:
#   pull → read Google Scholar → if the numbers changed, commit and push.
# The push starts the "Deploy site" workflow, which publishes the new numbers.
set -euo pipefail
cd "$(dirname "$0")/.."

git pull --ff-only --quiet
python3 scripts/update_citations.py

if git diff --quiet -- src/data/citations.json; then
  exit 0
fi
git add src/data/citations.json
git commit --quiet -m "Update citation counts"
git push --quiet
echo "Pushed new citation counts."
