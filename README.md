The global instructions and personal skills I give every coding agent (Codex, Claude Code, OpenCode, Antigravity) on every machine I use. Each machine keeps a Git clone at `~/.agents` that syncs with GitHub on its own, so no single machine owns the canonical copy.

## Contents

| Path | What it is |
|---|---|
| `AGENTS.md` | Global instructions for every agent, with machine-specific rules. |
| `skills/` | Personal and third-party skills. |
| `agents-mgmt.mjs` | Cross-platform Node script that links harnesses to this repo and keeps the clone synced. |
| `agents.mjs` | Temporary forwarding shim for machines still scheduled under the old filename. Delete once every machine has synced. |
| `TOOLS.md` | Personal reference notes on packages, setup gotchas, and tool settings. For human reference only; agents do not install from it unless I request it. |

## Setting up a machine

3 steps, by user or agent:

- Clone this repo (over HTTPS) into local `~/.agents` (install Git and Node if missing)
- From the folder: run `node ./agents-mgmt.mjs link`, then `node ./agents-mgmt.mjs schedule [sync interval in hours]`
- Should be ready. If desired, start a thread on all your harnesses to verify with the canary rule. 
- [Optional] Make any desired changes to each harness' local config:
	- Codex: `~/.codex/config.toml`
	- Claude Code: `~/.claude/settings.json`
	- OpenCode V2: `~/.config/opencode/opencode.jsonc`
	- Antigravity: `~/.gemini/config/*.json`
		- Plus T3 Code's managed agy harness (start a thread to create): `~/.t3/userdata/providers/antigravity/[hash]/config/*.json`

### Setup flow for agents

Work through these steps in order, check the current state before changing anything, and keep going past anything only the user can do (collect those for the last step instead of stopping).

1. **Explore and report environment in one line:** OS and version, `hostname`, whether it has a desktop or is a headless server, basic hardware (CPU/architecture), and which agent harness you are.
2. **Install Git and Node if missing.**
   - **macOS:** install Homebrew from https://brew.sh first, then `brew install node`. Homebrew installs the Xcode Command Line Tools (including Git). Do not run plain `git` before that, because it opens a GUI install dialog that hangs on a headless Mac.
   - **Windows:** install `Git.Git` and `OpenJS.NodeJS.LTS` with WinGet, then start a new shell so `git` and `node` are on `PATH`.
   - **Linux:** install with `dnf`, `apt`, or the distro's package manager (`git` and `nodejs`; Ubuntu/Debian also needs `npm` for `npx`).
   - If a step needs admin or `sudo` rights and your harness has a secret prompt, use it; otherwise print the exact command for the user to run and continue with anything unblocked.
3. **Clone `~/.agents`.** If `~/.agents` is not already a clone of `https://github.com/emiabo/agents`, clone it there over HTTPS. Move any existing non-repo `~/.agents` aside first and report where it went.
4. **Link and schedule.** Run `node ~/.agents/agents-mgmt.mjs link`, then `node ~/.agents/agents-mgmt.mjs schedule` (default interval is 12 hours; pass a whole number of hours to change it). Report every line starting with `problem:`.
   - **Windows:** file symlinks need Developer Mode; without it the script falls back to hard links, which `sync` remakes after updates.
   - **Linux:** the schedule is a systemd user timer. It needs lingering to run while logged out; the script turns it on or prints the `sudo loginctl enable-linger` command.
5. **Verify.** Run `node ~/.agents/agents-mgmt.mjs dry-run` and confirm it reports no changes needed.
6. **Optional machine rules.** Only if this machine has a genuine quirk agents need to know about, propose an `### Only on hostname: <hostname>` block for `AGENTS.md` and ask the user to approve the exact wording before editing.
7. **Finish.** Summarize what ran and end with a checklist of remaining manual steps: GitHub sign-in for pushing (`gh auth login` + `gh auth setup-git`, or Git Credential Manager on Windows), any blocked admin commands, and optional review of `TOOLS.md` for personal tools and settings. Write "Nothing left to do" if there are none.

## agents-mgmt.mjs

Requires Node and Git, and works the same on macOS, Windows, and Linux. Exists because scheduled syncs need to relink without an agent: new skills need links, and Windows hard links break whenever Git replaces a file.

| Command | What it does |
|---|---|
| `node ~/.agents/agents-mgmt.mjs link` | Creates or repairs harness links (default command). Safe to run again. |
| `node ~/.agents/agents-mgmt.mjs dry-run` | Reports what `link` would change without changing anything; exits `1` if anything would change. |
| `node ~/.agents/agents-mgmt.mjs unlink` | Removes all links, imports, and `skills.json` entries pointing at `~/.agents`, restoring harnesses to vanilla behavior. |
| `node ~/.agents/agents-mgmt.mjs sync` | Pulls with rebase/autostash, relinks, and pushes any local commits. (`pull` works as an alias for older scheduled jobs.) |
| `node ~/.agents/agents-mgmt.mjs schedule [hours]` | Registers a recurring `sync` job at login and every `hours` hours (default `12`): launchd on macOS, Task Scheduler on Windows, systemd user timer on Linux. |
| `node ~/.agents/agents-mgmt.mjs unschedule` | Removes the scheduled sync job on this machine. |

`link` only touches harnesses whose config folder already exists, or whose CLI is found on `PATH` (in which case it creates the config folder). Files it replaces are backed up to `~/.agents/backups/` first.

How each harness finds the shared files (update if outdated):

| Harness | CLI check | Instructions | Skills |
|---|---|---|---|
| Codex | `codex` | `~/.codex/AGENTS.md` -> `AGENTS.md` | Reads `~/.agents/skills` natively |
| OpenCode | `opencode` | `~/.config/opencode/AGENTS.md` -> `AGENTS.md` | Reads `~/.agents/skills` natively |
| Claude Code | `claude` | `~/.claude/CLAUDE.md` imports `@<path to AGENTS.md>` | One link per skill in `~/.claude/skills` |
| Antigravity | `agy` | `~/.gemini/AGENTS.md`, `~/.gemini/config/AGENTS.md`, and T3 Antigravity folders -> `AGENTS.md` | One link per skill in `~/.gemini/config/skills`, plus an entry in `~/.gemini/config/skills.json` |

Claude Code and Antigravity skill folders are real directories with one link per skill, so third-party tools can keep their own skills there (such as Claude Code's `synced/` or Cua's `cua-driver`) without writing into this repo.

When `sync` fails, it writes `~/.agents/SYNC-FAILED.md` with the Git output and shows a desktop notification when available. It never resolves merge conflicts automatically.

## Making changes
I edit AGENTS.md by hand, or agents can propose wording (just never silently change wording). Run `node ~/.agents/agents-mgmt.mjs link` after adding or removing skills in `skills/`.

This repo is public. Keep secrets, sign-in state, and harness config files out of it.
