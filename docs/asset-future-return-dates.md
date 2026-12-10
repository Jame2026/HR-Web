# Asset returns dated in the future (2027)

**Status:** Open, not fixed yet
**Found:** 10 Dec 2026
**Module:** Assets (Return Asset, History, Asset Movement)

## Problem

Two asset returns have a return date in December 2027, one year in the future. They show at the top of Asset History because it sorts by date.

## Affected records

| Record id (`audit_logs.id`) | Asset | Asset tag | Employee | Assigned | Return date saved | Entered (Cambodia time) | Entered by |
|---|---|---|---|---|---|---|---|
| `85b2e3db-7a7b-466e-ae17-be62bb10b9c1` | Latitude 5440 | `LAP-SET-0002` | Thorng Dararithy | 05 Dec 2026 | **11 Dec 2027** | 05 Dec 2026, 10:14 | `090959206@phone.hrmsystem.local` |
| `48b77f6c-867b-43e8-bbb1-cfbb08da3163` | DEL 3456 | `234567890` | Tester Account | not recorded | **07 Dec 2027** | 05 Dec 2026, 08:28 | `090959206@phone.hrmsystem.local` |

- The DEL 3456 asset is soft-deleted.
- Both were entered on the morning of 5 Dec 2026 by the Koeuk Account Tester login, so they are most likely test entries where the wrong year was picked.

## Where the data is stored

- Database: PostgreSQL, the `DATABASE_URL` in `.env`.
- Table: `public.audit_logs`, which holds every asset history event (Created, Updated, Assigned, Returned, Status Change).
- Each row has `module = 'it'`, `entity_type = 'it_asset'` and `action = 'Returned'`.
- `entity_id` links to the asset in `it_assets.id`.
- The wrong date is in the JSON column **`metadata.effective_date`**: `2027-12-11` and `2027-12-07`.
- `created_at` is when the record was entered. `actor_name` is who entered it.

## Why it was allowed

The backend only checks that a return date is not **before** the assignment date, in `backend/modules/it-management/assets/services/it-asset.service.ts`:

```ts
if (action === 'Returned' && assignedDate && effectiveDate < assignedDate) {
    throw new ValidationError('Return date cannot be before the assignment date');
}
```

Nothing rejects a date **after today**. The date picker in the Return form also allows future dates.

## Fix options for the two records

| Option | New dates | Note |
|---|---|---|
| A. Fix the year only | 11 Dec 2026 and 07 Dec 2026 | 11 Dec 2026 may still be in the future when this is fixed |
| **B. Use the entry date (recommended)** | 05 Dec 2026 for both | Matches when they were actually entered; not before the Latitude assignment |
| C. Confirm with the user who entered them | as confirmed | Best if these were real returns |

Make the change through the app's record edit (Return Asset → record → Edit), not with a direct database update. The edit adds a `Record Updated` history entry, which keeps the audit trail. The DEL 3456 asset is deleted, so its record may need to be fixed by a developer through the same record-edit service.

## Prevent it from happening again

1. **Backend:** reject `effective_date` later than today for Assigned, Returned and Status Change, in `it-asset.service.ts` (and the record-edit path in `asset-record-mutations.ts`). Use Cambodia time (`Asia/Phnom_Penh`) for "today".
2. **Frontend:** set the date picker's maximum to today in the Assign, Return and Change Status forms.
3. **Test:** add a unit test that a return dated tomorrow is rejected.

## How to find other future-dated records

```sql
SELECT id, action, created_at, actor_name, metadata->>'effective_date' AS effective_date
FROM public.audit_logs
WHERE module = 'it'
  AND (metadata->>'effective_date')::date > CURRENT_DATE
ORDER BY created_at;
```
