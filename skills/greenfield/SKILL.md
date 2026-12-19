---
name: greenfield
description: "A product-shaping loop from idea to finished experience: ideate, brief, create, review. For developing or reshaping a product, feature, screen, or flow with emphasis on the user experience and product pitch."
disable-model-invocation: true
---

# Greenfield

Turn an idea into a coherent product experience through four phases:

**Ideate → Brief → Create → Review**

Start at the phase the user needs and skip phases already settled. Keep the work proportional: a small feature gets a few sentences of brief, not a document.

Each approval covers only its phase. A chosen direction does not authorize building, and an approved build does not authorize deploying, publishing, replacing architecture, or expanding scope.

## Ideate

Find a direction worth building. Establish who has the problem, what they are trying to accomplish, why current options fall short, and what existing behavior must survive. Ask only questions whose answers could change the direction.

When alternatives are useful, offer two or three that differ in promise, workflow, audience, or scope, not just naming or styling. For each, give a one-sentence pitch, the primary user and moment of need, the shortest useful journey, and its main cost or omission. Lead with a recommendation.

When directions differ mainly in how they feel to use, a rough throwaway prototype of each primary journey can replace the written comparison. Keep prototypes disposable and separate from the real project.

Converge on one direction. Let the user keep or combine specific parts, but do not average incompatible ideas into a shapeless compromise.

## Brief

Turn the direction into a short agreement. Include only the fields that matter for this piece of work:

- **User:** who this is for and the situation they are in
- **Problem:** what prevents them from succeeding today
- **Promise:** the plain-language pitch and outcome
- **Primary journey:** entry, essential actions, feedback, completion
- **Scope:** what this version includes and deliberately excludes
- **Content and states:** real content, plus loading, empty, error, permission, or destructive states that apply
- **Experience direction:** intended character and hierarchy, and any existing identity to preserve
- **Constraints:** platform, accessibility, performance, or delivery limits that shape the experience
- **Success:** observable signs the experience works for its user
- **Open decisions:** only choices that can still change what gets built

Describe product consequences, not architecture; the project and its own guidance decide implementation. Point out contradictions and recommend resolutions. Get approval before significant building.

Keep the brief in the conversation unless the work spans sessions or the user asks for a file; if saved, say where.

## Create

Build the smallest complete version of the approved experience: the shortest coherent path from entry to the promised outcome, including the feedback and failure states that path needs. Small scope never excuses an unfinished journey, confusing names, or missing states.

Work within the existing project's stack and conventions. Treat visual references as intent, not pixel specifications. Use real content; do not invent product claims to make a concept look complete.

Exercise the primary journey in the real result where tools allow. Report what was built, what was verified, and any deliberate deviation from the brief.

## Review

Judge whether the result delivers the brief's promise for its user. Review diagnoses; it does not authorize fixes unless the user asked for them. Distinguish what was observed from what was inferred.

1. **Promise:** is it immediately clear what this is, who it helps, and why it matters?
2. **Journey:** can the user start, make needed decisions, recover from mistakes, and finish?
3. **Content:** do labels, hierarchy, and feedback say what the user needs when they need it?
4. **Trust:** are costs, permissions, data use, errors, and irreversible actions clear?
5. **Inclusion:** are readability, keyboard use, focus, contrast, reflow, motion, and non-color cues adequate?
6. **Fit:** does it keep the brief's character and constraints without exposing the prompt or process in the product?

Lead with a verdict: pass, partial pass, or fail. Then list only the highest-value gaps, each with evidence, user impact, and the smallest correction. Separate defects from acceptable interpretations. End with the limits of what could be checked and the best next step.
