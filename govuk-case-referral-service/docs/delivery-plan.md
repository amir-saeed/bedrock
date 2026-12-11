# Delivery plan

Three developers can divide work between journeys, templates and verification. Assign one owner to each changed file. The lead integrates changes and records evidence against acceptance criteria. Each iteration ends with a demonstration using synthetic information.

| Iteration | Delivery work | Demonstrable outcome |
| --- | --- | --- |
| 0 | Translate the brief into requirements, acceptance criteria and decisions. Configure project instructions, agents, skills and rules. | A reviewer can trace a requirement to a planned check and inspect the proposed permissions. Obtain human review before starting application implementation. |
| 1 | Initialise the toolchain, Express factory, local GOV.UK assets, SQLite and configuration. | Start page renders and the health endpoint responds from a clean installation. |
| 2 | Seed synthetic users, add login, role guards, referral entry and validation. | A caseworker sees retained answers and linked errors. A reviewer cannot create a referral. |
| 3 | Add session drafts, check answers, idempotent persistence, confirmation and dashboard. | Two caseworkers see their own records and one reviewer sees both. Repeating submission creates one row. |
| 4 | Run isolated unit, integration, browser and axe checks. Perform independent security review and manual accessibility checks. | Reviewers can inspect actual results, reproduce failures and see recorded residual risks. |
| 5 | Build the non-root container, run CI gates and finalise the developer guide and release checklist. | A reviewer can launch the localhost demo with a persistent database and reproduce the release evidence. |

The delivery lead records issues, affected criteria and unresolved human decisions at each review. Demonstration readiness requires human sign-off. Deployment beyond the local environment requires a separate decision.

## Phase 5 release checklist, 11 December 2026

Candidate artefact: local image `justice-referral:phase5`. Decision owner: human project owner. Status: local demonstration verified; release approval pending.

| Check | Evidence |
| --- | --- |
| Requirements | FR-001 through FR-008 have automated evidence in the acceptance criteria. |
| Build and static checks | `npm run check` passed on Node.js 22.20.0. The container build compiled under Node.js 24. |
| Unit and integration | All 29 Jest tests passed. The separate coverage run measured 75.16% line coverage across compiled application files. |
| Browser and accessibility | All three Chromium tests passed, including the JavaScript-disabled journey and axe/reflow checks across eight page states at two widths. Manual screen-reader, zoom and visual focus checks remain open. |
| Dependencies | Runtime audit passed. Full audit failed with 18 moderate findings in development dependencies. The current Jest dependency ranges exclude the patched glob major. The CI gate retains its failure threshold. |
| Packaging | Docker build and Compose configuration validation passed. A temporary Compose stack seeded accounts, ran as non-root, published only on loopback, became healthy, accepted a referral and retrieved it after container recreation. The test stack and its synthetic volume were removed. |
| Pipeline | Workflow parsed and action pins checked against upstream tags. Hosted execution and branch protection require repository-owner action. |
| Operations | README covers local setup, Compose, persistence and rollback. The project release-checklist skill provides the human review procedure. |

The owner should review the full dependency audit and manual accessibility evidence before approving release. The mandatory full audit currently blocks a green CI run.
