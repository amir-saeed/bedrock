---
name: security-review
description: Review a local change for security defects and recommend fixes.
---

1. Identify changed files, data flows and trust boundaries. Delegate an independent source review to security-reviewer when available.
2. Inspect authentication, role and owner checks, validation, output encoding, session lifecycle, CSRF and SQL parameter binding.
3. Review dependency changes, secret handling and log redaction. Keep verification within local code and synthetic fixtures.
4. Return prioritised findings with file and line, impact, fix and regression coverage.
