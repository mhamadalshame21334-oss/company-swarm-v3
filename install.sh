#!/usr/bin/env bash
set -euo pipefail

# Company Voxel Single-Office Plugin v3.0.0 Installer
# Usage: ./install.sh [--platform antigravity|claude|gemini|cursor|windsurf|codex|all] [--project <dir>] [--dry-run]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_NAME="company"
PLATFORM="antigravity"
PROJECT_DIR=""
DRY_RUN=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --platform) PLATFORM="$2"; shift 2 ;;
    --platform=*) PLATFORM="${1#--platform=}"; shift ;;
    --project) PROJECT_DIR="$2"; shift 2 ;;
    --project=*) PROJECT_DIR="${1#--project=}"; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    *) echo "Unknown arg: $1" >&2; exit 1 ;;
  esac
done

echo "==> Installing '$PLUGIN_NAME' v3.0.0 (platform: $PLATFORM${PROJECT_DIR:+, project: $PROJECT_DIR})"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js (>=20) is required." >&2
  exit 1
fi

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[dry-run] Would install '$PLUGIN_NAME' v3.0.0 for '$PLATFORM'${PROJECT_DIR:+ into project '$PROJECT_DIR'}"
  exit 0
fi

copy_clean_repo() {
  local dest="$1"
  mkdir -p "$(dirname "$dest")"
  rm -rf "$dest"
  mkdir -p "$dest"
  tar -C "$SCRIPT_DIR" --exclude='.git' --exclude='node_modules' --exclude='dist' --exclude='.company' -cf - . | tar -C "$dest" -xf -
}

merge_mcp_json() {
  local cfg="$1"
  local mcp_script="$2"
  node -e '
const fs = require("fs");
const path = require("path");
const [cfgPath, mcpPath] = process.argv.slice(1);
fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
let cfg = {};
if (fs.existsSync(cfgPath)) { try { cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")); } catch { cfg = {}; } }
if (!cfg || typeof cfg !== "object") cfg = {};
if (!cfg.mcpServers || typeof cfg.mcpServers !== "object") cfg.mcpServers = {};
cfg.mcpServers["company-office"] = { command: "node", args: [mcpPath] };
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n", "utf8");
' "$cfg" "$mcp_script"
}

if [[ -n "$PROJECT_DIR" ]]; then
  node "$SCRIPT_DIR/bin/company.mjs" init --project "$PROJECT_DIR"
fi

install_antigravity() {
  local target="${HOME}/.gemini/config/plugins/${PLUGIN_NAME}"
  copy_clean_repo "$target"
  node -e '
const fs = require("fs");
const path = require("path");
const [cfgPath, name] = process.argv.slice(1);
fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
let cfg = {};
if (fs.existsSync(cfgPath)) { try { cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8")); } catch { cfg = {}; } }
if (!cfg || typeof cfg !== "object") cfg = {};
if (!cfg.plugins || typeof cfg.plugins !== "object") cfg.plugins = {};
cfg.plugins[name] = { ...(cfg.plugins[name] || {}), enabled: true };
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + "\n", "utf8");
' "${HOME}/.gemini/config/config.json" "$PLUGIN_NAME"
  echo "  [✓] Antigravity plugin -> $target"
}

install_gemini() {
  local target="${HOME}/.gemini/extensions/${PLUGIN_NAME}"
  copy_clean_repo "$target"
  mkdir -p "${HOME}/.gemini/commands"
  cp "$SCRIPT_DIR/.gemini/commands/company.toml" "${HOME}/.gemini/commands/company.toml"
  merge_mcp_json "${HOME}/.gemini/settings.json" "${target}/mcp/company-mcp.mjs"
  echo "  [✓] Gemini CLI extension -> $target"
}

install_claude() {
  local plugin_dir="${HOME}/.claude/plugins/${PLUGIN_NAME}"
  local skill_dir="${HOME}/.claude/skills/${PLUGIN_NAME}"
  copy_clean_repo "$plugin_dir"
  mkdir -p "${HOME}/.claude/skills"
  rm -rf "$skill_dir"
  cp -R "$SCRIPT_DIR/skills/${PLUGIN_NAME}" "$skill_dir"
  merge_mcp_json "${HOME}/.claude.json" "${plugin_dir}/mcp/company-mcp.mjs"
  echo "  [✓] Claude Code plugin -> $skill_dir"
}

install_cursor() {
  local plugin_dir="${HOME}/.cursor/plugins/${PLUGIN_NAME}"
  copy_clean_repo "$plugin_dir"
  mkdir -p "${HOME}/.cursor/rules"
  cp "$SCRIPT_DIR/.cursor/rules/company.mdc" "${HOME}/.cursor/rules/company.mdc"
  merge_mcp_json "${HOME}/.cursor/mcp.json" "${plugin_dir}/mcp/company-mcp.mjs"
  echo "  [✓] Cursor plugin -> ~/.cursor/rules/company.mdc"
}

install_windsurf() {
  local plugin_dir="${HOME}/.codeium/windsurf/plugins/${PLUGIN_NAME}"
  copy_clean_repo "$plugin_dir"
  mkdir -p "${HOME}/.codeium/windsurf/memories"
  cp "$SCRIPT_DIR/.windsurf/rules/company.md" "${HOME}/.codeium/windsurf/memories/company.md"
  merge_mcp_json "${HOME}/.codeium/windsurf/mcp_config.json" "${plugin_dir}/mcp/company-mcp.mjs"
  echo "  [✓] Windsurf plugin -> ~/.codeium/windsurf/memories/company.md"
}

install_codex() {
  local skill_dir="${HOME}/.codex/skills/${PLUGIN_NAME}"
  mkdir -p "${HOME}/.codex/skills"
  rm -rf "$skill_dir"
  cp -R "$SCRIPT_DIR/skills/${PLUGIN_NAME}" "$skill_dir"
  cp "$SCRIPT_DIR/AGENTS.md" "${skill_dir}/AGENTS.md"
  echo "  [✓] OpenAI Codex plugin -> $skill_dir"
}

case "$PLATFORM" in
  antigravity) install_antigravity ;;
  gemini) install_gemini ;;
  claude) install_claude ;;
  cursor) install_cursor ;;
  windsurf) install_windsurf ;;
  codex) install_codex ;;
  all)
    install_antigravity
    install_gemini
    install_claude
    install_cursor
    install_windsurf
    install_codex
    ;;
  *) echo "Unknown platform '$PLATFORM'" >&2; exit 1 ;;
esac

echo "[install] Done! Launch with: node bin/company.mjs open --project <dir>"
