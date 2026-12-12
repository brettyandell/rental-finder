#!/usr/bin/env bash
# Installs the rental-finder skill into an agent's personal skills folder.
#   bash ./install.sh [claude|agents|gemini|antigravity|copilot|all|<skills folder>]
#
#   claude       ~/.claude/skills          Claude Code (terminal, or the Code tab of the Claude desktop app)
#   agents       ~/.agents/skills          ChatGPT desktop app, Codex; also read by Gemini CLI and GitHub Copilot CLI
#   gemini       ~/.gemini/skills          Gemini CLI
#   antigravity  ~/.gemini/config/skills   Google Antigravity
#   copilot      ~/.copilot/skills         GitHub Copilot
#   all          every folder above
#
# The default is claude. A path (anything with a slash, such as ./skills or ~/skills) is used as the skills folder itself.
set -euo pipefail
unset CDPATH
# -P gives the real folder, so a link the installer was started through can be removed safely.
here="$(cd "$(dirname "$0")" && pwd -P)"
src="$here/skills/rental-finder"

[ "$#" -le 1 ] || { echo "Give one target or one skills folder, not $# (try --help)" >&2; exit 1; }
target="${1:-claude}"
# A quoted "~/folder" reaches the script unexpanded; treat it as the home folder, as the shell would have.
case "$target" in "~") target="$HOME" ;; "~/"*) target="$HOME/${target#\~/}" ;; esac
case "$target" in
  -h|--help) sed -n '2,12s/^# \{0,1\}//p' "$0"; exit 0 ;;
  -*) echo "Unknown option: $target (try --help)" >&2; exit 1 ;;
  claude) folders=("$HOME/.claude/skills") ;;
  agents) folders=("$HOME/.agents/skills") ;;
  gemini) folders=("$HOME/.gemini/skills") ;;
  antigravity) folders=("$HOME/.gemini/config/skills") ;;
  copilot) folders=("$HOME/.copilot/skills") ;;
  all) folders=("$HOME/.claude/skills" "$HOME/.agents/skills" "$HOME/.gemini/skills" "$HOME/.gemini/config/skills" "$HOME/.copilot/skills") ;;
  */*|*\\*|.|..) folders=("$target") ;;
  *) echo "Unknown target: $target (try --help). For a folder of that name, write ./$target" >&2; exit 1 ;;
esac
[ -f "$src/SKILL.md" ] || { echo "Skill source not found at $src" >&2; exit 1; }

# True when $2 is $1 or one of the folders above it. -ef compares the folders themselves,
# so case, links and junctions in either path do not matter.
within() {
  local p="$1" up
  while :; do
    [ "$p" -ef "$2" ] && return 0
    up="$(dirname -- "$p")"
    [ "$up" = "$p" ] && return 1
    p="$up"
  done
}

for folder in "${folders[@]}"; do
  dst="${folder%/}/rental-finder"
  # Refuse a destination inside the skill before anything is created there.
  near="$folder"
  while [ ! -d "$near" ]; do near="$(dirname -- "$near")"; done
  if within "$(cd "$near" && pwd -P)" "$src"; then
    echo "$folder is inside the skill being installed; choose another folder." >&2
    exit 1
  fi
  mkdir -p -- "$folder"
  # Never remove the copy being installed from, or a folder that holds it (the repo cloned as $dst).
  # A link at the destination is left to rm, which removes the link and not what it points to.
  if [ -e "$dst" ] && [ ! -L "$dst" ] && within "$src" "$dst"; then
    if [ "$dst" -ef "$src" ]; then
      echo "$folder is this repo's own skills folder; nothing to install there." >&2
    else
      echo "$dst contains the copy being installed from (this repo); move the repo somewhere else, or install to another folder." >&2
    fi
    exit 1
  fi
  rm -rf -- "$dst"
  cp -R -- "$src" "$dst"
  echo "Installed to $dst"
done
version="$(sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$here/.claude-plugin/plugin.json" 2>/dev/null | head -n 1)" || version=""
command -v node >/dev/null || echo "Note: Node.js 18+ not found; the date helper and report generator need it (https://nodejs.org). The search steps still work without it, and assets/report-viewer.html shows a report without Node."
echo "Start a new session to use it."
echo "rental-finder${version:+ $version}. Created by Brett Yandell"
