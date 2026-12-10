---
paths:
  - "tests/**/*"
  - "jest.config.*"
  - "playwright.config.*"
---

# Testing

Use Jest for domain logic, Supertest for HTTP and session boundaries, Playwright for user journeys and axe for representative page states. Include invalid input, cross-owner access, reviewer restrictions, CSRF failures and repeat submission.

Use isolated temporary databases and deterministic synthetic fixtures. Use web-first assertions in browser tests. Preserve failing tests until the underlying defect is understood. Record commands and actual outcomes alongside manual checks.
