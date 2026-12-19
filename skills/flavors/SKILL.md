---
name: flavors
description: Give the same bounded task to several independent subagents and present their different solutions side by side, so no single model's judgement decides. Optional -vote and -fusion flags.
disable-model-invocation: true
argument-hint: "(Model A effort, Model B effort, ...) [-vote] [-fusion] <task>"
---

Run the same bounded task past several independent workers, then present what each produced. The point is to avoid trusting one agent's judgement: you are a courier and summarizer, not the judge, until the final recommendation.

Invocation looks like `/flavors (GPT-6.1 Sol Med, Claude Sonnet 5.5 Med, DeepSeek V4.1 Flash high) -vote <task>`, or `(Sonnet 5.5 x3)` for several instances of one model. At most 4 workers; if the list is longer, ask which to drop. If there is no model list: in primary mode ask once, in alternate mode default to 3 instances of your own model.

When the task is unclear between planning and implementing, workers plan (proposals, designs, recommendations). They implement only when the user said to.

## Pick the mode

- **Primary mode** if the T3 Code tools (`delegate_task`, `orchestrator_capabilities`) are available to you. Workers can be any model in the catalog.
- **Alternate mode** otherwise (Claude Code, Codex, OpenCode directly). Use your harness's own subagent tool. Never shell out to `claude -p`, `codex exec`, or `opencode run`. Honor any model your subagent tool can select; for models it can't reach, run them as extra instances of an available model and say so in the summary. Do not refuse.

## Dispatch

**Primary:** call `orchestrator_capabilities` (use `search` for models not listed). Resolve each name to a `providerInstanceId`, model, and options. When a model exists under two providers (Haiku, Luna), use the lab's own provider (`claudeAgent`, `codex`) over `opencode`. If a name matches nothing, ask. Start each worker with `delegate_task`, `mode: "async"`, `role: "general"`, and leave `runtimeMode` unset. Title them `flavors: <label>`.

**Alternate:** the workers are your harness's subagents, started in parallel. Each gets one **approach lean** from the list below, added to the shared task. Leans change *how* a worker approaches the task, never *what* it delivers: every output must be substitutable for any other. Lean wording: "Start from..., but the result must satisfy the task exactly as given." Pick as many as there are workers:

1. the simplest thing that could work
2. how it fails, and making it robust
3. how the end user or maintainer experiences it
4. the conventions already in this codebase or domain

**Effort:** if the user gave a level, use that exact one, or the nearest the model offers (e.g. Flash has only low/high/max, so `Med` becomes `high`) and note the substitution in the summary. If they gave none, choose medium, high, or xhigh (or the nearest equivalent) by task difficulty. Never choose low or max on your own. Models with no effort option get none. Option ids differ: Claude `effort`, Codex `reasoningEffort`, OpenCode `variant`.

**Workspace:**
- Planning tasks: workers read the real project but write nothing in it. Each writes its deliverable to `<run dir>/<label>/RESULT.md`, where `<run dir>` comes from `mktemp -d`.
- Implementing tasks: copy the project into `<run dir>/<label>/work/` for each worker, including uncommitted changes. In a git repo: `git ls-files -co --exclude-standard | rsync -a --files-from=- . <dest>/`. Otherwise `rsync -a` excluding `node_modules`, `.venv`, `target`, `dist`, `build`, `.next`, `__pycache__`, `.DS_Store`. Never use git worktrees; the folder may not be a repo. The worker works only inside its copy and may install dependencies there. Afterwards you write `<label>/PATCH.diff` (`diff -ruN`). Never change the original project until the user picks a flavor.

## Worker prompt

Write it so a weaker model can follow it with no other context:

- The user's task verbatim, plus the file paths and definition of done it needs.
- Its directory, and that it must touch nothing outside it.
- "Other independent workers get this same task. Don't aim for the average; do what you believe is best."
- "Do not ask questions. If something is unclear, state your assumption and continue."
- No destructive commands (`rm -rf` outside your directory, `git push`, `git reset --hard`, force flags) and no commits.
- Stop when the deliverable is complete; don't polish.
- Deliverable format in `RESULT.md`: Approach, Result, Tradeoffs, Open questions.
- Never add word, line, or length targets of your own. Only pass along limits the user set.

## Watch

After dispatch, wait with `t3_thread_wait` using a bounded `timeoutMs` (about 5 minutes), then `t3_thread_read` any worker still running. In alternate mode, check on subagents at similar intervals if your harness allows it. If a worker has a pending question, answer it with "Proceed on your best assumption" via `t3_pending_request_respond`. If it has a pending approval, you cannot grant it: tell the user which worker is blocked.

Stop a worker (`task_cancel`) only if it is looping for several minutes, fixated on something unimportant (hitting an exact count, polishing), or repeatedly attempting destructive actions. Disagreeing with its decisions is not a reason. Never start a replacement. Report what it produced so far and why it was stopped, so the user knows not to trust that model and effort on this kind of task.

## Present

Order the flavors randomly. Give each the same shape and similar length: model and effort (with any substitution), the approach in a few lines, the result, tradeoffs, and the path to its files. No ranking, praise, or comparison until the end. Then a **Recommendation** section naming which flavor to proceed with and why, or what combination, kept separate from the descriptions. Applying anything to the real project waits for the user's go-ahead.

## Flags

**`-vote`**: needs at least 3 finished workers; otherwise say so and skip it.
1. Relabel the finished outputs A, B, C... in shuffled order with no model names.
2. Run a second round with a fresh `delegate_task` per voter (same model and effort). Each gets the original task and all outputs, and returns a full ranking with one line of reasoning each, plus the biggest flaw in its top pick. It must not rewrite anything. Workers stopped in round one do not vote.
3. Tally by rank sum (lowest wins). Report the tally, ties as ties, the dissenting reasons, and which model wrote which letter.
4. The vote result goes first in the summary. If your own recommendation differs, say so openly.

**`-fusion`**: instead of presenting options, write one combined answer: what the flavors agree on, where they contradict (settle each by checking the evidence and say how), good ideas only one had, and gaps none covered. Mark which flavor each part came from, since you are now the judge and the user should be able to audit that. Ignore this flag with a one-line note when the deliverable is code or patches, which can't be merged this way. With both flags, the vote winner is the base for the fusion.
