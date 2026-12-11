# Verification strategy

Proposed for implementation. Record each executed command, outcome and covered criterion in the phase report. Keep unexecuted cases visible in the traceability table.

| Layer | Evidence |
| --- | --- |
| Jest unit tests | Exercise case-reference length and character boundaries, enum choices and description limits. Verify generated references, role and ownership decisions, retry behaviour and preservation of a draft on failure. |
| Supertest integration | Instantiate the Express factory against a fresh temporary database. Exercise health, protected routes, login regeneration, expiry, logout, every POST with invalid CSRF, retained form values, direct check-answers access, owner-scoped reads and persisted submissions. Query the database after duplicate submissions. |
| Playwright Chromium | Start the service with a dedicated test webServer. Follow sign-in, empty dashboard, errors, check and amend, confirm, return to dashboard, open detail and sign out. Exercise reviewer reads, blocked writes and another owner's detail and confirmation. Repeat the core journey with JavaScript disabled. |
| axe with Playwright | Scan start, login, form, invalid form, check answers, confirmation and dashboard using applicable WCAG A and AA tags through 2.2. Assert zero in-scope violations and preserve failure diagnostics. |

Use generated synthetic account credentials, deterministic case references and independent browser contexts. Allocate a temporary database per suite or worker, enable foreign keys and close connections before cleaning up only test-owned files. Seed two caseworkers and a reviewer idempotently. Use role and label locators and web-first assertions. Record any browser or assistive technology versions used.

## Manual review

Walk through the full journey using only a keyboard. Check skip link, visible focus, tab order, every Change link and the relationship between error summary, inline message and input. At 400% zoom or 320 CSS pixels check reflow and readable tables. With a screen reader, verify titles, headings, field groups, errors, summary rows and the confirmation reference. Ask a reviewer to explain the next step from each page and flag unclear wording.

Explore two browser tabs, reload after submission, back navigation, draft expiry, a database write failure and a change of signed-in user. Record steps, expected and observed results, severity and unresolved risk. Automated axe results cover only machine-testable criteria. Human assessment is needed for wider WCAG claims.

## CI and evidence

Require formatting, lint, strict type checking, unit and integration checks, dependency audit, build, browser installation, journey and accessibility suites and container build. Use isolated synthetic fixtures for reports and traces. Investigate dependency findings before release and record any approved time-limited exception with owner and rationale. Require review on protected main and rerun failed checks after a fix. Release approval also requires a manual accessibility record, container health check and rollback procedure.

## Phase 4 verification, 11 December 2026

Two read-only reviewers inspected the service source for security, correctness and accessibility. The checks used isolated synthetic fixtures on Node.js 22.20.0.

| Check | Result |
| --- | --- |
| `npm run check` | Formatting, lint, strict compilation and all 29 Jest tests passed. |
| `playwright test` | Three Chromium tests passed, including the JavaScript-disabled referral journey. |
| axe and reflow | Start, login, entry, validation errors, check answers, confirmation, dashboard and detail passed at 320 and 1280 CSS pixels. The narrow dashboard table supports horizontal scrolling by keyboard. |
| `npm audit --omit=dev` | Zero runtime findings. |
| `npm audit` | Failed with 18 moderate findings in the Jest development dependency tree involving glob and minimatch. The earlier Jest downgrade retained findings. Reassess when a compatible patched dependency tree is available. |

Review fixes include renewal of the session cookie during read-only activity, allocation of anonymous sessions only when a sign-in form needs a token, and containment of the wide dashboard table. Before the layout fix, the populated dashboard measured 674 CSS pixels at a viewport width of 320.

Human screen-reader testing, actual browser zoom, visual focus and content review remain outstanding. Automated reflow measurement and keyboard checks cover only the interactions exercised.
