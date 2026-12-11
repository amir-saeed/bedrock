# Acceptance criteria

Proposed for stakeholder review. Test paths identify planned coverage. Phase 4 results are recorded below.

## AC-001 Start

Given I open /, when I read the start page, then the service explains its purpose, lists what I need and provides a Start now link.

## AC-002 Sign in and out

Given seeded caseworker and reviewer accounts, when each signs in, signs out and revisits the dashboard, then each gets the correct capabilities during the session and must sign in again after logout.

## AC-003 Enter referral

Given a signed-in caseworker, when I submit an invalid case reference, type, priority or description, then I see linked summary and inline errors, retain previous input and create no referral.

## AC-004 Check answers

Given a valid session draft, when I follow Change, amend an answer and continue, then the summary shows the revised answer. Opening check answers without a valid draft redirects to entry.

## AC-005 Submit once

Given two submission requests for one valid draft, when the service processes both, then SQLite contains one Submitted referral with a unique reference, owner, timestamp and validated fields. A successful POST redirects and clears the draft only after persistence.

## AC-006 Confirmation

Given a submitted referral, when its owner follows the confirmation redirect, then a panel gives the reference, next steps and links to create and view referrals.

## AC-007 Browse referrals

Given two owners and a reviewer, when each visits the dashboard and opens a detail page, then owners see only their records, the reviewer sees both, and a user with no records sees an empty state. The table shows reference, case reference, type, priority, status tag and date.

## AC-008 Health

Given a running instance, when a probe requests /health, then the response indicates health without exposing database rows, versions or configuration.

## AC-009 Local credentials

Given a seeded demo database, when I inspect stored credentials, try invalid logins repeatedly and try production startup, then only hashes are stored, errors are generic, repeated attempts are limited and production demo startup fails.

## AC-010 Sessions and CSRF

Given an anonymous session and the login form, when I log in and then send a POST without a valid token, then the session identifier changes at login and the POST is rejected. Cookies are HttpOnly with SameSite protection and Secure on HTTPS. Expired sessions cannot view protected pages.

## AC-011 Authorisation

Given a reviewer, two caseworkers and an anonymous visitor, when each requests create, check, submit, detail or confirmation directly, then only caseworkers can create and submit, anonymous visitors cannot access records, and cross-owner requests disclose no contents. Reviewers can read any submitted referral.

## AC-012 Data boundaries

Given synthetic input including quotes and markup, when I submit the form, send an oversized body and trigger a handled error, then text is escaped, queries treat input as data, the oversized body is rejected, headers enforce the local asset policy, and logs and responses exclude secrets and traces.

## AC-013 Persistence

Given an initialised temporary database containing a referral, when I repeat initialisation and seeding and reopen it, then existing data remains, seed users are unique and invalid foreign keys are rejected.

## AC-014 Repeatable delivery

Given a clean checkout and synthetic configuration, when CI installs, builds, tests and starts the container without AI credentials, then all required gates succeed and the container health check passes.

## AC-015 Accessible forms

Given invalid form values, when I navigate the error summary by keyboard, then each link takes me to its field, the error is associated with the control and retained answers remain available.

## AC-016 Inclusive journey

Given a keyboard user with JavaScript disabled, when I sign in, complete, amend, submit and browse a referral, then the full journey works, focus is visible and the demonstration notice remains available. Check zoom, reflow and screen-reader announcements manually.

## Traceability

| Requirement | Acceptance criterion | Planned test or gate | Status |
| --- | --- | --- | --- |
| FR-001 | AC-001 | `tests/integration/start.test.cjs` | Passed (HTTP) |
| FR-002 | AC-002 | `tests/integration/auth.test.cjs` | Passed |
| FR-003 | AC-003 | `tests/unit/referrals.test.cjs` | Passed validation and browser error journey |
| FR-004 | AC-004 | `tests/e2e/referral.spec.ts` | Passed amendment journey |
| FR-005 | AC-005 | `tests/integration/referrals.test.cjs` | Passed concurrent submission and replay |
| FR-006 | AC-006 | `tests/e2e/referral.spec.ts` | Passed |
| FR-007 | AC-007 | `tests/integration/referrals.test.cjs` | Passed role and ownership checks |
| FR-008 | AC-008 | `tests/integration/health.test.cjs` | Passed |
| SEC-001 | AC-009 | `tests/integration/auth.test.cjs` | Passed |
| SEC-002 | AC-010 | `tests/integration/auth.test.cjs` | Passed HTTP session and CSRF checks. HTTPS verification pending. |
| SEC-003 | AC-011 | `tests/integration/referrals.test.cjs` | Passed |
| SEC-004 | AC-012 | `tests/integration/auth.test.cjs` | Size limits, escaping and headers covered. Independent source review completed. |
| NFR-001 | AC-013 | `tests/integration/database.test.cjs` | Persistence and constraints passed. Auth suite verifies reseeding. |
| NFR-002 | AC-014 | `.github/workflows/ci.yml` | Local image build, health and persistence passed. Full dependency audit failed. Hosted CI pending. |
| A11Y-001 | AC-015 | `tests/e2e/referral.spec.ts` | Passed keyboard activation of case-reference error link. Manual review pending. |
| A11Y-002 | AC-016 | `tests/accessibility/journey.spec.ts` | Eight page states passed automated accessibility and reflow checks at both 320 and 1280 CSS pixels. No-JavaScript browser journey passed. Manual review pending. |

Record executed commands, environment and results when implementation reaches each criterion. Manual accessibility results belong alongside the automated report.
