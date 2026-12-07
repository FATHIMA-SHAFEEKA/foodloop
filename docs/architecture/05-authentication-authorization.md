# FoodLoop — Authentication and Authorization Architecture

## Document Information

| Attribute | Value |
|---|---|
| Document | Authentication and Authorization Architecture |
| Version | 1.0 |
| Status | Proposed Design |
| Date | 2026-12-06 |
| Related Issues | TECH-002 (#36), TECH-006 |
| Authentication | Database-backed opaque sessions |
| Authorization | RBAC and resource ownership |
| Related Documents | HLD, LLD, Database Schema, REST API Specification |

## 1. Introduction

This document defines the proposed authentication, authorization and application security architecture for FoodLoop.

The design protects account identities, user-specific resources, food listing management, reservation operations and pickup verification workflows.

Security controls must be implemented throughout development rather than introduced exclusively during final testing.

## 2. Security Objectives

- Authenticate users securely.
- Protect stored account credentials.
- Enforce account role restrictions.
- Prevent unauthorized resource access.
- Support session expiration and revocation.
- Protect sensitive pickup information.
- Prevent unauthorized collection confirmation.
- Validate external input.
- Reduce common web application security risks.
- Preserve privacy-aware security and business event records.

## 3. Authentication Strategy

FoodLoop will use database-backed opaque authentication sessions.

The browser will receive a cryptographically random session token through a protected HTTP cookie.

The backend will store a secure digest of the token in the sessions table.

Protected requests will be authenticated by validating the submitted session token against the corresponding persistent session record.

The selected strategy supports centralized session management, expiration and immediate revocation.

JWT-based authentication and managed authentication providers were considered but are not required for the current modular monolith architecture.

The decision may be revisited if native mobile clients, distributed services or additional identity requirements are introduced.

## 4. Account Registration

Registration must:

1. Validate submitted account and profile information.
2. Normalize the email address.
3. Validate the selected account role.
4. Apply the password policy.
5. Check account email uniqueness.
6. Generate a secure password hash.
7. Create the user and profile records atomically.
8. Return permitted account information.

Supported roles:

- DONOR.
- RECEIVER.

Users must not be able to register with unsupported or privileged roles.

The registration endpoint will not automatically establish an authenticated session in the initial implementation. Users will proceed to the login workflow after successful registration.

The database unique constraint remains authoritative for preventing concurrent duplicate account registration.

## 5. Password Security

Passwords will be hashed using Argon2id through an appropriate maintained Node.js library.

The password hashing configuration must be validated against the selected runtime and deployment environment.

Proposed initial Argon2id parameters:

- Memory cost: at least 19 MiB.
- Time cost: at least 2 iterations.
- Parallelism: 1.

These parameters represent a starting configuration and must be benchmarked before deployment.

Password hashing must use an independently generated random salt for each password.

The encoded password hash will be stored in the users table.

Passwords must never be:

- Stored in plaintext.
- Returned through API responses.
- Included in application logs.
- Committed to source control.
- Included in AI prompts or shared debugging records.

## 6. Password Policy

The proposed MVP password policy is:

- Minimum length of 15 characters for password-only authentication.
- Maximum length of 128 characters.
- Permit spaces and supported Unicode characters.
- Do not silently truncate passwords.
- Do not impose unnecessary character composition rules.
- Permit password managers and password pasting.
- Reject commonly compromised passwords where an appropriate screening mechanism is available.

Password validation and request size limits must prevent unreasonable resource consumption.

Password changes must require appropriate identity verification.

Routine forced password changes are not required without a security-related reason.

## 7. Login Workflow

The login operation must:

1. Validate the request.
2. Normalize the email address.
3. Retrieve the associated account.
4. Verify the submitted password.
5. Confirm that the account is active.
6. Generate a cryptographically secure session token.
7. Persist its digest and expiration information.
8. Set the authentication cookie.
9. Return permitted account and profile information.

Invalid credentials must produce a generic authentication error.

Login behavior should avoid unnecessary account existence disclosure and significant timing differences between unknown accounts and invalid passwords.

Rate limiting must be applied to authentication attempts.

## 8. Session Token Design

Session tokens must:

- Be generated using a cryptographically secure random number generator.
- Contain at least 256 bits of randomness.
- Be encoded using an appropriate transport-safe representation.
- Be unique.
- Never contain account credentials or personal information.
- Never appear in URLs.

The database will store a SHA-256 digest of the high-entropy session token rather than the raw token.

The sessions table will support:

- Session identifier.
- User identifier.
- Token digest.
- Creation timestamp.
- Expiration timestamp.
- Revocation timestamp.
- Last-used timestamp where required.

The token digest must be unique.

## 9. Session Cookie Configuration

The proposed production authentication cookie will use:

| Attribute | Proposed Value |
|---|---|
| Name | __Host-foodloop_session |
| HttpOnly | true |
| Secure | true |
| SameSite | Lax |
| Path | / |
| Domain | Omitted |
| Lifetime | Aligned with session expiration |

The __Host- prefix requires a Secure cookie, Path=/ and no Domain attribute.

Local HTTP development may use a separate development-only cookie configuration without the production prefix and Secure attribute.

Production security settings must not be weakened to accommodate local development.

The frontend and API should preferably be deployed under the same site, ideally using a same-origin API proxy.

If deployment uses separate cross-origin hosts, credentialed CORS, cookie behavior and CSRF protection must be validated against the actual hosting configuration.

## 10. Session Lifecycle

Proposed initial session policies:

- Absolute session lifetime: 24 hours.
- Inactivity timeout: 2 hours.
- No persistent remember-me functionality in the core MVP.
- Session invalidation on logout.
- Session invalidation after relevant credential changes.
- Session rejection for disabled accounts.

These durations are provisional product and security decisions.

The server remains authoritative for session validity.

Expired or revoked sessions must not authorize protected requests.

Expired session records may be removed through a controlled cleanup process.

Session activity updates may be throttled to avoid unnecessary database writes.

## 11. Authentication Middleware

Protected routes will use authentication middleware.

The middleware must:

1. Extract the session cookie.
2. Validate the token format.
3. Calculate the token digest.
4. Retrieve the associated session.
5. Validate expiration and revocation.
6. Validate account status.
7. Attach trusted user identity and role information to the request.
8. Reject invalid or missing authentication.

Authenticated identity must not be derived from arbitrary user identifiers supplied by the client.

The middleware must not expose session secrets through request logs or error responses.

## 12. Role-Based Access Control

FoodLoop supports two authenticated account roles.

### DONOR

Permitted operations include:

- Manage own profile.
- Publish food listings.
- Retrieve owned listings.
- Update eligible owned listings.
- Cancel eligible owned listings.
- Retrieve claims associated with owned listings.
- Verify pickup codes for owned listings.
- Confirm eligible collections.
- Retrieve authorized notifications and impact information.

### RECEIVER

Permitted operations include:

- Manage own profile.
- Browse eligible food listings.
- Retrieve permitted listing details.
- Reserve available portions.
- Retrieve own claims.
- Cancel eligible own claims.
- Retrieve eligible own pickup codes.
- Retrieve authorized notifications and impact information.

Guest users may access explicitly public functionality.

Unsupported roles must be rejected.

Authorization must follow a deny-by-default approach.

## 13. Resource Ownership

Role authorization alone is insufficient.

Resource ownership must be verified for all protected resource operations.

Examples:

- A donor may modify a listing only when listing.donorId matches the authenticated user identifier.
- A receiver may retrieve a claim only when claim.receiverId matches the authenticated user identifier.
- A donor may access an associated claim only when the claim belongs to a listing owned by that donor.
- A notification may be accessed only by its associated user.

Ownership restrictions must be enforced through backend business services and appropriately scoped database queries.

Client-supplied identifiers must never be treated as proof of ownership.

## 14. Authorization Request Flow

```mermaid
flowchart TD
    A[Incoming Request] --> B{Valid Session}
    B -->|No| C[401 Unauthorized]
    B -->|Yes| D{Permitted Role}
    D -->|No| E[403 Forbidden]
    D -->|Yes| F[Validate Request]
    F --> G{Authorized Resource}
    G -->|No| H[404 Resource Not Found]
    G -->|Yes| I{Business Rules Satisfied}
    I -->|No| J[Appropriate Business Error]
    I -->|Yes| K[Execute Operation]
    K --> L[Return Authorized Response]
```

Public endpoints may omit session and role checks.

Invalid request data must produce an appropriate validation error.

## 15. Logout

The logout endpoint must:

- Identify the current session where available.
- Revoke the associated session record.
- Clear the authentication cookie using matching cookie attributes.
- Return HTTP 204 on successful logout.

The frontend must:

- Clear authenticated application state.
- Clear sensitive user-specific query caches.
- Redirect the user to an appropriate public route.

Removing frontend state alone does not constitute secure logout.

## 16. Cross-Site Request Forgery Protection

Cookie-based authentication requires CSRF protection.

The proposed design includes:

- SameSite cookie restrictions.
- Validation of trusted request origins.
- Session-bound CSRF tokens for authenticated state-changing requests.
- Appropriate validation of login and registration request origins.
- Rejection of unexpected cross-origin mutation requests.

The frontend will submit the CSRF token using a dedicated request header.

The authenticated frontend retrieves its session-bound CSRF token through GET /api/v1/auth/csrf-token.

The response must use Cache-Control: no-store.

Authenticated state-changing requests must include the token through the X-CSRF-Token header.

The backend must validate the token against the current session and enforce trusted request origins.

The token generation and validation implementation must be verified through security integration tests.

GET endpoints must not perform business mutations.

SameSite cookies alone must not be treated as the complete CSRF protection strategy.

## 17. Cross-Origin Resource Sharing

CORS configuration must:

- Use explicitly approved frontend origins.
- Permit only required methods and headers.
- Enable credentials only where required.
- Avoid wildcard origins for credentialed requests.
- Use environment-specific configuration.

CORS is a browser communication policy and does not replace authentication or authorization.

The production hosting arrangement must be reviewed before finalizing CORS configuration.

## 18. Pickup Verification Security

Pickup verification codes authorize a specific food handover workflow.

The proposed MVP design uses a six-digit numeric code generated through a cryptographically secure random number generator.

Each code must be associated with a specific claim and food listing.

Codes must:

- Be retrievable only by the receiver who owns an eligible claim.
- Be verifiable only by the donor who owns the associated listing.
- Expire no later than the listing pickup deadline.
- Become unusable after cancellation, expiration or collection.
- Be protected by verification attempt limits.
- Never appear in logs or donor claim-list responses.

A short numeric code must not be stored using an unkeyed fast hash alone.

The proposed persistence mechanism uses:

- A keyed digest for verification.
- Authenticated encryption for authorized receiver retrieval.
- Encryption and digest keys stored outside the database.
- Key version information for controlled key management.

The pickup verification contract explicitly identifies the intended claim using claimId and a six-digit code.

The donor must select the intended claim before verification.

The backend must derive the associated listing from the claim and validate donor ownership.

Identical numeric codes belonging to different claims must not cause ambiguous claim selection.

Verification attempt restrictions must remain enforced across the authorized donor and listing scope.

Claim-scoped verification and collision handling must be validated through integration tests.

## 19. Pickup Verification and Collection Binding

Successful code verification must not directly change inventory.

The verification result must be bound to:

- The specific claim.
- The associated listing.
- The authorized donor.
- The donor's authenticated session.
- A short verification authorization lifetime.

Verification authorization expires at the earliest of five minutes after successful verification, the pickup code expiration, or the listing pickup deadline.

Collection confirmation must revalidate:

- Donor ownership.
- Authentication session.
- Claim status.
- Listing eligibility.
- Verification authorization.
- Pickup deadline.
- Code consumption status.

Verification state must not be trusted solely because the frontend reports that a code was verified.

Successful collection must consume the verification authorization atomically with the collection and inventory updates.

The physical database schema defines verified_session_id and verification_expires_at for session-bound pickup verification.

Collection confirmation must validate the stored verification session against the current authenticated session.

Missing, expired or revoked sessions must invalidate verification authorization.

The implementation must be validated through integration tests.

## 20. Rate Limiting

Rate limiting will protect sensitive and resource-intensive operations.

Proposed starting policies:

| Operation | Initial Policy |
|---|---|
| General API | 120 requests per minute per client |
| Login | 5 failed attempts per 15 minutes per account and client context |
| Registration | 5 requests per hour per client |
| Password recovery | 3 requests per hour per account and client context |
| Pickup verification | 5 failed attempts per 15 minutes per authorized donor and listing scope |

These values are initial design assumptions and must be tested.

Rate limiting must account for shared networks and avoid unnecessary permanent account lockouts.

Pickup verification controls must prevent bypass through repeated requests against different candidate claims.

Reverse proxy trust settings must be explicitly configured.

Multi-instance deployment may require a shared rate-limiting store.

## 21. Input Validation and Injection Prevention

All external request data must undergo runtime validation.

The application will use Zod or an equivalent approved validation library.

Validation must include:

- Required fields.
- Data types.
- Length limits.
- Numeric ranges.
- Supported enumerations.
- Identifier formats.
- Allowed update properties.

Prisma parameterized operations should be preferred.

Any required raw SQL must use safe parameter binding.

Untrusted data must not be interpolated directly into SQL statements.

## 22. Cross-Site Scripting Prevention

The application must:

- Render untrusted text safely.
- Avoid unnecessary raw HTML rendering.
- Apply appropriate Content Security Policy.
- Validate uploaded content.
- Avoid exposing authentication secrets to frontend JavaScript.
- Use appropriate security headers.

React's default escaping behavior provides useful protection but does not eliminate all XSS risks.

## 23. Sensitive Data Protection

API responses must explicitly select permitted fields.

Sensitive data includes:

- Password hashes.
- Session token digests.
- Raw authentication tokens.
- Pickup verification digests.
- Encryption keys.
- Encrypted verification data.
- Restricted pickup addresses.
- Private contact information.

Sensitive responses, including pickup code retrieval, must use appropriate cache-control restrictions.

Authentication and pickup verification responses must not be stored in shared caches.

Public discovery responses must not reveal precise private pickup locations.

## 24. Account Recovery and Email Verification

Password recovery and email verification are planned enhancements.

Their tokens must be:

- Cryptographically random.
- Purpose-specific.
- Time-limited.
- Stored as secure digests.
- Single-use where applicable.

Password recovery responses must avoid disclosing account existence.

Successful password reset must invalidate the recovery token and revoke existing authentication sessions as appropriate.

Email delivery infrastructure will be introduced only when the enhancement is implemented.

## 25. Secrets and Environment Configuration

Sensitive configuration must be stored outside source control.

Examples include:

- Database credentials.
- Pickup encryption keys.
- Pickup digest keys.
- CSRF-related secrets where applicable.
- Email provider credentials.

The repository may include an environment example file containing variable names and non-sensitive placeholders.

Production secrets must be provided through appropriate hosting configuration or secret management facilities.

Secrets must not be exposed through frontend environment variables.

## 26. Security Logging and Auditability

Relevant events may include:

- Failed authentication.
- Session creation and revocation.
- Unauthorized access attempts.
- Repeated pickup verification failures.
- Listing cancellation.
- Reservation lifecycle transitions.
- Collection confirmation.

Logs must not include passwords, raw tokens, pickup codes or unnecessary personal information.

Critical successful business transitions should create appropriate audit records within their associated transactions.

Security event retention must be proportionate to operational and privacy requirements.

## 27. Security Testing Requirements

| Test Scenario | Expected Result |
|---|---|
| Invalid login credentials | Rejected |
| Disabled account login | Rejected |
| Missing session | HTTP 401 |
| Expired session | HTTP 401 |
| Revoked session | HTTP 401 |
| Incorrect account role | HTTP 403 |
| Access another user's listing | Rejected |
| Access another user's claim | Rejected |
| Invalid CSRF token | Rejected |
| Unapproved mutation origin | Rejected |
| Unsupported profile update fields | Rejected |
| Excessive authentication attempts | Rate limited |
| Invalid pickup code | Rejected |
| Expired pickup code | Rejected |
| Unauthorized donor verification | Rejected |
| Expired verification authorization | Rejected |
| Collection from unrelated session | Rejected |
| Repeated collection | No duplicate mutation |
| Logout followed by old session reuse | Rejected |
| Sensitive fields in API responses | Absent |

Automated security-related integration tests must accompany the corresponding implemented features.

## 28. Architecture Reconciliation and Implementation Validation

The architecture baseline establishes the following security decisions:

- Persistent database-backed opaque sessions.
- Protected authentication cookies.
- Explicit registration and login behavior.
- Session-bound CSRF token retrieval and submission.
- Claim-specific pickup verification.
- Session-bound pickup verification authorization.
- Verification authorization expiration.
- Session revocation and resource ownership enforcement.

These decisions are reflected in the REST API specification, logical ERD and physical database schema.

The sessions entity is mandatory for the MVP.

The following require implementation validation:

- Cookie behavior across development and production environments.
- CSRF token generation and validation.
- Authentication session expiration and revocation.
- Pickup code generation and secure persistence.
- Claim-specific verification and collision handling.
- Session-bound collection confirmation.
- Production hosting and CORS configuration.
- Security integration tests.

Documentation reconciliation does not constitute runtime security verification.

## 29. Requirements Traceability

| Requirement Area | Security Mechanism |
|---|---|
| Secure registration | Validation, hashing and uniqueness |
| Login | Credential verification and persistent sessions |
| Logout | Server-side session revocation |
| Role permissions | RBAC middleware |
| Resource ownership | Service-level authorization |
| Password protection | Argon2id |
| Session protection | HttpOnly cookies and token digests |
| Request integrity | CSRF protection |
| Input validation | Runtime schemas |
| Pickup security | Scoped codes and verification authorization |
| Sensitive information | Explicit response selection |
| Auditability | Security and business event records |

## 30. Conclusion

The proposed FoodLoop security architecture uses persistent opaque sessions, protected cookies, role-based authorization, resource ownership checks and secure password hashing.

The design prioritizes practical security and maintainability within the modular monolith architecture.

Security controls remain proposed until implemented, reviewed and verified through automated testing.

FoodLoop is a simulated portfolio application and is not represented as a security-certified production service.