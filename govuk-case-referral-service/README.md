# Justice Case Referral Service

A fictional UK government-style service for interview demonstrations. Caseworkers currently manage referrals using email and spreadsheets. The proposed service gives each submission a reference and restricts access by role and ownership. Use synthetic information only. This project has no Ministry of Justice affiliation.

## Current status

The Phase 2 application serves the start page and health endpoint. Start now opens a sign-in availability page. Authentication and referral submission are scheduled for Phase 3. See the [acceptance criteria](docs/acceptance-criteria.md) for test coverage.

## User journey

```mermaid
flowchart LR
  Start --> Login
  Login -->|Caseworker| Form --> Check
  Check -->|Change| Form
  Check -->|Submit| Confirmation --> Dashboard
  Login -->|Reviewer| Dashboard
  Dashboard --> Details
```

The caseworker dashboard lists owned referrals. The reviewer dashboard lists all referrals. The form collects a synthetic case reference, referral type, priority and a short description.

## Proposed implementation

```mermaid
flowchart LR
  Browser --> Express --> Controller --> Service --> Repository --> SQLite
  Controller --> Nunjucks --> Browser
```

Use Node.js 24 LTS and strict TypeScript. Express Session holds the authenticated identity and draft, Zod validates inputs, and Helmet supplies security headers. Serve GOV.UK Frontend assets locally. Use Jest and Supertest for server behaviour, Playwright for browser journeys and axe for automated accessibility checks.

| Path | Purpose |
| --- | --- |
| `CLAUDE.md`, `.claude/` | Instructions, settings, agents, skills and path-specific rules |
| `docs/` | Product scope, acceptance criteria, decisions, architecture, threats, testing, delivery and AI governance |
| `src/` | Application factory and server entry point, HTTP layers, business logic, persistence and templates |
| `tests/` | Unit, integration, browser and accessibility suites with synthetic fixtures |
| `.github/workflows/` | Requested project-relative CI location. GitHub discovers workflows from the Git repository root. Running CI from the enclosing bedrock repository will require root-level integration. |

## Developer setup

From this project directory on macOS, Linux or WSL2, use Node.js 24 LTS and npm. Run the following to install locked dependencies, build and start the local service.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000/ for the start page or http://127.0.0.1:3000/health for the liveness response. Stop the process with Ctrl+C. The server opens a SQLite database at `./data/referrals.sqlite` and creates missing tables. Run `npm run db:init` to initialise it separately. Use `npm run build` followed by `npm start` to run compiled output.

Configuration is optional. Set `PORT`, `DATABASE_PATH` and `NODE_ENV` through the environment or a private local `.env` file. Use `development` or `test`. If copying `.env.example`, replace the placeholders first. The demo account fields and session secret are reserved for Phase 3. Run `npm run check` for formatting, lint, type checks, compilation and isolated integration tests.

## Working with Claude Code

Open this directory as the working project using `claude` on a supported workstation. Inspect the project settings before granting trust. Use plan mode for discovery. For a feature, supply a requirement ID to `/implement-feature`, review its acceptance examples, and approve the proposed change. Use `/gds-component` for templates, `/write-playwright-tests` for journeys, `/security-review` and `/review-pr` for independent review, and `/release-checklist` to record delivery evidence.

The business analyst and solution architect advise on scope and design. Backend, GDS frontend, QA and DevOps engineers work within assigned files. Security and code reviewers return findings. The human developer approves changes. For optional enterprise development through Amazon Bedrock, consult [AI governance](docs/ai-governance.md). The service has no runtime dependency on an AI provider.

## Verification and release

The [test strategy](docs/test-strategy.md) covers isolated databases, authentication, cross-owner access, duplicate submission and browser journeys. Pair automated accessibility checks with keyboard, zoom and screen-reader testing. Full WCAG compliance and government assessment require separate evidence.

Later delivery adds Docker Compose bound to localhost, and CI gates for formatting, linting, types, tests, dependency audit, application and image builds. Document executable commands as each becomes available.

Before any production proposal, replace demo login with approved OIDC, select a durable session store, and agree data retention, operational monitoring, recovery, accessibility assessment and release ownership. This repository currently targets a local demonstration.
