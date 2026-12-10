# Product requirements

**Status** Proposed for stakeholder review. The brief supplies the scenarios. No user research has been conducted.

## Context and scope

Caseworkers use email and spreadsheets to register referrals. The proposed service gives caseworkers a consistent submission journey and reviewers a shared read-only view. The demonstration ends at submission and viewing. Allocation, onward transmission, case management, public registration and production identity integration fall outside the MVP.

## Users and needs

Caseworkers need to prepare synthetic case information, correct mistakes and retrieve their own references. Reviewers need cross-owner visibility. Both need keyboard-accessible pages and clear role boundaries.

## Proposed requirements

- **FR-001 Start.** As a caseworker, I want to see what I need before starting, so that I can prepare a synthetic referral.

- **FR-002 Sign in and out.** As a staff member, I want to sign in with a seeded fictional account, so that my session carries the correct role.

- **FR-003 Enter referral.** As a caseworker, I want to enter a case reference, referral type, priority and description, so that the reviewer can understand the request.

- **FR-004 Check answers.** As a caseworker, I want to review and amend my answers, so that I can correct errors before submission.

- **FR-005 Submit once.** As a caseworker, I want one reference for my confirmed referral, so that I can track it even if submission is retried.

- **FR-006 Confirmation.** As a caseworker, I want confirmation of submission, so that I can record the reference and decide what to do next.

- **FR-007 Browse referrals.** As a reviewer, I want to browse all submitted referrals, so that I can inspect a referral across caseworker teams.

- **FR-008 Health.** Return a minimal status from GET /health.

- **SEC-001 Local credentials.** Use environment-provided demo credentials, salted password hashes, generic login failures and rate limiting. Refuse demo authentication in production.

- **SEC-002 Sessions and CSRF.** Regenerate sessions at login, expire them and destroy them on logout. Require CSRF protection for every state-changing form.

- **SEC-003 Authorisation.** Check authentication, role and ownership at the server for lists, details and confirmation.

- **SEC-004 Data boundaries.** Use synthetic data, parameterised queries, escaped templates, local assets, Helmet headers, bounded request bodies, redacted logs and safe errors.

- **NFR-001 Persistence.** Initialise and seed a configurable SQLite path repeatedly without data loss. Enforce foreign keys, unique usernames, references and submission IDs.

- **NFR-002 Repeatable delivery.** Build from the npm lockfile in CI and a non-root container. Keep AI tooling outside the runtime.

- **A11Y-001 Accessible forms.** Use GOV.UK components, descriptive titles, headings, labels, hints, error summary links and inline errors.

- **A11Y-002 Inclusive journey.** Target WCAG 2.2 AA across the core journey. Use British English, visible focus, progressive enhancement and a demonstration notice on each page.

## Field contract

All four fields are required. Case references contain 3–30 letters, digits or hyphens. Referral type is Housing support, Legal support, Welfare support or Other. Priority is Normal or Urgent. Description is limited to 500 characters. Exclude names, addresses, dates of birth, National Insurance numbers and real case details.

## Assumptions and constraints

The demo runs on one local instance with synthetic accounts and a configurable database. Server sessions hold unfinished drafts. The architecture and supported toolchain are subject to human review.

## Success measures and risks

For the agreed fixtures, each confirmed draft yields one stored referral, cross-owner requests disclose zero records and the complete journey works without JavaScript. Verify these measures through the acceptance criteria. Free text can still contain personal information, and automated accessibility checks cover only part of the user experience.

## Stakeholder questions

Does the proposed vocabulary match the referral categories caseworkers would use? What wording should confirmation use for next steps when the demonstration ends at submission? Who will review screen-reader findings and approve the demo?
