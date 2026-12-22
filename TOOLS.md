# Tools

Personal reference notes for CLI tools, apps, setup steps, and tool settings I use across machines. For my reference only, not an install guide for agents.

## antigravity-cli

- **macOS:** `brew install --cask antigravity-cli`
- **Windows:** `irm https://antigravity.google/cli/install.ps1 | iex`
- **Notes:** Run `node ~/.agents/agents-mgmt.mjs link` after T3 first starts Antigravity so T3's own Antigravity folder gets `AGENTS.md` too.

## claude-code

- **macOS:** `brew install --cask claude-code@latest`
- **Windows:** `winget install Anthropic.ClaudeCode`
- **Linux:** `curl -fsSL https://claude.ai/install.sh | bash`

## codex

- **macOS:** `brew install --cask codex`
- **Windows:** `winget install OpenAI.Codex`
- **Linux:** `pnpm add -g @openai/codex`
- **Notes:** On a headless machine, sign in with `codex login --device-auth`.
- **Settings:** `~/.codex/config.toml`
  ```toml
  [memories]
  generate_memories = false
  use_memories = false
  ```

## colima

- **macOS:** `brew install colima docker`
- **Notes:** Start with `colima start`.

## cua-driver

- **macOS:** `/bin/bash -c "$(curl -fsSL https://cua.ai/driver/install.sh)"`
- **Windows:** download https://cua.ai/driver/install.ps1 and run it with `-NoAutoStart`
- **Linux:** same `install.sh` as macOS. Ubuntu also needs `libxi6` and `at-spi2-core`.
- **Notes:**
  - Skip Cua's skills (`--no-skills` where supported), and check with `cua-driver skills status`. Its installers link a skill into `~/.agents/skills`, which would put it in this repo. Since the skill is tied to a specific local installation, AGENTS.md covers core usage instead.
  - macOS: run `cua-driver permissions grant`, then approve System & App Protection Override (Accessibility before 27.3) and Screen Recording for `CuaDriver.app` in System Settings.
  - Windows: `-NoAutoStart` skips the installer's elevated logon task. Start the driver with `cua-driver serve` only if a tool reports it is not running.
  - Linux: start it with `cua-driver serve` in a terminal inside the desktop session. Needs a graphical session (skip on headless servers).
- **MCP:** Register `cua-driver mcp` (stdio) in T3's MCP servers so every T3 provider can use it. Use the full path from `cua-driver manifest`, with plain `mcp` (not the `--legacy-mcp` it suggests): plain `mcp` exposes four combined tools (`apps`, `computer`, `browser`, `recording`) instead of ~60 separate ones (Windows path: `%LOCALAPPDATA%\Programs\Cua\cua-driver\bin\cua-driver.exe`). Avoid `cua-driver mcp-config`, which installs another copy of its skill.

## fish

- **macOS:** `brew install fish starship`
- **Notes:** macOS only; Windows uses PowerShell 7.

## gh

- **macOS:** `brew install gh`
- **Windows:** `winget install GitHub.cli`
- **Linux:** `gh` (Ubuntu: add GitHub's apt repository first from https://github.com/cli/cli/blob/trunk/docs/install_linux.md, because Ubuntu's package is old)
- **Notes:** Run `gh auth login`, then `gh auth setup-git` so plain `git push` uses it. On a headless machine, `gh auth login` prints a one-time code for https://github.com/login/device.

## git

- **macOS:** included with Xcode Command Line Tools, set up by the Homebrew installer.
- **Windows:** `winget install Git.Git` (includes Git Credential Manager for GitHub sign-in).
- **Linux:** `git` via distro package manager.

## node

- **macOS:** `brew install node`
- **Windows:** `winget install OpenJS.NodeJS.LTS`
- **Linux:** `nodejs` (Ubuntu/Debian also needs `npm` for `npx`).
- **Notes:** Required for `agents-mgmt.mjs` and `npx skills`.

## opencode

- **macOS:** `brew install opencode`
- **Windows:** `winget install Anomaly.OpenCode`
- **Linux:** `curl -fsSL https://opencode.ai/install | bash`
- **Notes:**
  - Connect the OpenCode Go subscription with `opencode auth login`. T3 showing OpenCode as signed in only means the free Zen models work.
  - Set `OPENCODE_DISABLE_CLAUDE_CODE_SKILLS=1` (Fish config and `.zshrc` on macOS, user environment variable on Windows, `~/.profile` on Linux) so OpenCode does not also load Claude Code's skills from `~/.claude/skills`, which rely on Claude-only tools. OpenCode 2.5.1 honors this on macOS but ignores it on Windows; recheck after updates.
  - The `"random"` web search provider rotates between five free search services and needs API keys configured for each.
- **Settings:** `~/.config/opencode/opencode.jsonc`
  ```jsonc
  "share": "disabled",
  "update": "notify",
  "compaction": { "buffer": "20%" },
  "websearch": { "provider": "random" }
  ```

## pnpm

- **macOS:** `brew install pnpm`
- **Windows:** `winget install pnpm.pnpm`
- **Linux:** `curl -fsSL https://get.pnpm.io/install.sh | sh -`

## powershell

- **macOS:** `brew install powershell`
- **Windows:** `winget install Microsoft.PowerShell`
- **Notes:** On Windows, prefer PowerShell 7 (`pwsh`) over built-in Windows PowerShell 5.1.

## rust

- **macOS:** `brew install rustup`
- **Windows:** `winget install Rustlang.Rustup` (also needs Visual Studio C++ Build Tools: `Microsoft.VisualStudio.2022.BuildTools`)
- **Linux:** `rustup` (Fedora needs `rustup-init` first)
- **Notes:** Run `rustup default stable`.

## t3-code-nightly

- **macOS:** `brew install --cask t3-code@nightly`
- **Windows:** Not in WinGet. Download the newest `T3-Code-*-nightly.*-<arch>.exe` from https://github.com/pingdotgg/t3code/releases and verify its sha256 digest.
- **Linux:** `.deb` (Ubuntu) or `.AppImage` (Fedora) from the same releases page for desktops; `t3-*-linux-<arch>.tar.gz` CLI + `t3 up` for headless servers.
- **Notes:** Set `T3CODE_TELEMETRY_ENABLED=false` and `T3CODE_OTEL_SDK_DISABLED=true` (Fish config and `.zshrc` on macOS, user environment variables on Windows, `~/.profile` on Linux). T3 can install and sign in to the agent CLIs during onboarding.

## uv

- **macOS:** `brew install uv`
- **Windows:** `winget install astral-sh.uv`
- **Linux:** `curl -LsSf https://astral.sh/uv/install.sh | sh`
- **Notes:** Used for Python projects and installing Python toolchains (`uv python install`).

## zed

- **macOS:** `brew install --cask zed`
- **Windows:** `winget install ZedIndustries.Zed`
- **Linux:** `curl -f https://zed.dev/install.sh | sh` (desktops only)
- **Notes:** On Windows, use Cascadia Code / Cascadia Mono and Segoe UI.
