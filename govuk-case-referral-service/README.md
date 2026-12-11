# Justice Case Referral Service

A fictional UK government-style service for interview demonstrations. Caseworkers currently manage referrals using email and spreadsheets. The proposed service gives each submission a reference and restricts access by role and ownership. Use synthetic information only. This project has no Ministry of Justice affiliation.

## Current status

Caseworkers can sign in, enter and amend a draft, submit it and retrieve their own referrals. Reviewers can view all submissions. The [acceptance criteria](docs/acceptance-criteria.md) record automated coverage and outstanding manual checks.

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
| `.github/workflows/ci.yml` | Project link to the runnable workflow at the enclosing Git repository root |

## Developer setup

From this project directory on macOS, Linux or Windows WSL2, use Node.js 24 LTS and npm. Install locked dependencies, then copy the configuration template to a private local file.

```sh
npm ci
cp .env.example .env
chmod 600 .env
```

In the copy, replace every placeholder. Set `NODE_ENV=development`, `PORT=3000` and `DATABASE_PATH=./data/referrals.sqlite`. Generate a random session secret in your own terminal using `openssl rand -hex 32` and set `SESSION_SECRET` to its output. Choose distinct fictional usernames and local passwords for the caseworker and reviewer variables. Keep credentials out of source control.

```sh
npm run db:seed
npm run dev
```

Open http://127.0.0.1:3000/ and select **Start now**. Sign in with the caseworker account to create a synthetic referral, then sign out and use the reviewer account to find its reference. Stop the process with Ctrl+C. Repeating the seed command updates password hashes for the configured usernames and preserves referrals. `npm run db:init` creates the schema separately. Use `npm run build` followed by `npm start` to start compiled output. Sessions and unfinished drafts expire after 30 minutes of inactivity and are lost on restart. Submitted referrals persist in SQLite.

Run `npm run check` for formatting, lint, strict TypeScript compilation and Jest tests. For isolated Chromium checks, run the following. The browser test server creates its own in-memory database and synthetic accounts.

```sh
npx playwright install chromium --only-shell
npm run test:e2e
npm run test:a11y
```

## Run with Docker Compose

From this project folder, configure the private `.env` described above and start Docker. Compose uses a dedicated SQLite volume. Seed it once with the synthetic credentials, then start the service.

```sh
docker compose build
docker compose --profile setup run --rm seed
docker compose up -d --wait referrals
docker compose ps
```

Open http://127.0.0.1:3000/ or use the port set in `.env`. The host mapping is loopback-only. The seed process receives the passwords and writes hashes to the volume. The web process receives the session secret. Run `docker compose down` to stop the demo and retain submitted referrals. Restart with `docker compose up -d --wait referrals`. The host development database and the Compose volume are separate.

## Continuous integration and rollback

GitHub Actions runs four independent checks on pull requests to main and pushes to main. The quality job performs a clean install, formatting, lint, type checking, compilation and unit/integration tests. Browser checks use Chromium with synthetic accounts and retain HTML reports and failure traces for seven days. The dependency job audits runtime and development dependencies and fails on moderate or higher findings. The container job builds the image and probes health and sign-in. The workflow has read-only repository permissions and uses SHA-pinned actions.

Configure branch protection to require **Referral service quality**, **Referral service dependencies**, **Referral service browser** and **Referral service container**, together with human review. To review coverage locally, run `npm run test:coverage`. The [delivery plan](docs/delivery-plan.md) records release evidence and outstanding decisions.

Before updating an existing demonstration, record the candidate Git revision and the running image ID with `docker compose images`. Stop the service before taking a consistent snapshot of the database volume. To roll back, use the previous reviewed source revision to rebuild and recreate the service with the same Compose project and volume. Verify health, sign-in and a known synthetic referral. If a future schema change affects compatibility, restore a verified backup into a separate volume and validate it before switching.

## Working with Claude Code

Open this directory as the working project using `claude` on a supported workstation. Inspect the project settings before granting trust. Use plan mode for discovery. For a feature, supply a requirement ID to `/implement-feature`, review its acceptance examples, and approve the proposed change. Use `/gds-component` for templates, `/write-playwright-tests` for journeys, `/security-review` and `/review-pr` for independent review, and `/release-checklist` to record delivery evidence.

The business analyst and solution architect advise on scope and design. Backend, GDS frontend, QA and DevOps engineers work within assigned files. Security and code reviewers return findings. The human developer approves changes. For optional enterprise development through Amazon Bedrock, consult [AI governance](docs/ai-governance.md). The service has no runtime dependency on an AI provider.

## Verification and release

The [test strategy](docs/test-strategy.md) covers isolated databases, authentication, cross-owner access, duplicate submission and browser journeys. Pair automated accessibility checks with keyboard, zoom and screen-reader testing. Full WCAG compliance and government assessment require separate evidence.

Release approval belongs to the human project owner after review of the checklist, audit results and outstanding accessibility evidence.

Before any production proposal, replace demo login with approved OIDC, select a durable session store, and agree data retention, operational monitoring, recovery, accessibility assessment and release ownership. This repository currently targets a local demonstration.
