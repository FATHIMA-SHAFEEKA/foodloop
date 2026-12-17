# FoodLoop - Food Listings and Discovery Implementation

## 1. Document Information

| Property | Value |
|---|---|
| Milestone | M2 - Food Listings and Discovery |
| Scope | Backend implementation |
| Status | Implemented and locally verified |
| Development branch | feat/11-food-listings-discovery |
| Related issues | #10, #11, #12, #13, #14, #16, #17, #18, #19 |

## 2. Implementation Objective

The M2 backend enables donors to publish and manage surplus
food listings and receivers to discover eligible food.

The implementation establishes the inventory, authorization
and transaction foundations required by subsequent reservation
and collection workflows.

## 3. Implemented Capabilities

### 3.1 Donor Capabilities

- Role-protected donor dashboard.
- Food listing publication.
- Paginated owned listing retrieval.
- Listing detail retrieval with ownership enforcement.
- Controlled listing editing.
- Listing cancellation.
- Associated claim retrieval.
- Inventory and collection summaries.

### 3.2 Receiver Capabilities

- Role-protected receiver dashboard.
- Eligible food listing discovery.
- Category-based filtering.
- Paginated listing results.
- Eligible listing detail retrieval.
- Recommended listings.
- Personal reservation and collection summaries.

### 3.3 Shared Capabilities

- Active category retrieval.
- Request validation.
- Consistent API error handling.
- Audit logging.
- Scoped idempotency for listing mutations.

## 4. Technical Architecture

The implementation follows the established FoodLoop
backend architecture:

- Node.js and Express.
- TypeScript.
- Prisma ORM with the MariaDB adapter.
- MySQL relational database.
- Zod-based request validation.
- REST API conventions.
- Existing session authentication and CSRF protection.

Controllers handle HTTP concerns, services implement business
rules, schemas validate requests and database utilities
coordinate transactional operations.

## 5. Module Structure

| Location | Responsibility |
|---|---|
| src/modules/categories | Category retrieval |
| src/modules/listings | Listing lifecycle, discovery and dashboards |
| src/database/transaction.ts | Transaction and locking utilities |
| src/utils/audit.ts | Transactional audit logging |
| src/utils/idempotency.ts | Request fingerprinting and replay protection |
| src/routes/index.ts | API route registration |

## 6. Inventory Management

Listing inventory is represented by:

- Total quantity.
- Available quantity.
- Reserved quantity.
- Collected quantity.
- Unavailable quantity.

The inventory invariant is:

    total = available + reserved + collected + unavailable

Listing edits cannot reduce total quantity below quantities
already committed through reservations or collections.

Cancellation preserves completed collections and transfers
remaining uncollected quantities into unavailable inventory.

Active reservations are cancelled and their pickup
verification records are invalidated.

## 7. Discovery Eligibility

Receiver discovery requires:

- Active listing status.
- A future pickup deadline.
- Positive available quantity.
- An active category.
- An active donor account.

Partially reserved listings remain discoverable when portions
are still available.

Fully reserved listings are excluded from discovery without
necessarily changing their lifecycle status.

The AVAILABLE discovery summary represents an eligible listing.
The availableQuantity field represents the remaining portions.

## 8. Authorization and Privacy

Authorization is enforced by the backend independently
of frontend navigation controls.

Donors cannot manage listings belonging to another donor.

Receiver discovery responses expose public listing information
rather than private pickup addresses or authentication data.

Associated claim responses expose only the information
required by the owning donor.

Dashboard reservation and collection summaries are scoped
to the authenticated account.

## 9. Transaction and Concurrency Design

Listing mutations use transactional database operations.

Parent listing locks and deterministic claim locking support
consistent inventory changes.

Successful mutations, audit events and idempotency results
are persisted within the same transaction.

Retryable transaction conflicts are handled by the bounded
transaction retry mechanism.

Rejected operations must not persist successful mutation
results.

## 10. Idempotency

Publication, editing and cancellation support scoped
idempotency keys and canonical request fingerprints.

Identical authorized requests within the supported replay
window can return the stored successful response.

Conflicting requests are rejected.

The supported replay window is 24 hours.

Automated expired-record cleanup remains deferred to
operational hardening.

See [Transaction and Concurrency Architecture](../architecture/06-transactions-concurrency.md).

## 11. Engineering Defect Resolution

### Raw SQL Quantity Representation

A cancellation regression exposed a runtime mismatch between
JavaScript bigint and number values returned through a raw
database query.

The transaction utility now explicitly normalizes reservation
quantities and validates safe positive integer values.

### Prisma Input Type Validation

A diagnostic demonstrated that an invalid nested update
property could escape checking at a generic Prisma method
call boundary.

Explicit generated input types with the TypeScript satisfies
operator provide an additional compile-time validation
mechanism.

Permanent compile-time regression checks are maintained in:

    backend/tests/types/prisma-input.types.ts

This mitigation does not modify generated Prisma files or
claim to resolve the underlying generic method behavior.

## 12. Repository Consistency

The repository defines cross-platform line-ending rules
through .gitattributes.

Application source, configuration and Markdown documentation
use LF line endings.

Windows batch scripts retain CRLF checkout behavior.

Unrelated repository-wide renormalization was avoided.

## 13. Verification Summary

The latest complete runtime regression passed:

- 131 backend unit tests.
- 269 backend integration tests.
- 400 total runtime tests.

The M2-specific contribution consists of:

- 55 unit tests.
- 111 integration tests.
- 166 total runtime tests.

Seven additional compile-time checks passed separately.

See [M2 Testing Report](../testing/06-food-listings-and-discovery-testing.md).

## 14. Remaining Scope and Limitations

- M2 frontend implementation and UI acceptance verification.
- Full reservation creation and collection workflows in M3.
- Automated idempotency retention cleanup.
- Dedicated replay-expiry boundary verification.
- Production deployment and runtime verification.

Claim and collection fixtures used by M2 tests do not
constitute implementation of the complete M3 workflows.

## 15. Related Documentation

- [Functional Requirements](../02-functional-requirements.md)
- [Non-Functional Requirements](../03-non-functional-requirements.md)
- [Roles and Permissions](../04-roles-and-permissions.md)
- [Business Rules](../05-business-rules.md)
- [MVP Scope](../06-mvp-scope.md)
- [User Stories](../07-user-stories.md)
- [REST API Specification](../api/01-rest-api-specification.md)

## 16. Completion Status

The backend implementation has passed local verification.

Final repository review, commit and pull request remain
required.

M2 user stories must remain open until their frontend
acceptance criteria and Definition of Done are satisfied.
