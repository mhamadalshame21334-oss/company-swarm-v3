<#
.SYNOPSIS
  Install the Company Voxel Single-Office Plugin v3.0.0 on Windows.
#>
param(
  [ValidateSet('antigravity', 'gemini', 'claude', 'cursor', 'windsurf', 'codex', 'all')]
  [string]$Platform = 'antigravity',
  [string]$Project = '',
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PluginName = "company"

Write-Host "==> Installing '$PluginName' v3.0.0 (platform: $Platform)" -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js (>=20) is required."
  exit 1
}
if ($DryRun) {
  Write-Host "[dry-run] Would install '$PluginName' v3.0.0 for '$Platform' (Project: '$Project')"
  exit 0
}

function Copy-CleanRepo([string]$Dest) {
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Dest) | Out-Null
  if (Test-Path $Dest) { Remove-Item -Recurse -Force $Dest }
  New-Item -ItemType Directory -Force -Path $Dest | Out-Null
  Get-ChildItem -Path $ScriptDir -Force | Where-Object { $_.Name -notin @('.git', 'node_modules', 'dist', '.company') } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination $Dest -Recurse -Force
  }
}

function Merge-McpJson([string]$CfgPath, [string]$McpScript) {
  $Patch = @"
const fs = require('fs');
const path = require('path');
const [cfgPath, mcpPath] = process.argv.slice(1);
fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
let cfg = {};
if (fs.existsSync(cfgPath)) { try { cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch { cfg = {}; } }
if (!cfg || typeof cfg !== 'object') cfg = {};
if (!cfg.mcpServers || typeof cfg.mcpServers !== 'object') cfg.mcpServers = {};
cfg.mcpServers['company-office'] = { command: 'node', args: [mcpPath] };
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
"@
  node -e $Patch $CfgPath $McpScript
}

if ($Project) {
  node (Join-Path $ScriptDir "bin\company.mjs") init --project $Project
}

function Install-Antigravity {
  $Target = Join-Path $env:USERPROFILE ".gemini\config\plugins\$PluginName"
  Copy-CleanRepo $Target
  Write-Host "  [OK] Antigravity plugin -> $Target" -ForegroundColor Green
}

function Install-Gemini {
  $Target = Join-Path $env:USERPROFILE ".gemini\extensions\$PluginName"
  Copy-CleanRepo $Target
  $CmdDir = Join-Path $env:USERPROFILE ".gemini\commands"
  New-Item -ItemType Directory -Force -Path $CmdDir | Out-Null
  Copy-Item -Path (Join-Path $ScriptDir ".gemini\commands\company.toml") -Destination (Join-Path $CmdDir "company.toml") -Force
  Merge-McpJson (Join-Path $env:USERPROFILE ".gemini\settings.json") (Join-Path $Target "mcp\company-mcp.mjs")
  Write-Host "  [OK] Gemini CLI extension -> $Target" -ForegroundColor Green
}

function Install-Claude {
  $PluginDir = Join-Path $env:USERPROFILE ".claude\plugins\$PluginName"
  $SkillDir = Join-Path $env:USERPROFILE ".claude\skills\$PluginName"
  Copy-CleanRepo $PluginDir
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $SkillDir) | Out-Null
  if (Test-Path $SkillDir) { Remove-Item -Recurse -Force $SkillDir }
  Copy-Item -Path (Join-Path $ScriptDir "skills\$PluginName") -Destination $SkillDir -Recurse -Force
  Merge-McpJson (Join-Path $env:USERPROFILE ".claude.json") (Join-Path $PluginDir "mcp\company-mcp.mjs")
  Write-Host "  [OK] Claude Code plugin -> $SkillDir" -ForegroundColor Green
}

function Install-Cursor {
  $PluginDir = Join-Path $env:USERPROFILE ".cursor\plugins\$PluginName"
  Copy-CleanRepo $PluginDir
  $RulesDir = Join-Path $env:USERPROFILE ".cursor\rules"
  New-Item -ItemType Directory -Force -Path $RulesDir | Out-Null
  Copy-Item -Path (Join-Path $ScriptDir ".cursor\rules\company.mdc") -Destination (Join-Path $RulesDir "company.mdc") -Force
  Merge-McpJson (Join-Path $env:USERPROFILE ".cursor\mcp.json") (Join-Path $PluginDir "mcp\company-mcp.mjs")
  Write-Host "  [OK] Cursor plugin -> $RulesDir\company.mdc" -ForegroundColor Green
}

function Install-Windsurf {
  $PluginDir = Join-Path $env:USERPROFILE ".codeium\windsurf\plugins\$PluginName"
  Copy-CleanRepo $PluginDir
  $MemDir = Join-Path $env:USERPROFILE ".codeium\windsurf\memories"
  New-Item -ItemType Directory -Force -Path $MemDir | Out-Null
  Copy-Item -Path (Join-Path $ScriptDir ".windsurf\rules\company.md") -Destination (Join-Path $MemDir "company.md") -Force
  Merge-McpJson (Join-Path $env:USERPROFILE ".codeium\windsurf\mcp_config.json") (Join-Path $PluginDir "mcp\company-mcp.mjs")
  Write-Host "  [OK] Windsurf plugin -> $MemDir\company.md" -ForegroundColor Green
}

function Install-Codex {
  $SkillDir = Join-Path $env:USERPROFILE ".codex\skills\$PluginName"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $SkillDir) | Out-Null
  if (Test-Path $SkillDir) { Remove-Item -Recurse -Force $SkillDir }
  Copy-Item -Path (Join-Path $ScriptDir "skills\$PluginName") -Destination $SkillDir -Recurse -Force
  Copy-Item -Path (Join-Path $ScriptDir "AGENTS.md") -Destination (Join-Path $SkillDir "AGENTS.md") -Force
  Write-Host "  [OK] OpenAI Codex plugin -> $SkillDir" -ForegroundColor Green
}

switch ($Platform) {
  'antigravity' { Install-Antigravity }
  'gemini' { Install-Gemini }
  'claude' { Install-Claude }
  'cursor' { Install-Cursor }
  'windsurf' { Install-Windsurf }
  'codex' { Install-Codex }
  'all' {
    Install-Antigravity; Install-Gemini; Install-Claude; Install-Cursor; Install-Windsurf; Install-Codex
  }
}
Write-Host "[install] Done!" -ForegroundColor Green
