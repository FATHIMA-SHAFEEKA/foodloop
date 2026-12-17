# FoodLoop — Transaction and Concurrency Architecture

## Document Information

| Attribute | Value |
|---|---|
| Document | Transaction and Concurrency Architecture |
| Version | 1.0 |
| Status | Proposed Design |
| Date | 2026-12-06 |
| Related Issues | TECH-002 (#36), TECH-007 |
| Database | MySQL InnoDB |
| ORM | Prisma |
| Concurrency Strategy | Pessimistic row-level locking |
| Transaction Isolation | READ COMMITTED |

## 1. Introduction

FoodLoop supports partial quantity reservations, allowing multiple receivers to reserve portions from the same food listing.

Concurrent reservation requests introduce risks involving overbooking, duplicate processing, inconsistent inventory counters and invalid lifecycle transitions.

This document defines the proposed transactional architecture for preserving business and database consistency.

## 2. Engineering Objectives

- Prevent concurrent inventory overbooking.
- Maintain non-negative inventory quantities.
- Preserve the inventory balance invariant.
- Prevent duplicate active reservations.
- Support safe request retries.
- Prevent duplicate collection confirmation.
- Preserve completed collection history.
- Ensure atomic business operations.
- Enforce authoritative pickup deadlines.
- Recover safely from transient transaction failures.

## 3. Inventory Invariant

The following invariant must always hold:

Total = Available + Reserved + Collected + Unavailable.

All quantities must remain non-negative integers.

Additional consistency requirements:

- Reserved quantity equals the sum of active RESERVED claim quantities.
- Collected quantity equals the sum of completed collection quantities.
- Every collected claim has exactly one collection record.
- Terminal listings contain no available or reserved inventory.
- Terminal claims have no usable pickup verification credentials.
- Completed quantities must never return to available inventory.

The database schema will enforce applicable row-level constraints.

Cross-table consistency must be maintained through coordinated transactions and verified through integration tests.

## 4. Concurrency Risks

| Risk | Description |
|---|---|
| Race condition | Concurrent requests depend on overlapping resource state |
| Lost update | One operation overwrites another operation's changes |
| Overbooking | Reservations exceed available inventory |
| Duplicate processing | A retried request creates additional mutations |
| Invalid state transition | An operation uses outdated lifecycle information |
| Deadlock | Transactions wait on locks held by one another |
| Partial persistence | Related database changes do not complete together |
| Stale reads | Previously retrieved availability no longer reflects current inventory |

Frontend state must not be considered authoritative for inventory decisions.

## 5. Selected Concurrency Strategy

FoodLoop will use pessimistic row-level locking for inventory-sensitive operations.

The primary food listing record will act as the coordination point for operations that modify its inventory or lifecycle.

The proposed implementation combines:

- InnoDB transactions.
- Prisma interactive transactions.
- Parameterized locking queries where required.
- Database uniqueness constraints.
- Database check constraints.
- Transactional business rule validation.
- Idempotency records.
- Bounded transient failure retries.

Distributed locking infrastructure is not required for the current modular monolith architecture.

## 6. Transaction Isolation

The proposed transaction isolation level is READ COMMITTED.

Inventory-sensitive operations must explicitly acquire the necessary database locks.

Business decisions must be based on authoritative data retrieved after acquiring the relevant locks.

READ COMMITTED alone does not prevent all concurrency anomalies.

Correctness depends on consistent locking, transactional updates and database constraints.

The selected isolation configuration must be validated against the installed MySQL and Prisma versions.

## 7. Transaction Boundaries

The following operations require coordinated database transactions:

| Operation | Transaction Required |
|---|---|
| Account and profile creation | Yes |
| Food listing publication | Yes |
| Inventory-sensitive listing updates | Yes |
| Listing cancellation | Yes |
| Reservation creation | Yes |
| Reservation cancellation | Yes |
| Pickup verification state changes | Yes |
| Collection confirmation | Yes |
| Listing and claim expiry | Yes |
| Successful idempotency persistence | Yes |
| Ordinary listing retrieval | Not generally |

All related data access operations must use the same transaction context.

Services must not accidentally execute critical writes through a separate global database client.

## 8. Locking Strategy

Inventory-sensitive operations must acquire locks in a consistent order.

The proposed order is:

1. Scoped idempotency record, where applicable.
2. Food listing record.
3. Associated claim records in deterministic identifier order.
4. Pickup verification records.
5. Related collection and audit writes.

Operations that do not require an idempotency record begin with the food listing lock.

When a request initially identifies a claim, the associated listing identifier may be discovered before acquiring locks.

The claim must be retrieved and revalidated after acquiring the listing lock.

Preliminary reads must not be treated as authoritative business decisions.

All operations affecting the same listing must follow the same coordination convention.

The final lock order must be validated through concurrency testing.

## 9. Reservation Creation

### 9.1 Preconditions

- Authenticated receiver account.
- Valid request body.
- Positive integer reservation quantity.
- Required acknowledgement.
- Valid idempotency key.

### 9.2 Transaction Workflow

1. Begin transaction.
2. Acquire or resolve the scoped idempotency record.
3. Return an authorized previous result when an identical request has already succeeded.
4. Lock the target food listing.
5. Retrieve the current authoritative listing state.
6. Verify the listing is active.
7. Verify the pickup deadline has not passed.
8. Verify sufficient available quantity.
9. Verify the receiver has no existing active claim for the listing.
10. Create the RESERVED claim.
11. Reduce available quantity.
12. Increase reserved quantity.
13. Establish the associated pickup verification record.
14. Record the significant business event.
15. Persist the successful idempotency result.
16. Commit the transaction.
17. Return HTTP 201.

If any critical operation fails, the transaction must roll back.

### 9.3 Conceptual Sequence Diagram

```mermaid
sequenceDiagram
    participant R as Receiver
    participant A as Express API
    participant S as Claims Service
    participant D as MySQL

    R->>A: POST /claims
    A->>A: Authenticate and validate
    A->>S: Reserve portions
    S->>D: Begin transaction
    S->>D: Resolve idempotency key
    S->>D: Lock listing row
    D-->>S: Current listing state
    S->>S: Validate business rules

    alt Reservation permitted
        S->>D: Create claim
        S->>D: Update inventory
        S->>D: Create pickup verification
        S->>D: Persist audit and result
        S->>D: Commit
        S-->>A: Reservation result
        A-->>R: HTTP 201
    else Reservation rejected
        S->>D: Rollback
        S-->>A: Business conflict
        A-->>R: Appropriate error
    end
```

## 10. Locking Query Concept

The following SQL illustrates the proposed listing locking mechanism.

It is not an executable migration or complete implementation.

```sql
SELECT id, status, available_quantity, pickup_deadline
FROM food_listings
WHERE id = ?
FOR UPDATE;
```

The identifier must be safely parameterized.

The query must execute within the active database transaction.

The listing lock must remain held until the transaction commits or rolls back.

Prisma compatibility and raw-query behavior must be validated during implementation.

## 11. Reservation Cancellation

Reservation cancellation must verify receiver ownership and current claim eligibility.

The transaction must:

1. Resolve the idempotency record.
2. Lock the associated listing.
3. Lock and retrieve the claim.
4. Revalidate ownership and claim status.
5. Evaluate the authoritative pickup deadline.
6. Transition an eligible claim to CANCELLED.
7. Reduce reserved quantity.
8. Restore available quantity only when the listing remains active and unexpired.
9. Invalidate the pickup verification record.
10. Record the business event.
11. Persist the successful idempotency result.
12. Commit.

If the listing has expired, the normal cancellation operation must not restore availability.

Expiry processing must be applied through the coordinated expiry workflow.

A rejected cancellation may return a lifecycle conflict without independently mutating expired inventory.

## 12. Listing Quantity Modification

Only the owning donor may modify an eligible listing.

The transaction must:

- Resolve the idempotency record.
- Lock the listing.
- Revalidate ownership and lifecycle.
- Validate the proposed total quantity.
- Preserve reserved and collected quantities.
- Recalculate available quantity.
- Preserve the inventory invariant.
- Update lifecycle status where applicable.
- Record the business event.
- Commit.

For active listings:

New Available = New Total - Reserved - Collected.

The new total must remain positive and must not be less than reserved plus collected quantities.

If an eligible reduction results in all remaining total portions having already been collected, the listing must transition to COMPLETED within the same transaction.

Critical listing changes must not invalidate existing reservations.

## 13. Listing Cancellation

The owning donor may cancel an eligible active listing.

The transaction must:

1. Resolve the idempotency record.
2. Lock the listing.
3. Revalidate ownership and lifecycle.
4. Lock associated active claims in deterministic order.
5. Transition affected RESERVED claims to CANCELLED.
6. Invalidate their pickup verification records.
7. Transfer available and reserved quantities into unavailable quantity.
8. Set available and reserved quantities to zero.
9. Preserve collected quantity.
10. Transition the listing to CANCELLED.
11. Record significant business events.
12. Persist the successful idempotency result.
13. Commit.

Completed claims and collection records must remain unchanged.

## 14. Pickup Verification

Pickup verification must be coordinated with listing cancellation, reservation cancellation, collection and expiry.

The verification operation must:

- Authenticate the donor.
- Lock the associated listing.
- Validate listing ownership.
- Identify the intended eligible claim.
- Lock the associated claim and verification record.
- Validate the pickup code and expiration.
- Enforce verification attempt restrictions.
- Record successful verification authorization.
- Bind authorization to the claim, donor and authenticated session.
- Apply a short authorization expiration.
- Commit the verification state.

Verification must not modify inventory quantities.

Failed attempt counters must persist even when the verification request returns an error.

Expected invalid-code outcomes must not accidentally roll back the security counter updates.

The verification endpoint must avoid ambiguous matching between active pickup codes.

## 15. Collection Confirmation

Collection confirmation is an inventory-sensitive operation.

### 15.1 Preconditions

- Authenticated donor.
- Donor owns the associated listing.
- Claim is RESERVED.
- Listing is eligible and unexpired.
- Valid server-side verification authorization.
- Verification authorization belongs to the current donor session.
- Pickup verification has not been consumed.

### 15.2 Transaction Workflow

1. Begin transaction.
2. Resolve the idempotency record.
3. Lock the associated listing.
4. Lock the claim.
5. Lock the pickup verification record.
6. Revalidate ownership, lifecycle and verification authorization.
7. Create the unique collection record.
8. Transition the claim to COLLECTED.
9. Reduce reserved quantity.
10. Increase collected quantity.
11. Consume the pickup verification authorization.
12. Update listing lifecycle when all portions are collected.
13. Record the significant business event.
14. Persist the successful idempotency result.
15. Commit.

All changes must succeed together.

A failed collection transaction must leave the original reservation and inventory state intact.

The unique collection constraint provides additional protection against duplicate collection records.

## 16. Expiry Processing

Pickup deadlines must be evaluated using authoritative server-side UTC time.

The application must not depend exclusively on a scheduled expiry task.

Discovery queries must exclude expired listings even when their stored lifecycle status has not yet been updated.

Reservation and collection operations must reject expired listings.

The scheduled expiry process will:

1. Identify candidate active listings whose deadlines have passed.
2. Process candidates in bounded batches.
3. Begin a transaction for each listing.
4. Lock the listing.
5. Revalidate its lifecycle and deadline.
6. Lock associated active claims.
7. Transition RESERVED claims to EXPIRED.
8. Invalidate associated pickup verification records.
9. Transfer remaining available and reserved quantities into unavailable quantity.
10. Preserve completed collection quantities.
11. Transition the listing to EXPIRED.
12. Record significant business events.
13. Commit.

Expiry processing must be repeatable without duplicating business effects.

Request-time eligibility checks and scheduled lifecycle reconciliation are separate responsibilities.

The deadline validation time is defined as the authoritative time at the final eligibility check inside the locked transaction.

The application must keep transactions short to minimize delays between validation and commit.

## 17. Idempotency Strategy

Idempotency protects against duplicate processing caused by retries, network interruptions and repeated submissions.

Covered operations include:

- Listing publication.
- Inventory-sensitive listing updates.
- Listing cancellation.
- Reservation creation.
- Reservation cancellation.
- Collection confirmation.

The client must generate a unique logical request key before submitting the operation.

Retries of the same logical operation must reuse the original key.

A new intentional operation must use a new key.

### 17.1 Key Scope

Each idempotency record is scoped to:

- Authenticated user identifier.
- Operation type.
- Request key.

A composite unique constraint prevents duplicate scoped records.

### 17.2 Request Fingerprint

The backend must calculate a deterministic fingerprint of the validated request.

The fingerprint must include:

- Operation identity.
- Relevant resource identifiers.
- Validated request properties.

The same logical request must produce the same fingerprint.

Conflicting fingerprints associated with the same scoped key must produce HTTP 409.

### 17.3 Successful Result Persistence

The successful business mutation and its idempotency result must be committed within the same transaction.

The persisted result may contain:

- Resource identifier.
- HTTP response status.
- Safe response snapshot.
- Creation timestamp.
- Expiration timestamp.

Raw pickup codes, authentication secrets and unnecessary personal information must not be stored in response snapshots.

### 17.4 Concurrent Duplicate Requests

When two requests use the same scoped idempotency key simultaneously, the unique database constraint and transaction behavior must ensure only one logical mutation succeeds.

The second request may wait for the first transaction to complete.

After the first transaction commits, the second request must retrieve the recorded result and compare the request fingerprint.

If the first transaction rolls back, an eligible subsequent request may attempt the operation again.

Database uniqueness errors must be handled outside failed transactions where required.

The exact Prisma-compatible acquisition mechanism must be verified through integration testing.

### 17.5 Replay Authorization

A replayed request must still satisfy applicable authentication and resource authorization requirements.

Previously stored responses must not be returned when doing so would expose information the current user is no longer permitted to access.

### 17.6 Retention

The proposed initial idempotency retention period is 24 hours.

This period must be documented in the API contract.

The client must not automatically retry an unresolved mutation beyond the supported retention period without reconciling current resource state.

Expired records may be removed through a controlled cleanup process.

The retention period does not replace permanent business constraints such as collection uniqueness.

### 17.7 M2 Implementation Status

The M2 backend implements scoped idempotency for food listing
publication, editing and cancellation.

#### Implemented behavior

- Request keys are scoped to the authenticated user, operation
  and request identifier.
- Canonical SHA-256 request fingerprints distinguish conflicting
  request payloads.
- The supported replay window is 24 hours from key creation.
- Authorized identical requests within the replay window return
  the previously persisted successful result.
- Conflicting requests return HTTP 409.
- Expired retained keys return HTTP 409 and require resource
  reconciliation.
- Successful business mutations, audit events and idempotency
  results are committed atomically.
- Failed business transactions do not persist successful
  idempotency results.

#### Operational retention limitation

Automated expired-record cleanup is deferred to operational
hardening before production deployment.

Expired records remain stored unless removed through an
explicitly controlled retention process.

The 24-hour replay window does not currently represent a
guaranteed physical deletion deadline.

Before introducing automated cleanup, the following must be
defined and verified:

- Safe handling of delayed duplicate requests.
- Cleanup scheduling and bounded deletion batches.
- Database storage monitoring.
- Response snapshot privacy and retention requirements.
- Resource reconciliation behavior after the replay window.
- Concurrent cleanup and mutation behavior.

The frontend must not automatically retry unresolved mutations
beyond the supported replay window without reconciling the
current resource state.

#### Verification evidence

M2 integration tests I097-I100 verify concurrent duplicate
request protection for listing mutations.

M2 integration tests I101-I104 verify rejected operations,
transaction rollback behavior and successful retry after
inventory reconciliation.

The complete backend regression passed 400 automated tests:
131 unit tests and 269 integration tests.

Dedicated replay-expiry boundary testing and automated cleanup
verification remain outstanding.

## 18. Active Reservation Uniqueness

FoodLoop permits only one active claim per receiver and listing.

The physical schema proposes a nullable generated active marker and composite unique index.

The application must also check active reservation eligibility within the listing transaction.

The database uniqueness constraint acts as an additional integrity safeguard.

Historical cancelled, expired and collected claims must remain preserved.

If generated-column compatibility is unacceptable, an active-reservation guard table may be introduced through a documented architecture revision.

## 19. Deadlock and Transaction Retry Policy

Deadlocks and transient transaction conflicts may occur even when an appropriate locking strategy is used.

The application must:

- Detect supported transient database errors.
- Roll back failed transactions.
- Retry the complete logical transaction rather than isolated failed statements.
- Reuse the original idempotency key.
- Apply bounded exponential backoff with jitter.
- Revalidate all business conditions during retries.

The proposed initial policy permits a maximum of three total transaction attempts.

Business conflicts, invalid requests and authorization failures must not be retried automatically.

The exact retryable error classification must be validated against the selected Prisma and MySQL versions.

If retry attempts are exhausted, the API should return an appropriate temporary failure response.

## 20. Transaction Timeout and Lock Duration

Transactions must remain short.

The application must avoid performing the following operations while holding inventory locks:

- External email delivery.
- Remote image uploads.
- External mapping requests.
- Unnecessary network calls.
- Expensive unrelated computations.
- User interaction or confirmation waits.

Initial transaction timeout values will be determined through implementation and load testing.

Transaction timeouts must not leave partially committed business operations.

## 21. Notification Consistency

Notification delivery must not compromise inventory integrity.

When in-app notifications are implemented, critical notification records may be created within the corresponding business transaction.

External notification delivery must occur after successful commit.

If reliable asynchronous delivery becomes necessary, a transactional outbox mechanism may be evaluated.

The application must not report an external notification as delivered without confirmation.

## 22. Inventory Reconciliation

A read-only reconciliation process should compare listing counters against associated claims and collection records.

The process should identify:

- Incorrect reserved quantities.
- Incorrect collected quantities.
- Invalid inventory balances.
- Terminal listings with active reservations.
- Collected claims without collection records.
- Terminal claims with usable pickup verification records.

Detected inconsistencies must be reported for investigation.

Automatic repair of inconsistent inventory is not included in the MVP.

Reconciliation checks must use a consistent database snapshot or an equivalent mechanism to avoid false positives caused by concurrent writes.

## 23. Error Handling

| Scenario | Proposed Result |
|---|---|
| Invalid quantity | HTTP 400 |
| Missing authentication | HTTP 401 |
| Incorrect account role | HTTP 403 |
| Unauthorized resource | HTTP 404 |
| Insufficient availability | HTTP 409 |
| Existing active reservation | HTTP 409 |
| Expired listing | HTTP 409 |
| Invalid lifecycle transition | HTTP 409 |
| Conflicting idempotency key | HTTP 409 |
| Verification rate limit | HTTP 429 |
| Exhausted transient retries | HTTP 503 |
| Unexpected internal failure | HTTP 500 |

An identical successful idempotent replay returns the original authorized success result.

The backend must not expose database errors, SQL statements or stack traces to clients.

## 24. Concurrency Testing Requirements

| Test | Expected Result |
|---|---|
| Two receivers request 10 portions from 15 available | Exactly one succeeds |
| Two receivers request 10 portions from 20 available | Both succeed |
| Same receiver submits two active claims | At most one active claim |
| Concurrent requests with identical idempotency keys | One logical mutation |
| Same key with different payload | Conflict |
| Reservation and listing cancellation overlap | Valid serialized outcome |
| Reservation and expiry overlap | Deadline and inventory rules preserved |
| Claim cancellation and collection overlap | Only one valid terminal transition |
| Two collection confirmations overlap | One collection record |
| Failure after claim creation | Complete rollback |
| Failure after inventory update | Complete rollback |
| Failure during collection creation | Complete rollback |
| Expiry process runs repeatedly | No duplicate inventory effects |
| Failed verification attempt | Security counter persists |
| Transient deadlock | Bounded retry or safe failure |
| Connection loss after successful commit | Safe result recovery through idempotency |

Concurrency tests must use independent database transactions and appropriate synchronization to exercise overlapping operations.

Tests must verify persisted database state, not only HTTP responses.

Real MySQL integration tests are required for database-specific locking and isolation behavior.

## 25. Observability

The application should record operational information such as:

- Transaction duration.
- Lock wait duration where available.
- Transaction retry count.
- Deadlock occurrences.
- Reservation conflicts.
- Idempotent replay count.
- Inventory reconciliation failures.
- Unexpected rollback events.

Logs must include appropriate request correlation identifiers.

Logs must not contain raw pickup codes, passwords, session tokens or sensitive request payloads.

## 26. Requirements Traceability

| Requirement Area | Supporting Mechanism |
|---|---|
| Partial reservations | Transactional claims and counters |
| Concurrent overbooking prevention | Listing row locking |
| Inventory consistency | Transactions and constraints |
| Duplicate active reservations | Scoped uniqueness |
| Safe retries | Idempotency records |
| Collection uniqueness | Unique collection constraint |
| Pickup security | Transactional verification state |
| Expiry enforcement | Request-time validation and expiry processing |
| Historical preservation | Lifecycle transitions |
| Auditability | Transactional business audit records |

## 27. Implementation Guidelines

Developers must:

- Keep transaction logic inside appropriate business services.
- Pass the transaction context to related data access functions.
- Acquire locks consistently.
- Revalidate state after acquiring locks.
- Avoid unsafe read-modify-write operations.
- Avoid external network calls inside critical transactions.
- Preserve database constraints.
- Test both successful and unsuccessful operations.
- Review AI-generated transaction code before integration.

Prisma transaction APIs do not automatically make arbitrary business logic concurrency-safe.

## 28. Deferred Validation

The following must be verified during implementation:

- MySQL and Prisma compatibility.
- READ COMMITTED transaction behavior.
- Parameterized locking queries.
- Generated-column uniqueness compatibility.
- Idempotency acquisition and conflict handling.
- Lock ordering and deadlock behavior.
- Retryable database error classification.
- Transaction timeout configuration.
- Pickup verification session binding.
- Expiry scheduling.
- Reconciliation query consistency.
- Performance under concurrent requests.

## 29. Conclusion

FoodLoop's transaction architecture combines database transactions, row-level locking, integrity constraints, idempotency and authoritative lifecycle validation.

The design addresses concurrent reservation risks while maintaining accurate inventory and historical collection records.

All concurrency and reliability guarantees remain proposed until verified through implementation and automated integration testing.