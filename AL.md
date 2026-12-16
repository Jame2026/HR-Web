# IMPLEMENTATION: Dynamic HRM Annual Leave Pro-Rate Engine

## PROJECT OBJECTIVE

Implement a fully dynamic, database-driven Annual Leave Pro-Rate and Monthly Accumulation Engine inside the existing HRM System.

The system must support different HR policies across companies and branches without requiring developers to modify calculation code whenever HR changes policy settings.

### CONFIRMED BUSINESS DECISIONS

1. Probation Behavior: RETROACTIVE
   - Employees do not have usable Annual Leave during probation.
   - The system tracks eligible monthly accrual from the original joining date.
   - Accrual during probation remains pending.
   - Once probation is successfully confirmed, automatically calculate and credit all eligible historical entitlement.
   - Continue normal monthly accumulation after confirmation.

2. Accumulation Method: MONTHLY
   - Employees accumulate leave monthly.
   - Full-month entitlement comes from the applicable policy.
   - Partial-month entitlement uses configurable earning thresholds.
   - Joining and exit dates determine eligible accrual periods.

3. Negative Balance: DISABLED by default.
   - Employees cannot request more Annual Leave than their available balance.
   - This setting must remain configurable per policy.

## PHASE 1: EXISTING SYSTEM INVESTIGATION

Before implementation, inspect the existing:

- Leave Type module.
- Leave Settings.
- Leave Balance module.
- Leave transaction history.
- Employee information.
- Contract Type.
- Probation and confirmation workflow.
- Branch and company structure.
- Work schedules and attendance.
- Existing scheduled jobs and API services.

Identify existing tables, APIs, services, and relationships.

Reuse existing functionality wherever possible.

Do not create duplicate balance systems or break existing production functionality.

Present an implementation plan before database migrations.

## PHASE 2: DYNAMIC POLICY CONFIGURATION

Create configurable Annual Leave policies.

### A. Policy Scope
Support:
- Company-level default policy.
- Branch-level policy overrides.
- Employee-level exceptions with authorization.

Policy precedence:
Employee exception > Branch policy > Company default.

### B. Eligibility Configuration
Allow HR to configure:
- Eligible contract types.
- Excluded contract types.
- Employment status eligibility.
- Probation eligibility.
- Confirmation requirements.
- Retroactive accrual enabled/disabled.

Never hardcode contract names such as Probation, Internship, or Permanent.

### C. Monthly Accumulation
Allow HR to configure:
- Monthly entitlement amount.
- Accrual start date.
- Accrual frequency.
- Full-month earning rules.
- Partial-month calculation rules.
- Rounding precision.
- Rounding method.
- Accrual processing date.

The example monthly entitlement of 1.5 days must be configurable.

### D. Partial-Month Rules

Build a dynamic earning-rule management interface.

Each rule must support:
- Minimum eligible days.
- Maximum eligible days.
- Comparison operator.
- Earning amount.
- Rule priority.
- Active status.

Example of the current company policy:

| Eligible Days | Earning |
|---|---:|
| Less than 15 | 0 |
| 15–20 | 1 |
| 21 or more | 1.5 |

These values must come from database configuration.

Allow HR to add, edit, delete, and modify earning rules without code changes.

Validate conflicting, overlapping, and missing ranges.

## PHASE 3: PROBATION RETROACTIVE ACCUMULATION

This is a mandatory core requirement.

### During Probation
- Track accrual from the employee's original joining date.
- Calculate monthly entitlement using the applicable policy.
- Store calculated entitlement as pending probation accrual.
- Do not add pending entitlement to available leave balance.
- Prevent employees from using pending entitlement.

### After Probation Confirmation
When an employee passes probation:

1. Detect the confirmation event.
2. Load the employee's applicable policy.
3. Retrieve eligible historical accrual periods from the original joining date.
4. Recalculate eligible months using the correct policy version and dates.
5. Apply partial-month rules.
6. Exclude periods that are not eligible.
7. Calculate the total retroactive entitlement.
8. Credit the entitlement exactly once.
9. Update the employee's available Annual Leave balance.
10. Record all transactions and audit history.

Example:

- Joining Date: October 1.
- Confirmation Date: January 1.
- Monthly Entitlement: 1.5 days.
- October: 1.5 days pending.
- November: 1.5 days pending.
- December: 1.5 days pending.

After successful confirmation:

Total retroactive entitlement = 4.5 days.

The calculation must remain dynamic. Do not hardcode the example dates or entitlement.

### Confirmation Event Handling
Support:
- Automatic confirmation event processing.
- Authorized manual confirmation where applicable.
- Retry-safe processing.
- Duplicate transaction prevention.
- Historical accrual verification.

## PHASE 4: JOINING AND EXIT CALCULATIONS

### Joining
Calculate entitlement from the original joining date.

Support:
- Joining on the first day.
- Joining in the middle of the month.
- Configurable partial-month earning.
- Different accrual start dates.

### Exit
Calculate final entitlement up to the employee's last working date.

Support:
- Partial-month earning.
- Configurable final accrual.
- Final balance calculation.
- Unused leave treatment.
- Authorized final adjustments.

Do not automatically forfeit previously credited leave.

For employees exiting before probation confirmation, make pending entitlement treatment configurable. Do not assume retroactive credit or forfeiture without an approved policy.

## PHASE 5: ACCRUAL CALCULATION ENGINE

Implement reusable services:

- LeavePolicyService
- LeaveEligibilityService
- LeaveProRateCalculator
- LeaveAccrualService
- LeaveBalanceService
- LeavePolicyVersionService

Calculation process:

1. Load applicable policy and version.
2. Resolve company, branch, and employee policy scope.
3. Validate contract eligibility.
4. Determine employment and probation dates.
5. Determine eligible accrual period.
6. Calculate actual eligible working or calendar days.
7. Load monthly entitlement.
8. Apply configured partial-month rules.
9. Apply rounding rules.
10. Determine pending or credited status.
11. Record entitlement transaction.
12. Update available balance only when eligible.

Never hardcode policy thresholds or earning values.

Do not execute arbitrary code or expressions stored in the database. Use explicitly supported, validated calculation methods and rule operators.

## PHASE 6: NEGATIVE BALANCE PROTECTION

Implement backend enforcement.

When negative balance is disabled:
- Reject requests exceeding available entitlement.
- Validate against approved and pending leave reservations according to existing balance rules.
- Handle concurrent requests safely.
- Use atomic database transactions.
- Never rely only on frontend validation.

## PHASE 7: POLICY VERSIONING

Implement effective-dated policy versions.

When HR updates a policy:
- Preserve previous versions.
- Preserve historical accrual calculations.
- Apply new rules according to configured effective dates.
- Do not silently change already credited entitlement.
- Support authorized historical recalculation.
- Record who changed policies and when.

Each accrual transaction must reference its applicable policy version.

## PHASE 8: FRONTEND IMPLEMENTATION

Integrate into the existing Leave Type and Leave Settings interface.

Provide configurable sections:

1. General Pro-Rate Settings.
2. Contract Eligibility and Exclusions.
3. Monthly Accumulation.
4. Partial-Month Earning Rules.
5. Probation and Confirmation.
6. Joining and Exit Rules.
7. Negative Balance.
8. Policy Scope and Effective Dates.
9. Calculation Preview.

UI requirements:
- Clean and professional desktop design.
- Responsive mobile design.
- Reusable React and TypeScript components.
- Dynamic fields based on selected options.
- Searchable contract type selection.
- Add/edit/delete earning rules.
- Clear validation.
- Consistent existing HRM design system.

## PHASE 9: CALCULATION PREVIEW

Allow HR to preview calculations without modifying actual balances.

Display:
- Employee information.
- Joining date.
- Probation period.
- Confirmation date.
- Applicable policy and version.
- Monthly accrual breakdown.
- Pending probation entitlement.
- Retroactive entitlement.
- Available leave balance.
- Partial-month calculation explanation.

Include a clear distinction between pending entitlement and credited entitlement.

## PHASE 10: SCHEDULED ACCRUAL AND AUTOMATION

Implement an automated monthly accrual process.

Requirements:
- Process eligible employees.
- Support pending probation accrual.
- Credit eligible confirmed employees.
- Process confirmation events.
- Respect employee joining and exit dates.
- Prevent duplicate transactions.
- Handle job failures and safe retries.
- Maintain audit logs.
- Avoid double accrual when scheduled jobs and confirmation events overlap.

Use database transactions and idempotency constraints.

## PHASE 11: AUTOMATED TESTING

Test:

- Full-month accrual.
- Partial-month accrual.
- Joining on day 1.
- Joining on day 15.
- Joining on day 21.
- Exit on day 15.
- Exit on day 21.
- Probation exclusion.
- Retroactive probation confirmation.
- Confirmation event processed twice.
- Employee exiting before confirmation.
- Excluded contract types.
- Different company and branch policies.
- Policy version changes.
- Negative balance restrictions.
- Concurrent leave requests.
- Duplicate monthly accrual.
- Rounding and decimal precision.

## PHASE 12: FINAL DELIVERY

Deliver:

1. Database migrations.
2. Backend calculation services.
3. API endpoints.
4. Frontend policy configuration.
5. Calculation preview.
6. Automated accrual process.
7. Employee balance integration.
8. Audit and transaction history.
9. Automated tests.
10. Technical documentation.

Report completed work, changed files, migration requirements, test results, and unresolved business decisions.

IMPORTANT:
- Do not guess missing business rules.
- Do not hardcode company-specific policies.
- Do not duplicate existing HRM functionality.
- Do not modify production balances without authorization.
- Inspect before implementing.
- Implement in phases.
- Preserve existing functionality.

FINAL EXPECTED RESULT:

A reusable, fully dynamic Annual Leave Pro-Rate Engine where HR controls monthly entitlement, partial-month earning, probation eligibility, retroactive accumulation, joining and exit calculations, and negative balance rules through database-backed policy configuration.

The calculation engine must support different HR policies without requiring source-code changes for ordinary policy updates.