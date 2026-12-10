# Service architecture

Proposed for stakeholder review. One Express application supports a fictional case referral journey. The local demonstration boundary contains the application, session store and SQLite file.

## System context and local deployment

```mermaid
flowchart LR
    C[Caseworker] --> B[Web browser]
    R[Reviewer] --> B
    B -->|Loopback HTTP| E[Local Express process or Docker container]
    E --> S[In-process development session store]
    E --> D[(SQLite file on disk or mounted volume)]
```

Both roles authenticate locally using synthetic seeded accounts. Caseworkers enter and submit their own referrals. Reviewers have read access across owners. Official frontend assets are served locally. The runtime requires no external model or identity service.

## Components and request lifecycle

```mermaid
flowchart LR
    Browser --> Middleware --> Routes --> Controllers
    Controllers --> Validators[Zod validators]
    Controllers --> Services --> Repositories --> SQLite
    Controllers --> Templates[Nunjucks and GOV.UK macros] --> Browser
```

The server entry point opens the configured database and HTTP listener, and releases both on shutdown. The application factory accepts test configuration without binding a port. Middleware limits body size, sets security headers, loads the session and checks form tokens. Routes enforce authentication and role. Controllers handle HTTP responses. Services apply access and submission rules. Repositories bind SQL parameters and scope object reads by user identity and role. Centralised error handling returns a generic page and logs only permitted diagnostic fields.

## From sign-in to submission

Sign-in checks a stored password hash and regenerates the session ID before binding the user identity. A session holds a validated draft and its server-generated submission identifier. Change links reopen the draft for editing. Direct access to check answers without a valid draft redirects to the form. Logout destroys the session. Expiry or a process restart can discard unfinished drafts.

```mermaid
sequenceDiagram
    actor C as Caseworker
    participant W as Web application
    participant S as Session store
    participant D as SQLite
    C->>W: POST referral form
    W->>S: Save validated draft and submission ID
    W-->>C: Redirect to check answers
    C->>W: POST confirmation with CSRF token
    W->>S: Read identity and draft
    W->>D: Insert with unique submission ID and reference
    D-->>W: Confirm commit or identify existing owner-scoped row
    W->>S: Clear committed draft
    W-->>C: Redirect to confirmation
    C->>W: GET confirmation
    W->>D: Look up accessible referral
    W-->>C: Render reference and next steps
```

A persistence failure keeps the draft available for retry. A replay after draft clearance returns a safe redirect. The database enforces uniqueness for concurrent requests that read the same draft.

## Data model

```mermaid
erDiagram
    USERS ||--o{ REFERRALS : owns
    USERS {
        integer id PK
        text username UK
        text password_hash
        text role
        text created_at
    }
    REFERRALS {
        integer id PK
        text reference UK
        text case_reference
        text referral_type
        text priority
        text description
        text status
        integer owner_user_id FK
        text submission_id UK
        text created_at
    }
```

Require every field, enforce foreign keys per connection and constrain role and status. Record creation times in UTC. Initialise schema idempotently and seed account hashes from locally supplied configuration.

## Production design for consideration

```mermaid
flowchart LR
    Browser -->|TLS| Gateway --> App[Application instances]
    App -->|OIDC| IdP[Approved identity provider]
    App --> Store[Shared expiring session store]
    App --> DB[(Managed persistent database)]
    App --> Audit[Access-controlled monitoring]
```

Production requires separate approval of identity claims, role mapping, infrastructure, retention, audit, recovery and accessibility. Refuse startup with demo authentication in production. Record production topology and migration choices in a new decision before implementation.
