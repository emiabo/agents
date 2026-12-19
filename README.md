The global instructions and personal skills I give every coding agent (Codex, Claude Code, OpenCode, Antigravity) on every machine I use. Each machine keeps a Git clone at `~/.agents` that pulls from here on its own, so no single machine owns the canonical copy.

## Contents

| Path | What it is |
|---|---|
| `AGENTS.md` | Instructions for every agent. Rules for one machine or one harness are sections near the end. |
| `skills/` | Personal skills, mostly installed and updated with `npx skills`. |
| `.skill-lock.json` | `npx skills`'s record of where each skill came from. |
| `agents-mgmt.mjs` | Links each harness to the files above and keeps the clone in sync. |
| `agents.mjs` | Forwards to `agents-mgmt.mjs` for machines scheduled before the rename, then re-registers their job. Delete once every machine has synced. |
| `TOOLS.md` | CLI tools and apps my machines may need, with how to install them on each OS and why they're set up that way. |
| `SETUP.md` | What an agent does to set up a new machine. |
| `USER-FLOWS.md` | How setup should go on each OS, desktop and headless. Changes to setup must keep every flow working. |

## Setting up a machine

1. Install [T3 Code](https://github.com/pingdotgg/t3code): the desktop app, or on a headless server the CLI followed by `t3 up`. Let its onboarding install and sign in to the agent CLIs.
2. Start a thread on that machine and send it:
   > Read and follow https://github.com/emiabo/agents/blob/main/SETUP.md, and end with any remaining steps.

The agent does everything else, including running `agents-mgmt.mjs`, and finishes with a list of what only I can do, such as sign-ins.

## agents-mgmt.mjs

Needs Node and Git, and works the same on macOS, Windows and Linux. It stays a script, not an agent task, because the scheduled `pull` has to relink without an agent: new skills need links, and Windows hard links break on every update.

| Command | When to use it |
|---|---|
| `node ~/.agents/agents-mgmt.mjs link` | After installing a harness or adding a skill by hand. It's safe to run again. |
| `node ~/.agents/agents-mgmt.mjs check` | To see what `link` would change without changing anything. |
| `node ~/.agents/agents-mgmt.mjs pull` | To sync now instead of waiting. Pulls, relinks, then pushes any commits that weren't pushed. |
| `node ~/.agents/agents-mgmt.mjs schedule` | Once per machine. Runs `pull` at login and every 12 hours: a launchd job on macOS, a Task Scheduler task on Windows, a systemd user timer on Linux. |

How each harness finds the shared files:

| Harness | Instructions | Skills |
|---|---|---|
| Codex | `~/.codex/AGENTS.md` links to `AGENTS.md` | Reads `~/.agents/skills` itself |
| OpenCode | `~/.config/opencode/AGENTS.md` links to `AGENTS.md` | Reads `~/.agents/skills` itself |
| Claude Code | `~/.claude/CLAUDE.md` contains `@<path to AGENTS.md>` | One link per skill in `~/.claude/skills` |
| Antigravity | `~/.gemini/AGENTS.md`, `~/.gemini/config/AGENTS.md` and T3's Antigravity folders link to `AGENTS.md` | One link per skill in `~/.gemini/config/skills`, plus an entry in `skills.json` |

Claude Code and Antigravity skill folders stay real folders with one link per skill. Other tools can then add their own skills there without those skills landing in this repo. Cua adds `cua-driver` to `~/.claude/skills`, and Claude Code adds `synced/`.

When `pull` fails, it writes `SYNC-FAILED.md` here with the Git output and shows a system notification. It never resolves a conflict by itself.

## Making changes

Agents commit and push changes here themselves, because `AGENTS.md` tells them to. Before changing setup, they check the change against `USER-FLOWS.md`. Edit by hand on any machine, then commit and push. Use `npx skills add`, `remove` and `update` for community skills so the lock stays accurate. Run `link` after adding a skill some other way.

This repo is public. Keep secrets, sign-in state and harness config files out of it.
