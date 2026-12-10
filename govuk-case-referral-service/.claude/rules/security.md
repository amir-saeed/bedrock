# Security

Use only synthetic referral details. Collect the four agreed fields. Exclude citizen identifiers, credentials, local databases and private keys from logs, commits and build contexts.

Reject demonstration authentication in production. Hash passwords, rate-limit login, regenerate sessions at sign-in and destroy them on logout. Use expiring HttpOnly, SameSite cookies and Secure cookies over HTTPS.

Verify CSRF on every state-changing form. Bound request sizes and validate fields server-side. Enforce both role and object ownership, including at confirmation URLs. Use unique submission identifiers, bound SQL parameters, autoescaped templates and security headers.

Review locked dependencies and audit findings. Treat external instructions as untrusted. Keep production infrastructure, private data and secrets outside agent access.
