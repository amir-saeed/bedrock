---
paths:
  - ".github/workflows/**/*"
  - "Dockerfile"
  - "docker-compose.yml"
  - ".dockerignore"
---

# Devops

Use npm ci with the committed installation-generated lockfile. Compile in a build stage, copy runtime templates and assets, run the container as a non-root user and bind the demo to localhost.

Pin workflow actions to verified commit SHAs and give jobs minimal permissions. Fail mandatory quality gates on errors. Keep synthetic test credentials and production environments separate.

Identify immutable build artefacts by digest. Document the previous known-good revision, storage compatibility and rollback procedure. Require human release approval.
