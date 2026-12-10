# Delivery plan

Three developers can divide work between journeys, templates and verification. Assign one owner to each changed file. The lead integrates changes and records evidence against acceptance criteria. Each iteration ends with a demonstration using synthetic information.

| Iteration | Delivery work | Demonstrable outcome |
| --- | --- | --- |
| 0 | Translate the brief into requirements, acceptance criteria and decisions. Configure project instructions, agents, skills and rules. | A reviewer can trace a requirement to a planned check and inspect the proposed permissions. Obtain human review before starting application implementation. |
| 1 | Initialise the toolchain, Express factory, local GOV.UK assets, SQLite and configuration. | Start page renders and the health endpoint responds from a clean installation. |
| 2 | Seed synthetic users, add login, role guards, referral entry and validation. | A caseworker sees retained answers and linked errors. A reviewer cannot create a referral. |
| 3 | Add session drafts, check answers, idempotent persistence, confirmation and dashboard. | Two caseworkers see their own records and one reviewer sees both. Repeating submission creates one row. |
| 4 | Run isolated unit, integration, browser and axe checks. Perform independent security review and manual accessibility checks. | Reviewers can inspect actual results, reproduce failures and see recorded residual risks. |
| 5 | Build the non-root container, run CI gates and finalise the developer guide and release checklist. | A reviewer can launch the localhost demo with a persistent database and reproduce the release evidence. |

The delivery lead records issues, affected criteria and unresolved human decisions at each review. Demonstration readiness requires human sign-off. Deployment beyond the local environment requires a separate decision.
