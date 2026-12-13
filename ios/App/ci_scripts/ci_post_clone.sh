#!/bin/bash
# Xcode Cloud runs this right after it clones the repo.
# Put it at ios/App/ci_scripts/ci_post_clone.sh (next to App.xcworkspace).
set -euo pipefail

export HOMEBREW_NO_AUTO_UPDATE=1
export HOMEBREW_NO_INSTALL_CLEANUP=1

cd "$CI_PRIMARY_REPOSITORY_PATH"

# 1. Node + pnpm (the Podfile points into node_modules/.pnpm)
brew install node@22
export PATH="$(brew --prefix node@22)/bin:$PATH"
npm install -g pnpm@9.15.4
pnpm install --frozen-lockfile

# 2. Firebase config (git-ignored). Comes from a secret env var in the workflow.
if [ -z "${GOOGLE_SERVICE_INFO_PLIST_BASE64:-}" ]; then
  echo "error: set GOOGLE_SERVICE_INFO_PLIST_BASE64 in the Xcode Cloud workflow" >&2
  exit 1
fi
echo "$GOOGLE_SERVICE_INFO_PLIST_BASE64" | base64 --decode > ios/App/App/GoogleService-Info.plist

# 3. Web dir placeholder. The app loads https://frogress.com, but cap sync
#    still needs webDir ("out") to exist.
mkdir -p out
[ -f out/index.html ] || echo '<!doctype html><html><body></body></html>' > out/index.html

# 4. CocoaPods, then cap sync (writes capacitor.config.json, config.xml,
#    App/public and runs pod install -> creates ios/App/Pods)
command -v pod >/dev/null 2>&1 || brew install cocoapods
npx cap sync ios

echo "ci_post_clone done"
