---
name: ui-generator
description: Generate, implement, and refine user interfaces in an existing application. Use when the user asks for a page, component, layout, form, dashboard, responsive design, or UI redesign.
---

# UI Generator

Create working UI code that fits the host project rather than isolated mockups.

## Workflow

1. Inspect the application to identify its framework, component library, styling approach, icons, assets, routes, and existing design patterns.
2. Determine the requested user flow and required states. When visual details are unspecified, use a clean, responsive design consistent with the existing application.
3. Reuse established components and dependencies. Implement semantic, accessible markup with keyboard support, visible focus states, suitable labels, and appropriate contrast.
4. Cover relevant loading, empty, validation, success, and error states. Connect controls to real behavior; do not leave dead buttons or unexplained placeholder data.
5. Check desktop and mobile layouts where applicable. Run the project's relevant build, lint, or test commands and inspect the rendered result when tooling permits.

## Constraints

- Preserve the project's conventions and unrelated user changes.
- Do not add a dependency without confirming it is necessary and permitted.
- Keep content, permissions, and data handling appropriate to the application.
- Report what was implemented, what was verified, and any remaining visual or functional limitations.
