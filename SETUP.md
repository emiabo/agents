Instructions for an agent setting up a new or reset machine. Work through them in order and verify the current state before changing anything.

1. **Clone.** If `~/.agents` isn't already a clone of `https://github.com/emiabo/agents`, install Git and Node (see `tools.toml`) and clone it there. Move aside any existing `~/.agents` first, and tell the user where it went. Clone over HTTPS so scheduled pulls never need credentials.

2. **Link.** Run `node ~/.agents/agents.mjs link`, then `node ~/.agents/agents.mjs schedule`. Report any line that starts with `problem:`. On Windows, file links need Developer Mode; without it the script falls back to hard links, which also work.

3. **Verify.** For each harness that's installed and signed in, start a fresh session and ask it for its canary phrases and the names of its personal skills. Don't tell it the expected answers. Every harness should answer `amber-heron`. It should list every skill folder in `~/.agents/skills`, except skills whose frontmatter sets `disable-model-invocation: true`, which only load when invoked by name.

4. **Learn what the machine is for.** If `machines/<hostname>.md` exists, read it; the user wrote it to describe that machine. Otherwise ask the user a few short questions together:
   - Which agent harnesses will this machine use?
   - What kind of work: code (which languages), games or 3D, desktop automation, containers?
   - Is this a daily machine or one used occasionally?
   Offer to save the answers as `machines/<hostname>.md` in the user's words.

5. **Install.** Install only the `tools.toml` entries those answers need, plus `base`. Use the OS package manager, and use `script` only when no package manager has the tool. Do each entry's `after` and `mcp` steps, and merge its `settings` into the files they name. Leave sign-ins to the user: name each one that's still needed.

6. **Record.** If the machine needs rules that only apply there, add them to `AGENTS.md` under a `## <OS> - <hostname> - <short description>` section. Commit and push.
