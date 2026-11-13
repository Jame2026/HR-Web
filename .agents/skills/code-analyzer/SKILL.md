---
name: code-analyzer
description: Analyze code structure, behavior, dependencies, data flow, and potential problems. Use when the user asks to understand a codebase, trace logic, investigate architecture, assess impact, or explain how code works.
---

# Code Analyzer

Perform evidence-based code analysis. Stay read-only unless the user separately requests changes.

## Workflow

1. Identify the exact question and scope. Locate the relevant entry points, modules, configuration, and tests.
2. Map the important components and their responsibilities. Follow execution, state, and data across file and module boundaries.
3. Inspect dependencies and integrations when they affect the answer. Distinguish confirmed behavior from assumptions.
4. For impact or risk analysis, trace callers, consumers, schema or API contracts, and likely edge cases.
5. Use concrete file and line references for claims. Prefer a small accurate explanation over a broad speculative inventory.

## Output

- Start with a direct answer or concise architecture summary.
- Explain the relevant flow in execution order.
- List important risks, gaps, or unknowns only when supported by evidence.
- Include file and line references so the user can verify the analysis.
- Do not modify files, fix issues, or create reports unless requested.
