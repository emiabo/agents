Instructions for an agent setting up a new or reset machine. The user has already installed T3 Code, finished its onboarding, and asked you to follow this file. Work through the steps in order, check the current state before changing anything, and keep going past anything only the user can do: collect those for the last step instead of stopping.

Before you start, work out three things and say them back in one line:

- The OS and the machine's `hostname`.
- Whether it has a desktop, or is a headless server the user reaches through `t3 up` from another device. A headless machine can't show dialogs or notifications, and sign-ins there use device codes.
- Which agent harness you are.

When a step needs an admin or sudo password, ask for it through T3's secret prompt if you have one. Otherwise give the user the exact command to run and carry on with what doesn't depend on it.

1. **Git and Node.** Install them if missing, as `TOOLS.md` describes.
   - macOS: install Homebrew from https://brew.sh first. Its installer also installs the Xcode Command Line Tools, which include Git, and it needs the admin password. Don't run plain `git` before that: it opens an install dialog that a headless Mac can't show.
   - Windows: use WinGet, then start a new shell so `git` and `node` are on the PATH.
   - Linux: use `dnf`, `apt`, or the distro's equivalent package manager.

2. **Clone.** If `~/.agents` isn't already a clone of `https://github.com/emiabo/agents`, clone it there over HTTPS, so scheduled pulls never need credentials. Move aside any existing `~/.agents` first, and tell the user where it went.

3. **Learn what the machine is for.** If `machines/<hostname>.md` exists, read it; the user wrote it to describe that machine. Otherwise ask the user these together:
   - Which agent harnesses will this machine use?
   - What kind of work: code (which languages), games or 3D, desktop automation, containers?
   - Is this a daily machine or one used occasionally?

   Offer to save the answers as `machines/<hostname>.md` in the user's words.

4. **Install.** Install every `TOOLS.md` tool tagged `base`, plus the ones whose tags match the answers. Prefer the OS package manager, and use a vendor script only when no package manager has the tool. If a tool has no line for this OS, ask the user rather than guessing. Do each tool's **After** and **MCP** steps, and merge its **Settings** into the files they name. Skip `desktop-automation` tools on a headless machine.

5. **Link and schedule.** Run `node ~/.agents/agents-mgmt.mjs link`, then `node ~/.agents/agents-mgmt.mjs schedule`. Link after installing, because `link` skips harnesses whose config folder doesn't exist yet. Report every line that starts with `problem:`.
   - Windows: file links need Developer Mode. Without it the script falls back to hard links, which also work.
   - Linux: the schedule is a systemd user timer. It needs lingering to run while the user is logged out; the script turns it on or says how.

6. **Verify.** Run `node ~/.agents/agents-mgmt.mjs check`; it should report nothing to change. Then, for each harness that's installed and signed in, start a fresh session and ask it for its canary phrases and the names of its personal skills. Don't tell it the expected answers. Every harness should answer `amber-heron`. It should list every skill folder in `~/.agents/skills`, except skills whose frontmatter sets `disable-model-invocation: true`, which only load when invoked by name. A harness that isn't signed in yet goes on the list for step 8.

7. **Record.** If the machine needs rules that only apply there, add them to `AGENTS.md` under a `## <OS> - <hostname> - <short description>` section. Commit and push. If `git push` isn't signed in yet, leave the commit for the scheduled pull to push once it is, and say so.

8. **Finish.** Report what you set up and any choice you made for the user. End with a checklist of the steps that remain for the user, each with the exact action to take: sign-ins, dialogs to accept, API keys, restarts, and anything a missing password blocked. Write "Nothing left to do" if there are none.
