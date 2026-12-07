# ADR-004 — Architecture Baseline and Consistency Decisions

## Document Information

| Attribute | Value |
|---|---|
| Status | Accepted |
| Date | 2026-12-06 |
| Related Issue | TECH-002 (#36) |
| Decision Type | Architecture Reconciliation |
| Related ADRs | ADR-001, ADR-002, ADR-003 |

## 1. Context

FoodLoop's architecture was developed progressively through requirements engineering, technology selection, high-level design, low-level design, database modelling, API design, authentication design and transaction design.

Several decisions were finalized after earlier documents had been created.

This record establishes a proposed consistent architecture baseline and identifies required documentation updates.

## 2. Architecture Baseline

- Mobile-first responsive web application.
- Monorepo repository strategy.
- Three-tier logical architecture.
- Feature-based modular monolith backend.
- React, TypeScript, Vite and Tailwind CSS frontend.
- Node.js, Express and TypeScript backend.
- MySQL InnoDB relational database.
- Prisma ORM.
- Versioned REST API.
- Database-backed opaque authentication sessions.

## 3. Authentication Decision

Database-backed sessions are mandatory for the MVP.

The sessions entity and corresponding physical database table must be included in the implementation baseline.

Authentication will use protected HTTP-only cookies, server-side session validation, expiration and revocation.

Backend role-based authorization and resource ownership checks remain authoritative.

## 4. CSRF Protection Decision

The API will provide:

GET /api/v1/auth/csrf-token

The endpoint requires an authenticated session and returns a session-bound CSRF token.

The response must not be cached.

Authenticated state-changing requests must include the X-CSRF-Token header.

The backend must validate the token and applicable request origin.

Login and registration requests must enforce the applicable origin validation policy.

## 5. Pickup Verification Decision

Pickup verification will explicitly identify the intended claim.

POST /api/v1/pickup/verify

The request body contains:

- claimId: UUID.
- code: six-digit numeric string.

The backend derives the associated listing from the claim and validates donor ownership.

Verification attempt restrictions must apply across the relevant donor and listing scope.

Successful verification must not change inventory.

Verification authorization must be bound to the authenticated donor session and expire within five minutes or at the applicable pickup deadline, whichever occurs first.

The pickup_verifications table must include:

- verified_session_id: nullable session foreign key.
- verification_expires_at: nullable UTC timestamp.

The session foreign key will use ON DELETE SET NULL.

A missing, revoked or expired session must invalidate verification authorization.

Collection confirmation must revalidate and atomically consume the authorization.

## 6. Idempotency Decision

Covered business mutations must support scoped idempotency keys.

The initial retention period is 24 hours.

Successful business mutations and their idempotency results must be persisted atomically.

Identical authorized retries return the original permitted result.

Conflicting request fingerprints return HTTP 409.

Automatic retries beyond the supported retention period require resource-state reconciliation.

## 7. Transaction Decision

Inventory-sensitive operations will use:

- MySQL InnoDB transactions.
- READ COMMITTED isolation.
- Pessimistic listing row-level locking.
- Consistent lock acquisition order.
- Prisma interactive transactions.
- Database integrity constraints.
- Atomic business state transitions.
- Bounded retries for supported transient failures.

The initial retry policy permits three total transaction attempts.

All database-specific behaviour must be validated through integration testing.

## 8. Application Organization Decision

FoodLoop will use feature-based frontend organization and feature-based backend modules containing appropriate technical layers.

This refines the earlier layer-first examples in ADR-001 without changing the monorepo decision.

The application structure document defines the intended implementation organization.

Directories and abstractions will be introduced progressively as required.

## 9. Deployment Considerations

Production hosting must support secure cookie-based authentication.

A same-origin frontend and API arrangement through an appropriate proxy or routing configuration is preferred.

The final hosting provider, CORS configuration and production environment settings remain subject to deployment validation.

## 10. Required Documentation Updates

| Review ID | Affected Documents | Required Change |
|---|---|---|
| AR-001 | ERD and physical schema | Make sessions mandatory |
| AR-002 | REST API specification | Add CSRF token retrieval contract |
| AR-003 | ERD and physical schema | Add verification session relationship and expiration |
| AR-004 | REST API and authentication architecture | Identify pickup verification by claim |
| AR-005 | REST API specification | Document 24-hour idempotency retention |
| AR-006 | Physical schema and API specification | Reference selected transaction strategy |
| AR-007 | ADR-001 | Reference feature-based application organization |
| AR-008 | README | Add architecture documentation links |

## 11. Implementation Validation

The following remain subject to practical verification:

- Node.js and dependency compatibility.
- Prisma and MySQL compatibility.
- Database migration constraints.
- Active reservation uniqueness.
- Row locking and transaction isolation.
- Idempotency acquisition and replay.
- Session and CSRF protection.
- Pickup verification security.
- Concurrent reservation behaviour.
- Production cookie configuration.
- Performance and accessibility targets.

## 12. Consequences

The proposed baseline reduces ambiguity between architecture documents and establishes a consistent direction for implementation.

Additional documentation changes are required before the architecture review can be completed.

This decision record does not establish that any application feature, database constraint or security mechanism has already been implemented or tested.

## 13. Approval

This architecture baseline has been accepted following
documentation review and reconciliation.

The accepted decision will be integrated into the main
branch through the pull request associated with TECH-002 (#36).

## Architecture Approval

**Status:** Accepted

**Approval Date:** 2026-12-07

**Approved By:** FoodLoop Project Developer

The architecture baseline has undergone a developer-led
documentation review and reconciliation.

The following reconciliation activities have been completed:

- Group A: Database and entity relationship reconciliation.
- Group B: API and security contract reconciliation.
- Group C: Architecture documentation and README reconciliation.

The selected architecture is approved as the baseline
for application implementation.

Implementation compatibility, runtime security, database
constraints, concurrency behavior and performance remain
subject to automated testing and validation.

Future significant architecture changes must be documented
through additional Architecture Decision Records.
