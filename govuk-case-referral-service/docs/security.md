# Security design and threat model

Proposed controls for a localhost demonstration with synthetic data only. Likelihood and impact are qualitative estimates before controls. Verification entries describe planned evidence.

| Asset | Threat | Likelihood | Impact | Mitigation | Verification | Residual risk |
| --- | --- | --- | --- | --- | --- | --- |
| Protected pages | Anonymous access or guessed passwords | Medium | High | Authenticate every protected route, limit login attempts, hash passwords and use generic failures. Reject production configuration with demo authentication. | Anonymous route matrix, login limit and production-startup tests | Compromised local credentials |
| Referral contents | Cross-owner reads or reviewer writes | Medium | High | Derive identity from session, enforce create role and scope list, detail and confirmation queries by ownership or reviewer role | Two caseworkers plus reviewer attempt each operation | Incorrect future role mapping |
| Identity | Session fixation or reuse after logout | Medium | High | Regenerate on login, destroy on logout, expire inactive sessions and use HttpOnly, SameSite and HTTPS Secure cookies | Compare pre-login and post-login identifiers, retry old and expired sessions | Shared unlocked workstation |
| Draft and account | Forged state-changing request | Medium | High | Check session-bound CSRF tokens on every POST, including login and logout | Reject missing, invalid and other-session tokens without state change | Active session compromise |
| Rendered pages | Untrusted text interpreted as markup | Medium | High | Autoescape Nunjucks, use text macro options, Helmet CSP and local assets | Verify markup remains literal on form, review and detail pages | Future template escape bypass |
| SQLite | Input changes query semantics | Medium | High | Bind query parameters and validate enums, lengths and formats server-side | Review all SQL boundaries and exercise punctuation in valid descriptions | Future dynamic query errors |
| Referral integrity | Repeat confirmation creates extra rows | High | Medium | Stable server-issued submission ID, unique database constraint and post-commit draft clearance | Concurrent submits and retry after simulated write failure | Separate deliberately created drafts |
| Local records and secrets | Exposure in logs, responses, Git or image layers | Medium | High | Synthetic fields, small body limit, safe error pages, minimal health response, allowlisted log fields and build-context exclusions | Inspect error responses, logs and image context with synthetic fixtures | Free text may contain volunteered personal information |
| Build chain | Compromised package or workflow dependency | Medium | High | Install from reviewed lockfile, run dependency checks, pin actions to verified commit SHAs and restrict pipeline permissions | Review dependency diff, scan result and workflow permissions | Undisclosed upstream issue |
| Coding permissions | Instructions embedded in issues, source or web content redirect an agent | Medium | High | Treat retrieved content as evidence, restrict tools and outbound access, require human review of sensitive changes | Inspect settings and review changes against the approved task | Human approves misleading request |
| Source and credentials | Context sent to unapproved model, tool or log | Medium | High | Isolate synthetic workspace, exclude credential paths, approve provider and retention, restrict integrations | Review context scope, external destinations and managed policy before use | Authorised providers process submitted context |

Structured events should contain event name, outcome, timestamp and an independent correlation ID. Exclude raw bodies, cookies, tokens, passwords, usernames and referral descriptions. Use a strong locally generated session secret. Isolate demo account credentials, SQLite files and sidecar files from version control and container builds. Real-world deployment needs an approved identity provider, shared session infrastructure with expiry, TLS, data governance and operational monitoring.

## Phase 2 dependency audit

The runtime-only npm audit reported zero vulnerabilities. The full audit reported 18 moderate findings through Jest’s development dependencies, including glob and minimatch. The suggested Jest version change retained findings. Recheck the dependency chain before release.
