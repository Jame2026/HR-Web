---
name: code-reviewer
description: Review code changes for correctness, security, regressions, maintainability, performance, and test coverage. Use when the user asks for a code review, diff review, pull request review, or second opinion on implementation quality.
---

# Code Reviewer

Review the requested change set without modifying it. Default to current working-tree and staged changes when no other scope is supplied.

## Workflow

1. Establish the change scope and read the surrounding code needed to understand it.
2. Compare behavior with the stated requirements and existing contracts.
3. Check correctness, edge cases, error handling, security, data integrity, concurrency, compatibility, performance, and test coverage as relevant.
4. Validate suspected issues against actual code paths. Avoid speculative or purely stylistic findings.
5. Run focused existing tests or static checks when useful and permitted; do not treat their absence as proof of correctness.

## Output

- Present findings first, ordered by severity: critical, high, medium, then low.
- For each finding, give a concise title, a file and line reference, the triggering scenario, and the consequence.
- Suggest a specific remediation when it is clear.
- Mention missing test coverage and residual risks separately.
- If no issues are found, say so plainly and identify any checks that could not be performed.
- Do not edit the code unless the user asks for fixes after the review.
