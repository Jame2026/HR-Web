---
name: schema-analyzer
description: Analyze the HRM System Prisma schema to understand all database tables, relationships, domains, and data flow. Use when building features, writing queries, creating migrations, designing APIs, or understanding the data model. This skill contains a pre-built catalog of all 80+ models grouped by business domain with their relationships and field summaries.
---

# Schema Analyzer — HRM System Database Reference

This skill provides instant access to the complete HRM System data model. Use it whenever you need to:
- Build a new feature and need to know which tables are involved
- Write a Prisma query and need field names, types, and relations
- Create a migration and need to understand the existing schema
- Design an API and need to know what data is available
- Trace data flow across modules

## Schema Location

- **Prisma schema**: `backend/prisma/schema.prisma` (3,303 lines, 80+ models)
- **Database**: PostgreSQL via Supabase with Row Level Security (RLS)
- **Schemas**: `auth` (Supabase auth tables) and `public` (application tables)
- **ORM**: Prisma 6 with `prisma-client-js` generator

---

## Domain Model Catalog

### 🏢 Domain 1: Authentication & Access Control (schema: `auth` + `public`)

#### Core Auth Tables (Supabase-managed, schema: `auth`)
| Model | Purpose | Key Fields |
|---|---|---|
| `users` | Auth user accounts | id (UUID), email, phone, encrypted_password, raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous |
| `sessions` | Active login sessions | id, user_id → users, factor_id, aal (aal1/aal2/aal3), not_after, ip, user_agent |
| `refresh_tokens` | JWT refresh token rotation | id, token, user_id, session_id → sessions, revoked, parent |
| `identities` | OAuth/SSO identity links | provider_id, provider, user_id → users, identity_data (JSON), email |
| `mfa_factors` | MFA devices (TOTP, WebAuthn, phone) | id, user_id → users, factor_type, status, secret, phone, web_authn_credential |
| `mfa_challenges` | Active MFA verification attempts | id, factor_id → mfa_factors, otp_code, web_authn_session_data |
| `mfa_amr_claims` | Authentication method references | session_id → sessions, authentication_method |
| `mfa_recovery_code_sets` / `mfa_recovery_codes` | MFA backup codes | user_id, mfa_factor_id, code_hash, consumed_at |
| `one_time_tokens` | Email/phone verification tokens | user_id → users, token_type (enum), token_hash, relates_to, expires_at |
| `flow_state` | OAuth flow state tracking | user_id, auth_code, provider_type, code_challenge |
| `schema_migrations` | Supabase auth migration versions | version |
| `audit_log_entries` | Supabase auth audit logs | id, payload (JSON), ip_address |

#### OAuth Server (schema: `auth`)
| Model | Purpose | Key Fields |
|---|---|---|
| `oauth_clients` | Registered OAuth clients | id, client_secret_hash, redirect_uris, grant_types, client_type (public/confidential) |
| `oauth_authorizations` | Authorization grants | authorization_id, client_id → oauth_clients, user_id → users, scope, response_type, status (pending/approved/denied/expired) |
| `oauth_consents` | User OAuth consent grants | user_id → users, client_id → oauth_clients, scopes |
| `oauth_client_states` | PKCE state tracking | provider_type, code_verifier |
| `custom_oauth_providers` | External OAuth/OIDC providers | identifier, client_id, client_secret, scopes, attribute_mapping, discovery_url |

#### SSO/SAML/SCIM (schema: `auth`)
| Model | Purpose | Key Fields |
|---|---|---|
| `sso_providers` | SSO provider configs | id, resource_id, disabled |
| `sso_domains` | Domains mapped to SSO | domain, sso_provider_id |
| `saml_providers` | SAML configs | entity_id, metadata_xml, sso_provider_id |
| `saml_relay_states` | SAML relay state | request_id, for_email, redirect_to |
| `scim_tokens` | SCIM provisioning tokens | token_hash, prefix, expires_at |
| `scim_users` | SCIM-provisioned users | user_name, external_id, active, resource (JSON) |

#### WebAuthn — Auth Layer (schema: `auth`)
| Model | Purpose | Key Fields |
|---|---|---|
| `auth_webauthn_challenges` | WebAuthn auth challenges | user_id → users, challenge_type, session_data, expires_at |
| `auth_webauthn_credentials` | WebAuthn auth credentials | user_id → users, credential_id, public_key, sign_count |

#### Application Auth (schema: `public`)
| Model | Purpose | Key Fields |
|---|---|---|
| `email_otps` | Email OTP verification | user_id → users, email, otp_hash, attempts, verified, expires_at |
| `user_sessions` | App-level sessions (local auth) | user_id → users, refresh_token_hash, expires_at, revoked_at |
| `auth_tokens` | Purpose-based auth tokens | user_id → users, purpose, token_hash, expires_at, used_at |
| `app_roles` | Application roles with granular permissions | name, is_admin, allowed_modules[], branch_id, work_location_id, 25+ permission booleans |
| `user_role_assignments` | User ↔ role bindings | user_id → users, email, role_id → app_roles |
| `password_reset_requests` | Admin password reset workflow | user_id → users, email, status, acted_by, reset_token_hash |
| `rate_limits` | API rate limiting | key, created_at |

#### WebAuthn — Employee Layer (schema: `public`)
| Model | Purpose | Key Fields |
|---|---|---|
| `public_webauthn_challenges` (mapped: `webauthn_challenges`) | Employee WebAuthn challenges | employee_id → employees, challenge, purpose, expires_at |
| `public_webauthn_credentials` (mapped: `webauthn_credentials`) | Employee WebAuthn credentials | employee_id → employees, credential_id, public_key, counter |

---

### 👤 Domain 2: Employees & Organization

#### Employee Core
| Model | Purpose | Key Fields |
|---|---|---|
| `employees` | **Central entity** — 100+ fields | id, first_name, last_name, email, phone, kh_name, gender, date_of_birth, branch_id → branches, status, employee_code, position, department, division, shift_id → shifts |
| | Personal | nationality, blood_group, religion, marital_status, national_id_number, title, display_name, foreign_name, is_resident |
| | Financial | basic_salary, bank_accounts (JSON[]), bank_account_number, bank_name, tax_method, employee_tax_number, payroll_structure, rate_items (JSON[]), tax_salary |
| | NSSF | nssf_number, nssf_joining_date, nssf_first_name_kh/latin, nssf_last_name_kh/latin, nssf_monthly_wage, nssf_status, register_nssf |
| | Documents | identifications (JSON[]), personal_attachments (JSON[]), payroll_attachments (JSON[]), documents (JSON[]), resume_url |
| | History (JSON arrays) | emergency_contacts, family_members, education_history, training_history, employment_history, achievement_history |
| | Employment | join_date, start_date, employment_type, contract_type, fdc_end_date, contract_effective_date, contract_end_date, hiring_status, employee_level, line_manager, head_of_department |
| | Relationships | reports_to → employees (self-ref), candidate_id → candidates, default_work_location_id → work_locations, shift_id → shifts |
| `employee_settings` | Global employee config | auto_employee_code_enabled/prefix/sequence, alert days for documents, field_info_config (JSON) |
| `employee_field_settings` | Per-field visibility/required config | field_key, field_label, is_required, is_enabled, display_order |
| `employee_rate_items` | Payroll rate item definitions | name (unique), default_amount, status, display_order |

#### Organization Structure
| Model | Purpose | Key Fields |
|---|---|---|
| `branches` | Companies/branches | id, name, location, lat/lng, geofence_radius_m, work times, company profile fields (company_name, registration_no, vat_no, etc.), attendance window times |
| `work_locations` | Sites within a branch | id, branch_id → branches, name, lat/lng, geofence_radius_m, work times, site_type, address fields |
| `departments` | Hierarchical departments | id, branch_id → branches, name, parent_department_id (self-ref), head_of_department_id → employees |
| `positions` | Job positions | id, branch_id → branches, name, tax_position, sort_order |
| `divisions` | Business divisions | id, branch_id → branches, name, code, head_of_division_id → employees |
| `employee_types` | Employment type categories | id, branch_id, name, remark, status, sort_order |
| `employee_levels` | Seniority/grade levels | id, branch_id, name, remark, status, sort_order |
| `contract_types` | Contract type definitions | id, branch_id, name, term, period_months, alert_days_before |

#### Employee Lifecycle
| Model | Purpose | Key Fields |
|---|---|---|
| `employee_movements` | Promotions, transfers, etc. | employee_id → employees, movement_type, effective_date, previous_values/new_values (JSON), document_url, created_by → users |
| `employee_exits` | Termination/resignation records | employee_id → employees, exit_type, last_working_day, reason_type, is_blacklisted, severance_pay_info |
| `exit_types` | Exit type definitions | name (unique), code, status |
| `exit_reason_types` | Exit reason definitions | name (unique), code, status |
| `warning_types` | Disciplinary warning categories | name (unique), alert_days_after, stop_alert_days |

---

### ⏰ Domain 3: Attendance & Scheduling

| Model | Purpose | Key Fields |
|---|---|---|
| `attendance_records` | Daily attendance | employee_id → employees, date, clock_in/out, break_in/out, status, late_minutes, early_leave_minutes, hours_worked, lat/lng for in/out, shift_id → shifts, work_location_id |
| `shifts` | Shift definitions | name, branch_id, start_time/end_time, shift_date, capacity, working_days[], code, time_table (JSON), tolerance_rules (JSON), is_overnight |
| `shift_assignments` | Employee ↔ shift links | shift_id → shifts, employee_id → employees, status |
| `schedule_templates` | Weekly schedule patterns | title, site_id → work_locations, monday-sunday (shift codes or "OFF"), days (JSON) |
| `schedule_template_assignments` | Template ↔ employee | template_id → schedule_templates, employee_id → employees |
| `overtime_records` | Overtime requests/records | employee_id, branch_id, overtime_type, from_date, to_date, time_in/out, overtime_hours, status, approved_by → employees |
| `time_requests` | Clock-in/out correction requests | employee_id, date, request_type (in/out), requested_time_in/out, reason, status, approver_id → employees |
| `biometric_devices` | ZKTeco biometric terminals | device_serial (unique), device_ip, branch_id, work_location_id, status, user/fingerprint/log counts |
| `biometric_device_commands` | Pending device commands | device_serial, command, status (pending/sent/completed) |
| `biometric_raw_logs` | Raw biometric punch data | device_serial, biometric_user_id, punch_time, punch_state, processed, attendance_record_id |
| `terminal_device_identifications` | Mobile device registration | employee_id, device_uuid (unique), device_label, os, status (pending/approved) |

---

### 🏖️ Domain 4: Leave & Holidays

| Model | Purpose | Key Fields |
|---|---|---|
| `leave_requests` | Leave applications | employee_id → employees, leave_type, start_date, end_date, days (float), period (daily/half/hourly), start_minute, end_minute, status |
| `leave_types` | Leave type definitions | code (unique), name, period_type, rate, is_unpaid, eligible_for, excluded_contract_types[], require_attachment |
| `leave_type_policies` | Default leave quotas | type (PK), default_days |
| `leave_entitlement_rules` | Entitlement rule sets | code (unique), name, leave_type_codes[], target_criteria (JSON) |
| `leave_approval_flows` | Per-unit approval workflows | unit_id (unique), steps (JSON), apply_to (JSON: positions, departments, employee_types) |
| `leave_approval_groups` | Grouped approval configs | flow_name, sites[], departments[], positions[], employee_types[], steps (JSON) |
| `holidays` | Public holidays | date, name, local_name, year, is_paid, branch_id |
| `holiday_types` | Holiday categories | code (unique), name, is_default |

---

### 💰 Domain 5: Payroll & Finance

| Model | Purpose | Key Fields |
|---|---|---|
| `payroll_runs` | Payroll batch runs | period, department, total_base/bonus/deductions/net, employee_count, status (draft/submitted/approved), branch_id |
| `payroll_records` | Per-employee payroll | employee_id → employees, month, base_salary, bonus, deductions, gross_pay, net_pay, status |
| `payroll_approvals` | Payroll approval chain | run_id → payroll_runs, approver_name, approver_role, status, notes |
| `branch_payroll_policies` | Branch payroll config | branch_id (unique), pay_cycle, pay_day, cutoff_day, overtime_rate, tax/SS/health rates, currency |
| `expense_records` | Expense claims | category, branch_id, amount, date, status, description, submitted_by |
| `branch_finance_policies` | Branch finance rules | branch_id (unique), monthly_budget_limit, auto_approve_threshold, receipt_required_above, allowed_categories[] |
| `benefit_plans` | Employee benefit plans | name, provider, type, coverage_amount, employee_contribution, branch_id |
| `benefit_enrollments` | Employee ↔ benefit plan | plan_id → benefit_plans, employee_id → employees, status |

---

### 🧑‍💼 Domain 6: Recruitment & Onboarding

| Model | Purpose | Key Fields |
|---|---|---|
| `hiring_requests` | Hiring requisitions | title, department, branch_id, headcount, employment_type, salary_min/max, status, 4-level approval (branch/HR/admin/chairman), jd fields |
| `job_postings` | Published job ads | title, department, branch_id, requirements[], salary range, status, closing_date |
| `job_description_templates` | Reusable JD templates | title, department, job_summary, responsibilities, requirements, qualifications |
| `candidates` | Applicant records (60+ fields) | full_name, email, phone, stage, rating, resume_url, skills[], languages[], job_posting_id, assigned_recruiter_id, kh_name, hiring_info (JSON) |
| `candidate_applications` | Application per job posting | candidate_id, job_posting_id, stage, outcome |
| `candidate_approvals` | Candidate approval forms | candidate_id, form_number, status, interview_panels (JSON), signatories (JSON) |
| `interviews` | Interview scheduling | candidate_id → candidates, interviewer_id → employees, scheduled_at, type, score, feedback |
| `offer_letters` | Job offers | candidate_id, job_title, base_salary, probation_salary, status (salary_proposal → issued → accepted/declined), multi-level approval |
| `employment_contracts` | Employment contracts | candidate_id, contract_number, contract_type, start_date, monthly_salary, 3-level approval (HR/director/chairwoman) |
| `onboarding_requests` | Onboarding process tracking | employee_id, stage, status |
| `onboarding_checklist_tasks` | Onboarding task checklist | onboarding_request_id, task_name, category, assigned_to, completed |
| `onboarding_documents` | Onboarding document collection | onboarding_request_id, employee_id, document_name, status, file_url |
| `offboarding_requests` | Offboarding process | employee_id, last_day, reason, status |
| `offboarding_tasks` | Offboarding task checklist | offboarding_id, title, type, assignee, status |

---

### 🔔 Domain 7: Notifications & Announcements

| Model | Purpose | Key Fields |
|---|---|---|
| `notifications` | In-app notifications | title, message, type, source, is_read, recipient_user_id, entity_id, branch_id |
| `announcements` | Company announcements | title, content, category, priority, pinned, visible_to, published_at, view_count, branch_id |
| `announcement_acknowledgements` | Read receipts | announcement_id → announcements, user_id, accepted_at |
| `fcm_tokens` | Firebase push notification tokens | user_id, token, device_type |
| `telegram_reminder_deliveries` | Telegram reminder queue | employee_id, reminder_type, scheduled_at, status, error |

---

### 📄 Domain 8: Documents & Storage

| Model | Purpose | Key Fields |
|---|---|---|
| `documents` | Uploaded documents | title, category, file_name, file_url, file_size_kb, file_type, version, visibility, tags[], is_template, branch_id |
| `document_folders` | Folder hierarchy | id (string PK), label, icon, color, bg, parent_id (self-ref), is_system, branch_id |

---

### 🏠 Domain 9: Meetings & Training

| Model | Purpose | Key Fields |
|---|---|---|
| `meeting_rooms` | Conference rooms | name, capacity, floor, branch_id, amenities[], image_url, color |
| `room_bookings` | Room reservations | room_id → meeting_rooms, booked_by → employees, date, start_time, end_time, status (pending/approved/cancelled), approved_by |
| `training_courses` | Training programs | title, category, duration_hours, instructor, format, scheduled_date, branch_id |
| `training_enrollments` | Employee ↔ course | course_id → training_courses, employee_id → employees, progress, score, certificate_issued |

---

### 📊 Domain 10: Performance & Tasks

| Model | Purpose | Key Fields |
|---|---|---|
| `performance_reviews` | Periodic reviews | employee_id, reviewer_id, year, quarter, scores (overall/communication/teamwork/technical/leadership), status |
| `performance_goals` | Employee goals | employee_id, title, target_date, progress, status |
| `tasks` | Task assignments | title, assigned_to/by → employees, status (todo/in_progress/done), priority, due_date, work location fields for outside work |
| `task_activities` | Task activity log | task_id, actor_id, action, field, old_value, new_value |

---

### 🚗 Domain 11: Missions & Working Outside

| Model | Purpose | Key Fields |
|---|---|---|
| `missions` | Official missions | employee_id, assigned_by, mission_type, mission_for, from_date, to_date, total_days, team_employee_ids (JSON), status, priority |
| `working_outside` | External work records | employee_id, assigned_by, work_type, work_date, status, work_status, GPS check-in/out fields with lat/lng/accuracy/address/image |

---

### 👤 Domain 12: Employee Relations

| Model | Purpose | Key Fields |
|---|---|---|
| `disciplinary_records` | Disciplinary actions | employee_id, type, title, severity, incident_date, warning_type/date, PIP fields (start/end/goals), document_url |
| `complaints_suggestions` | Employee feedback | employee_id, type, target_to, subject, details, status, show_identity, target_category |

---

### 💻 Domain 13: IT Management

| Model | Purpose | Key Fields |
|---|---|---|
| `it_assets` | Hardware/software assets | name, asset_tag, type, employee_id, serial_number, status (inventory/assigned/retired), price, photo_url |
| `it_tickets` | IT support tickets | title, requester_name, priority, status (open/in_progress/resolved), category |
| `tools` | Software/tool directory | name, description, icon, category, status |
| `tool_assignments` | Tool ↔ employee links | tool_id → tools, employee_id → employees |
| `tool_usages` | Tool usage logs | tool_id → tools, employee_id → employees, action, metadata |
| `unity_apps` | Integrated applications | name, category, integration_url, monthly_cost |
| `app_access` | App ↔ employee access | app_id → unity_apps, employee_id → employees, access_level |
| `app_usage_logs` | App usage tracking | app_id → unity_apps, employee_id, action, duration_minutes |

---

### 🔧 Domain 14: System & Audit

| Model | Purpose | Key Fields |
|---|---|---|
| `audit_logs` | Application audit trail | module, action, entity_type, entity_id, actor_name, actor_role, description, metadata (JSON), branch_id |
| `system_settings` | Key-value system settings | key (unique), value, type |
| `work_logs` | Employee work activity logs | employee_id, log_date, activity, start_time, end_time, notes |

---

## Key Relationship Patterns

### Central Entity: `employees`
The `employees` model is the hub — nearly every domain table has a foreign key to it. Relations include:
- Attendance records, leave requests, payroll records
- Shift assignments, schedule templates
- Performance reviews, tasks, training enrollments
- IT assets, tool assignments, room bookings
- Disciplinary records, complaints, missions
- Onboarding/offboarding, candidate links

### Multi-tenant via `branches`
Most tables have an optional `branch_id → branches` FK, enabling multi-company/branch data isolation combined with RLS.

### Soft Deletes
Most tables use `deleted_at`/`deleted_by` for soft deletion.

### Audit Pattern
`created_at`, `updated_at`, and often `deleted_at`/`deleted_by` on most models.

### JSON Columns for Nested Data
Several tables store arrays of objects in JSON columns (e.g., `employees.emergency_contacts`, `employees.bank_accounts`, `candidates.documents`).

---

## Instructions for Agents

1. **Read this file first** when working on any feature that touches the database.
2. **Check the domain catalog** to identify which tables you need.
3. **Follow existing patterns** — use soft deletes, branch scoping, RLS, and audit fields.
4. **Always verify against the live schema** (`backend/prisma/schema.prisma`) before writing migrations, as this catalog is a reference snapshot.
5. **Use branch_id filtering** for multi-tenant queries unless the query is explicitly global.
6. **Respect RLS** — most public-schema tables have row-level security policies.
7. **Check for JSON column patterns** before adding new tables — some data (like employee history) is stored as JSON arrays within the `employees` table.
