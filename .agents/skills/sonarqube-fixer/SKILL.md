---
name: sonarqube-fixer
description: Triage SonarQube findings and fix the affected code with focused verification. Use when the user provides SonarQube issues or asks to inspect SonarQube results, resolve quality-gate failures, fix reported bugs or code smells, or address security findings.
---

# SonarQube Fixer

Turn SonarQube feedback into minimal, verified code changes without hiding or suppressing legitimate findings.

## Workflow

1. Obtain actual findings from the user, an existing report, or the project's configured SonarQube integration. Record the rule, severity, file, line, and message. Never invent findings or assume a scan is available.
2. Inspect the affected code and enough surrounding context to identify the root cause. Determine whether each finding is a true positive, a security hotspot requiring review, or a possible false positive.
3. Group related findings by root cause and prioritize bugs and security issues before maintainability findings. Preserve required behavior and existing public contracts.
4. Apply focused fixes using project conventions. Address the underlying problem rather than renaming code, disabling rules, or adding suppressions merely to make the finding disappear.
5. Update existing tests when behavior or contracts intentionally change. Run the relevant tests, build, lint, and type checks available in the project.
6. Rerun the SonarQube scan when the configured tooling and credentials are available. Compare the resulting findings with the original list.
7. Review the final diff for regressions and unintended changes. Report fixed findings, verification results, and any findings intentionally left unresolved with the reason.

## Constraints

- Do not weaken application security or disable quality rules globally to pass a quality gate.
- Treat security hotspots as review requests, not automatic vulnerabilities.
- Do not claim coverage or duplication findings are resolved without evidence from a subsequent scan or the appropriate project checks.
- Avoid broad refactoring unless it is necessary for the requested fixes.
- If SonarQube access is unavailable, ask for its exported findings or pasted issue list and continue with code-level fixes and local verification.
