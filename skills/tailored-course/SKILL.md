---
name: tailored-course
description: "Build a personal course for self-directed learning: settle on a concrete learning outcome, walk prerequisites backward to the edge of what the learner already knows, lock a linear module outline, then write the full course as a portable HTML site with progress tracking, inline widgets, exercises, and further reading. Use when the user names this skill or asks for a tailored course."
---

# Tailored course

Produce a course written for one adult learner, aimed at an outcome they chose, starting where their knowledge actually ends. The learner directs the process; you supply structure, knowledge of the field, and the writing. The finished course is a read-only text: the learner keeps their own notes and scratch work elsewhere.

The work has four phases. Phases 1–3 are conversation and take the learner's effort. Phase 4 is one uninterrupted build that takes none.

## Phase 1: Find the outcome

Goal: one sentence of the form "After this course I can ___", where the blank is something observable (build, explain, diagnose, decide, read X without help). Write down the learner's motivation too, since every module will be framed around it.

- Ask what prompted the interest and what they want to do with it. A problem they have now beats a general curiosity; if all they have is curiosity, that is fine, but find a concrete artifact or ability to aim at.
- When the learner can't picture the end state ("I don't know enough to know what I want"), give them a map of the field before asking again: 4–8 major areas, and for each, one sentence of what someone competent there can do. Let them point at something. Repeat at a finer grain if needed.
- If the learner arrives with a draft outline, treat it as strong evidence of what they want, but still state the outcome back and check where the outline's starting point sits against what they already know.
- Propose a draft outcome and revise it with them. Several passes are normal. Stop when the learner says it's clear enough, not when you think it is.
- Settle the depth along with the outcome:
  - **survey**: enough to follow conversations, read popular material, and choose where to go next.
  - **working**: enough to do the outcome independently on ordinary cases.
  - **deep**: handle edge cases, read primary literature or source code, explain it to others.

  Depth is a starting guess. Phases 2 and 3 can revise it.

## Phase 2: Walk prerequisites backward

Starting from the outcome, list what someone needs to understand to reach it, then what each of those needs, and so on, as a tree.

- At each node, check the learner's footing before descending further. Prefer one quick concrete probe ("what would happen if…", "how would you explain…") over asking "do you know X?", which people answer inaccurately in both directions. Batch several probes per message to keep this fast. Probing is tiring, so ask only what changes the course.
- Mark each node **known**, **shaky**, or **new**. Stop descending a branch at a known node: that is the edge. Shaky nodes get a short refresher section rather than a full module.
- Use their existing experience. If they already know an adjacent field well, note it; modules will draw analogies from it.
- Show the tree in compact form when done and let the learner correct it. If they turn out to be further along than assumed, raise the depth or trim the bottom; if further behind, say so plainly and offer to extend the course or narrow the outcome.

## Phase 3: Lock the outline

Turn the tree into a linear sequence (every module after its prerequisites), grouped into parts if the course is long.

- Each module: title, one-line goal, 2–6 section titles, and whether it carries a widget or external exercise.
- Mark optional **side modules** that branch off the main line (historical context, an alternative method, a deeper dive) and rejoin it. When the outcome genuinely splits into alternatives (two competing tools or schools), model them as parallel branches that rejoin, and say whether the learner needs one or both.
- Propose a short course title derived from the outcome. It doubles as the folder name.
- Before asking for the lock, ask every question that would otherwise block writing (for example, which language or software version exercises should target).
- Present the outline, revise on request, and ask the learner to lock it. Once it's locked, save `course-data.js` (see `references/output.md`) before writing anything else.

## Phase 4: Write the whole course

After lock, write every module in order, in one pass. Don't stop to ask whether to continue or for review of individual modules. As each module is written, post a one-line progress note with its final title, since titles may shift slightly during research and drafting. If something truly blocks the writing, finish every module it doesn't affect first, then ask.

Write like a good textbook author, adjusted for an adult who chose this:

- Open each module with why it matters for the learner's stated outcome, in one or two sentences, then teach.
- Introduce concepts in order; never use a term before defining it. Prefer worked examples drawn from the learner's goal and prior experience over generic ones.
- Be direct and economical. The course is one resource among several, not an encyclopedia. Point outward for breadth instead of padding, and send the learner to primary sources (official docs, specifications, source code, the canonical book) wherever reading the real thing teaches better than a summary.
- Research what you're unsure of, especially anything version-specific or fast-moving. State the version or date a module's facts apply to when it matters.
- Add an inline visualization or small interactive widget only where manipulating or seeing something teaches better than prose (a parameter you can drag, a process you can step through, a structure you can expand). Most modules won't need one.

Close each module (except very short bridging ones) with:

1. **Check your understanding**: 3–6 optional questions that require applying the module, not recalling a sentence from it. No answers or hints; the learner can bring questions back to an agent or another resource.
2. **Exercises** where the topic allows hands-on practice: tasks to do in the learner's own environment or with real tools, in the spirit of *The Missing Semester of Your CS Education*. Say what to do and what they should see, not every keystroke.
3. **Further reading**: 2–5 resources (books, courses, docs, papers, videos) with one line each on what it's good for, followed by a few search terms. Verify every link and title with web search when it's available. Never invent a resource; if you can't confirm one, give search terms instead.

Build the files as described in `references/output.md`, then give the path to `index.html` and summarize the outline in a few lines.

## Revising a course

The learner will come back citing a page and what needs changing. Read `course-data.js` and the cited page, re-enter whichever phase the change touches, and rewrite only the affected modules. Keep module IDs stable so saved progress survives.

## Other formats

Produce PDF or EPUB only on request. Replace each widget with a static figure or a short description of what it would show, and keep everything else.
