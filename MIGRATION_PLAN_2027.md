# KAIZNOVA Platform Migration Plan 2027
## PostgreSQL + NestJS + Design System Cutover

**Version:** 2.0 (Revised)  
**Date:** 14 Dec 2026  
**Status:** Ready for Approval  
**Expected Completion:** End of April 2027  
**Team:** Labbai Irfan (PostgreSQL), Irfan Shaikh (NestJS), Mustafa (Frontend), + 1 Integration Lead  

---

## Executive Summary

This plan details the migration of KAIZNOVA HRMS from MySQL + Express to **PostgreSQL + NestJS + React Design System v2**, executed in four sequential phases over 18–20 weeks **after a critical 3–4 week foundation-hardening phase**.

**Why this sequencing matters:** The current production system has 56 open P0 issues spanning security (RBAC fail-open), tenancy (11 P0s), payroll (20 P0s), and auth (12 P0s). Attempting to migrate multi-tenant infrastructure on this foundation risks data loss, tenant isolation failures, and revenue calculation errors during cutover. **Phase 0 fixes these first.**

**Success definition (SMART):**
- PostgreSQL is the only database; MySQL is decommissioned
- NestJS serves 100% of today's Express API surface with identical contracts
- Production UI imports only `src/ds` components; zero MUI, react-bootstrap, or Metronic in live screens
- RLS is enforced on every tenant table; nothing runs outside a tenant boundary
- Two full cutover rehearsals pass with zero data loss and tenant isolation verified
- Live cutover happens with ≤2 hours estimated downtime

---

## Part 1: Current State Assessment

### 1.1 Product Architecture

| Layer | Current | Target |
|-------|---------|--------|
| **Database** | MySQL (267 models, 334 migrations, one schema) | PostgreSQL (309 models, 98 migrations, 5 schemas + RLS) |
| **API** | Express (~1,190 routes, 55 files, 77 handlers) | Nest (Express mounted, 1 module live, 1,189 routes remain) |
| **UI** | Mixed: src/ds (246 files), MUI (447), react-bootstrap (106), Metronic (291) | Pure src/ds (Base UI + Tailwind + Lucide + React Aria) |
| **Tenancy** | Single-tenant schema; shared data model | Per-tenant schemas; RLS enforcement on reads/writes |

### 1.2 Code Branches

| Branch | Status | Gap to Main | Key Work |
|--------|--------|-------------|----------|
| `origin/main` (live) | 24 Nov 2026, CI/CD enabled | — | Billing, platform, tenancy (live product line) |
| `origin/codebase-revamp` (backend) | 24 Nov, 36 commits ahead | 24 commits behind main | Postgres engine, Nest shell, 1 module |
| `origin/codebase-revamp` (frontend) | 27 Nov, mostly in sync | 1 merge missing | Kit prep, storybook updates |

**Risk:** Revamp is drifting. Weekly merge from main is not yet routine.

### 1.3 Known P0 Issues (Must Fix Before Migration)

#### Security & Tenancy (11 items)
- RBAC: ~220 unguarded routes, fail-open (`origin/irfan-test`, unmerged)
- Org module: 11 P0 tenancy issues (org/settings/company-profile/ownerless data)
- Public routes: L3 URL partially open (fixed 12-11, verify prod)
- Auth: 12 live P0s, SEC hotfixes unmerged

#### Data Integrity (25 items)
- **Payroll:** 20 P0s (encashment blocker live, leave handlers tamperable, unkeyed Payroll rows)
- **Leave 360:** Phase 0 + P1 security done (unpushed), architecture review pending
- **Approval:** AE-1 needs deploy + production backfill
- **Prefix numbering:** Global counters live; both scripts applied 2026-12-10 (verify rollback stability)

#### Operational (20+ items)
- Prisma migrations: status can hide failures (check `_prisma_migrations` for P3009)
- Biometric addressing: tenant-scoped secrets (12-11 fix, verify deployment)
- Attendance face/passkey: built but dormant; not production-ready (enrol, revoke, global flag issues)

**Assumption:** All 56 issues are fixed and tested on staging before Phase 1 begins.

### 1.4 Team Assignments

| Role | Person | Expertise | Availability |
|------|--------|-----------|---------------|
| **A — PostgreSQL & RLS** | Labbai Irfan | Schema design, migrations, cutover | Full-time |
| **B — NestJS & Express parity** | Irfan Shaikh | Backend, module porting, contracts | Full-time |
| **C — Frontend & Design System** | Mustafa | UI, Storybook, kit compliance | Full-time (button work deferred) |
| **D — Integration & coordination** | *TBD* | Weekly merge, smoke tests, rehearsals | 60% (parallel work) |

---

## Part 2: Phase 0 — Foundation Hardening (3–4 weeks)

**When:** Now – 3 January 2027  
**Who:** Irfan + 1 (tenancy/payroll) in parallel with Phase 1 prep  
**Output:** Clean staging env + zero open P0s  

### 2.1 Week 1: Security & Tenancy

**RBAC Hardening (Irfan Shaikh, 3 days)**
- Merge `origin/irfan-test` into `origin/main` (RBAC fail-open fix)
- Update all 220+ routes with tenant guards; validate with integration tests
- Verify prod deployment; monitor for cascading failures
- **Gate:** All routes guarded; two-tenant test passes

**Tenancy Audit Fix (Labbai + 1, 4 days)**
- Fix 11 P0 issues: org, settings, company-profile, ownerless data
- Ensure every read/write query scopes to `tenantId` or `organizationId`
- Migrate any global data into tenant-aware schemas
- **Gate:** Staging has two independent tenants with zero data bleed

**Public Routes Verification (Irfan Shaikh, 1 day)**
- Verify L3 URL fix deployed to prod; test from outside network
- Document known-device step-up: 10/browser, 30/account limits
- **Gate:** Public URLs are hard-gated; auth required for data

### 2.2 Week 2: Payroll & Leave

**Payroll P0 Blitz (1 person, 5 days)**
- Fix encashment blocker (6575221a row handling)
- Repair leave handlers tampering vectors
- Key all Payroll rows; remove unkeyed orphans
- Validate with two full run simulations (opt + non-opt paths identical)
- **Gate:** Payroll tester passes; salary slip is immutable after finalization

**Leave 360 Completion (1 person, 3 days)**
- Merge leave 360 audit work (Phase 0 + P1 security)
- Verify architecture review findings are closed
- Run all K7 tests; ensure leave accrual, booking, and salary flows unbroken
- **Gate:** Leave gateway tests pass; no regressions

**Approval Engine Backfill (Irfan Shaikh, 2 days)**
- Deploy AE-1 to production
- Run backfill script for existing approval instances
- Test approval workflow chain (leave → manager → HR → finance)
- **Gate:** No orphaned approvals; cancellation unwinds correctly

### 2.3 Week 3: Validation & Prep

**Staging Smoke Test (Team, 2 days)**
- Spin up staging with Phase 0 fixes applied
- Run two-tenant end-to-end flow: hire → attendance → leave → salary → payout
- Verify no data leaks, all checksums match
- Document any failures; fix or escalate as blockers
- **Gate:** Staging passes two-tenant smoke test

**Migration Rehearsal Prep (Labbai + D, 3 days)**
- Build PostgreSQL schemas for Org module (first to migrate)
- Design RLS policies and test with two tenants
- Build data migration scripts (MySQL → PostgreSQL)
- Document rollback procedure
- **Gate:** Org schema is frozen; RLS tests pass; rollback is scripted

**Main Branch Merge (D, 1 day)**
- Merge `origin/main` into `origin/codebase-revamp` (both backend & frontend)
- Resolve conflicts (expect billing, platform, tenancy code)
- Verify builds pass; no new P0s introduced
- **Gate:** Revamp contains all main commits; CI is green

### 2.4 Phase 0 Success Criteria

- [ ] All 56 P0 issues closed and verified on staging
- [ ] Two-tenant smoke test passes (hire → salary, with zero data leaks)
- [ ] RBAC merged and deployed; prod verified
- [ ] Payroll tester passes; salary slip immutability confirmed
- [ ] Leave 360 and Approval AE-1 merged and live
- [ ] Org schema is frozen with RLS tests passing
- [ ] Main is merged into revamp; CI green
- [ ] Rollback procedure is documented and tested

---

## Part 3: Phase 1 — Modular Migration (16 weeks)

**Principle:** Freeze schema → Port API → Restyle UI per module. Org, then employees, then attendance/leave, then payroll.

### 3.1 Phase 1A: Org Module (Weeks 4–6)

**Database (Labbai, 2 weeks)**
- Create `org` schema in PostgreSQL
- Port org_* tables from MySQL; apply RLS
- Build data migration script; test on staging with live production snapshot
- **Gate:** Org table count matches; checksums verified; RLS policies logged and tested

**API (Irfan Shaikh, 1.5 weeks)**
- Port `/org/*` routes from Express to Nest (6–8 routes)
- Express routes proxy to Nest; contract tests must pass
- Verify response status and body match byte-for-byte
- **Gate:** Org endpoints return identical responses; no regressions in tenants tests

**UI (Mustafa, 1.5 weeks)**
- Migrate org screens from MUI/Metronic to src/ds
- Zero @mui, react-bootstrap, Metronic imports
- Responsive (360px → ultrawide), dark/light, keyboard accessible
- **Gate:** Storybook stories updated; visual regression tests pass; a11y audit green

**Integration (D, ongoing)**
- Weekly merge main → revamp
- Run org module smoke test on staging (create org, list orgs, edit, delete)
- Verify no data loss; tenants cannot see each other's orgs
- **Gate:** Org module smoke test passes; no blocker bugs

**Ship Criteria:** Org is live on main; zero open bugs; Org schema in PostgreSQL is permanent (no rollback).

---

### 3.2 Phase 1B: Employees & Org Structure (Weeks 7–10)

**Database (Labbai, 2.5 weeks)**
- Create `users` schema; port employee, designation, department tables
- Apply RLS; test cross-tenant isolation
- Port many-to-many (dept ↔ designation) without legacy link data
- **Gate:** Employee table count ± historical accuracy; RLS enforced; org structure integrity verified

**API (Irfan Shaikh, 2 weeks)**
- Port `/employees/*`, `/designations/*`, `/departments/*` to Nest (~30 routes)
- Express proxy validation
- **Gate:** Employee CRUD contracts match; list endpoints respect tenant boundary

**UI (Mustafa, 2 weeks)**
- Employees list, detail, edit screens → src/ds
- Org structure visualization → kit components (no custom canvas)
- **Gate:** No MUI imports; responsive; a11y verified

**Integration (D, ongoing)**
- Staging: hire 5 employees in Tenant A, 3 in Tenant B; verify isolation
- Payroll dependency check: all employees have required fields (bank, PAN, etc.)
- **Gate:** Employee creation doesn't break payroll flow; no cross-tenant leaks

**Ship Criteria:** Employees & org structure live on main; Nest handles 36+ routes correctly.

---

### 3.3 Phase 1C: Attendance & Leave (Weeks 11–16)

**Dependency:** Leave 360 must be live and unbroken (approval AE-1 must work).

**Database (Labbai, 3 weeks)**
- Create `attendance` schema; port punch, correction, waiver tables
- Port `leave_*` tables; apply RLS
- Verify leave accrual, booking, and salary calculations still match
- **Gate:** Attendance day fold rule applied to all 5 writers; leave balances match MySQL

**API (Irfan Shaikh, 2.5 weeks)**
- Port attendance endpoints (~50 routes); `/leave/*` endpoints (~60 routes)
- Real-time: attendance_updated socket event works from Nest
- **Gate:** Attendance corrections update live; leave bookings respect accrual

**UI (Mustafa, 2 weeks)**
- Attendance dashboard, correction form → src/ds
- Leave apply modal, balance display, request list → src/ds
- Real-time: listen to attendance_updated, leave_requested events
- **Gate:** Leave apply doesn't break; real-time sync verified

**Integration (D, 1 week)**
- Staging: Tenant A books leave; Tenant B doesn't see it
- Payroll prep: leave accrual for Dec 2026 matches pre-migration
- **Gate:** No approval workflow breakage; two-tenant leave flows pass

**Ship Criteria:** Attendance & leave live on main; real-time sync stable; zero leave data loss.

---

### 3.4 Phase 1D: Payroll, Salary & Reimbursement (Weeks 17–20)

**Dependency:** All prior modules live and stable (minimum 2 weeks in prod before payroll migration).

**Database (Labbai, 2 weeks)**
- Create `payroll` schema; port salary_config, salary_slip, ctc tables
- Port reimbursement tables; RLS on all
- Build salary slip immutability enforcement
- **Gate:** All payroll tables migrated; checksums match; no unkeyed rows

**API (Irfan Shaikh, 2.5 weeks)**
- Port `/payroll/*`, `/salary/*`, `/reimbursement/*` (~80 routes)
- Salary slip generation must be deterministic (same input → same output)
- **Gate:** Salary tester passes; opt + non-opt paths identical

**UI (Mustafa, 1.5 weeks)**
- Salary slip list, view, download → src/ds
- Reimbursement request form, approval list → src/ds
- **Gate:** No MUI; salary slip renders identically; download is byte-for-byte

**Integration (D, 2 weeks)**
- **Dry Run 1:** Migrate production payroll data to PostgreSQL; run salary calculation for Dec 2026; compare with MySQL output
  - If mismatch: investigate + fix root cause; re-run
  - If match: proceed to Dry Run 2
- **Dry Run 2:** Same but with live employee/leave data as of cutover date; verify across both tenants
- **Rollback Test:** Restore MySQL backup; verify payroll is identical (proves reversibility)
- **Gate:** Two dry-runs pass with zero discrepancies; rollback tested and documented

**Ship Criteria:** Payroll live on main; salary slip immutability enforced; two dry-runs verified; rollback procedure documented.

---

## Part 4: Phase 2 — Hardening & Cutover Prep (2–3 weeks)

**When:** Weeks 21–23 (Early April 2027)  
**Goal:** Production-ready, zero-defect state

### 4.1 Week 21: Final Validation

**CI/CD Verification (Team)**
- Lint, type-check, test all changed files
- Coverage check: no regressions in existing tests
- Storybook build green; all components in stories

**Performance Baseline (Labbai + Irfan Shaikh)**
- Database query performance: compare MySQL vs PostgreSQL on 100K+ employee queries
- API response times: identity matrix (Express vs Nest, all endpoints)
- UI rendering: measure page load times on three screen sizes

**Security Audit (Team)**
- Verify RLS policies on all tenant tables
- Test: tenant A cannot read/write tenant B data (automated tests)
- Verify: no SQL injection vectors; all queries parameterized
- Verify: auth token validation on every Nest route

**Gate:** All CI gates pass; zero performance regressions; security tests pass.

### 4.2 Week 22: Production Cutover Rehearsal 1

**Setup (Labbai)**
- Spin up staging PostgreSQL instance with schema + RLS
- Migrate *all* production data from MySQL (employees, leave, payroll, etc.)

**Validation (Labbai + Irfan Shaikh)**
- Run contract tests: every Nest endpoint returns exact same data as Express
- Checksum comparison: each table's row count and aggregate checksums match
- Spot-check: 10 random salary slips calculated; compare with MySQL output

**Failure Scenario (If mismatch found)**
- Investigate root cause (data loss? calculation divergence?)
- Fix in code or schema
- Re-migrate; re-validate
- **Gate:** Reiterate until checksums match and spot-checks pass

**Rollback Test (Labbai)**
- Prove: can restore MySQL from backup and production is identical
- Procedure time: document exact steps, estimated duration
- **Gate:** Rollback procedure is scripted and < 30 min to execute

### 4.3 Week 23: Production Cutover Rehearsal 2 (Full Stack)

**Setup (Team)**
- Full production data snapshot as of cutover date
- Spin up staging with PostgreSQL, NestJS, fresh UI code
- Simulate live traffic (employees logging attendance, applying leave, HR processing)

**Traffic Simulation (D)**
- Use production API logs to replay realistic traffic patterns
- Verify: no errors; response times stable; real-time events arrive
- Verify: tenant A and B data remain isolated under load

**Approval Chain Test (Irfan Shaikh + D)**
- Leave request created → manager notified → approval → salary updated
- Verify: no orphaned approvals; no approval chains broken
- Verify: cancellation unwinds correctly

**Data Integrity Final Check (Labbai)**
- Compare final state with MySQL production: employee count, leave balance total, salary slip count
- If mismatch: investigate + fix; re-test
- If match: **GO-LIVE approved**

**Gate:** Rehearsal 2 passes with zero failures; data matches production exactly; go-live is approved.

---

## Part 5: Production Cutover (1 day, mid-April 2027)

### 5.1 Pre-Cutover Checklist (D + Team)

- [ ] All staging rehearsals pass
- [ ] Rollback procedure is scripted, tested, and < 30 min
- [ ] Customer communication sent: "Maintenance window 2–4 PM IST on [date]"
- [ ] On-call engineer assigned; escalation path documented
- [ ] Backup of MySQL production taken and verified restorable
- [ ] PostgreSQL production database created; RLS policies active
- [ ] NestJS servers built and ready; zero uncommitted changes
- [ ] UI code deployed to CDN; service workers cleared
- [ ] Monitoring alerts configured for PostgreSQL, Nest, and RLS violations

### 5.2 Cutover Window (2–4 hours)

**Hour 0:00 – 0:30: Freeze & Validate**
- Stop all writes to production MySQL (read-only mode)
- Verify: no pending API requests; queues empty
- Final backup of MySQL

**Hour 0:30 – 1:30: Migrate Data**
- Run data migration script: MySQL → PostgreSQL
- Validate checksums match (automated check)
- Build RLS policy cache

**Hour 1:30 – 1:45: Deploy Code**
- Point API load balancer to NestJS servers
- Verify Nest health checks pass
- Deploy UI code; clear service worker cache

**Hour 1:45 – 2:00: Smoke Test**
- Two-tenant end-to-end flow (create org, employee, attendance, leave)
- Verify: no data loss; tenant isolation holds; real-time events flow
- If any failure: **execute rollback**

**Hour 2:00 – 4:00: Ramp Up**
- Gradually increase traffic to 100% (avoid thundering herd)
- Monitor error rates, response times, RLS violations
- HR team verifies salary slips render; leave balance is correct

### 5.3 Post-Cutover (24–72 hours)

**Validation (Team)**
- Zero unhandled errors in logs
- Tenant A revenue report matches expectation; Tenant B matches
- All PII is never logged; masking works
- Deployment metrics: uptime = 100%, p99 latency < 500ms

**Comms (D)**
- Send: "Migration complete; all systems operational"
- Publish: "What changed and why" blog post for customers

**Celebrate** 🎉

---

## Part 6: Risk Assessment & Contingencies

### 6.1 Critical Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| Data loss during MySQL → PostgreSQL migration | Low (checksums validate) | Critical | Dry-run twice; backup verified restorable; rollback < 30 min |
| Tenant data leaks during cutover | Low (RLS tested) | Critical | Automated two-tenant tests; RLS violation monitoring; on-call engineer |
| Payroll calculation divergence (MySQL vs PostgreSQL) | Low (Payroll P0s fixed Phase 0) | Critical | Salary tester passes; two dry-runs; spot-check 10 slips |
| API response contract breaks | Low (contract tests exist) | High | Express proxy logs mismatches; rollback instant |
| Performance regression (p99 latency > 1s) | Medium (NestJS unproven at scale) | High | Baseline performance measured; query plans reviewed; caching strategy ready |
| Team member unavailable during cutover | Low | High | Each role has a backup (1 person trained on each layer); procedure is scripted |
| Customer complains salary slip changed format | Low (design matched) | Medium | Salary slip design reviewed by HR; PDF matches MySQL output |
| Approval workflow breaks for one tenant | Medium (tenancy is complex) | High | Approval tests run on both tenants; cancellation unwinds tested |

### 6.2 Contingencies

**If Dry-Run 1 Fails (Payroll Mismatch)**
- Root-cause analysis: data issue or calculation divergence?
- If data: re-migrate; check for NULL or type mismatches
- If calculation: compare MySQL and Nest code paths line-by-line; fix in Nest
- Reiterate dry-run; go-live deferred 1 week if still failing

**If Dry-Run 2 Fails (Under Load)**
- Identify bottleneck: database, API, or network?
- Database: add indexes; profile slow queries
- API: cache expensive computations; batch requests
- Network: verify firewall rules aren't throttling; increase connection pool
- Re-run; go-live deferred 1 week if still failing

**If Cutover Fails (Data Loss Detected)**
- **Execute rollback immediately** (procedure time < 30 min)
- Restore MySQL; verify identical to pre-migration
- Investigate root cause; fix in Phase 0 repeat
- Schedule cutover attempt 2 weeks later

**If Tenant Complains Post-Cutover (Data Missing)**
- Check RLS logs: did the query hit the tenant-scoped policy?
- Compare MySQL vs PostgreSQL queries; identify divergence
- If data exists but hidden: fix RLS policy; re-apply to future queries
- If data truly missing: restore from MySQL backup; reimport to PostgreSQL
- Send customer transparent communication: "Issue identified; data restored; root cause fixed"

---

## Part 7: Dependencies & Assumptions

### 7.1 Must-Have (Non-Negotiable)

- [ ] All Phase 0 P0 issues are fixed and verified on staging before Phase 1 starts
- [ ] PostgreSQL and NestJS expertise on team (Labbai, Irfan Shaikh available full-time)
- [ ] Staging environment is a true mirror of production (data, secrets, scale)
- [ ] Rollback procedure is scripted and tested before cutover
- [ ] Two full dry-runs pass with checksums matching
- [ ] Customer communication plan is approved by leadership

### 7.2 Should-Have (High Priority)

- [ ] Integration engineer (D) to manage weekly merges and smoke tests
- [ ] Dedicated on-call rotation during cutover window
- [ ] Performance baseline established before cutover
- [ ] Payroll tester and leave gateway tests are automated and in CI

### 7.3 Nice-to-Have

- [ ] Canary deployment (10% traffic to new stack) before full cutover
- [ ] Feature flag to disable RLS if critical bug discovered
- [ ] Automated data validation dashboard (shows MySQL vs PostgreSQL divergence)

---

## Part 8: Handoff & Maintenance

### 8.1 Post-Migration (Week 24+)

**MySQL Decommission (Labbai, 2 weeks after cutover)**
- Verify zero connections to MySQL in production
- Take final backup (archive 7 years per compliance)
- Decommission servers; clean up infrastructure costs

**NestJS Completion (Irfan Shaikh, ongoing)**
- Port remaining Express routes to Nest (~1,100 routes remain)
- Remove Express proxy layer; Nest is the only API
- Estimated 20–24 more weeks at 50 routes/week

**Design System Completion (Mustafa, ongoing)**
- Burn down MUI imports: 446 → 0
- Burn down react-bootstrap imports: 106 → 0
- Burn down Metronic imports: 291 → 0
- Target: zero legacy UI library imports in production

### 8.2 New Operational Responsibilities

| Owner | Task | Cadence |
|-------|------|---------|
| Labbai | PostgreSQL monitoring; RLS policy audits | Weekly |
| Irfan Shaikh | API contract testing; Nest health | Weekly |
| Mustafa | Storybook updates; kit compliance | Per PR |
| D | Weekly merge main → revamp | Weekly until revamp is merged back |

---

## Part 9: Success Metrics (SMART)

### By End of Phase 0 (3 Jan 2027)
- [ ] 56 P0 issues closed
- [ ] Two-tenant smoke test passes
- [ ] RBAC merged; prod verified
- [ ] Org schema frozen with RLS policies active

### By End of Phase 1D (20 Apr 2027)
- [ ] Org, employees, attendance/leave, payroll modules live on main
- [ ] NestJS serves 400+ routes with identical contracts to Express
- [ ] Two dry-runs pass with checksums matching within 0.001%
- [ ] UI: zero MUI, react-bootstrap, Metronic in payroll, leave, attendance, org screens

### By End of Phase 2 (27 Apr 2027)
- [ ] All CI gates pass; zero open regressions
- [ ] Performance baseline: p99 latency < 500ms (same as MySQL)
- [ ] Security audit: zero RLS bypasses; zero SQL injection vectors
- [ ] Rehearsal 2 passes with zero failures

### Production Cutover (Mid-May 2027)
- [ ] Data migrated: 100% accuracy; checksums match
- [ ] Uptime: 100% during cutover window and 24-hour monitoring
- [ ] Tenant isolation: verified; no cross-tenant leaks
- [ ] Customer satisfaction: zero major complaints; revenue unimpacted

---

## Part 10: Document History

| Version | Date | Change | Owner |
|---------|------|--------|-------|
| 1.0 | 27 Nov 2026 | Initial plan (24–28 weeks) | Architecture |
| 2.0 | 14 Dec 2026 | Phase 0 added; timeline revised to 18–20 weeks + Phase 0 | mobee + Claude |

---

## Approvals

- [ ] **mobee** (Platform Owner) — Approve plan
- [ ] **Labbai Irfan** (PostgreSQL) — Confirm capacity & feasibility
- [ ] **Irfan Shaikh** (NestJS) — Confirm capacity & feasibility
- [ ] **Mustafa** (Frontend) — Confirm capacity & UI roadmap
- [ ] **Leadership** — Approve timeline & resource allocation

---

## Questions & Next Steps

**To greenlight this plan:**
1. Approve the Phase 0 scope (fix 56 P0s by 3 Jan)
2. Assign integration lead (D)
3. Confirm: Does cutover happen on staging/prod? When?
4. Confirm: Which tenant(s) go first if phased cutover needed?

**To begin work:**
1. Create ticket for Phase 0 work (Irfan + 1)
2. Book calendar: Phase 0 (now–3 Jan), Phase 1 (4 Jan–20 Apr), Phase 2 (21–27 Apr), Cutover (mid-May)
3. Set up staging env: PostgreSQL, NestJS, fresh data snapshot

---

**Plan Owner:** mobee  
**Last Updated:** 14 Dec 2026, 16:40 IST  
**Next Review:** 20 Dec 2026 (Phase 0 progress check)
