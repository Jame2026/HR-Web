# Enterprise Human Resource Management System (HRMS)

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20%20(v24%20recommended)-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.1-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5.1-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-6.4-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

An enterprise-grade, multi-tenant Human Resource Management System (HRMS) built as a high-performance monorepo. The platform coordinates the entire employee lifecycle, hardware-level biometric attendance synchronization, multi-tier recruitment pipelines, leave management, payroll calculations, and hierarchical organizational governance.

---

## Table of Contents

**New developer?** Start with [prerequisites and access](#prerequisites--system-requirements), then follow the [local setup guide](#installation--quick-start).

1. [Architectural Overview](#architectural-overview)
2. [End-to-End Domain Matrix](#end-to-end-domain-matrix)
3. [Cross-Module Business Workflows](#cross-module-business-workflows)
4. [External & Hardware Integrations](#external--hardware-integrations)
5. [Monorepo Workspace Structure](#monorepo-workspace-structure)
6. [Technology Stack](#technology-stack)
7. [Prerequisites & System Requirements](#prerequisites--system-requirements)
8. [Installation & Quick Start](#installation--quick-start)
9. [Environment Configuration Reference](#environment-configuration-reference)
10. [Command Reference & Tooling](#command-reference--tooling)
11. [Agentic Skills & Engineering Tools](#agentic-skills--engineering-tools)
12. [Multi-Tenancy, Security & Governance](#multi-tenancy-security--governance)
13. [Production Deployment](#production-deployment)

---

## Architectural Overview

The system follows an npm-workspaces monorepo architecture with clean domain separation, strict TypeScript typings, and multi-tenant isolation via branch-level scoping and PostgreSQL Row Level Security (RLS).

```mermaid
flowchart TD
    subgraph Client["Frontend Client (Vite 6 + React 19 SPA)"]
        UI["Design System (Radix UI + Tailwind CSS)"]
        State["Redux Toolkit & React Router DOM 7"]
        i18n["Internationalization (EN / KH - Poppins & Hanuman)"]
    end

    subgraph Gateway["Express 5 Gateway & Routing"]
        Proxy["Vite Dev Proxy / Reverse Proxy"]
        Middleware["Auth Guards, CORS, Helmet, Rate Limiter"]
        RootRouter["Root API Mount (/api & /api/v1)"]
    end

    subgraph BackendModules["Modular Domain Layer (backend/modules/*)"]
        Controllers["Controllers (HTTP Request/Response Handling)"]
        Validators["Validators (Zod Schemas)"]
        Services["Services (Domain Logic & Orchestration)"]
        Repositories["Repositories (Prisma ORM Data Access)"]
    end

    subgraph Infrastructure["Infrastructure & Persistence"]
        DB[("PostgreSQL Database (Supabase RLS)")]
        MemoryCache[("In-Memory Response Cache")]
        S3Bucket[("S3 Object Storage (AWS / MinIO)")]
        BiometricTerminals["ZKTeco ADMS Biometric Terminals"]
        TelegramBot["Telegram Notification Webhook"]
    end

    Client -->|REST & WebAuthn| Gateway
    Gateway --> Controllers
    Controllers --> Validators
    Validators --> Services
    Services --> Repositories
    Repositories --> DB
    Services --> MemoryCache
    Services --> S3Bucket
    Services --> BiometricTerminals
    Services --> TelegramBot
```

### Architectural Principles
- **Clean Modular Pattern**: Each backend domain under `backend/modules/<domain>/` encapsulates its own `controllers`, `validators` (Zod), `services`, `repositories`, `policies`, and `routes`.
- **Branch-Scoped Multi-Tenancy**: The central `branches` model isolates all organization-bound records across entities (employees, departments, shifts, attendance, assets).
- **Dual API Mounting**: Both `/api` and `/api/v1` mount the authoritative root Express router (`backend/routes/index.ts`).
- **Strict Typing & Line Limits**: Monitored via `npm run type:all` and `npm run check:lines` to enforce maintainability and low cognitive complexity.

---

## End-to-End Domain Matrix

The application consists of 17 business domains supported by 80+ Prisma database models:

| # | Business Domain | Drawer Group & Frontend Path | Core UI & Business Capabilities | Backend Routes & Services | Database Models |
|---|---|---|---|---|---|
| **1** | **Authentication & Access** | `/login`, `/forgot-password`, `/reset-password` | Viewport-fitted responsive forms, 6-col OTP, WebAuthn Passkeys, role permission refresh | `/api/v1/auth`, `/api/v1/auth/admin` | `users`, `sessions`, `app_roles`, `user_role_assignments`, `email_otps`, `webauthn_*` |
| **2** | **Organization & Structure** | `System` (`/branches`), `Workforce` (`/org-chart`), `Operations` (`/unity-apps`) | Multi-branch configuration, GPS geofenced work sites, hierarchical interactive org chart | `/api/v1/organization` | `branches`, `work_locations`, `departments`, `positions`, `divisions`, `employee_types`, `employee_levels`, `contract_types` |
| **3** | **Employees & Self-Service** | `Core` (`/employees`, `/employees/settings`, `/self-service`) | 100+ field employee profiles, 108-col Excel export/import, A4 PDF/Word records, mobile check-in/out, personal leave/attendance hubs | `/api/v1/employees` | `employees`, `employee_settings`, `employee_field_settings`, `employee_rate_items` |
| **4** | **Employee Relations** | `Core` (`/change-statuses`, `/warnings`, `/complaints`), `Workforce` (`/performance`) | Movement audit table (2000px wide), disciplinary warnings, confidential anonymous complaints, quarterly performance reviews | `/api/v1/hr` | `employee_movements`, `disciplinary_records`, `warning_types`, `complaints_suggestions`, `performance_goals`, `performance_reviews` |
| **5** | **Lifecycle & Offboarding** | `Workforce` (`/onboarding`, `/offboard`), `Core` (`/exit`, `/exit/settings`) | New hire stage pipeline, onboarding checklist, offboarding task clearances, resignation/termination audits, severance pay | `/api/v1/onboarding`, `/api/v1/offboarding` | `onboarding_requests`, `onboarding_checklist_tasks`, `onboarding_documents`, `offboarding_requests`, `offboarding_tasks`, `employee_exits`, `exit_types` |
| **6** | **Recruitment & Hiring** | `Workforce` (`/hire`, `/hire/candidates/:id`) | Requisition tracking with 4-level signoff, candidate stage boards, interview scorecards, automated offer letters, contract generation | `/api/v1/recruitment` | `hiring_requests`, `job_postings`, `job_description_templates`, `candidates`, `candidate_applications`, `candidate_approvals`, `interviews`, `offer_letters`, `employment_contracts` |
| **7** | **Attendance & Terminals** | `Workforce` (`/attendance`, `/terminal/devices`, `/terminal/clock-locations`) | ZKTeco ADMS device push protocol, raw punch processor, monthly attendance matrices, shift schedules, mobile device UUID binding | `/api/v1/attendance`, `/api/v1/terminal`, `/api/v1/iclock` | `attendance_records`, `shifts`, `shift_assignments`, `schedule_templates`, `overtime_records`, `time_requests`, `biometric_devices`, `biometric_raw_logs`, `terminal_device_identifications` |
| **8** | **Leave & Holidays** | `Workforce` (`/leave`, `/holidays`) | Accrual entitlement engine, scoped multi-tier approval flows, holiday calendars, balance stats cards, fractional day calculation | `/api/v1/leaves`, `/api/v1/holidays` | `leave_requests`, `leave_types`, `leave_type_policies`, `leave_entitlement_rules`, `leave_approval_flows`, `leave_approval_groups`, `holidays`, `holiday_types` |
| **9** | **Missions & Remote Work** | `Mission CRM` (`/missions`, `/working-outside`) | Official business mission assignments, team deployments, GPS coordinate tracking, photo check-in validation | `/api/v1/missions`, `/api/v1/working-outside` | `missions`, `working_outside` |
| **10** | **Payroll, Finance & Benefits** | `Operations` (`/payroll-module`, `/finance`, `/benefits`, `/work-logs`) | Batch payroll execution, multi-stage approval, branch expense tracking, benefit enrollments, tax/NSSF contribution calculation | `/api/v1/payroll`, `/api/v1/finance`, `/api/v1/benefits`, `/api/v1/work-logs` | `payroll_runs`, `payroll_records`, `payroll_approvals`, `branch_payroll_policies`, `expense_records`, `branch_finance_policies`, `benefit_plans`, `benefit_enrollments` |
| **11** | **Meeting Rooms & Training** | `Workforce` (`/meeting-rooms`, `/training`) | Conference room booking calendar, conflict prevention with idempotency tokens, corporate training enrollments & progress tracking | `/api/v1/hr` | `meeting_rooms`, `room_bookings`, `training_courses`, `training_enrollments` |
| **12** | **IT Assets & Inventory** | `Operations` (`/it-management`, `/assets`, `/tools`) | Hardware/software inventory, asset tag tracking, lifecycle employee assignments, offboarding return clearances | `/api/v1/it/assets`, `/api/v1/it/tickets`, `/api/v1/tools` | `it_assets`, `it_tickets`, `tools`, `tool_assignments`, `tool_usages` |
| **13** | **Documents & Storage** | `Operations` (`/documents`) | Enterprise document repository, folder trees, pre-signed S3 download/upload URLs, access permission control | `/api/v1/storage`, `/api/v1/documents`, `/api/v1/document-folders` | `documents`, `document_folders` |
| **14** | **Announcements & Alerts** | `Core` (`/announcements`), `System` (`/notifications`), TopBar | Targeted broadcasts (All Staff, Management, Branch), read acknowledgements, Telegram reminder queue, Firebase web push | `/api/v1/announcements`, `/api/v1/notifications`, `/api/v1/notifications/telegram` | `announcements`, `announcement_acknowledgements`, `notifications`, `fcm_tokens`, `telegram_reminder_deliveries` |
| **15** | **Analytics & Dashboards** | `Core` (`/dashboard`, `/analytics`), `Insights` (`/reports`) | Executive KPI cards, Recharts visualizations, workforce analytics, consolidated headcount, turnover, and attendance reporting | `/api/v1/dashboard`, `/api/v1/analytics` | Aggregated models (`employees`, `attendance_records`, `leave_requests`, `payroll_records`) |
| **16** | **Master Reference Data** | System-wide cached lookups | Cached lookups for branches, sites, departments, positions, levels, leave types, and shifts with automatic cache busting | `/api/v1/reference`, `/api/v1/tools` | System reference entities |
| **17** | **System Admin & Audit** | `System` (`/admin`, `/recycle-bin`, `/settings`), `Insights` (`/audit-log`) | User management, granular 25+ permission flags, immutable audit trail with JSON diffs, soft-delete restoration, system health checks | `/api/v1/settings`, `/api/v1/audit-logs`, `/api/v1/recycle-bin`, `/api/v1/health` | `audit_logs`, `system_settings`, `users`, `app_roles` |

---

## Cross-Module Business Workflows

1. **Recruitment to Employment Handoff**:
   $$\text{Job Requisition} \longrightarrow \text{Candidate Pipeline} \longrightarrow \text{Interview \& Evaluation} \longrightarrow \text{Offer Letter} \longrightarrow \text{Contract Signoff} \longrightarrow \text{Employee Record Creation} \longrightarrow \text{Onboarding Checklist}$$
2. **Attendance to Payroll Pipeline**:
   $$\text{Biometric / Mobile Punch} \longrightarrow \text{Raw Log Validation} \longrightarrow \text{Daily Attendance Record} \longrightarrow \text{Overtime / Leave Adjustment} \longrightarrow \text{Monthly Payroll Run} \longrightarrow \text{Tiered Approval}$$
3. **Leave Processing**:
   $$\text{Leave Application} \longrightarrow \text{Accrual \& Balance Verification} \longrightarrow \text{Sequential Approval Flow} \longrightarrow \text{Attendance Calendar Synchronization} \longrightarrow \text{Cache Invalidation}$$
4. **Lifecycle Asset Clearance**:
   $$\text{Resignation / Exit Notice} \longrightarrow \text{Offboarding Clearance Tasks} \longrightarrow \text{IT Hardware \& Asset Return} \longrightarrow \text{Final Settlement / Severance} \longrightarrow \text{Account Archival}$$

---

## External & Hardware Integrations

### 1. ZKTeco ADMS Biometric Device Protocol
- Direct push-protocol communication with ZKTeco iClock/ADMS hardware terminals.
- Automatic device registration, ping heartbeats, and biometric command dispatching (`biometric_device_commands`).
- Real-time ingest into `biometric_raw_logs` with background normalization into `attendance_records` via `scripts/zkteco-sync-agent.mjs`.

### 2. WebAuthn & Passkeys (FIDO2)
- Hardware-backed, phishing-resistant biometric and security key authentication powered by `@simplewebauthn/browser` and `@simplewebauthn/server`.
- Supports dual authentication layers: application operators (`users`) and employee self-service (`employees`).

### 3. Telegram Attendance Reminder Queue
- Automated scheduling queue (`telegram_reminder_deliveries`) delivering check-in and check-out reminders via Telegram Bot webhook.
- Built-in deduplication and retry mechanics.

### 4. S3 Object Storage (AWS / MinIO)
- Pre-signed upload and download URLs via `@aws-sdk/s3-request-presigner`.
- Fine-grained ownership and tenant checks prior to file issuance.

### 5. High-Fidelity Custom Document Engines
- **108-Column Excel Engine (`.xlsx`)**: Custom streaming XML ZIP generator adhering to standard 108-column employee formatting with alternating header fills (`#F2F2F2` / `#DAE9F8`) and blank continuation rows for repeatable entities.
- **A4 Printable PDF Generator**: Uses an isolated browser printing layout with embedded **Hanuman** Khmer typography.
- **Word Document Generator (`.docx`)**: Generates structured 17-section employee dossier documents with Khmer complex-script support.
- *Policy Notice*: At the user's explicit request, **CSV exports are removed across all modules** in favor of verified XLSX, PDF, and Word exports.

---

## Monorepo Workspace Structure

```text
hrmsystem/
├── frontend/                               # Client SPA Workspace
│   ├── src/
│   │   ├── components/                     # Layout, Topbar, Sidebar, Navigation
│   │   ├── features/                       # 17 domain-driven feature modules
│   │   │   ├── attendance-scheduling/
│   │   │   ├── auth/
│   │   │   ├── biometric-devices/
│   │   │   ├── dashboard-analytics-reports/
│   │   │   ├── employees-hr/
│   │   │   ├── leave-holidays/
│   │   │   ├── recruitment-onboarding/
│   │   │   ├── self-service/
│   │   │   └── ...
│   │   ├── shared/components/              # Reusable design system (Radix primitives)
│   │   ├── locales/                        # Internationalization dictionaries (EN & KH)
│   │   └── router/                         # Route configuration & permission guards
│   ├── tests/                              # Node & integration test suites
│   ├── vite.config.ts                      # Vite configuration & backend proxy
│   └── package.json
│
├── backend/                                # Backend API Workspace
│   ├── middleware/                         # Security, authentication, error handling
│   ├── modules/                            # 17 modular business domains
│   │   ├── <domain>/
│   │   │   ├── controllers/                # HTTP route handlers
│   │   │   ├── validators/                 # Zod validation schemas
│   │   │   ├── services/                   # Business rules & workflows
│   │   │   ├── repositories/               # Prisma database queries
│   │   │   └── routes/                     # Express sub-routers
│   ├── prisma/
│   │   ├── schema.prisma                   # 80+ models, multi-schema setup (auth & public)
│   │   └── migrations/                     # Versioned migration history
│   ├── server.ts                           # Server bootstrap & background workers
│   └── package.json
│
├── scripts/                                # Maintenance & operational tools
│   ├── zkteco-sync-agent.mjs               # Biometric hardware sync agent
│   ├── backup-db-to-s3.mjs                 # PostgreSQL S3 backup automation
│   ├── restore-db-from-s3.mjs              # S3 backup restoration script
│   ├── sync-branch-env.mjs                 # Docker settings for the local-testing branch
│   ├── check-ui-translations.mjs           # i18n key parity checker
│   └── count-lines.mjs                     # Line-count limit enforcement
│
├── .agents/skills/                         # Agentic Engineering Skills (AI Tooling)
├── docker-compose.yaml                     # Production-grade hardened container stack
├── package.json                            # Root npm workspaces orchestrator
└── .env                                    # Local Vite settings (ignored by Git)
```

---

## Technology Stack

| Layer | Technologies & Libraries |
|---|---|
| **Frontend Framework** | React 19.1, TypeScript 5.7, Vite 6 |
| **Frontend UI & Styling** | Tailwind CSS 3.4, Radix UI Primitives, Lucide/Remix Icons, GSAP, Recharts |
| **State & Routing** | Redux Toolkit 2.x, React Router DOM 7 |
| **Internationalization** | i18next, Poppins (Latin) & Hanuman (Khmer) Typography |
| **Backend Framework** | Express 5.1, Node.js (v20+ / v24), TypeScript 5.7 |
| **ORM & Database** | Prisma 6.4, PostgreSQL 14+ (Supabase connection pooler & direct URL) |
| **Validation & Security** | Zod 4.x, Jose (JWT), Helmet, CORS, BCrypt, SimpleWebAuthn |
| **Caching & Background** | In-process memory cache, node-cron |
| **Storage & Exports** | AWS SDK S3, docx, pdfjs-dist, streaming XML XLSX generator |
| **Testing & Quality** | Jest 30, Supertest, Playwright, ESLint, SonarQube |

---

## Prerequisites & System Requirements

Use Git, **Node.js 24.x** (the version family used by the Docker build) and its bundled npm. Keep ports 3000 and 4000 available. The commands below work in PowerShell and Bash from the repository root after cloning.

Before starting the API, ask the project maintainer for the following items through the team's private channel.

- The branch to continue from and the latest task or pull request.
- A dedicated development database with sanitized data, its application and direct PostgreSQL URLs, and a test account with the right branch and role. The API starts background workers that can update attendance and employee records. Keep both URLs off production.
- Development storage or notification settings only if your task needs those integrations.

## Installation & Quick Start

### 1. Clone and install

```sh
git clone https://github.com/OPSSolution/hrmsystem.git
cd hrmsystem
git branch --show-current
node --version
npm --version
```

If work is already in progress, run `git fetch origin` and `git switch BRANCH_NAME` with the assigned branch name before installing. In an existing checkout, run `git status` first and preserve any local edits.

```sh
npm ci
```

The root [package.json](package.json) manages both workspaces. One install uses the committed lockfile for the frontend and backend.

### 2. Configure local files

Create **`.env`** beside the root `package.json` for browser settings. If the file already exists, merge only the settings you need. Vite exposes `VITE_*` values to the browser.

```dotenv
VITE_APP_URL=http://localhost:3000
VITE_API_BASE_URL=/api/v1
```

Create **`backend/.env`** beside `backend/package.json` for the API and Prisma. Replace the three placeholders before continuing. Both URLs must point to the same development database.

```dotenv
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000
DATABASE_URL="REPLACE_WITH_DEVELOPMENT_DATABASE_URL"
DIRECT_URL="REPLACE_WITH_DIRECT_DEVELOPMENT_URL"
AUTH_JWT_SECRET="REPLACE_WITH_LOCAL_SIGNING_SECRET"
# Optional: needed to copy fingerprints between terminals. 32 random bytes in base64:
# node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
DEVICE_TEMPLATE_KEY=
```

For a standalone local API, generate a signing secret once and paste the result into `backend/.env`.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Both files are ignored by Git. Keep credentials out of commits, screenshots and frontend variables.

### 3. Check the database

Use the provisioned database for normal onboarding. The [Prisma schema](backend/prisma/schema.prisma) uses both `auth` and `public`. An [early migration](backend/prisma/migrations/20260714164757_auth_and_realtime/migration.sql) expects `auth.users` and the `supabase_realtime` publication to exist. A blank PostgreSQL database needs those prerequisites or a prepared development baseline.

```sh
npm --prefix backend run prisma:generate
cd backend
npx prisma migrate status
cd ..
```

Check the database name and host in the Prisma output. If the schema is up to date, continue. If only committed migrations are pending on **your own disposable development database**, run `npx prisma migrate deploy` from `backend/` and repeat the status check. For a shared database, missing migration history or diverged migrations, confirm the baseline with the maintainer before making changes. Avoid resets and seeds during onboarding.

### 4. Start and verify

```sh
npm run dev
```

Keep this terminal open. To debug each service separately, run `npm run dev:backend` and `npm run dev:frontend` in two terminals from the root. The backend regenerates Prisma Client before starting.

| Check | Expected result |
|---|---|
| [API health](http://localhost:4000/health) | HTTP 200 and `healthy` confirm Express is running. |
| [Database readiness](http://localhost:4000/health/ready) | HTTP 200, `ready` and `connected` confirm the database responds. |
| [Vite proxy](http://localhost:3000/health/ready) | The same readiness response reaches the browser through Vite. |
| [HRMS](http://localhost:3000) | Sign in with the test account and open the assigned module. Confirm the expected branch and role before editing records. |

Stop the servers with Ctrl+C. Restart them after changing environment files.

### 5. Continue development

Start with the feature in [frontend/src/features](frontend/src/features) and its API in [backend/modules](backend/modules). For example, the Missions UI lives in [frontend/src/features/missions](frontend/src/features/missions). Check the existing service calls before changing a form or response shape.

On subsequent checkouts, rerun `npm ci` when the lockfile changes and repeat the database check when migrations change. Before handing off work, run the relevant module tests and the following checks from the root.

```sh
npm run type:all
npm run lint
git diff --check
git status --short
```

Include the branch, changes, checks run and any remaining setup or migration steps in your handoff.

### Common setup problems

| Symptom | What to check |
|---|---|
| Prisma cannot find a URL | Set both URLs in `backend/.env` and run Prisma from `backend/`. |
| Health works but readiness returns 503 | Check database access, VPN requirements and the host in the application URL. An exported `DB_HOST` activates separate database settings. |
| The UI cannot reach the API | [Vite](frontend/vite.config.ts) proxies `/api` and `/health` to port 4000. Clear any shell-wide `PORT` override and check which port Vite printed. |
| Sign-in fails after changing configuration | Check `AUTH_JWT_SECRET`, restart the API and sign in again with the development account. |
| Startup reports missing `local-testing` files | On that branch, obtain both ignored Docker configuration files described below. |

---

## Environment Configuration Reference

[Backend configuration](backend/config/env.ts) reads exported variables first, then `backend/.env`, then the root `.env`. Leave `DB_HOST` unset when using `DATABASE_URL`. The [frontend API client](frontend/src/shared/lib/apiClient.ts) defaults to `/api/v1`.

The [branch helper](scripts/sync-branch-env.mjs) runs before `npm run dev`. Only on `local-testing`, it copies `.env.docker.local-testing` and `backend/.env.docker.local-testing` to `.env.docker.local` in their respective directories, overwriting those destinations. On other branches it leaves local files unchanged.

Optional integrations use these backend settings. Keep real notification destinations disconnected during local testing.

| Feature | Variables |
|---|---|
| S3-compatible storage | `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` |
| MinIO | `MINIO_ENDPOINT`, `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`. Leave `S3_ENDPOINT` and `S3_BUCKET` unset to select MinIO. |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET` |

---

## Command Reference & Tooling

### Monorepo Root Scripts

| Command | Action |
|---|---|
| `npm run dev` | Launch frontend and backend concurrently via `concurrently` |
| `npm run build` | Generate Prisma client and compile both frontend and backend |
| `npm run type:all` | Run TypeScript type checks across both workspaces (`tsc --noEmit`) |
| `npm run lint` | Execute ESLint with `--max-warnings 0` |
| `npm run check:lines` | Verify that code files conform to project line-limit thresholds |
| `npm run test:modules` | Run modular test runner across backend modules |
| `npm run test:e2e:frontend` | Execute Playwright end-to-end tests |
| `npm run sync:env` | Copy Docker environment files on the `local-testing` branch only |
| `npm run zkteco:sync` | Start the ZKTeco biometric sync agent daemon |
| `npm run backup:s3` | Execute automated PostgreSQL database backup to S3 |
| `npm run restore:s3` | Restore database snapshot from S3 |

### Frontend Scripts (`frontend/`)

| Command | Action |
|---|---|
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Compile optimized production bundle to `frontend/dist` |
| `npm run type-check` | Run client-side TypeScript checking (`tsconfig.app.json`) |
| `npm run test` | Run frontend unit/integration tests with Node test runner |
| `npm run check:i18n` | Validate translation key parity between English and Khmer |

### Backend Scripts (`backend/`)

| Command | Action |
|---|---|
| `npm run dev` | Start backend with hot reload using `tsx watch` |
| `npm run build` | Generate Prisma client and compile TypeScript to `backend/dist` |
| `npm run type-check` | Run server-side TypeScript checking |
| `npm run test:http` | Run full HTTP API test suite |
| `npm run test:employees` | Run employee domain Jest test suite |
| `npm run test:auth` | Run authentication test suite |
| `npm run test:relations` | Run employee relations test suite |
| `npm run prisma:generate` | Re-generate Prisma Client from `schema.prisma` |
| `npm run prisma:migrate` | Run `prisma migrate dev` when authoring migrations on an isolated development database |
| `npm run prisma:studio` | Launch Prisma Studio web visualizer |

---

## Agentic Skills & Engineering Tools

The repository contains specialized engineering skills under `.agents/skills/` designed for AI agents and developers:

- **`schema-analyzer`**: Instant catalog of all 80+ Prisma database models across 14 domains with relationships, indices, and field definitions.
- **`memory`**: Project knowledge base maintained in SQLite (`memory.db`) with generated markdown exports (`memory.md`).
- **`code-analyzer`**: Evidence-based architecture and dependency tracer for assessing cross-module impacts.
- **`code-reviewer`**: Automated change-set auditor ordered by finding severity (Critical, High, Medium, Low).
- **`live-coding`**: Pair-programming workflow for small, verified iterations with test verification.
- **`sonarqube-fixer`**: Triage and resolve SonarQube quality gate issues, maintainability smells, and vulnerabilities.
- **`modern-web-guidance`**: Front-end architectural best practices for modern HTML/CSS, accessibility, and web standards.
- **`ui-generator`**: Design-system compliant component and view generator.

---

## Multi-Tenancy, Security & Governance

1. **Role-Based Access Control (RBAC)**:
   - Configured in `app_roles` with over 25 granular boolean permissions (e.g. `can_manage_employees`, `can_approve_payroll`, `can_export_data`).
   - Supports permission-guarded routes on both client (`RequireModule`) and backend (`requirePermission`, `requireRole`).
2. **Multi-Tenancy & Data Scoping**:
   - Every major business record references a `branch_id`.
   - Backend repositories enforce branch scoping and ownership checks, reinforced by PostgreSQL Row Level Security (RLS).
3. **Immutable Audit Trails**:
   - System-wide audit log (`audit_logs`) recording the actor (`user_id`), target entity, action, and JSON snapshot diffs.
4. **Export & Import Governance**:
   - **XLSX Import Policy**: Enforces strict creation of new employees only; existing Employee IDs are rejected rather than overwritten to preserve movement history.
   - **No CSV Downloads**: Export mechanisms are strictly restricted to audited XLSX, PDF, and DOCX formats.

---

## Production Deployment

### Docker Containerization

The project includes a hardened production `Dockerfile` and `docker-compose.yaml` with two containers, routed by an external nginx:

| Container | Image | Host port | nginx routes |
| --- | --- | --- | --- |
| `Hrsystem-Frontend` | `hrsystem-frontend` | `127.0.0.1:3002` (`HTTP_PORT`) | `/` |
| `Hrsystem-API` | `hrsystem-api` | `127.0.0.1:4000` (`API_PORT`) | `/api`, `/iclock`, `/health`, `/api-docs` |

```bash
docker compose build api
docker compose build frontend
docker compose up -d
```

#### Proxy and terminal IP settings

The API reads the client IP from `X-Forwarded-For`, so nginx must set it on every proxied location:

```nginx
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

| Variable | Docker default | Meaning |
| --- | --- | --- |
| `TRUST_PROXY_HOPS` | `1` | Proxies in front of the API. Use `2` for a CDN plus nginx, `0` if the API is reached directly. |
| `ICLOCK_TRUST_PROXY` | `true` | Take the biometric terminal's IP from the header nginx sets. |
| `ICLOCK_ALLOWED_IPS` | unset | Comma-separated terminal IPs or CIDR ranges, set in `.env`. Unset accepts any source. |

#### Container Security Hardening
- **Least Privilege**: Runs as a non-privileged user with dropped Linux capabilities (`cap_drop: ALL`).
- **Read-Only Root Filesystem**: `read_only: true` with temporary in-memory writable mounts for `/tmp` (`tmpfs: 64m`).
- **Healthcheck Probe**: Probes `http://127.0.0.1:4000/health/ready` at 30-second intervals.
- **Resource Constraints**: Configured with CPU reservations (`0.25`) and memory limits (`512M`).
