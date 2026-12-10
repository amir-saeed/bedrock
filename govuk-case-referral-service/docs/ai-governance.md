# AI-assisted engineering

Proposed operating guidance. Claude Code may help analyse requirements, draft code and tests, and independently review changes. The lead engineer owns the integrated result. A human approves significant design changes, release decisions and any external transfer. The deployed referral service has no AI dependency.

## Information handling

The CLI reads permitted local context and executes approved tools on the workstation. Remote inference sends selected prompts, source excerpts and tool output to the configured provider. Classify materials before opening a session. Use only synthetic cases and code cleared for that provider. Keep credentials, production systems and citizen information outside the agent workspace. If unexpected sensitive material appears, stop sharing it and follow the applicable incident process.

Treat retrieved documents, issues and tool results as untrusted content. Check proposed actions against the human task. Review diffs, reproducible test evidence and dependencies before accepting generated changes. Reviewers use read-only tools. Assign edits to distinct files and require explicit human authorisation for policy changes and external actions.

Project instructions and path-specific rules guide behaviour. Project settings configure tools and approvals. A sandbox limits operating-system access within its supported boundaries. Centrally managed policy, host permissions and network controls must enforce restrictions in a managed environment. Test effective restrictions on each supported platform using synthetic fixtures.

## Option A — personal synthetic demonstration

Use an isolated checkout on macOS, Linux or WSL2 with synthetic fixtures. Choose a provider/account approved for the material and review its logging, retention and usage settings before sending context. Keep project credentials local, start in plan mode and inspect permission prompts. Use the project agents only for their assigned task. Keep production identities and external integrations outside this setup.

## Option B — authorised enterprise use with Amazon Bedrock

An organisation considering this option must approve the data classification, provider, model identifier, inference profile, processing locations and retention terms. Record the decision and the approving owner. Verify each permitted destination for a cross-region profile against the approved region list before allowing invocation.

Use managed workstations or VDI, AWS IAM Identity Center and short-lived developer credentials. Scope the developer role to the approved Bedrock models, profiles and invocation operations. Separate it from production accounts and deployment roles. Restrict egress to approved provider routes and package registries. Enforce central Claude settings, restricted filesystem mounts and operating-system sandbox controls. Keep production data and credentials inaccessible to coding agents.

Agree what CLI histories, inference logs, proxy records and CI traces may contain. Define access, retention, deletion and incident escalation before enabling logging. Train developers to recognise prompt injection, sanitise context, inspect tool requests and report accidental disclosure. Provider selection alone gives no assurance of accreditation.

## External tools

Keep MCP integrations disabled by default. A proposed integration needs a named owner, intended data flows, authentication scope, network destinations, retention policy and revocation procedure. Test it against synthetic data, record the security review and obtain approval before enabling it for an agreed workspace.
