---
name: review-pr
description: Review a local diff against requirements before a human merge decision.
disable-model-invocation: true
---

1. Inspect the local Git diff and map each behavioural change to its requirement and criteria.
2. Trace changed paths for correctness and architectural consistency. Check security, accessibility, test coverage and migration impact.
3. Request independent specialist reviews where relevant. Return prioritised findings with file references, test evidence and open questions. Leave push and merge to the human owner.
