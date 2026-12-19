# Tools

CLI tools and apps my machines may need that don't come with the OS. An agent setting up a machine (see `SETUP.md`) installs every tool tagged `base`, plus the tools whose tags match what the machine is for.

Each tool's lines, all optional:

- **Tags:** the use cases that need it. `base` means every machine.
- **macOS / Windows / Linux:** how to install it there. A bare name is a Homebrew formula, WinGet ID, or dnf/apt package. A line marked "script" is a vendor installer, used only when no package manager has the tool. No line for an OS means it hasn't been worked out there yet, so ask instead of guessing.
- **After:** steps needed before the tool is fully ready.
- **MCP:** how to connect it as an MCP server.
- **Settings:** my preferences in the tool's own config file. Merge them in by hand: change only these keys, keep everything else, and adhere to the config's current format if the tool has changed it.
- **Why:** my reasoning, so a later change doesn't undo it by accident.

Versions aren't recorded, because everything here updates itself or through its package manager. Add a pinned version with a reason only when one is required.

Tags in use: `base`, `agents`, `containers`, `desktop-automation`, `dev`, `rust`, `shell`.

## antigravity-cli

- **Tags:** agents
- **macOS:** `brew install --cask antigravity-cli`
- **Windows:** script: `irm https://antigravity.google/cli/install.ps1 | iex`
- **After:** Update with `agy update`. Run `node ~/.agents/agents-mgmt.mjs link` after T3 first starts Antigravity, so T3's own Antigravity folder gets the instructions too.

## claude-code

- **Tags:** agents
- **macOS:** `brew install --cask claude-code@latest`
- **Windows:** `Anthropic.ClaudeCode`
- **Linux:** script: `curl -fsSL https://claude.ai/install.sh | bash`

## codex

- **Tags:** agents
- **macOS:** `brew install --cask codex`
- **Windows:** `OpenAI.Codex`
- **Linux:** script: `pnpm add -g @openai/codex`
- **After:** On a headless machine, sign in with `codex login --device-auth`.
- **Settings:** `~/.codex/config.toml`
  ```toml
  [memories]
  generate_memories = false
  use_memories = false
  ```

## colima

- **Tags:** containers
- **macOS:** `brew install colima docker`
- **After:** Start with `colima start`.
- **Why:** Not set up on Windows or Linux yet.

## cua-driver

- **Tags:** desktop-automation
- **macOS:** script: `/bin/bash -c "$(curl -fsSL https://cua.ai/driver/install.sh)"`, or Cua Spaces (macOS 26 and later), which bundles the driver: `curl -fsSL https://cua.ai/install.sh | sh`
- **Windows:** script: download https://cua.ai/driver/install.ps1 and run it with `-NoAutoStart`
- **Linux:** script: the same `install.sh` as macOS. Ubuntu also needs `libxi6` and `at-spi2-core`.
- **After:**
  - Skip Cua's skills (`--no-skills` where the installer accepts it), and check with `cua-driver skills status`. Its installers link a skill into `~/.agents/skills`, which would put it in this repo; the Computer use section of `AGENTS.md` covers usage instead. A cua-driver skill already in `~/.claude/skills` can stay.
  - macOS: run `cua-driver permissions grant`, and have the user approve Accessibility and Screen Recording for `CuaDriver.app` (or Cua Spaces) in System Settings.
  - Windows: `-NoAutoStart` skips the installer's elevated logon task. Start the driver with `cua-driver serve` only if a tool reports it isn't running.
  - Linux: start it with `cua-driver serve` in a terminal inside the desktop session.
- **MCP:** Register `cua-driver mcp` (stdio) in T3's MCP servers so every T3 provider can use it. Use the full path from `cua-driver manifest` (Windows: `%LOCALAPPDATA%\Programs\Cua\cua-driver\bin\cua-driver.exe`). Don't use `cua-driver mcp-config`, which also installs another copy of its skill.
- **Why:** Lets agents see and control desktop apps such as games, launchers and settings UIs. It needs a graphical session, so skip it on headless servers. On macOS, Cua Spaces makes the permission grants easier; keep the standalone driver on Windows until Spaces for Windows is stable.

## fish

- **Tags:** shell
- **macOS:** `brew install fish starship`
- **Why:** macOS only. Windows uses PowerShell 7.

## gh

- **Tags:** base
- **macOS:** `gh`
- **Windows:** `GitHub.cli`
- **Linux:** `gh` (Ubuntu: add GitHub's apt repository first, from https://github.com/cli/cli/blob/trunk/docs/install_linux.md, because Ubuntu's own package is old)
- **After:** Run `gh auth login`, then `gh auth setup-git` so plain `git push` uses it. On a headless machine `gh auth login` prints a one-time code to enter at https://github.com/login/device.
- **Why:** Pushes to `~/.agents` and PR work.

## git

- **Tags:** base
- **macOS:** comes with the Xcode Command Line Tools, which the Homebrew installer sets up
- **Windows:** `Git.Git`
- **Linux:** `git`
- **After:** Git for Windows includes Git Credential Manager, which handles GitHub sign-in for pushes.

## node

- **Tags:** base
- **macOS:** `node`
- **Windows:** `OpenJS.NodeJS.LTS`
- **Linux:** `nodejs` (Ubuntu also needs `npm` for `npx`)
- **Why:** Runs agents-mgmt.mjs and `npx skills`.

## opencode

- **Tags:** agents
- **macOS:** `opencode`
- **Windows:** `Anomaly.OpenCode`
- **Linux:** script: `curl -fsSL https://opencode.ai/install | bash`
- **After:**
  - Connect the OpenCode Go subscription with `opencode auth login`. T3 showing OpenCode as signed in only means the free Zen models work.
  - Set `OPENCODE_DISABLE_CLAUDE_CODE_SKILLS=1` (Fish config and `.zshrc` on macOS, a user environment variable on Windows, `~/.profile` on Linux). OpenCode 2.5.1 honors it on macOS but ignores it on Windows; recheck after OpenCode updates.
  - The "random" web search provider rotates between five free search services. Ask the user for each service's API key.
- **Settings:** `~/.config/opencode/opencode.jsonc`
  ```jsonc
  "share": "disabled",
  "update": "notify",
  "compaction": { "buffer": "20%" },
  "websearch": { "provider": "random" }
  ```
- **Why:** The skills switch stops OpenCode from also loading Claude Code's own skills from `~/.claude/skills`, which rely on Claude-only tools.

## pnpm

- **Tags:** dev
- **macOS:** `pnpm`
- **Windows:** `pnpm.pnpm`
- **Linux:** script: `curl -fsSL https://get.pnpm.io/install.sh | sh -`

## powershell

- **Tags:** dev
- **macOS:** `powershell`
- **Windows:** `Microsoft.PowerShell`
- **After:** On Windows, run everything in PowerShell 7 (`pwsh`), not the built-in Windows PowerShell 5.1.

## rust

- **Tags:** rust
- **macOS:** `rustup`
- **Windows:** `Rustlang.Rustup`
- **Linux:** `rustup`
- **After:** Run `rustup default stable`. Windows also needs the Visual Studio C++ Build Tools (`Microsoft.VisualStudio.2022.BuildTools`). Fedora's package needs `rustup-init` first.

## t3-code-nightly

- **Tags:** agents
- **macOS:** `brew install --cask t3-code@nightly`
- **Windows:** Not in WinGet. Download the newest `T3-Code-*-nightly.*-<arch>.exe` from https://github.com/pingdotgg/t3code/releases and check it against the release's sha256 digest.
- **Linux:** The `.deb` (Ubuntu) or `.AppImage` (Fedora) from the same releases page for a desktop. A headless server uses the `t3-*-linux-<arch>.tar.gz` CLI and `t3 up`.
- **After:** Set `T3CODE_TELEMETRY_ENABLED=false` and `T3CODE_OTEL_SDK_DISABLED=true` (Fish config and `.zshrc` on macOS, user environment variables on Windows, `~/.profile` on Linux). T3 can install and sign in to the agent CLIs by itself; prefer that.
- **Why:** The user installs T3 before anything else, so this entry is mainly for the settings and for reinstalling.

## uv

- **Tags:** dev
- **macOS:** `uv`
- **Windows:** `astral-sh.uv`
- **Linux:** script: `curl -LsSf https://astral.sh/uv/install.sh | sh`
- **Why:** Python projects and Python itself (`uv python install`).

## zed

- **Tags:** dev
- **macOS:** `brew install --cask zed`
- **Windows:** `ZedIndustries.Zed`
- **Linux:** script: `curl -f https://zed.dev/install.sh | sh` (desktops only)
- **After:** On Windows, use Cascadia Code / Cascadia Mono and Segoe UI in place of the macOS font families.
