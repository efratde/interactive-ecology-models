#!/usr/bin/env bash
# Publishes the interactive ecology models to GitHub + GitHub Pages.
# Run from this folder:   bash publish.sh
# (Creates a PUBLIC repo under github.com/efratde — these are your own teaching sims.)
set -e
cd "$(dirname "$0")"

echo "→ git init + commit"
git init -q
git add -A
git commit -qm "Interactive ecology models — Lotka-Volterra, Tilman, predator-prey, dynamical systems" || true

echo "→ create public repo + push"
gh repo create efratde/interactive-ecology-models --public --source=. --remote=origin --push

echo "→ build + deploy to GitHub Pages (gh-pages branch)"
npm install --no-audit --no-fund
npm run build
git -C dist init -q
git -C dist add -A
git -C dist commit -qm "deploy"
git -C dist branch -M gh-pages
git -C dist remote add origin https://github.com/efratde/interactive-ecology-models.git
git -C dist push -f origin gh-pages

echo "→ enable Pages"
gh api -X POST repos/efratde/interactive-ecology-models/pages \
  -f 'source[branch]=gh-pages' -f 'source[path]=/' 2>/dev/null \
  || echo "  (if this errored: GitHub → repo Settings → Pages → Branch: gh-pages)"

echo ""
echo "✅ Done. Live in ~1 min at: https://efratde.github.io/interactive-ecology-models/"
