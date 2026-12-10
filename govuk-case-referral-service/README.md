# Justice Case Referral Service

A fictional UK government-style service for interview demonstrations. Caseworkers currently manage referrals using email and spreadsheets. The proposed service gives each submission a reference and restricts access by role and ownership. Use synthetic information only. This project has no Ministry of Justice affiliation.

## Current status

Phase 1 provides the specification, engineering guidance and Claude Code configuration. The application entry points, package scripts, tests, container and CI workflow belong to later delivery phases. Start with the [requirements](docs/requirements.md), [acceptance criteria](docs/acceptance-criteria.md) and [decisions awaiting review](docs/decisions.md).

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

On macOS, Linux or Windows using WSL2, open a shell in this project directory. Phase 1 can be reviewed without installing application dependencies. For application development prepare Node.js 24 LTS with npm, Git and optionally Docker with Compose. Dependencies and a generated lockfile will be added during application setup.

For local configuration, copy the template and edit the copy in a trusted editor.

```sh
cp .env.example .env
```

Set `NODE_ENV` to `development`, choose a free `PORT` and set `DATABASE_PATH` to a file under `data/`. Generate a private `SESSION_SECRET` in your own terminal with `openssl rand -hex 32`. Set both pairs of demo account variables to different synthetic logins and unique passwords. Keep the local file private. The planned seed operation will hash passwords and preserve existing referrals across repeated runs. Demo authentication must refuse production startup.

## Working with Claude Code

Open this directory as the working project using `claude` on a supported workstation. Inspect the project settings before granting trust. Use plan mode for discovery. For a feature, supply a requirement ID to `/implement-feature`, review its acceptance examples, and approve the proposed change. Use `/gds-component` for templates, `/write-playwright-tests` for journeys, `/security-review` and `/review-pr` for independent review, and `/release-checklist` to record delivery evidence.

The business analyst and solution architect advise on scope and design. Backend, GDS frontend, QA and DevOps engineers work within assigned files. Security and code reviewers return findings. The human developer approves changes. For optional enterprise development through Amazon Bedrock, consult [AI governance](docs/ai-governance.md). The service has no runtime dependency on an AI provider.

## Verification and release

The [test strategy](docs/test-strategy.md) covers isolated databases, authentication, cross-owner access, duplicate submission and browser journeys. Pair automated accessibility checks with keyboard, zoom and screen-reader testing. Full WCAG compliance and government assessment require separate evidence.

Later delivery adds local run and database commands, Docker Compose bound to localhost, and CI gates for formatting, linting, types, tests, dependency audit, application and image builds. Document executable commands as each becomes available.

Before any production proposal, replace demo login with approved OIDC, select a durable session store, and agree data retention, operational monitoring, recovery, accessibility assessment and release ownership. This repository currently targets a local demonstration.
