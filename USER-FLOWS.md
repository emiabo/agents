# User flows

How setting up a machine from this repo should go on each kind of machine I use. Any change to `SETUP.md`, `TOOLS.md`, `agents-mgmt.mjs` or how a harness finds the shared files has to keep every flow here working. Before committing such a change, walk each flow against it and update the steps whose result changes. If a flow can no longer finish, fix the change or say so in the commit message; never drop a checkpoint quietly.

## The common path

Every flow follows these steps. The sections after this list only note where a machine differs.

1. I install the newest T3 Code build: the desktop app on a graphical machine, or the server CLI followed by `t3 up` on a headless one.
2. I finish T3's onboarding. It installs and signs in to at least one agent CLI.
3. I start a thread on that machine and send:
   > Read and follow https://github.com/emiabo/agents/blob/main/SETUP.md, and end with any remaining steps.
4. The agent names the OS, hostname, desktop or headless, and its own harness in one line.
5. The agent installs Git and Node if missing, then clones `~/.agents` over HTTPS.
6. The agent asks what the machine is for, unless `machines/<hostname>.md` already says, and offers to save my answers there.
7. The agent installs the `base` tools and the ones my answers need, from `TOOLS.md`.
8. The agent runs `agents-mgmt.mjs link` and `schedule`.
9. The agent verifies: `check` reports nothing to change, and each signed-in harness answers `amber-heron` and lists the shared skills in a fresh session.
10. The agent commits any new machine notes and pushes, or says the scheduled pull will push them once GitHub sign-in is done.
11. The agent ends with a checklist of what's left for me, or "Nothing left to do".

Checkpoints that must hold at the end of every flow:

- `~/.agents` is a clone of `emiabo/agents` with `origin` over HTTPS.
- Each installed harness reads `AGENTS.md` and sees every shared skill.
- A scheduled job runs `agents-mgmt.mjs pull` at login or boot and every 12 hours.
- A failed sync leaves `~/.agents/SYNC-FAILED.md`, plus a notification on a desktop.
- Nothing the agent couldn't do is missing from the final checklist.

## macOS 27, desktop

- Step 1: the T3 Code desktop app (`t3-code@nightly` cask, or the `.dmg` from the releases page).
- Step 5: the agent installs Homebrew first, which installs the Command Line Tools and Git and needs my admin password through T3's secret prompt. It must not run plain `git` before that, because that opens an install dialog. Node comes from Homebrew.
- Step 8: `schedule` registers the launchd job `com.github.emiabo.agents-mgmt.pull` in my `gui` domain. It runs `/usr/bin/env node`, so a Homebrew Node upgrade doesn't break it.
- Expected checklist items: `gh auth login`, OpenCode Go sign-in if OpenCode is used, Fish as the login shell if the `shell` tag was chosen, the System & App Protection Override (Accessibility before 27.3) and Screen Recording grants for Cua if `desktop-automation` was chosen.

## macOS 27, headless (`t3 up`)

- Step 1: the T3 server CLI, then `t3 up`. I connect from another device through T3 Connect.
- Step 5: as on the desktop, Homebrew first. Nothing may open a dialog.
- Step 7: `desktop-automation` tools are skipped.
- Step 8: when nobody is logged in to the desktop, `schedule` falls back to the `user` launchd domain, so the job runs without a GUI session. Failure notifications won't show; `SYNC-FAILED.md` is the record.
- Expected checklist items: `gh auth login` with a device code, Codex `codex login --device-auth` if Codex isn't signed in.

## Windows 11 Pro, desktop

- Step 1: the T3 Code desktop installer `.exe` from the releases page, checked against its sha256 digest.
- Step 5: Git (`Git.Git`) and Node (`OpenJS.NodeJS.LTS`) from WinGet, then a new shell so both are on the PATH. Work happens in PowerShell 7 once the `dev` tag installs it.
- Step 8: without Developer Mode, `link` uses hard links for `AGENTS.md`, and every `pull` remakes them. `schedule` registers the "Agents pull" task in Task Scheduler. Without admin rights, Windows may refuse the login trigger; the task then runs every 12 hours and catches up soon after boot.
- Expected checklist items: Git Credential Manager or `gh auth login` sign-in, the OpenCode skills switch (still ignored on Windows by OpenCode 2.5.1), cua-driver's MCP registration if `desktop-automation` was chosen.

## Windows 11 Pro, headless (`t3 up`)

- Step 1: the `t3-*-win32-<arch>.zip` CLI, then `t3 up`.
- Steps 5 and 8: as on the desktop.
- Step 8: the "Agents pull" task only runs while I'm logged in, because it's registered without a stored password. The agent must say this in the checklist when the machine is meant to sync while logged out.
- Expected checklist items: `gh auth login` with a device code.

## Fedora KDE Plasma Desktop

- Step 1: the T3 Code `.AppImage` from the releases page.
- Step 5: `sudo dnf install git nodejs`, with the sudo password through T3's secret prompt.
- Step 8: `schedule` installs the `agents-mgmt-pull` systemd user timer and turns on lingering, or reports a `problem:` with the `sudo loginctl enable-linger` command. Failure notifications use `notify-send`, which Plasma shows.
- Expected checklist items: `gh auth login`, starting `cua-driver serve` in the desktop session if `desktop-automation` was chosen.

## Fedora Server, headless (`t3 up`)

- Step 1: the `t3-*-linux-<arch>.tar.gz` CLI, then `t3 up` over SSH.
- Step 5: as on Fedora KDE.
- Step 7: `desktop-automation` and desktop apps such as Zed are skipped.
- Step 8: the same systemd user timer. Lingering must be on, or the timer only runs during SSH sessions; if the script can't turn it on, the `sudo loginctl enable-linger` command goes on the checklist.
- Expected checklist items: `gh auth login` with a device code.

## Kubuntu LTS (Ubuntu LTS with KDE Plasma)

- Step 1: the T3 Code `.deb` from the releases page.
- Step 5: `sudo apt install git nodejs npm`. `gh` comes from GitHub's apt repository, because Ubuntu's package is old.
- Step 8: as on Fedora KDE.
- Expected checklist items: as on Fedora KDE.

## Ubuntu Server LTS, headless (`t3 up`)

- Step 1: the `t3-*-linux-<arch>.tar.gz` CLI, then `t3 up` over SSH.
- Steps 5 and 7: as on Kubuntu, with `desktop-automation` and desktop apps skipped.
- Step 8: as on Fedora Server.
- Expected checklist items: `gh auth login` with a device code.

## A machine set up before the rename to agents-mgmt.mjs

Its scheduled job still runs `agents.mjs`, which now forwards to `agents-mgmt.mjs`. On the first scheduled `pull` after the rename, it syncs and then runs `schedule`, which replaces the job: macOS removes the old `com.github.emiabo.agents.pull` job, and Windows overwrites the "Agents pull" task. Delete `agents.mjs` once every machine has synced since then.
