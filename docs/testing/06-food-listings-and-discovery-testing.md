# FoodLoop - Food Listings and Discovery Testing Report

## 1. Document Information

| Property | Value |
|---|---|
| Milestone | M2 - Food Listings and Discovery |
| Scope | Backend verification |
| Status | Local regression passed |
| Test framework | Node.js test runner and Supertest |
| Database | Isolated MySQL test database |

## 2. Testing Objectives

- Verify listing lifecycle behavior.
- Verify role and ownership authorization.
- Protect private account and pickup information.
- Validate inventory invariants.
- Verify receiver discovery eligibility.
- Verify dashboard data isolation.
- Prevent duplicate mutations.
- Verify rejected operations and transaction recovery.
- Detect regressions in existing backend functionality.

## 3. Testing Strategy

### Unit Testing

Unit tests cover validation schemas, request fingerprinting
and listing response mapping.

### Integration Testing

Integration tests exercise the Express API against an
isolated relational test database.

Fixtures create scoped accounts, categories, listings,
claims and collection records.

### Concurrency Testing

Concurrent requests verify that repeated idempotent
operations do not produce duplicate business mutations.

### Compile-Time Testing

Explicit Prisma input checks verify valid and invalid
input shapes independently of runtime tests.

## 4. Test Environment

| Component | Version |
|---|---|
| Node.js | 22.20.0 |
| TypeScript | 6.0.3 |
| Prisma | 7.10.1 |
| Prisma MariaDB adapter | 7.10.1 |
| MySQL Server | 9.6.0 |

The integration suite uses the isolated foodloop_test
database.

Database fixture safeguards verify the intended test
environment before writing test data.

## 5. M2 Test Inventory

| Test category | Count |
|---|---:|
| M2 unit tests | 55 |
| M2 integration tests | 111 |
| Total M2 runtime tests | 166 |
| Additional compile-time checks | 7 |

## 6. Integration Coverage

| Test range | Coverage |
|---|---|
| I001-I070 | Initial fixtures, publication, discovery and mutations |
| I071-I088 | Donor and receiver dashboard behavior |
| I089-I096 | Associated claims and ownership |
| I097-I100 | Concurrent idempotent mutations |
| I101-I104 | Rejected operations, rollback and recovery |
| I105-I111 | Additional dashboard eligibility scenarios |

## 7. Requirements Traceability

| Issue | User story | Backend verification | Frontend acceptance |
|---|---|---|---|
| #10 | US-009 Donor dashboard | Passed | Pending |
| #11 | US-010 Publish listing | Passed | Pending |
| #12 | US-011 Manage listings | Passed | Pending |
| #13 | US-012 Edit listing | Passed | Pending |
| #14 | US-013 Cancel listing | Passed | Pending |
| #16 | US-015 Receiver home | Passed | Pending |
| #17 | US-016 Browse listings | Passed | Pending |
| #18 | US-017 Filter by category | Passed | Pending |
| #19 | US-018 Listing details | Passed for implemented discovery scope | Pending |

This table records backend story-level verification.

It does not establish complete end-to-end acceptance or
authorize closure of the associated GitHub issues.

## 8. Complete Backend Regression

| Area | Unit | Integration | Total |
|---|---:|---:|---:|
| Backend foundation | 22 | 40 | 62 |
| Authentication and accounts | 54 | 96 | 150 |
| Database integrity | 0 | 22 | 22 |
| Food listings and discovery | 55 | 111 | 166 |
| Total | 131 | 269 | 400 |

### Latest Runtime Results

| Metric | Result |
|---|---:|
| Total tests | 400 |
| Passed | 400 |
| Failed | 0 |
| Skipped | 0 |
| Cancelled | 0 |
| Pass rate | 100% |

These results describe the latest completed local runtime
regression and not production certification.

## 9. Concurrency Verification

Four concurrency scenarios were executed successfully
across three repeated runs.

The scenarios covered:

- Identical concurrent publication requests.
- Conflicting concurrent publication requests.
- Identical concurrent quantity updates.
- Identical concurrent cancellation requests.

Repeated executions are not counted as additional unique
tests in the runtime inventory.

## 10. Transaction Verification

Verified scenarios include:

- Rejected publication with an inactive category.
- Rejected quantity reduction below committed inventory.
- Cancellation rejection for inconsistent reservation data.
- Successful retry after inventory reconciliation.

The tests verify relevant database state, audit records
and idempotency records.

They do not provide exhaustive fault injection after every
possible transactional write.

## 11. Eligibility Verification

Additional dashboard tests verify:

- Partially reserved listings remain eligible.
- Fully reserved listings are excluded.
- Elapsed pickup deadlines are excluded.
- Inactive categories are excluded.
- Disabled donors are excluded.
- Cancelled listings are excluded.
- Completed listings are excluded.

## 12. Compile-Time Regression

The permanent Prisma input regression verifies:

- Client type is not any.
- User delegate type is not any.
- Update method type is not any.
- Generated user update input type is not any.
- Valid account status is accepted.
- Invalid update property is rejected.
- Invalid account status enum is rejected.

All seven checks passed through TypeScript compilation.

These checks are not included in the 400 runtime tests.

## 13. Regression Commands

Run from the backend directory:

    npm run db:generate
    npm run db:test:status
    npm run typecheck
    npm run typecheck:tests
    npm run typecheck:prisma
    npm run test:unit
    npm run test:integration
    npm run test:listings
    npm test
    npm run build

The standardized npm test command runs the unit and
top-level integration test suites.

Integration files execute sequentially to reduce shared
database interference.

The standalone database connection script is separate
from the automated test-file inventory.

## 14. Known Verification Limitations

- Frontend acceptance and end-to-end UI testing are pending.
- Dedicated idempotency replay-expiry boundary tests are pending.
- Automated expired-key cleanup is not implemented.
- Exhaustive late-stage transaction fault injection is pending.
- Production deployment and runtime verification are pending.
- M3 reservation and collection endpoints require their own tests.

## 15. Release Recommendation

The locally verified M2 backend is suitable for final
repository review and preparation of a backend pull request.

The M2 milestone must not be closed until the frontend
implementation, remaining acceptance criteria and
Definition of Done are satisfied.
