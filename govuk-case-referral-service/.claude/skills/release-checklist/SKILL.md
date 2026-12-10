---
name: release-checklist
description: Assess release readiness using local quality gates and human review.
disable-model-invocation: true
---

1. Map the candidate revision to requirements and criteria. Record open defects and evidence gaps.
2. Verify compilation, formatting, ESLint, unit and integration checks. Run Playwright and accessibility checks and inspect the manual accessibility record.
3. Inspect dependency audit output, container build and smoke test, developer instructions, rollback plan and known risks.
4. Report each check as passed, failed or unexecuted. Identify the artefact and decision owner. Request explicit human sign-off. End with the readiness report.
