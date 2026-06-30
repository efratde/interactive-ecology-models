#!/usr/bin/env bash
# Pushes local changes to GitHub and redeploys the live site.
# Run from this folder:   bash update.sh
set -e
cd "$(dirname "$0")"

echo "→ commit + push source"
git add -A
git commit -qm "Update: relabel coexistence-theory sim, add live-demo link" || echo "  (nothing to commit)"
git push origin main

echo "→ rebuild + redeploy to GitHub Pages"
npm run build
rm -rf .deploy && cp -r dist .deploy
git -C .deploy init -q
git -C .deploy add -A
git -C .deploy commit -qm "deploy"
git -C .deploy branch -M gh-pages
git -C .deploy remote add origin https://github.com/efratde/interactive-ecology-models.git
git -C .deploy push -f origin gh-pages
rm -rf .deploy

echo "✅ Updated. Live (refresh in ~1 min): https://efratde.github.io/interactive-ecology-models/"
