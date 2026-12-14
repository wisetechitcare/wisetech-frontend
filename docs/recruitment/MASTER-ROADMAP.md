# KAIZNOVA — Recruitment Management System Master Charter

> **This file is the single source of truth for Recruitment architecture, roadmap, and engineering standards.**
> Updated: 2026-12-14. Owner: Product/Engineering.

---

## 1. Product Vision and Engineering Standards

The recruitment system must be robust and reliable, SOLID-compliant and maintainable, secure by design, multi-tenant and organization-aware, modern and professionally designed, intuitive and user-friendly, data-driven and configurable, scalable for growing organizations, optimized for performance, extensible for future recruitment capabilities, auditable and transparent, consistent with the rest of KAIZNOVA, and accessible across desktop, tablet, and mobile.

Designed for recruiters, HR managers, hiring managers, interviewers, administrators, and candidates.

**Engineering standards:** SOLID, DRY, KISS, YAGNI, separation of concerns, domain-driven design where beneficial, clean architecture, single source of truth for core business entities, explicit business rules and state transitions, secure-by-default, API and database contract consistency, backward compatibility and safe migrations, test-driven and evidence-based engineering, accessibility and responsive design.

Do not introduce unnecessary abstractions, dependencies, or infrastructure. Choose the simplest architecture that genuinely satisfies the requirements.

---

## 2. Complete Recruitment Lifecycle

Design the system around the complete talent acquisition lifecycle:

1. Workforce planning
2. Hiring requirements
3. Job requisition
4. Requisition approval
5. Job creation
6. Job description management
7. Job publishing
8. Candidate sourcing
9. Candidate registration
10. Application submission
11. Candidate profile management
12. Resume and document management
13. Application screening
14. Shortlisting
15. Interview scheduling
16. Interview evaluation
17. Assessment management
18. Hiring decisions
19. Offer management
20. Offer approval
21. Offer release
22. Offer acceptance or rejection
23. Pre-employment verification (where applicable)
24. Candidate selection
25. Hiring confirmation
26. Employee creation
27. Onboarding handover
28. Recruitment closure
29. Recruitment analytics and reporting

Treat this as a connected lifecycle, not a collection of unrelated CRUD screens. Identify which capabilities already exist and which are missing. Prioritize architecture and implementation based on actual product requirements.

---

## 3. Workforce Planning and Job Requisitions

A recruitment process should begin with a legitimate hiring requirement. Support:

- Requisition ID, organization, branch/location, department, designation/job title
- Hiring manager, recruiter, employment type, number of vacancies
- Job location, work arrangement, experience requirements, skills/qualifications
- Salary range/compensation budget, hiring priority, expected joining date
- Requisition justification, job description, required competencies
- Approval status, created and modified metadata

**States:** `DRAFT → SUBMITTED → UNDER_REVIEW → APPROVED → OPEN` (also: `REJECTED`, `CANCELLED`, `ON_HOLD`, `CLOSED`)

Support configurable requisition approval workflows. Prevent unauthorized publication of unapproved vacancies.

**Entity relationships:** Requisition → Job Posting → Vacancy → Candidate Application → Hiring Outcome. These must have clear ownership and relationships.

---

## 4. Job Management and Job Description System

Support internal/external job postings, public career-page listings, draft job descriptions, job description templates, responsibilities, required/preferred qualifications, technical/soft skills, experience requirements, salary ranges, location, work arrangement, employment type, application deadlines, number of openings, job visibility, publishing and closing controls.

Ensure closed or expired jobs cannot receive unintended new applications.

---

## 5. Candidate Management — Single Source of Truth

**Most important foundation principle:**

- **Candidate:** The person's overall recruitment identity.
- **Application:** The candidate's application for a particular job.
- **Candidate profile:** The candidate's consolidated professional information.
- **Application history:** The candidate's progress and decisions for a specific vacancy.

A candidate may apply to multiple jobs without creating duplicate candidate records.

Implement sensible duplicate detection using verified identifiers. Do not automatically merge candidates based only on similar names. Support controlled profile merging with audit history.

Candidate profile supports: identity, name, email, phone, location, professional summary, work experience, education, skills, certifications, resume, portfolio, professional profile links, languages, employment preferences, expected compensation, notice period, availability, source, recruitment history, consent/privacy.

---

## 6. Candidate Sourcing and Talent Pipeline

Sources: career portal, employee referrals, recruiter sourcing, direct applications, recruitment agencies, job boards, professional networks, campus recruitment, internal mobility, other configured sources.

Track: source, source campaign, referral information, recruiter ownership, candidate acquisition date, application date, source effectiveness, hiring conversion.

**Configurable pipeline states:** `APPLIED → SCREENING → SHORTLISTED → INTERVIEW → ASSESSMENT → OFFER → HIRED`
Additional: `REJECTED`, `WITHDRAWN`, `ON_HOLD`, other justified states.

Do not confuse candidate-level status with application-level status.

---

## 7. Application Management

Support: candidate-to-job applications, application forms, resume submission, supporting documents, application source, timestamps, recruiter/hiring team assignment, screening information, application status, internal notes, candidate communications, rejection/withdrawal reasons, application history.

Prevent duplicate applications for the same vacancy per configurable business rules. Maintain application history even when a job is closed or a candidate is rejected.

---

## 8. Resume and Document Management

Support: resume uploads, multiple resume versions, cover letters, certificates, portfolios, supporting documents, interview/offer attachments.

Implement: file-type validation, file-size limits, secure storage, access control, safe file-name handling, secure document retrieval, upload audit history, document retention policies.

Do not expose private candidate documents through public or predictable URLs.

---

## 9. Screening and Shortlisting

Configurable criteria: minimum qualifications, experience, required/preferred skills, location, employment preferences, salary expectations, notice period. Support recruiter screening, hiring-manager review, screening notes, shortlisting decisions, rejection reasons, configurable screening questionnaires.

Keep objective eligibility checks separate from subjective recruiter assessments.

---

## 10. Interview Management

Support: interview rounds, types, panels, interviewers, scheduling, duration, time zones, meeting location/links, interview instructions, candidate availability, status, rescheduling, cancellation, feedback deadlines.

**Types:** screening, technical, functional, managerial, HR, final, other configurable types.

An application must retain the full history of completed and cancelled interviews.

---

## 11. Interview Evaluation and Feedback

Support: evaluation forms, competency-based assessments, scoring scales, interviewer comments, strengths, concerns, recommendation, overall assessment, submission timestamp.

**Recommendations:** `STRONG_YES`, `YES`, `MAYBE`, `NO`, `STRONG_NO` (configurable).

Support evaluation templates based on job roles and interview stages. Prevent unauthorized modification of submitted feedback. Allow controlled correction with audit history.

---

## 12. Assessment and Test Management

Support: technical tests, coding assessments, domain/aptitude/communication assessments, practical assignments, role-specific tasks, external assessment integrations.

Track: assignment, instructions, due dates, submission, evaluation, scores, reviewer feedback, assessment status.

Do not build a complex examination platform if the current requirement only needs assignment and result tracking.

---

## 13. Offer Management

Support: offer creation, templates, position/employment/compensation details, joining date, probation terms, benefits, reporting manager, work location, offer validity, approval workflow, document generation, offer release, candidate response, negotiation history, revised offers, acceptance/rejection/expiration/withdrawal.

Offer compensation must be structured and compatible with KAIZNOVA's existing compensation architecture. Never create a disconnected salary structure that conflicts with Employee Management or Payroll. Maintain complete version history.

An accepted offer must not automatically create an employee record without validating the hiring and onboarding handover workflow.

---

## 14. Hiring Decision and Employee Handover

After hiring decision and offer acceptance:
- Validate required candidate information and approved offer
- Validate organization and employment details, joining date, required documents
- Prevent duplicate employee creation (idempotent handover operations)
- Create or initiate employee onboarding
- Preserve candidate-to-employee relationship and recruitment history
- Record the hiring outcome

**Authoritative stages:** `Candidate → Selected Candidate → Hired Employee → Onboarding`

The Recruitment module must not independently duplicate Employee Management's data ownership. Employee Management remains authoritative for employee records.

---

## 15. Approval Workflow Integration

Recruitment must integrate with KAIZNOVA's centralized Approval Management architecture for: job requisitions, vacancy publication, hiring budget, offer approval, compensation exceptions.

Do not create a separate approval engine inside Recruitment. Recruitment owns recruitment business data and state. The approval system owns approval workflow execution and decisions.

---

## 16. Communication and Notification System

Support: application received, status updates, interview invitations/reminders/rescheduling, assessment invitations, offer release/reminders/acceptance confirmation, rejection notifications, hiring confirmation.

Channels (via extensible adapters): email, in-app notifications, SMS where configured.

Track communication delivery status. Avoid duplicate notifications on background job retries. Never expose internal recruiter notes or confidential evaluation information in candidate notifications.

---

## 17. Recruitment Analytics and Reporting

**Key metrics:** total requisitions, open/closed positions, total applications, candidates by source, applications by job, pipeline distribution, shortlisted/interview/offer/hiring conversion rates, offer acceptance rate, time to hire, time to fill, source effectiveness, recruiter performance, vacancy aging, candidate withdrawal rate, rejection reasons.

**Filters:** organization, branch, department, designation, recruiter, hiring manager, job, employment type, source, date range, application status.

Define metric formulas clearly. Ensure analytics respects tenant isolation and permissions.

---

## 18. Search, Filtering, and Productivity

Support: global candidate/job/application search, advanced filters, saved filters, sorting, pagination, bulk actions, candidate tagging, recruiter assignment, pipeline views, kanban-style workflow, activity timeline, quick actions, duplicate detection.

Search must respect permissions and organization boundaries. Bulk actions must enforce the same validation and authorization as individual operations.

---

## 19. Frontend and User Experience

**The existing Storybook-backed design system is the strict source of truth.** Use established shared components, global buttons, design tokens, typography, spacing, icons, and interaction patterns. Do not introduce ad-hoc buttons, duplicate components, or inconsistent styles.

**Key experience areas:**
1. Recruitment dashboard
2. Requisition management
3. Job management
4. Candidate directory
5. Candidate profile
6. Application management
7. Recruitment pipeline
8. Screening workspace
9. Interview scheduling
10. Interview evaluation
11. Assessment management
12. Offer management
13. Hiring and onboarding handover
14. Recruitment analytics
15. Recruitment settings

**UX principles:** clear information hierarchy, minimal unnecessary navigation, contextual actions, meaningful loading/empty/error states, actionable validation messages, consistent status indicators, responsive layouts, accessibility, efficient recruiter workflows.

---

## 20. Database and Data Architecture

**Entity ownership map (establish clear ownership):**

| Entity | Owner |
|---|---|
| Organization | Org Management |
| Requisition → Vacancy | Recruitment |
| Job / Job Description | Recruitment |
| Candidate / Candidate Profile / Candidate Document | Recruitment |
| Application / Recruitment Stage / Screening | Recruitment |
| Interview / Interview Panel / Interview Feedback | Recruitment |
| Assessment | Recruitment |
| Offer / Offer Revision | Recruitment |
| Hiring Decision / Employee Handover | Recruitment (handoff to Employee Mgmt) |
| Communication / Activity History / Approval References | Shared / Recruitment |

Use appropriate primary keys, foreign keys, unique constraints, check constraints, indexes, tenant-scoped uniqueness, transactions, referential integrity, effective timestamps, audit metadata.

Avoid unnecessary tables and redundant fields. Use flexible JSON only when there is a clear justification (extensible form answers, configurable metadata). Preserve historical records. Do not perform destructive schema changes without explicit approval.

---

## 21. Multi-Tenant Security and Privacy

Enforce: strict organization-level isolation, server-side authorization, role-based and permission-based access, recruiter assignment restrictions, hiring-manager access controls, interviewer access controls, candidate document protection, secure offer access, audit logging, sensitive-data-safe error handling, IDOR protection, cross-tenant data access prevention.

Never trust organization identifiers supplied by the client. Validate branch, department, designation, and related references against the correct organization. Reject conflicting tenant identifiers.

Support configurable data retention, deletion, and consent workflows consistent with applicable privacy obligations.

---

## 22. Performance and Scalability

Design for growing organizations and large recruitment pipelines. Evaluate: efficient candidate search, database indexing, query optimization, N+1 prevention, pagination, bulk processing, background jobs, notification queues, concurrent updates, idempotent operations, retry/recovery, safe caching.

Prefer a modular architecture within the existing deployment model. Ensure large candidate lists and recruitment dashboards remain responsive.

---

## 23. Testing and Quality Engineering

### Test coverage areas

**Requisition:** draft creation, submission, approval, rejection, cancellation, vacancy publication, budget validation, unauthorized publication.

**Candidate:** candidate creation, profile updates, duplicate detection, controlled merging, document upload, multiple applications, privacy permissions.

**Application:** submission, duplicate handling, screening, shortlisting, rejection, withdrawal, stage transitions, historical tracking.

**Interview:** scheduling, multiple rounds, time-zone handling, scheduling conflicts, rescheduling, cancellation, feedback submission, feedback permissions.

**Offer:** creation, approval, revision, release, acceptance, rejection, expiration, withdrawal, compensation validation.

**Hiring handover:** accepted offer, employee creation, duplicate prevention, missing information, failed handover, retry behavior, candidate-to-employee linkage.

**Security:** cross-tenant access, unauthorized candidate/offer access, interviewer permissions, recruiter assignment restrictions, document access, IDOR, data leakage.

Implement appropriate unit, domain, integration, API, database, authorization, end-to-end, and regression tests. Test business correctness, lifecycle transitions, permissions, and data integrity — not merely that endpoints return 200.

---

## 24. Implementation Strategy — Phased Execution

**PHASE 1 — COMPLETE REPOSITORY AUDIT**

Inspect the actual repository. Identify frontend and backend architecture, recruitment module implementation, Employee/Organization/Approval Management integration, notification infrastructure, file storage, authentication/authorization, database schema, existing APIs, workflows, UI components, design system, tests, existing technical debt. Trace the complete recruitment lifecycle. Verify actual behavior.

**PHASE 2 — GAP ANALYSIS**

Deliver a structured report: current architecture, existing functionality, missing functionality, business logic gaps, data-model weaknesses, workflow inconsistencies, security/performance risks, UX shortcomings, integration issues, historical-data risks, testing gaps, technical debt.
Classify: Critical / High / Medium / Low. Separate confirmed defects from potential risks and recommendations.

**PHASE 3 — TARGET ARCHITECTURE**

Present the recommended architecture before implementation: domain boundaries, entity relationships, candidate/application ownership, requisition/vacancy architecture, recruitment state machines, interview/evaluation architecture, offer lifecycle, approval integration, employee handover, database changes, API contracts, security architecture, frontend architecture, testing strategy. Explain important design decisions and trade-offs.

**PHASE 4 — IMPLEMENTATION ROADMAP**

Prioritized implementation plan. For every task: objective, dependencies, affected modules, files likely to change, database migrations, API changes, UI changes, test requirements, risks, acceptance criteria. Prioritize foundational architecture before optional advanced features.

**PHASE 5 — CONTROLLED IMPLEMENTATION**

Only after audit and architecture design. Implement incrementally. For every change: explain the problem, identify affected components, implement the smallest maintainable solution, add or update tests, validate behavior, check regressions. Do not rewrite unrelated modules. Do not introduce unnecessary dependencies. Preserve historical data. Request approval before destructive migrations or major changes to existing business behavior.

**PHASE 6 — FINAL VERIFICATION**

Run: type checks, lint checks, unit tests, integration tests, API tests, authorization tests, build checks, end-to-end tests, regression tests. Verify the complete recruitment lifecycle including successful hiring and onboarding handover. Provide final engineering report.

---

## 25. Non-Negotiable Engineering Principles

1. Never guess the existing architecture — inspect it.
2. Never build unrelated duplicate candidate records.
3. Never confuse candidates with applications.
4. Never mix recruitment workflow logic into frontend components.
5. Never bypass the centralized approval system.
6. Never duplicate employee master-data ownership.
7. Never allow unauthorized job publication or hiring decisions.
8. Never expose confidential candidate documents or interview feedback.
9. Never allow cross-tenant access.
10. Never silently change recruitment history.
11. Never implement opaque or discriminatory automated hiring decisions.
12. Never create uncontrolled state transitions.
13. Never introduce unnecessary abstractions or infrastructure.
14. Never perform destructive migrations without approval.
15. Never sacrifice data integrity for UI convenience.
16. Never claim successful tests without executing them.

---

## 26. Definition of Done

The Recruitment System is complete when:

- The recruitment lifecycle is clearly modeled.
- Requisitions and vacancies are properly managed.
- Candidate profiles provide a single source of truth.
- Multiple applications per candidate are supported correctly.
- Candidate sourcing is traceable.
- Screening and shortlisting are configurable.
- Interview scheduling and feedback are reliable.
- Assessments are extensible.
- Offers are versioned and auditable.
- Hiring decisions are controlled.
- Employee handover is reliable and idempotent.
- Approval integration uses the centralized engine.
- Notifications are consistent and traceable.
- Recruitment analytics are meaningful.
- Candidate data is protected.
- Tenant isolation is enforced.
- The UX follows KAIZNOVA's established design system.
- Critical workflows have automated tests.
- Historical data remains intact.
- The architecture is maintainable and extensible.

---

## 27. Five Most Important Architectural Recommendations

1. **Candidate ≠ Application.** One unified candidate identity, with separate applications for every job. Prevents duplicate profiles and preserves complete recruitment history.

2. **Configurable recruitment pipeline.** Avoid hardcoding every hiring stage. Organizations should configure recruitment stages while maintaining controlled state transitions and audit history.

3. **Structured interview evaluation.** Interview feedback must use consistent competency-based evaluation forms, not unstructured comments and arbitrary ratings.

4. **Offer-to-employee handover.** An accepted offer transitions into employee onboarding through a controlled, idempotent integration — not duplicate employee creation logic.

5. **Recruitment analytics from trustworthy data.** Track time-to-hire, time-to-fill, source effectiveness, conversion rates, and recruiter performance using clearly defined metric formulas.

**Strategic note:** Build the recruitment foundation to allow future AI-assisted resume parsing, candidate-job matching, interview assistance, and analytics — but do not make AI a dependency for the core hiring lifecycle. The system must remain fully functional, explainable, and reliable without AI.
