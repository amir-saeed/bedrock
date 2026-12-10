# Architecture decision log

All decisions are proposed on 10 December 2026 and await human approval.

## ADR-001 Use Node.js and Express.js

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | The team needs a small server-rendered service. |
| Decision | Use a supported Node.js LTS with strict TypeScript and Express. |
| Alternative considered | A full-stack framework would provide routing and rendering conventions. |
| Advantage | Small dependency surface and explicit middleware. |
| Disadvantage | The team owns middleware ordering and configuration. |
| Consequence | Export an app factory separately from startup. |
| Review trigger | The selected LTS approaches end of support. |

## ADR-002 Use a modular monolith

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | The entire journey fits a single deployable service. |
| Decision | Separate routes, controllers, services and repositories within one application. |
| Alternative considered | Separate APIs and frontend deployments. |
| Advantage | Simple local operation and integration tests. |
| Disadvantage | Components scale together. |
| Consequence | Enforce boundaries in code review. |
| Review trigger | Independent scaling or deployment becomes necessary. |

## ADR-003 Use GOV.UK Frontend and Nunjucks

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Caseworkers need accessible forms with clear errors. |
| Decision | Render official macros on the server and serve assets locally. |
| Alternative considered | Custom components or a client-rendered application. |
| Advantage | Core interactions work without JavaScript. |
| Disadvantage | Templates and asset paths depend on the package version. |
| Consequence | Test compiled and container paths. |
| Review trigger | A GOV.UK Frontend upgrade changes an asset or macro. |

## ADR-004 Use SQLite for the local demonstration

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | A single host needs reproducible persistence. |
| Decision | Enable foreign keys and use parameterised statements with unique constraints. |
| Alternative considered | A hosted relational database. |
| Advantage | No separate database process. |
| Disadvantage | Limited concurrent writes and operational resilience. |
| Consequence | Keep the local file private and mount a volume. |
| Review trigger | A second application instance is proposed. |

## ADR-005 Use server-side sessions

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Drafts and identity must survive requests. |
| Decision | Store the draft and identity server-side and send an opaque cookie. |
| Alternative considered | Client-stored form data. |
| Advantage | The browser need not hold the draft between steps. |
| Disadvantage | A local memory store loses drafts on restart. |
| Consequence | Use expiry and regenerate sessions after authentication. |
| Review trigger | Shared or durable sessions become necessary. |

## ADR-006 Use Zod for request validation

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Express receives untrusted form values. |
| Decision | Parse input at the boundary and map errors to individual controls. |
| Alternative considered | Hand-written checks. |
| Advantage | One field contract supports tests and controllers. |
| Disadvantage | An additional runtime dependency needs maintenance. |
| Consequence | Persist validated fields only. |
| Review trigger | Field rules or parsing requirements change. |

## ADR-007 Use Playwright for end-to-end testing

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | The whole journey needs browser verification. |
| Decision | Run Chromium against a managed test server with axe checks. |
| Alternative considered | HTTP-only journey tests. |
| Advantage | Tests exercise labels, navigation and rendered errors. |
| Disadvantage | Browser installation increases CI time. |
| Consequence | Use isolated fixtures and preserve failure traces. |
| Review trigger | Browser support or runtime budget changes. |

## ADR-008 Use Claude Code for AI-assisted engineering

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | The demonstration includes stakeholder-led development. |
| Decision | Use scoped project instructions, specialist agents and human review. |
| Alternative considered | Manual implementation alone. |
| Advantage | Repeatable specialist review workflows. |
| Disadvantage | Model output may be incorrect or reveal sensitive context. |
| Consequence | Use synthetic inputs and review generated changes. |
| Review trigger | Provider policy, available models or data classification changes. |

## ADR-009 Use GitHub Actions for automated quality gates

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Reviewers need reproducible verification. |
| Decision | Run format, lint, type, tests, audit, build and container gates with least privilege. |
| Alternative considered | Local checks alone. |
| Advantage | Shared results at review time. |
| Disadvantage | Hosted runner and dependency availability affect builds. |
| Consequence | Pin verified action revisions and require human release approval. |
| Review trigger | Hosting or repository layout changes. |

## ADR-010 Use Docker for reproducible local deployment

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Reviewers need consistent demonstration environments. |
| Decision | Use a multi-stage image with a non-root runtime and localhost-bound Compose. |
| Alternative considered | Host-only installation. |
| Advantage | Consistent runtime and asset packaging. |
| Disadvantage | Volume permissions and base-image updates require attention. |
| Consequence | Smoke-test the image and persistent volume. |
| Review trigger | The runtime platform or supported base changes. |

## ADR-011 Keep AI outside the application runtime

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Registering and viewing referrals is deterministic. |
| Decision | Keep model calls and provider credentials exclusively in approved development tooling. |
| Alternative considered | An application-integrated model. |
| Advantage | Runtime starts without cloud access or AI credentials. |
| Disadvantage | AI-assisted application features are outside the design. |
| Consequence | CI exercises the service without provider credentials. |
| Review trigger | A stakeholder proposes a use case requiring model inference. |

## ADR-012 Use development-only demonstration authentication

| Field | Record |
| --- | --- |
| Date | 10 December 2026 |
| Status | Proposed |
| Context | Two fictional roles need repeatable local access. |
| Decision | Seed hashed credentials from local configuration and fail closed in production. |
| Alternative considered | Integrate a real identity provider immediately. |
| Advantage | Local reviewers can exercise role boundaries offline. |
| Disadvantage | Demo credentials cannot establish real staff identity. |
| Consequence | A production proposal must use approved OIDC identity and role mapping. |
| Review trigger | Deployment beyond local demonstration is proposed. |
