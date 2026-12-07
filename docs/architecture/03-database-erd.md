# FoodLoop — Database Entity Relationship Design

## Document Information

| Attribute | Value |
|---|---|
| Document | Database Entity Relationship Design |
| Version | 1.0 |
| Status | Proposed Logical Design |
| Date | 2026-12-06 |
| Related Issues | TECH-002 (#36), TECH-003 (#37), TECH-007 (#41) |
| Database | MySQL |
| ORM | Prisma |
| Related Documents | High-Level Design and Low-Level Design |

## 1. Introduction

This document defines the conceptual and logical relational data model for FoodLoop.

The database must support user authentication, role-based access, surplus food listings, partial quantity reservations, pickup verification, collection confirmation, inventory consistency, notifications and redistribution impact tracking.

The design prioritizes relational integrity, maintainability, transactional consistency and privacy-aware data management.

Physical column types, database constraints and indexes are defined in the [Physical Database Schema](04-database-schema.md).

Prisma schema definitions and database migrations will be implemented and validated during the engineering foundation phase.

## 2. Database Design Objectives

- Maintain accurate relationships between accounts, listings and claims.
- Support multiple receivers reserving portions from a single listing.
- Prevent inventory overbooking.
- Preserve completed collection history.
- Support valid lifecycle transitions.
- Prevent duplicate reservation processing.
- Restrict access to sensitive information.
- Support transactional business operations.
- Reduce unnecessary data duplication.
- Support efficient discovery and dashboard queries.
- Maintain traceability of significant business events.

## 3. Entity Identification

| Entity | Responsibility | Scope |
|---|---|---|
| users | Authentication identity and account role | Core |
| user_profiles | Personal and organization information | Core |
| sessions | Persistent authentication sessions | Core |
| categories | Food classification | Core |
| food_listings | Food information and inventory | Core |
| food_listing_images | Listing photographs | Enhancement |
| claims | Receiver reservations | Core |
| pickup_verifications | Pickup code management | Core |
| collections | Completed collection records | Core |
| idempotency_keys | Duplicate request prevention | Core |
| audit_logs | Significant business and security events | Core |
| notifications | User-specific in-app notifications | Enhancement |
| account_tokens | Password recovery and email verification | Enhancement |

The sessions entity is mandatory for the MVP because FoodLoop uses database-backed opaque authentication sessions, as established in ADR-004 and the authentication architecture.

Enhancement entities may be introduced through subsequent database migrations rather than included in the first implementation.

## 4. Logical Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--|| USER_PROFILES : has
    USERS ||--o{ SESSIONS : authenticates_through
    USERS ||--o{ FOOD_LISTINGS : publishes
    USERS ||--o{ CLAIMS : reserves
    USERS ||--o{ COLLECTIONS : confirms
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ IDEMPOTENCY_KEYS : initiates
    USERS |o--o{ AUDIT_LOGS : generates
    USERS ||--o{ ACCOUNT_TOKENS : owns

    CATEGORIES ||--o{ FOOD_LISTINGS : classifies

    FOOD_LISTINGS ||--o{ FOOD_LISTING_IMAGES : contains
    FOOD_LISTINGS ||--o{ CLAIMS : receives

    CLAIMS ||--o| PICKUP_VERIFICATIONS : has
    SESSIONS |o--o{ PICKUP_VERIFICATIONS : authorizes
    USERS |o--o{ PICKUP_VERIFICATIONS : verifies
    CLAIMS ||--o| COLLECTIONS : results_in

    USERS {
        identifier id PK
        string email UK
        string password_hash
        enum role
        enum account_status
        datetime created_at
        datetime updated_at
    }

    USER_PROFILES {
        identifier id PK
        identifier user_id FK, UK
        string display_name
        string phone
        string organization_name
        string organization_type
        string preferred_location
        datetime updated_at
    }

    SESSIONS {
        identifier id PK
        identifier user_id FK
        string token_hash UK
        datetime expires_at
        datetime revoked_at
        datetime created_at
    }

    CATEGORIES {
        identifier id PK
        string name
        string slug UK
        boolean is_active
    }

    FOOD_LISTINGS {
        identifier id PK
        identifier donor_id FK
        identifier category_id FK
        string title
        text description
        string dietary_type
        text allergen_information
        text storage_information
        text handling_instructions
        integer total_quantity
        integer available_quantity
        integer reserved_quantity
        integer collected_quantity
        integer unavailable_quantity
        datetime prepared_at
        datetime pickup_deadline
        string public_location
        text pickup_address
        text pickup_instructions
        decimal latitude
        decimal longitude
        enum status
        datetime created_at
        datetime updated_at
    }

    FOOD_LISTING_IMAGES {
        identifier id PK
        identifier listing_id FK
        string image_url
        integer sort_order
        datetime created_at
    }

    CLAIMS {
        identifier id PK
        identifier listing_id FK
        identifier receiver_id FK
        integer quantity
        enum status
        datetime acknowledged_at
        datetime reserved_at
        datetime cancelled_at
        datetime expired_at
        datetime updated_at
    }

    PICKUP_VERIFICATIONS {
        identifier id PK
        identifier claim_id FK, UK
        string code_hash
        datetime expires_at
        datetime verified_at
        identifier verified_by FK
        identifier verified_session_id FK
        datetime verification_expires_at
        datetime consumed_at
        datetime invalidated_at
        integer failed_attempts
    }

    COLLECTIONS {
        identifier id PK
        identifier claim_id FK, UK
        identifier confirmed_by FK
        integer quantity
        datetime collected_at
    }

    IDEMPOTENCY_KEYS {
        identifier id PK
        identifier user_id FK
        string request_key
        string operation
        string request_hash
        identifier result_reference
        datetime created_at
        datetime expires_at
    }

    AUDIT_LOGS {
        identifier id PK
        identifier actor_id FK
        string action
        string entity_type
        identifier entity_id
        datetime created_at
    }

    NOTIFICATIONS {
        identifier id PK
        identifier user_id FK
        string type
        string title
        text message
        datetime read_at
        datetime created_at
    }

    ACCOUNT_TOKENS {
        identifier id PK
        identifier user_id FK
        string token_hash UK
        string purpose
        datetime expires_at
        datetime consumed_at
        datetime created_at
    }
```

The diagram uses logical data types rather than finalized MySQL column definitions.

The pickup verification verified_by attribute also references the users entity and identifies the authorized donor responsible for verification.

#### Session-Bound Verification

Successful pickup verification must be associated with the authenticated donor session.

- A pickup verification record may reference zero or one session.
- A session may authorize multiple pickup verification records.
- Verification authorization expires at the earliest of five minutes after successful verification, the pickup code expiration, or the listing pickup deadline.
- Missing, expired or revoked sessions invalidate the verification authorization.
- Successful collection consumes the verification authorization atomically.

## 5. Entity Specifications

### 5.1 Users

The users entity stores authentication identity and account-level information.

Key attributes:

- Unique account identifier.
- Normalized unique email address.
- Secure password hash.
- Account role.
- Account status.
- Creation and modification timestamps.

Supported MVP roles:

- DONOR.
- RECEIVER.

Guest access does not require a database account.

A user account will have one role in the MVP.

Role-specific authorization must be enforced by the backend.

### 5.2 User Profiles

The user_profiles entity stores personal and organization-related information separately from authentication credentials.

Proposed attributes include:

- Display name.
- Contact number.
- Organization name.
- Organization type.
- Preferred location.

Each registered user must have one associated profile.

Account and profile creation should occur within a single transaction.

Organization-specific attributes may be nullable depending on the account type.

### 5.3 Sessions

The sessions entity represents a proposed persistent authentication mechanism.

It may store:

- Associated user.
- Secure session token digest.
- Expiration timestamp.
- Revocation timestamp.
- Creation timestamp.

The final structure depends on the authentication architecture decision.

Raw authentication secrets must not be stored or exposed unnecessarily.

### 5.4 Categories

The categories entity provides reusable food classifications.

Initial proposed categories:

- Cooked meals.
- Bakery items.
- Fruits and vegetables.
- Packaged food.
- Other.

Categories may be initialized using database seed data.

Inactive categories must not be selectable for new listings, while historical listing relationships remain preserved.

### 5.5 Food Listings

The food_listings entity represents surplus food published by an authenticated donor.

It contains:

- Donor relationship.
- Category relationship.
- Food title and description.
- Dietary and allergen information.
- Storage and handling information.
- Preparation information where applicable.
- Pickup deadline.
- Public location information.
- Restricted pickup address and instructions.
- Inventory quantities.
- Listing lifecycle status.
- Creation and modification timestamps.

Exact pickup information must be accessible only to appropriately authorized users.

Food safety and allergen information is donor-provided and must not be represented as independently certified.

### 5.6 Food Listing Images

The food_listing_images entity supports multiple images per listing.

Each image record belongs to one food listing.

Image content should be stored using an appropriate storage mechanism, while database records maintain image references and display ordering.

Image storage provider selection remains deferred.

### 5.7 Claims

The claims entity represents food portions reserved by a receiver.

Each claim belongs to:

- One food listing.
- One receiver account.

A listing may have multiple associated claims.

The quantity must be a positive integer.

The backend must enforce the restriction of one active reservation per receiver per listing.

Historical cancelled, expired or collected claims must remain available for authorized history retrieval.

### 5.8 Pickup Verifications

The pickup_verifications entity manages the verification lifecycle associated with a claim.

A claim may have at most one current pickup verification record.

The record supports:

- Secure code verification.
- Expiration.
- Verification timestamp.
- Verifying donor identity.
- Failed attempt tracking.
- Consumption.
- Invalidation.

Pickup codes must not be exposed in logs or unauthorized API responses.

The final code storage design must support authorized receiver retrieval without relying on reversing a one-way hash. Secure encrypted storage or an appropriate alternative mechanism will be evaluated separately.

Code verification must not independently complete collection.

### 5.9 Collections

The collections entity records completed food handovers.

Each claim may produce at most one collection record.

Collection records contain:

- Associated claim.
- Authorized confirming donor.
- Collected quantity.
- Collection timestamp.

The collected quantity must match the reserved claim quantity under the MVP's full-claim collection rule.

Collection creation and related inventory updates must occur within one transaction.

Completed collection records provide the authoritative basis for redistribution impact calculations.

### 5.10 Idempotency Keys

The idempotency_keys entity supports safe retry behavior for inventory-sensitive operations.

It records:

- Authenticated initiating user.
- Logical request identifier.
- Operation type.
- Request fingerprint.
- Result reference.
- Creation and expiration timestamps.

A unique constraint will be established for the appropriate user, operation and request-key combination.

Reusing the same request identifier with a conflicting payload must be rejected.

The final persistence and response replay mechanism will be defined in the concurrency and API specifications.

### 5.11 Audit Logs

The audit_logs entity records significant business and security events.

Examples include:

- Listing publication.
- Listing cancellation.
- Claim reservation.
- Claim cancellation.
- Collection confirmation.
- Expiry transitions.
- Relevant account security events.

The actor may be absent for system-generated events.

Entity type and entity identifier provide logical event references. These polymorphic references do not automatically enforce foreign-key integrity across different entity tables.

Audit records must not contain passwords, raw session tokens, pickup codes or unnecessary personal information.

### 5.12 Notifications

The notifications entity stores in-app notifications associated with individual users.

Examples include:

- Food reservation confirmation.
- New claim notification.
- Claim cancellation.
- Collection confirmation.
- Optional pickup reminders.

Each notification belongs to one user.

Read status may be represented by a nullable read timestamp.

Notifications are platform enhancements and must not compromise core inventory consistency.

### 5.13 Account Tokens

The account_tokens entity supports optional account recovery and email verification workflows.

Tokens must be:

- Purpose-specific.
- Time-limited.
- Securely generated.
- Single-use where applicable.
- Stored using an appropriate secure digest.

Password recovery and email verification are planned enhancements.

## 6. Relationship Specifications

| Parent | Child | Cardinality | Rule |
|---|---|---|---|
| User | User profile | 1:1 | Each registered user has one profile |
| User | Session | 1:N | A user may have multiple sessions |
| User | Food listing | 1:N | Only donors may publish listings |
| Category | Food listing | 1:N | Each listing belongs to one category |
| Food listing | Image | 1:N | A listing may have multiple images |
| Food listing | Claim | 1:N | Multiple receivers may reserve portions |
| User | Claim | 1:N | Only receivers may create claims |
| Claim | Pickup verification | 1:0..1 | One current verification record |
| Claim | Collection | 1:0..1 | A claim may be collected once |
| User | Collection | 1:N | Authorized donors confirm collections |
| User | Notification | 1:N | Notifications are user-specific |
| User | Idempotency key | 1:N | Requests are scoped to their initiator |
| User | Audit log | 0..1:N | System-generated events may lack an actor |
| User | Account token | 1:N | Accounts may have multiple historical tokens |

Database foreign keys establish relationships but do not independently enforce account roles or resource ownership.

These restrictions must be enforced through authoritative backend business logic.

## 7. Listing Lifecycle

Supported listing lifecycle states:

- ACTIVE.
- COMPLETED.
- EXPIRED.
- CANCELLED.

```mermaid
stateDiagram-v2
    [*] --> ACTIVE
    ACTIVE --> COMPLETED: All portions collected
    ACTIVE --> EXPIRED: Pickup deadline reached
    ACTIVE --> CANCELLED: Authorized cancellation
    COMPLETED --> [*]
    EXPIRED --> [*]
    CANCELLED --> [*]
```

Terminal listing states must not return to ACTIVE within the MVP.

Previously completed collection records must remain preserved when a listing expires or is cancelled.

## 8. Claim Lifecycle

Supported claim states:

- RESERVED.
- COLLECTED.
- CANCELLED.
- EXPIRED.

```mermaid
stateDiagram-v2
    [*] --> RESERVED
    RESERVED --> COLLECTED: Collection confirmed
    RESERVED --> CANCELLED: Eligible cancellation
    RESERVED --> EXPIRED: Pickup deadline reached
    COLLECTED --> [*]
    CANCELLED --> [*]
    EXPIRED --> [*]
```

Pickup verification does not independently transition the claim into COLLECTED.

Terminal claims must not return to RESERVED.

A subsequent eligible reservation may create a new claim record, subject to the applicable business rules.

## 9. Inventory Model

The proposed food listing entity maintains the following quantities:

- Total quantity.
- Available quantity.
- Reserved quantity.
- Collected quantity.
- Unavailable quantity.

The following invariant must always be preserved:

Total = Available + Reserved + Collected + Unavailable.

All quantities must remain non-negative integers.

Inventory quantities are controlled denormalized values maintained alongside claim and collection records.

The following consistency conditions apply:

- Reserved quantity must equal the total quantity of active RESERVED claims.
- Collected quantity must equal the total quantity of completed collection records.
- Terminal listings must not expose available or active reserved quantities.
- Cancelled claims may restore available quantity only when the listing remains active and unexpired.
- Completed collection quantities must never be released back into available inventory.

Inventory counters and related business records must be modified within coordinated transactions.

## 10. Inventory Operation Example

A donor publishes 40 portions.

| Operation | Total | Available | Reserved | Collected | Unavailable |
|---|---:|---:|---:|---:|---:|
| Publish listing | 40 | 40 | 0 | 0 | 0 |
| Receiver A reserves 15 | 40 | 25 | 15 | 0 | 0 |
| Receiver B reserves 10 | 40 | 15 | 25 | 0 | 0 |
| Receiver A collects | 40 | 15 | 10 | 15 | 0 |
| Receiver B cancels | 40 | 25 | 0 | 15 | 0 |
| Listing expires | 40 | 0 | 0 | 15 | 25 |

The invariant remains satisfied after every operation.

The cancellation example assumes the listing remains active and unexpired when Receiver B cancels.

## 11. Derived Availability

Availability display states will be derived from listing lifecycle and inventory quantities.

| Display State | Condition |
|---|---|
| Available | Active listing with all portions available |
| Partially Reserved | Active listing with available portions and some reserved or collected portions |
| Fully Reserved | Active listing with no available portions and at least one active reservation |
| Unavailable | Terminal listing |

Derived display states should not be independently maintained as competing authoritative lifecycle values.

## 12. Normalization Strategy

The logical data model aims to maintain Third Normal Form for core relational entities.

Normalization measures include:

- Separating account identity from profile information.
- Maintaining reusable food categories.
- Storing food images as individual related records.
- Maintaining independent reservation records.
- Separating pickup verification from collection confirmation.
- Avoiding duplicated dashboard and impact records.

Controlled denormalization is proposed for listing inventory counters.

This decision improves availability retrieval but requires transactional updates and consistency testing.

## 13. Data Integrity Requirements

The physical database design must support:

- Primary keys.
- Foreign keys.
- Unique account email addresses.
- Unique user-profile relationships.
- Unique collection records per claim.
- Unique current pickup verification records per claim.
- Positive claim quantities.
- Non-negative inventory quantities.
- Inventory balance constraints where supported.
- Duplicate request protection.
- Referential integrity.

The restriction of one active claim per receiver per listing requires a concurrency-safe database and application design.

A permanent unique constraint on receiver_id and listing_id alone would incorrectly prevent eligible future reservations after terminal claims.

The physical database schema defines a generated active_marker column and a composite unique index to enforce one active claim per receiver per listing.

Prisma migration compatibility must be validated during implementation. If the generated-column approach is unsupported, an equivalent transactional uniqueness mechanism must be implemented.

## 14. Data Access and Privacy

The database must support appropriate access boundaries.

- Users may retrieve only their authorized account information.
- Donors may manage only their own listings.
- Receivers may manage only their own claims.
- Donors may access claims associated with their own listings.
- Pickup verification information must be restricted.
- Exact pickup addresses must not be exposed through unrestricted discovery responses.
- Password hashes and authentication secrets must never appear in public responses.
- Logs must exclude sensitive credentials and unnecessary personal information.

API response schemas must explicitly control which database attributes are exposed.

## 15. Deletion and Historical Data

Historical business records must be preserved where required for integrity and auditability.

The design will favor lifecycle transitions over destructive deletion of listings and claims.

Database deletion policies must prevent accidental removal of completed collection history.

Account deletion, anonymization and data retention requirements will be considered separately.

Cascade deletion must not be applied indiscriminately to historical business records.

## 16. Impact Reporting

Impact statistics will be derived from completed collection records.

Potential calculations include:

- Total collected portions.
- Total donated portions successfully collected.
- Number of completed collections.
- Historical redistribution activity.

Cancelled and expired claims must not contribute to completed redistribution totals.

Optional weight-based impact reporting requires an additional documented measurement model and is not assumed to be implemented in the core schema.

## 17. Requirements Traceability

| Requirement Area | Supporting Entities |
|---|---|
| Account registration and login | users, user_profiles, sessions |
| Role-based access | users |
| Food listing management | food_listings, categories |
| Food discovery | food_listings, categories |
| Listing photographs | food_listing_images |
| Partial reservations | claims, food_listings |
| Concurrent inventory consistency | food_listings, claims |
| Duplicate request prevention | idempotency_keys |
| Pickup verification | pickup_verifications |
| Collection confirmation | collections, claims, food_listings |
| Expiry management | food_listings, claims, pickup_verifications |
| Notifications | notifications |
| Impact reporting | collections |
| Significant event history | audit_logs |
| Account recovery | account_tokens |

## 18. Physical Design Specification and Implementation

The following design areas are governed by the [Physical Database Schema](04-database-schema.md), supporting architecture specifications and ADR-004.

The selected design must be translated into Prisma models and reviewed database migrations, with implementation compatibility verified through testing.

- Identifier strategy.
- MySQL column types and lengths.
- Nullability and default values.
- Enumeration implementation.
- Database indexing.
- Foreign-key deletion policies.
- Inventory check constraints.
- Active reservation uniqueness enforcement.
- Transaction isolation and locking strategy.
- Secure pickup code storage.
- Idempotency response persistence.
- Timestamp precision and UTC handling.
- Prisma model definitions.
- Database migration and seed strategy.

## 19. Conclusion

The proposed relational model establishes the data foundation for FoodLoop.

It supports account management, food listings, partial quantity reservations, collection verification and inventory consistency while preserving historical business records.

The logical design will be refined through physical schema specification, Prisma implementation and transactional integration testing before production deployment.