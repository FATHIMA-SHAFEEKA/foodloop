# FoodLoop — Database Implementation

## Document Information

| Attribute | Details |
|---|---|
| Project | FoodLoop |
| Version | 1.0 |
| Related Issue | #37 — TECH-003 |
| Milestone | M0 — Engineering Foundation |
| Status | Implemented and locally verified |
| Last Updated | 2026-12-10 |

## 1. Purpose

This document records the physical database implementation, migration strategy, connection management, environment isolation, security controls and verification activities for FoodLoop.

The implementation follows the approved database architecture and supports the subsequent development of authentication, food listings, partial reservations, pickup verification and collection workflows.

## 2. Technology Stack

| Technology | Version |
|---|---|
| MySQL Server | 9.6.0 |
| Prisma ORM | 7.10.1 |
| Prisma Client | 7.10.1 |
| Prisma MariaDB Adapter | 7.10.1 |
| Node.js | 22.20.0 |
| TypeScript | 6.0.3 |

MySQL uses the InnoDB storage engine to support transactions, foreign keys and relational integrity.

Prisma provides typed database access, schema management and version-controlled migrations.

## 3. Database Environment Strategy

Three separate local databases are maintained.

| Database | Purpose |
|---|---|
| foodloop_dev | Application development and simulated reference data |
| foodloop_shadow | Prisma migration development and verification |
| foodloop_test | Automated integration testing |

Separate database accounts restrict access according to operational responsibilities.

| Account | Database Access | Responsibility |
|---|---|---|
| foodloop_migrator | Development and shadow databases | Schema migrations |
| foodloop_app | Development database | Application data operations |
| foodloop_tester | Test database | Test migrations and integration testing |

The application account receives SELECT, INSERT, UPDATE and DELETE privileges on the development database.

Migration and testing accounts receive database-scoped privileges for their respective environments.

The MySQL root account is reserved for administrative operations and is not used by application code.

## 4. Physical Database Implementation

The initial database implementation contains 13 application tables.

| Table | Responsibility |
|---|---|
| users | User accounts and roles |
| user_profiles | Personal and organization information |
| sessions | Authentication session records |
| categories | Food classification |
| food_listings | Food donations and inventory |
| food_listing_images | Listing image references |
| claims | Receiver reservations |
| pickup_verifications | Pickup verification records |
| collections | Confirmed food collections |
| idempotency_keys | Duplicate request protection |
| audit_logs | Auditable application events |
| notifications | User notifications |
| account_tokens | Account verification and recovery tokens |

The database also contains the Prisma-managed `_prisma_migrations` table.

### 4.1 Implementation Characteristics

- UUID-based application identifiers.
- InnoDB storage engine.
- UTF-8 character encoding using utf8mb4.
- Explicit foreign key relationships.
- Unique constraints and supporting indexes.
- Unsigned inventory quantities.
- Millisecond-precision timestamps.
- UTC database sessions through the runtime adapter.
- Snake_case physical database naming.
- CamelCase Prisma application properties.

The generated migration uses utf8mb4_unicode_ci for application tables. The local database default collation is utf8mb4_0900_ai_ci. This distinction is retained in the implementation.

## 5. Database Integrity Controls

The implemented schema contains:

- 13 application tables.
- 16 foreign key relationships.
- 9 enforced CHECK constraints.
- One generated active reservation marker.
- A composite unique constraint preventing duplicate active reservations.

### 5.1 Inventory Integrity

The following inventory invariant is enforced:

Total Quantity = Available Quantity + Reserved Quantity + Collected Quantity + Unavailable Quantity

Inventory quantities use unsigned integer columns.

Additional constraints enforce positive listing quantities and valid inventory balances for active, completed and terminal listings.

### 5.2 Implemented CHECK Constraints

| Constraint | Responsibility |
|---|---|
| chk_listing_positive_quantity | Requires positive listing quantity |
| chk_listing_inventory_balance | Enforces inventory balance |
| chk_listing_terminal_inventory | Prevents available or reserved inventory in terminal listings |
| chk_listing_completed_inventory | Requires completed listings to be fully collected |
| chk_listing_active_inventory | Restricts invalid active listing inventory |
| chk_claim_positive_quantity | Requires positive reservation quantity |
| chk_collection_positive_quantity | Requires positive collection quantity |
| chk_listing_coordinates | Validates coordinate pairing and ranges |
| chk_listing_pickup_deadline | Requires pickup deadline after creation |

### 5.3 Active Reservation Uniqueness

MySQL does not provide PostgreSQL-style partial unique indexes.

A stored generated column named active_marker is therefore used to represent whether a claim is currently reserved.

The generated column evaluates to 1 for RESERVED claims and NULL for other claim statuses.

A composite unique constraint covers:

- listing_id
- receiver_id
- active_marker

This prevents multiple active reservations by the same receiver for the same listing while allowing historical cancelled, expired or collected claims.

The generated column is controlled by MySQL and must not be assigned directly by application code.

Its behavior has been verified through Prisma integration tests.

### 5.4 Additional Uniqueness Controls

Unique constraints protect:

- User email addresses.
- User profile ownership.
- Session token hashes.
- Category slugs.
- Pickup verification ownership.
- Collection ownership.
- Idempotency request scope.
- Account token hashes.

Database constraints complement application validation but do not replace authorization or transactional business logic.

## 6. Migration Strategy

Prisma Migrate manages version-controlled database changes.

Initial migration:

`20261210163949_initial_schema`

Migration location:

`backend/prisma/migrations/20261210163949_initial_schema/migration.sql`

The initial migration was generated without applying it immediately. Custom SQL was added before deployment to implement database-specific integrity requirements.

These customizations included:

- Explicit InnoDB storage configuration.
- Stored generated active reservation marker.
- Nine CHECK constraints.

The migration was subsequently applied to the development database and independently deployed to the empty test database.

Both environments reported that their migration histories were up to date.

The development schema comparison reported no difference for Prisma-supported schema features.

Custom database constraints were verified separately through physical inspection and automated integration testing.

Applied migration files must not be edited retrospectively. Future schema changes require new migrations.

## 7. Prisma Configuration

Development configuration:

`backend/prisma7.config.ts`

Test configuration:

`backend/prisma.test.config.ts`

The development configuration defines the schema, migration directory, seed command, development database connection and shadow database connection.

The test configuration explicitly loads the test environment and validates the database name, account, host, port and environment before permitting migration operations.

Test migrations use the existing version-controlled migration history.

## 8. Runtime Database Connection

The reusable application database configuration is located at:

`backend/src/config/database.ts`

The reusable Prisma Client is located at:

`backend/src/database/prisma.ts`

The implementation provides:

- Required environment variable validation.
- Database port validation.
- Connection pool configuration.
- UTC session timezone configuration.
- Reusable Prisma Client instance.
- Explicit connection and disconnection functions.

The local connection pool limit is five connections.

A dedicated integration script verifies the database name, authenticated account, session timezone, strict SQL mode and category access.

The reusable client has been verified independently. Integration into the backend server startup and shutdown lifecycle remains a subsequent backend foundation activity.

## 9. Environment Configuration

Local configuration files:

- backend/.env
- backend/.env.test

Version-controlled configuration templates:

- backend/.env.example
- backend/.env.test.example

Database connection URLs require URL-encoded passwords.

The runtime adapter uses the original database password through DB_PASSWORD.

Real credentials must never be included in source control, documentation, logs or AI prompts.

The generated Prisma Client is excluded from version control and recreated using the registered generation command.

## 10. Development Seed Data

Seed implementation:

`backend/prisma/seed.ts`

The development seed initializes five food categories:

| Category | Slug |
|---|---|
| Bakery items | bakery-items |
| Cooked meals | cooked-meals |
| Fruits and vegetables | fruits-and-vegetables |
| Other | other |
| Packaged food | packaged-food |

The seed uses transactional upsert operations to prevent duplicate reference records.

Two successful executions produced five categories rather than ten.

The seed is restricted by environment configuration to the local development database.

No real user accounts, food donations or personal information are included.

Integration tests create separate simulated fixtures.

## 11. Database Development Commands

Execute these commands from the backend directory.

| Command | Purpose |
|---|---|
| npm run db:generate | Generate Prisma Client |
| npm run db:status | Verify development migration status |
| npm run db:seed | Initialize development categories |
| npm run db:test:migrate | Deploy migrations to the test database |
| npm run db:test:status | Verify test migration status |
| npm run test:db:connection | Verify development database connectivity |
| npm run test:db:integrity | Execute database integration tests |
| npm run typecheck:tests | Validate test TypeScript |
| npm run typecheck:prisma | Validate Prisma seed TypeScript |
| npm run typecheck | Validate application TypeScript |
| npm run build | Compile backend application |

MySQL must be running before executing database operations.

## 12. Engineering Challenges and Resolutions

| Challenge | Resolution |
|---|---|
| Prisma dependency vulnerability | Applied a targeted effect dependency override and verified npm audit results |
| Prisma relation syntax validation | Corrected relation attribute formatting |
| Missing database privileges | Assigned database-scoped grants |
| Unsupported partial unique index | Implemented generated-column uniqueness |
| Missing physical CHECK constraints | Customized initial migration before deployment |
| TypeScript test configuration errors | Introduced dedicated test and seed TypeScript configurations |
| Database timezone consistency | Configured UTC adapter sessions |
| Test database isolation | Introduced dedicated configuration and credentials |
| Temporary test fixture management | Used transaction-based rollback |
| MySQL CLI authentication failure | Successful authentication using --no-defaults |

The exact cause of the final CLI authentication failure was not independently established.

The dependency override must be reviewed when Prisma dependencies are upgraded.

## 13. Verification Results

| Verification | Result |
|---|---|
| Prisma schema validation | Passed |
| Development migration | Passed |
| Test migration | Passed |
| Prisma-supported schema comparison | No difference detected |
| Database runtime connection | Passed |
| UTC session verification | Passed |
| Development seed repeatability | Passed |
| Automated integration tests | 22/22 passed twice |
| Test fixture cleanup | All 13 application tables empty |
| Application typecheck | Passed |
| Test typecheck | Passed |
| Prisma seed typecheck | Passed |
| Backend compilation | Passed |
| npm dependency audit | Zero vulnerabilities reported |
| Production dependency audit | Zero vulnerabilities reported |

These results were obtained in the local development environment on 2026-12-10.

## 14. Current Limitations

- Application startup and shutdown database lifecycle integration remains pending.
- Authentication and authorization workflows remain pending.
- Concurrent reservation and overbooking protection require service-level implementation and testing.
- Complete transactional reservation, cancellation and collection workflows remain pending.
- Production database provisioning, backup and recovery have not been verified.
- Database performance and load testing have not been performed.
- Independent clean-clone reproduction remains pending.
- Dependency audit results do not constitute a complete security assessment.

## 15. Related Documentation

- [Database ER Diagram](../architecture/03-database-erd.md)
- [Physical Database Schema](../architecture/04-database-schema.md)
- [Transactions and Concurrency](../architecture/06-transactions-concurrency.md)
- [Local Development Setup](01-local-development-setup.md)
- [Database Integration Testing](../testing/02-database-integration-testing.md)