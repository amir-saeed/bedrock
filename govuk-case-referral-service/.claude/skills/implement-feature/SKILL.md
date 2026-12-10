---
name: implement-feature
description: Implement an approved user story or requirement and report its coverage.
argument-hint: "[requirement ID or user story]"
---

1. Resolve $ARGUMENTS to a story in docs/requirements.md and find its entries in docs/acceptance-criteria.md. Ask the business analyst about ambiguous scope.
2. Inspect current code and tests. Summarise the smallest change, affected files and required tests. Seek human approval for architectural changes.
3. Add the relevant tests and implement the agreed feature. Execute its unit, integration and applicable Playwright checks.
4. Request independent code review. Report coverage by criterion, commands run, failures and outstanding risks.
