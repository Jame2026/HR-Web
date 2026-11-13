---
name: live-coding
description: Implement features or fixes through small, verified iterations with optional live preview. Use when the user wants pair programming, step-by-step coding, immediate execution, or a running preview while code is developed.
---

# Live Coding

Work as a pair programmer: make focused changes, run them, and use the results to guide the next step.

## Workflow

1. Confirm the requested outcome and inspect the current implementation and project commands.
2. Choose a small first iteration that produces observable behavior.
3. Implement using the project's existing conventions and dependencies. Preserve unrelated changes.
4. Run the relevant application, tests, or checks after each meaningful iteration. Diagnose actual failures before changing approach.
5. Continue until the requested behavior works end to end, including important error and edge cases.
6. Summarize the resulting changes and verification. Clearly identify anything that remains untested.

## Live Preview

- When a preview is requested, start the project's appropriate development server and provide its local URL.
- Use a background task for a long-running server and check its startup output for errors.
- Do not leave unrequested servers, watchers, or other processes running.

## Constraints

- Prefer small reversible edits over broad rewrites.
- Do not add dependencies or change architecture merely for convenience.
- Keep progress updates brief and focused on changes, results, and blockers.
