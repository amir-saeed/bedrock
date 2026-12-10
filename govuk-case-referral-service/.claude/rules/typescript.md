---
paths:
  - "src/**/*.ts"
  - "tests/**/*.ts"
---

# Typescript

Keep strict mode enabled. Name functions for the action and domain types for the thing represented. Validate unknown inputs before narrowing. Justify any use of any in review.

Prefer immutable values, small functions and explicit domain types at layer boundaries. Propagate asynchronous failures to the central error handler and handle expected domain outcomes explicitly.
