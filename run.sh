#!/usr/bin/env bash
# Little Learner: one command to set everything up and start the app.
#
#   ./run.sh          first run: checks Node, installs packages, creates .env, then starts
#                     later runs: just starts (re-installing only when packages changed)
#   ./run.sh --dev    development mode (auto-reloads when code changes)
#   NO_OPEN=1 ./run.sh  start without opening the browser
#
set -euo pipefail
cd "$(dirname "$0")"

bold() { printf "\033[1m%s\033[0m\n" "$*"; }
ok()   { printf "  \033[32m✔\033[0m %s\n" "$*"; }
warn() { printf "  \033[33m⚠\033[0m %s\n" "$*"; }
die()  { printf "  \033[31m✘\033[0m %s\n" "$*"; exit 1; }

DEV=false
[[ "${1:-}" == "--dev" ]] && DEV=true

bold "🧩 Little Learner"

# ---------- 1. macOS speech ----------
if [[ "$(uname)" == "Darwin" ]] && command -v say >/dev/null; then
  ok "macOS speech (say) found"
else
  warn "Not macOS: Mac voices aren't available, so the browser's built-in voice will be used instead."
fi

# ---------- 2. Node.js (20.19 or newer) ----------
node_ok() {
  command -v node >/dev/null &&
    node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20||(a===20&&b>=19)?0:1)'
}
if ! node_ok && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh"
  node_ok || { warn "Installing Node 22 with nvm…"; nvm install 22 >/dev/null; nvm use 22 >/dev/null; }
fi
if ! node_ok; then
  if command -v brew >/dev/null; then
    warn "Node.js 20.19+ is needed. Installing it with Homebrew…"
    brew install node
  else
    die "Node.js 20.19 or newer is needed. Install it from https://nodejs.org (LTS), then run ./run.sh again."
  fi
fi
node_ok || die "Node.js is still too old ($(node -v)). Please install the LTS version from https://nodejs.org"
ok "Node.js $(node -v)"

# ---------- 3. packages ----------
if [[ ! -d node_modules || package.json -nt node_modules/.package-lock.json || package-lock.json -nt node_modules/.package-lock.json ]]; then
  bold "📦 Installing packages (first run takes a minute)…"
  if ! npm install --no-fund --no-audit; then
    die "npm install failed. If the error mentions a compiler or 'gyp', run: xcode-select --install   then try again."
  fi
fi
ok "Packages installed"

# ---------- 4. .env ----------
FIRST_ENV=false
if [[ ! -f .env ]]; then
  cp .env.example .env
  FIRST_ENV=true
  ok "Created .env from .env.example"
fi

env_get() { grep -E "^$1=" .env | tail -1 | cut -d= -f2- | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/^"//' -e 's/"$//'; }

if [[ -z "$(env_get ANTHROPIC_API_KEY)" && -z "${ANTHROPIC_API_KEY:-}" ]]; then
  if $FIRST_ENV && [[ -t 0 ]]; then
    echo
    echo "  AI stories need an Anthropic API key (https://console.anthropic.com)."
    read -r -s -p "  Paste your key, or press Enter to skip: " KEY; echo
    if [[ -n "$KEY" ]]; then
      tmp="$(mktemp)"
      awk -v k="$KEY" '/^ANTHROPIC_API_KEY=/{print "ANTHROPIC_API_KEY=" k; next} {print}' .env >"$tmp" && mv "$tmp" .env
      chmod 600 .env
      ok "API key saved to .env"
    else
      warn "No API key, so AI stories are off. You can add ANTHROPIC_API_KEY to .env later."
    fi
  else
    warn "No ANTHROPIC_API_KEY in .env, so AI stories are off (starter and pasted stories still work)."
  fi
else
  ok "Anthropic API key found"
fi

SELECTED="$(grep -iE '^MODEL_[A-Z0-9_]+=[[:space:]]*(true|yes|1|on)[[:space:]]*$' .env | cut -d= -f1 || true)"
COUNT="$(printf "%s" "$SELECTED" | grep -c . || true)"
if [[ "$COUNT" == "0" ]]; then
  warn "No MODEL_...=True in .env, so the default (claude-opus-5-5) will be used."
elif [[ "$COUNT" != "1" ]]; then
  warn "More than one MODEL_...=True in .env; the first one is used: $(echo "$SELECTED" | head -1)"
else
  ok "AI model: $(echo "$SELECTED" | sed -e 's/^MODEL_//' | tr '[:upper:]_' '[:lower:]-')"
fi

PORT="$(env_get PORT)"; PORT="${PORT:-5173}"

# ---------- 5. already running? ----------
if command -v lsof >/dev/null && lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  warn "Something is already running on port $PORT (maybe Little Learner in another terminal)."
  warn "Stop it first, or set PORT=another number in .env."
  [[ "$(uname)" == "Darwin" ]] && open "http://localhost:$PORT"
  exit 1
fi

# ---------- 6. build + start ----------
if $DEV; then
  bold "🛠  Starting in development mode…"
  CMD=(npx tsx watch --ignore 'web/**' --ignore 'data/**' server/index.ts)
  export NODE_ENV=development
else
  bold "🔨 Building the app…"
  npx vite build --logLevel warn
  ok "Built"
  CMD=(npx tsx server/index.ts)
  export NODE_ENV=production
fi

# Open the browser on this Mac once the server answers.
if [[ "$(uname)" == "Darwin" && -z "${NO_OPEN:-}" ]]; then
  (
    for _ in $(seq 1 60); do
      if curl -s -o /dev/null "http://localhost:$PORT/api/info"; then open "http://localhost:$PORT"; break; fi
      sleep 0.5
    done
  ) &
fi

exec "${CMD[@]}"
