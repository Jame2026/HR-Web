# Docker Compose Migration Progress

## Completed

- [x] PostgreSQL, Express, Caddy, and S3-compatible object storage Compose stack
- [x] Vite retained for frontend builds
- [x] Prisma retained for database access
- [x] Swagger UI documentation
- [x] Express authentication foundation
- [x] Holiday APIs
- [x] Reference-data APIs
- [x] Employee directory API
- [x] Employee roles and account-status metadata API
- [x] Consolidated dashboard API
- [x] Dashboard polling
- [x] Notification polling
- [x] S3-compatible upload and delete APIs
- [x] S3-compatible upload/delete migration
- [x] Candidate CV upload migration
- [x] Manual attendance time-log API
- [x] Shift read APIs
- [x] Shift create/edit APIs
- [x] Shift duplicate/delete APIs
- [x] Shift assignment APIs
- [x] Shift copy-week API
- [x] Leave-request read API
- [x] Leave-type deletion API
- [x] Leave approval-flow APIs
- [x] Leave approver user-resolution API
- [x] Leave reviewer settings API

## In Progress

- [ ] Remove remaining direct Supabase calls
- [ ] Payroll data access and mutations
- [ ] Recruitment and onboarding data access
- [ ] Employee administration mutations
- [ ] Organization and branch settings mutations
- [ ] Remaining attendance mutations and reports
- [ ] Leave approval helper compatibility fallbacks
- [ ] Legacy storage download paths
- [ ] Remaining Supabase RPC calls
- [ ] Remaining Supabase Edge Function calls

## Current Audit

- Approximately 142 client files still use Supabase directly
- Approximately 420 direct Supabase call occurrences remain

## Not Started

- [ ] Step 6: Remove Redis and Supabase configuration/dependencies
- [ ] Remove unused Edge Functions
- [ ] Remove obsolete storage configuration
- [ ] Step 7: Full workflow verification
- [ ] Permission-boundary testing
- [ ] File-access testing
- [ ] Fresh-checkout deployment testing
- [ ] Final development documentation update

## Migration Completion Criteria

- [ ] No browser Supabase data queries
- [ ] No browser Supabase RPC calls
- [ ] No browser Supabase Edge Function calls
- [ ] All uploads and downloads use authorized Express storage endpoints
- [ ] Redis and Supabase can be stopped without breaking the app
- [ ] Compose stack passes fresh-checkout verification
