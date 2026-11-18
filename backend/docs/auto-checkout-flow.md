# Automatic checkout API

Enable/disable controls and distance settings are available in **Settings → Notifications → Attendance Distance Alerts**, with company defaults and branch/site overrides. The old Auto Check-Out settings tab and cutoff controls have been removed. Working Hours is maintained separately.

## Location updates

Send authenticated `POST /api/v1/attendance/geofence/ping` every 15–30 seconds while location is available:

```json
{
  "latitude": 11.57,
  "longitude": 104.92,
  "accuracy": 5,
  "timestamp": 1794992400000
}
```

Use the actual values from `GeolocationPosition.coords` and `GeolocationPosition.timestamp` (Unix milliseconds). The server derives the employee from authentication. Do not send employee IDs or calculated punch times.

From **each employee's daily shift end in the system timezone**, with the default 100m office radius:

| Distance from the employee's office/site coordinates | Behavior |
| --- | --- |
| Below 50m | Stay checked in; reset departure notifications |
| 50m to below 80m | First notification, once per departure |
| 80m through 100m | Second notification, once per departure |
| Confirmed beyond 100m | Immediately auto checkout; save the server time when this exit is detected |

No waiting period or dependency on seeing earlier thresholds. A GPS jump directly beyond the configured radius automatically checks out after the shift ends. Timing uses all same-day assignments (the latest end), otherwise the employee's schedule template (last time window), otherwise office working hours. For example, a 07:00–16:00 shift starts these rules at 16:00, and a 09:00–19:00 shift starts them at 19:00. Legacy `auto_checkout_time` keys do not control this flow. Site coordinates and the existing site/branch `geofence_radius_m` determine the office zone; no duplicate checkout-radius setting is introduced.

A fix must be no older than 60 seconds and no more than 5 seconds in the future. Accuracy must be between zero and the configured office radius. Automatic checkout additionally requires `distance - accuracy > radius` with a conservative 1cm numerical tolerance, so uncertain boundary fixes cannot close attendance. Notification thresholds use the measured distance.

## Configurable alert distances

Use the existing company settings API, `PUT /api/v1/settings/system` (requires company-wide settings access):

```json
{
  "entries": [{
    "key": "auto_checkout_alert_distances",
    "type": "json",
    "value": "{\"first_m\":50,\"second_m\":80}"
  }]
}
```

The UI can present two numeric fields and serialize them together into this JSON string, so the alert pair is saved atomically. Supported keys, in priority order:

1. `site_auto_checkout_alert_distances_<site-id>`
2. `bu_auto_checkout_alert_distances_<branch-id>`
3. `auto_checkout_alert_distances` (company default)

Both numbers must be finite, positive, and `first_m < second_m <= 100000`. At runtime, both must also be strictly below that employee's existing office radius. Malformed or incompatible saved settings skip automatic checkout and alerts rather than using an unsafe boundary. Choose compatible company values or set branch/site overrides when office radii differ.

With no override, alert distances default to **50% and 80% of the existing radius**: 100m gives 50m/80m; 200m gives 100m/160m. A null setting clears that override and inherits the next level. Changing distances or radius resets reminder deduplication for the new policy.

Read stored values through `GET /settings/system?keys=...`; the allowlisted `GET /reference/work-schedule-settings` also includes these non-secret keys. The Notifications settings panel reads and saves these keys, validates inherited distances against branch and site radii, and leaves unrelated notification preferences unchanged. This adds no new table or database column beyond the previously supplied notification-state migration.

Existing automatic-checkout enable settings remain respected (site override, then branch, then company). Overnight shifts, open outside-work assignments and active approved overtime remain excluded. Attendance must already have an open check-in for today. No check-ins or early-departure reasons are created by this feature.

The Notifications panel saves `auto_checkout_enabled` as the company default. Branch/site controls support enabled, disabled, or inheritance using `bu_auto_checkout_enabled_<branch-id>` and `site_auto_checkout_enabled_<site-id>`. Null inherits the next level. An explicit site or branch enable can override a disabled company default. Disabling a scope stops its automatic checkout and distance alerts; manual checkout remains available.

## Response

The normal API envelope wraps:

```json
{
  "checkedOutCount": 0,
  "processedRecords": 1,
  "skippedInsideGeofence": 1,
  "alert": {
    "mode": "checkout",
    "title": "Checkout Reminder (50m)",
    "message": "You are at least 50m from the office after your shift ended at 17:00. Going beyond 100m will automatically check you out."
  }
}
```

`alert` is null when no new event occurs. At automatic checkout, `checkedOutCount` is 1, `time` is the saved `HH:mm:ss`, and alert mode is `auto_checkout`. Refresh attendance after a successful checkout. Each event is also saved as an in-app notification for the authenticated user. No server push delivery to closed apps is implemented; fresh GPS must reach this endpoint.

The existing `POST /attendance/records/:id/auto-checkout` accepts the same position payload and delegates to these rules, scoped to that authenticated employee's record. The web geofence hook now calls it every 30 seconds while an office attendance record is open and the tab is visible. The server resolves the shift and enabled settings on every request. The frontend displays returned distance alerts even when no checkout is saved; it no longer gates requests on legacy cutoff times. Integrations may also use the record-independent ping endpoint above.

Apply `20261118100000_attendance_geofence_flow` before using the endpoint. It adds one table for notification deduplication, with RLS enabled and access through the backend only.
