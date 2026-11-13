---
name: memory
description: Maintain and recall detailed project knowledge, work history, verification evidence, preferences, blockers, and next steps across sessions. Use when the user asks to remember, forget, recall, resume, or hand off project work, and after completing durable project work that should be available to future agents.
---

# Project Memory

Maintain a comprehensive, user-controlled project knowledge base at `${KIMI_SKILL_DIR}/memory.md`. It must allow another agent to understand the project and continue work without reading the prior conversation.

## Instructions

1. Read the memory file before recalling or updating it, and when the user asks to resume previous project work. If it does not exist, there are no saved memories yet.
2. Record durable project work automatically in this project: requests and goals, decisions and rationale, architecture facts, exact files changed, commands run, test and build results, unresolved failures, blockers, and next actions.
3. Make entries specific enough to act on. Include paths, rule IDs, test counts, and relevant command output summaries. Do not replace useful detail with vague statements such as "fixed tests" or "updated UI."
4. Organize memory with clear sections. Update obsolete entries instead of appending contradictory facts. Keep a historical work log when useful, but distinguish historical results from the current repository state.
5. Treat saved code facts as historical context. Inspect the current files, git status, and diffs before relying on them. Current user instructions always take precedence over memory.
6. Never persist passwords, tokens, private keys, credentials, authentication data, or sensitive employee or HR records. Decline to save such information and suggest an appropriate secure store instead.
7. When the user asks to forget something, remove the matching entry or section and confirm the deletion. If no matching entry exists, say so.
8. Do not store full chat transcripts, repeated speculation, or bulky code copies. Summarize only the durable technical context needed to continue the work.
9. After updates, tell the user which project information was saved or changed without exposing unrelated entries.

## Required Structure

Use structured Markdown with these sections when information is available:

```markdown
# HRM System Project Memory

## Purpose and User Preferences
## Project Identity and Architecture
## Development and Verification Commands
## Installed Skills and Usage
## Detailed Work Log
## Current Repository State
## Outstanding Issues and Blockers
## Next Agent Checklist
```

Include exact paths and verification evidence under each work-log entry. Record who or what performed a change only when known; never claim ownership of unrelated worktree changes.

Create the memory file only when the first memory is saved. Keep the project knowledge in this file rather than creating transcripts or parallel reports.
