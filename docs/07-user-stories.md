# FoodLoop — User Stories and Acceptance Criteria

## Document Information

| Property | Details |
|---|---|
| Project Name | FoodLoop |
| Document Type | User Stories and Acceptance Criteria |
| Version | 0.1 |
| Status | Proposed Baseline |
| Application Type | Mobile-first responsive full-stack web application |
| Development Methodology | Agile-inspired incremental development |
| Acceptance Criteria Format | Given–When–Then |
| Prioritization | MoSCoW |

## 1. Purpose

This document translates FoodLoop's functional requirements, non-functional requirements, access control policies, business rules and MVP scope into actionable user stories and engineering work items.

User stories describe expected user outcomes, while acceptance criteria define observable conditions required for successful implementation.

The document shall support backlog creation, sprint planning, implementation, testing and requirement traceability.

## 2. Related Documents

- 01-project-overview.md
- 02-functional-requirements.md
- 03-non-functional-requirements.md
- 04-roles-and-permissions.md
- 05-business-rules.md
- 06-mvp-scope.md

## 3. Identification and Prioritization

| Identifier | Purpose |
|---|---|
| EP-XXX | Epic |
| US-XXX | User story |
| AC-XXX-XX | Acceptance criterion |
| TECH-XXX | Technical work item |

Priority classifications shall follow the approved MVP scope:

- Must Have: Essential for the core MVP.
- Should Have: Important enhancement.
- Could Have: Optional enhancement.
- Won't Have: Excluded from the current release.

The stories in this document are backlog-level descriptions. Large stories shall be divided into smaller implementation issues before development.

## 4. Epic Structure

| Epic ID | Epic Name |
|---|---|
| EP-01 | Authentication and Account Management |
| EP-02 | Donor and Listing Management |
| EP-03 | Food Discovery |
| EP-04 | Claims and Inventory Management |
| EP-05 | Pickup and Collection Management |
| EP-06 | Notifications and Impact Reporting |
| EP-07 | Application Foundations |
| EP-08 | Security and Quality Assurance |
| EP-09 | Deployment and Documentation |

## 5. EP-01 — Authentication and Account Management

### US-001 — Access Public Landing Page

**Priority:** Must Have

**User Story:** As a guest, I want to understand FoodLoop and its purpose so that I can decide whether to register.

**Acceptance Criteria**

- AC-001-01: Given an unauthenticated visitor, when the landing page is opened, then the platform purpose and available account roles shall be displayed.
- AC-001-02: Given a visitor on the landing page, when registration or login is selected, then the appropriate page shall open.
- AC-001-03: Given a mobile or desktop browser, when the page loads, then essential content and navigation shall remain accessible.

### US-002 — Register an Account

**Priority:** Must Have

**User Story:** As a guest, I want to register as a donor or receiver so that I can access the appropriate FoodLoop functionality.

**Acceptance Criteria**

- AC-002-01: Given valid registration information and a supported role, when registration is submitted, then a new account shall be created.
- AC-002-02: Given an existing normalized email address, when another registration is attempted, then the duplicate account shall not be created.
- AC-002-03: Given missing or invalid mandatory information, when registration is submitted, then validation feedback shall be provided.
- AC-002-04: Given an unsupported role value, when registration is submitted, then the request shall be rejected.
- AC-002-05: Given successful registration, when account information is persisted, then the password shall be stored securely and shall not be returned in API responses.

### US-003 — Log In

**Priority:** Must Have

**User Story:** As a registered user, I want to authenticate securely so that I can access my account.

**Acceptance Criteria**

- AC-003-01: Given valid credentials, when login is submitted, then authentication shall succeed.
- AC-003-02: Given successful donor authentication, when navigation occurs, then the donor home or dashboard shall be accessible.
- AC-003-03: Given successful receiver authentication, when navigation occurs, then the receiver home shall be accessible.
- AC-003-04: Given invalid credentials, when login is submitted, then authentication shall fail without exposing unnecessary account information.
- AC-003-05: Given repeated unsuccessful authentication attempts, when the applicable security threshold is reached, then protective restrictions shall be applied.

### US-004 — Log Out

**Priority:** Must Have

**User Story:** As an authenticated user, I want to log out so that my account is no longer accessible through the terminated session.

**Acceptance Criteria**

- AC-004-01: Given an authenticated session, when logout is requested, then the applicable session shall be invalidated.
- AC-004-02: Given a logged-out user, when protected functionality is requested, then authentication shall be required.
- AC-004-03: Given successful logout, when the frontend updates, then private account information shall no longer be displayed.

### US-005 — Manage Profile

**Priority:** Must Have

**User Story:** As a donor or receiver, I want to view and update my basic profile information so that my account details remain accurate.

**Acceptance Criteria**

- AC-005-01: Given an authenticated user, when the profile page is opened, then the user's authorized profile information shall be displayed.
- AC-005-02: Given valid permitted profile changes, when the update is submitted, then the changes shall be persisted.
- AC-005-03: Given invalid profile information, when the update is submitted, then validation feedback shall be provided.
- AC-005-04: Given an attempted modification of another user's profile or protected role attributes, when the request is processed, then the unauthorized changes shall be rejected.

### US-006 — Recover Account Access

**Priority:** Should Have

**User Story:** As a registered user, I want to recover access to my account so that I can regain access when I forget my password.

**Acceptance Criteria**

- AC-006-01: Given a password recovery request, when the request is processed, then the response shall not unnecessarily reveal whether the account exists.
- AC-006-02: Given valid recovery authorization, when a valid new password is submitted, then the password shall be updated securely.
- AC-006-03: Given expired, invalid or consumed recovery authorization, when password reset is attempted, then the request shall be rejected.

### US-007 — Verify Email Address

**Priority:** Should Have

**User Story:** As a registered user, I want to verify my email address so that the application can establish control of my registered email account.

**Acceptance Criteria**

- AC-007-01: Given an eligible verification request, when verification information is generated, then it shall be associated with the intended account.
- AC-007-02: Given valid verification authorization, when verification is completed, then the account verification status shall be updated.
- AC-007-03: Given invalid or expired verification authorization, when verification is attempted, then the request shall be rejected.

### US-008 — Change Password

**Priority:** Should Have

**User Story:** As an authenticated user, I want to change my password so that I can maintain control of my account.

**Acceptance Criteria**

- AC-008-01: Given valid additional account verification and a valid new password, when the password change is submitted, then the password shall be updated securely.
- AC-008-02: Given invalid verification or password information, when the request is submitted, then the password shall remain unchanged.
- AC-008-03: Given a successful password change, when existing sessions are evaluated, then the approved session security policy shall be applied.

## 6. EP-02 — Donor and Listing Management

### US-009 — View Donor Dashboard

**Priority:** Must Have

**User Story:** As a donor, I want to view a summary of my listings and inventory so that I can manage surplus food efficiently.

**Acceptance Criteria**

- AC-009-01: Given an authenticated donor, when the dashboard opens, then authorized listing and inventory summaries shall be displayed.
- AC-009-02: Given a donor without listings, when the dashboard opens, then an appropriate empty state shall be displayed.
- AC-009-03: Given another donor's records, when dashboard information is retrieved, then unauthorized private records shall not be included.

### US-010 — Publish Surplus Food

**Priority:** Must Have

**User Story:** As a donor, I want to publish a surplus food listing so that receivers can discover and reserve available portions.

**Acceptance Criteria**

- AC-010-01: Given valid mandatory listing information, when publication is submitted, then an active listing shall be created.
- AC-010-02: Given a published quantity of 40 portions, when the listing is created, then available quantity shall equal 40 and all other inventory categories shall initially equal zero.
- AC-010-03: Given an invalid quantity, missing mandatory information or invalid deadline, when publication is attempted, then the listing shall not be created.
- AC-010-04: Given a successful publication, when an authorized receiver browses eligible food, then the listing shall be discoverable.
- AC-010-05: Given an authenticated receiver or guest, when listing creation is attempted, then the request shall be rejected.

### US-011 — View and Manage Owned Listings

**Priority:** Must Have

**User Story:** As a donor, I want to view my active and historical listings so that I can monitor their availability and collection progress.

**Acceptance Criteria**

- AC-011-01: Given an authenticated donor, when listing management is opened, then only authorized owned listings shall be returned.
- AC-011-02: Given listings with different lifecycle states, when they are displayed, then their statuses and relevant inventory information shall be accurate.
- AC-011-03: Given a listing with associated claims, when the owning donor opens its details, then authorized claim information shall be accessible.

### US-012 — Edit Food Listing

**Priority:** Must Have

**User Story:** As a donor, I want to update eligible listing information so that published details remain accurate.

**Acceptance Criteria**

- AC-012-01: Given an owned, active and eligible listing, when valid permitted changes are submitted, then the listing shall be updated.
- AC-012-02: Given existing reservations and collections, when quantity is reduced below their combined quantity, then the request shall be rejected.
- AC-012-03: Given active claims, when restricted listing fields are modified, then the prohibited changes shall be rejected.
- AC-012-04: Given an expired, completed, cancelled or unauthorized listing, when modification is attempted, then the request shall be rejected.
- AC-012-05: Given a quantity modification, when the operation succeeds, then the inventory invariant shall remain valid and applicable completion conditions shall be evaluated.

### US-013 — Cancel Food Listing

**Priority:** Must Have

**User Story:** As a donor, I want to cancel an eligible listing so that food that is no longer available cannot be reserved.

**Acceptance Criteria**

- AC-013-01: Given an owned, active and eligible listing, when cancellation is confirmed, then the listing shall become Cancelled.
- AC-013-02: Given associated active claims, when the listing is cancelled, then those claims shall become Cancelled and their pickup codes shall become invalid.
- AC-013-03: Given remaining available and reserved quantities, when cancellation succeeds, then those quantities shall become unavailable.
- AC-013-04: Given previously completed collections, when the listing is cancelled, then completed collection records shall remain unchanged.
- AC-013-05: Given a failure during cancellation, when the operation cannot commit, then partial inventory or claim changes shall not persist.

### US-014 — Upload Food Images

**Priority:** Should Have

**User Story:** As a donor, I want to upload an image of the listed food so that receivers can better understand the listing.

**Acceptance Criteria**

- AC-014-01: Given a supported image type and permitted file size, when an authorized upload is submitted, then the image shall be stored and associated with the appropriate listing.
- AC-014-02: Given an invalid or unsupported file, when upload is attempted, then the request shall be rejected.
- AC-014-03: Given an upload failure, when the operation cannot complete, then the application shall provide meaningful feedback without creating an invalid image reference.
- AC-014-04: Given a listing without an image, when it is displayed, then an appropriate placeholder shall be available.

## 7. EP-03 — Food Discovery

### US-015 — View Receiver Home

**Priority:** Must Have

**User Story:** As a receiver, I want to access a home page containing relevant food discovery and collection information so that I can quickly find available food.

**Acceptance Criteria**

- AC-015-01: Given an authenticated receiver, when the home page opens, then authorized discovery and collection information shall be displayed.
- AC-015-02: Given no eligible food or active claims, when the home page opens, then appropriate empty states shall be displayed.

### US-016 — Browse Available Food

**Priority:** Must Have

**User Story:** As a receiver, I want to browse available food listings so that I can identify suitable surplus food.

**Acceptance Criteria**

- AC-016-01: Given active, unexpired listings with available portions, when browsing is requested, then eligible listings shall be returned.
- AC-016-02: Given expired, cancelled, completed or fully reserved listings, when standard browsing is requested, then those listings shall be excluded.
- AC-016-03: Given no matching eligible listings, when browsing completes, then an appropriate empty state shall be displayed.
- AC-016-04: Given a loading or request failure condition, when listing information is retrieved, then the interface shall provide appropriate feedback.

### US-017 — Filter Food by Category

**Priority:** Must Have

**User Story:** As a receiver, I want to filter available food by category so that I can find relevant listings.

**Acceptance Criteria**

- AC-017-01: Given eligible listings in multiple categories, when a supported category is selected, then matching eligible listings shall be displayed.
- AC-017-02: Given an active category filter, when the filter is cleared, then eligible listings shall be displayed without that restriction.
- AC-017-03: Given no matching results, when filtering completes, then an appropriate empty state shall be displayed.

### US-018 — View Food Listing Details

**Priority:** Must Have

**User Story:** As a receiver, I want to view detailed food information so that I can make an informed reservation decision.

**Acceptance Criteria**

- AC-018-01: Given an authorized listing, when its details are opened, then the food information, available quantity, pickup deadline and permitted location information shall be displayed.
- AC-018-02: Given donor-provided dietary or allergen information, when the details are displayed, then the information shall not be represented as independently verified.
- AC-018-03: Given restricted pickup information, when a receiver without the required authorization opens the listing, then private information shall not be exposed.
- AC-018-04: Given a listing that becomes unavailable, when its details are accessed, then its current eligibility shall be communicated and prohibited claiming operations shall remain unavailable.

### US-019 — Search Food Listings

**Priority:** Should Have

**User Story:** As a receiver, I want to search available food listings so that I can find specific food efficiently.

**Acceptance Criteria**

- AC-019-01: Given a valid search term, when a search is submitted, then matching eligible listings shall be returned.
- AC-019-02: Given an empty search term, when search is cleared, then the applicable default browsing results shall be displayed.
- AC-019-03: Given no matching results, when search completes, then an appropriate empty state shall be displayed.

### US-020 — Filter by Dietary Information

**Priority:** Should Have

**User Story:** As a receiver, I want to filter listings using available dietary information so that I can identify potentially suitable food.

**Acceptance Criteria**

- AC-020-01: Given supported dietary classifications, when a filter is selected, then matching eligible listings shall be displayed.
- AC-020-02: Given unknown dietary information, when filtering occurs, then unknown information shall not be treated as a confirmed dietary classification.
- AC-020-03: Given filtered results, when food information is displayed, then donor-provided classifications shall not imply independent food-safety verification.

### US-021 — Discover Food by Location

**Priority:** Should Have

**User Story:** As a receiver, I want to discover food using permitted location information so that I can identify relevant collection opportunities.

**Acceptance Criteria**

- AC-021-01: Given valid location information, when location-based discovery is requested, then relevant eligible listings shall be returned according to the approved location policy.
- AC-021-02: Given unavailable location permission or missing location information, when discovery is requested, then an appropriate fallback shall remain available.
- AC-021-03: Given restricted private addresses, when discovery results are returned, then unauthorized address information shall not be exposed.

## 8. EP-04 — Claims and Inventory Management

### US-022 — Reserve Food Portions

**Priority:** Must Have

**User Story:** As a receiver, I want to reserve a specific quantity of available food so that I can collect the quantity I require.

**Acceptance Criteria**

- AC-022-01: Given an eligible listing with 40 available portions, when an authenticated receiver reserves 15 portions, then a Reserved claim shall be created and available quantity shall become 25.
- AC-022-02: Given insufficient available portions, when a reservation is attempted, then the request shall be rejected without modifying valid inventory.
- AC-022-03: Given a zero, negative or fractional quantity, when reservation is attempted, then the request shall be rejected.
- AC-022-04: Given an expired, cancelled or otherwise ineligible listing, when reservation is attempted, then the request shall be rejected.
- AC-022-05: Given an existing active claim for the same receiver and listing, when another independent reservation is attempted, then the proposed active-claim restriction shall be enforced.
- AC-022-06: Given a successful reservation, when the transaction commits, then the claim, inventory reservation and required pickup verification information shall be consistent.
- AC-022-07: Given unacknowledged mandatory collection or food-handling information, when reservation is attempted, then the applicable acknowledgement requirement shall be enforced.

### US-023 — View Active Claims and History

**Priority:** Must Have

**User Story:** As a receiver, I want to view my active reservations and historical claims so that I can manage upcoming and previous collections.

**Acceptance Criteria**

- AC-023-01: Given an authenticated receiver, when claims are requested, then only authorized claims belonging to that receiver shall be returned.
- AC-023-02: Given active and terminal claims, when claim history is displayed, then the relevant statuses and collection information shall be accurate.
- AC-023-03: Given no claims, when the page opens, then an appropriate empty state shall be displayed.

### US-024 — Cancel Food Claim

**Priority:** Must Have

**User Story:** As a receiver, I want to cancel an eligible reservation so that the reserved portions can become available to other receivers when appropriate.

**Acceptance Criteria**

- AC-024-01: Given an owned, reserved and eligible claim, when cancellation is confirmed, then the claim shall become Cancelled.
- AC-024-02: Given an active and unexpired associated listing, when cancellation succeeds, then the reserved quantity shall return to available inventory.
- AC-024-03: Given a cancelled claim, when its pickup code is subsequently used, then verification shall fail.
- AC-024-04: Given an expired, collected or unauthorized claim, when cancellation is attempted, then the prohibited operation shall be rejected.
- AC-024-05: Given a repeated cancellation request, when it is processed, then inventory shall not be released more than once.

### US-025 — Prevent Concurrent Overbooking

**Priority:** Must Have

**User Story:** As a receiver, I want food availability to remain accurate during simultaneous reservations so that confirmed claims do not exceed the available quantity.

**Acceptance Criteria**

- AC-025-01: Given 15 available portions, when two independent receivers concurrently request 10 portions each, then at most one reservation shall succeed.
- AC-025-02: Given one successful reservation of 10 portions, when the concurrent operations finish, then five portions shall remain available.
- AC-025-03: Given a rejected reservation, when the operation finishes, then no incomplete claim shall persist.
- AC-025-04: Given concurrent reservation, cancellation or collection operations, when they complete, then inventory shall remain non-negative and consistent.

### US-026 — Prevent Duplicate Reservations

**Priority:** Must Have

**User Story:** As a receiver, I want repeated submissions of the same reservation request to be processed safely so that accidental retries do not create duplicate claims.

**Acceptance Criteria**

- AC-026-01: Given a successfully processed reservation request, when the same logical request is retried, then no additional reservation or inventory reduction shall occur.
- AC-026-02: Given a network interruption after a committed reservation, when the receiver retries the same logical request, then the existing outcome shall be recoverable according to the API contract.
- AC-026-03: Given reuse of an idempotency identifier with conflicting request information, when the request is processed, then the conflict shall be rejected.

### US-027 — View Associated Claims as Donor

**Priority:** Must Have

**User Story:** As a donor, I want to view claims associated with my listings so that I can coordinate collections.

**Acceptance Criteria**

- AC-027-01: Given an owned listing containing claims, when the donor requests associated claims, then authorized claim information shall be returned.
- AC-027-02: Given another donor's listing, when associated claims are requested, then access shall be rejected.
- AC-027-03: Given associated receiver information, when claim data is returned, then only collection-relevant authorized information shall be included.

## 9. EP-05 — Pickup and Collection Management

### US-028 — Access Pickup Code

**Priority:** Must Have

**User Story:** As a receiver, I want to access the pickup code for my active reservation so that I can complete the authorized collection process.

**Acceptance Criteria**

- AC-028-01: Given an owned, reserved and eligible claim, when pickup information is requested, then the authorized claim-specific pickup code and collection instructions shall be accessible.
- AC-028-02: Given another receiver's claim, when its pickup code is requested, then access shall be rejected.
- AC-028-03: Given an expired, cancelled or collected claim, when pickup information is requested, then the code shall not authorize further collection.

### US-029 — Verify Pickup Code

**Priority:** Must Have

**User Story:** As a donor, I want to verify a receiver's pickup code so that I can confirm that the reservation is authorized for collection.

**Acceptance Criteria**

- AC-029-01: Given a valid pickup code associated with an eligible claim for an owned listing, when verification is submitted, then verification shall succeed.
- AC-029-02: Given an incorrect, expired, cancelled or consumed code, when verification is attempted, then the request shall be rejected.
- AC-029-03: Given a claim associated with another donor's listing, when verification is attempted, then the request shall be rejected without exposing unauthorized information.
- AC-029-04: Given repeated unsuccessful verification attempts, when the approved limit is reached, then protective restrictions shall be applied.
- AC-029-05: Given successful verification without collection confirmation, when the operation completes, then collection inventory shall remain unchanged.

### US-030 — Confirm Food Collection

**Priority:** Must Have

**User Story:** As a donor, I want to confirm an authorized collection so that the reserved food is recorded as successfully redistributed.

**Acceptance Criteria**

- AC-030-01: Given valid verification and an eligible reservation of 15 portions, when collection is confirmed, then the claim shall become Collected.
- AC-030-02: Given successful collection, when inventory is updated, then reserved quantity shall decrease by 15 and collected quantity shall increase by 15.
- AC-030-03: Given a successful collection, when its pickup code is subsequently submitted, then the code shall not authorize another collection.
- AC-030-04: Given all published portions have been collected, when the operation commits, then the listing shall become Completed.
- AC-030-05: Given an invalid, expired or unauthorized claim, when collection is attempted, then the operation shall be rejected.
- AC-030-06: Given a repeated collection confirmation, when it is processed, then no duplicate collection record or inventory change shall occur.
- AC-030-07: Given a database failure during completion, when the transaction cannot commit, then partial changes shall be rolled back.

### US-031 — Enforce Listing and Claim Expiry

**Priority:** Must Have

**User Story:** As a FoodLoop user, I want expired food and reservations to become ineligible automatically so that outdated collection opportunities cannot be processed.

**Acceptance Criteria**

- AC-031-01: Given a listing whose pickup deadline has been reached, when a new claim is attempted, then the request shall be rejected.
- AC-031-02: Given an uncollected reservation whose deadline has been reached, when pickup or completion is attempted, then the operation shall be rejected.
- AC-031-03: Given an expired listing with remaining available and reserved portions, when expiry is processed, then those portions shall become unavailable.
- AC-031-04: Given active claims associated with an expired listing, when expiry is processed, then the claims shall become Expired and their pickup codes shall become invalid.
- AC-031-05: Given previously completed collections, when listing expiry is processed, then completed records shall remain unchanged.
- AC-031-06: Given a delayed scheduled expiry process, when a deadline-sensitive request is submitted, then server-side deadline validation shall still prevent prohibited operations.

## 10. EP-06 — Notifications and Impact Reporting

### US-032 — Receive Business Event Notifications

**Priority:** Should Have

**User Story:** As a donor or receiver, I want to receive relevant in-app notifications so that I remain informed about reservations, cancellations and collections.

**Acceptance Criteria**

- AC-032-01: Given a successfully committed reservation, when notification processing occurs, then the applicable donor and receiver notifications shall be generated.
- AC-032-02: Given a committed cancellation or collection event, when notification processing occurs, then the appropriate authorized recipients shall be notified.
- AC-032-03: Given a failed or rolled-back business operation, when notifications are evaluated, then false success notifications shall not be generated.
- AC-032-04: Given notification delivery failure, when the underlying business operation has already committed, then valid inventory and claim records shall remain unchanged.

### US-033 — Manage Notifications

**Priority:** Should Have

**User Story:** As an authenticated user, I want to view and mark my notifications as read so that I can manage important updates.

**Acceptance Criteria**

- AC-033-01: Given an authenticated user, when notifications are requested, then only notifications associated with that account shall be returned.
- AC-033-02: Given an owned unread notification, when it is marked as read, then its read status shall be updated.
- AC-033-03: Given another user's notification, when access or modification is attempted, then the request shall be rejected.
- AC-033-04: Given no notifications, when the notification page opens, then an appropriate empty state shall be displayed.

### US-034 — View Personal Redistribution Impact

**Priority:** Should Have

**User Story:** As a donor or receiver, I want to view my redistribution impact so that I can understand the contribution associated with my completed collections.

**Acceptance Criteria**

- AC-034-01: Given completed collections associated with the authenticated user, when impact statistics are requested, then the authorized completed quantities shall be aggregated.
- AC-034-02: Given reserved, cancelled or expired claims, when impact is calculated, then uncollected quantities shall be excluded.
- AC-034-03: Given a previously completed collection associated with a subsequently expired or cancelled listing, when impact is calculated, then the completed quantity shall remain included.
- AC-034-04: Given insufficient weight information, when impact is displayed, then unsupported weight estimates shall not be presented as verified measurements.
- AC-034-05: Given portion-based statistics, when impact is displayed, then portions shall not be represented as verified numbers of unique people fed.

## 11. EP-07 — Application Foundations

Technical work items support implementation but do not need to be artificially expressed as end-user stories.

### TECH-001 — Initialize Repository and Development Environment

**Priority:** Must Have

**Acceptance Criteria**

- The Git repository contains the agreed frontend, backend and documentation structure.
- Development dependencies can be installed using documented commands.
- Environment variable examples contain no real secrets.
- The frontend and backend can run in the local development environment.

### TECH-002 — Establish Application Architecture

**Priority:** Must Have

**Acceptance Criteria**

- Frontend, backend and database responsibilities are documented.
- The backend separates HTTP handling, validation and business logic responsibilities.
- The database design supports required relationships and lifecycle states.
- Architecture decisions and significant trade-offs are recorded.

### TECH-003 — Configure Database and Migrations

**Priority:** Must Have

**Acceptance Criteria**

- The application can connect to the configured MySQL database.
- Prisma schema and migration files are version-controlled.
- Required relationships, constraints and uniqueness rules are represented.
- Simulated development data can be created using documented procedures.

### TECH-004 — Establish Frontend Foundation

**Priority:** Must Have

**Acceptance Criteria**

- Shared application layouts, navigation and reusable components are established.
- Protected routes support role-appropriate navigation.
- API communication and error handling follow consistent conventions.
- Essential layouts support mobile, tablet and desktop screens.

### TECH-005 — Establish Backend Foundation

**Priority:** Must Have

**Acceptance Criteria**

- Express application configuration and modular routing are established.
- Request validation and centralized error handling are available.
- Environment configuration is validated appropriately.
- A basic health endpoint is available without exposing sensitive information.

## 12. EP-08 — Security and Quality Assurance

### TECH-006 — Implement Authentication and Authorization Controls

**Priority:** Must Have

**Acceptance Criteria**

- Protected endpoints require valid authentication.
- Role permissions and resource ownership are enforced on the backend.
- Unsupported role assignments and protected field modifications are rejected.
- Passwords and authentication secrets are excluded from standard API responses.
- Cross-account authorization tests pass.

### TECH-007 — Implement Transactional Data Integrity

**Priority:** Must Have

**Acceptance Criteria**

- Critical claim, cancellation, collection and expiry operations preserve the inventory invariant.
- Appropriate concurrency control prevents overbooking.
- Failed transactional operations do not persist incomplete business records.
- Duplicate operations do not produce unintended repeated effects.

### TECH-008 — Establish Automated Testing

**Priority:** Must Have

**Acceptance Criteria**

- Critical business logic is covered by appropriate unit tests.
- API and database integration tests verify critical operations.
- Authorization tests include both permitted and prohibited scenarios.
- Concurrency tests execute simultaneous reservation requests against a controlled test database.
- End-to-end tests verify the complete donor-to-receiver collection workflow.

### TECH-009 — Verify Accessibility and Responsiveness

**Priority:** Must Have

**Acceptance Criteria**

- Essential functionality is accessible across supported mobile, tablet and desktop layouts.
- Forms contain appropriate accessible labels and validation feedback.
- Essential interactive controls support keyboard navigation and visible focus.
- Accessibility checks are evaluated against the approved non-functional requirements.

### TECH-010 — Perform Security and Release Review

**Priority:** Must Have

**Acceptance Criteria**

- Dependencies and application configuration are reviewed for relevant security risks.
- Sensitive credentials are excluded from version control.
- Release-blocking authorization and data integrity defects are resolved.
- Critical operations and production configuration are verified before release.

## 13. EP-09 — Deployment and Documentation

### TECH-011 — Deploy Application

**Priority:** Must Have

**Acceptance Criteria**

- The frontend, backend and database are deployed to the selected demonstration environment.
- Production configuration and database migrations are applied correctly.
- Essential authentication and food redistribution workflows operate in the deployed environment.
- The demonstration environment uses simulated data and appropriate privacy protections.

### TECH-012 — Configure Continuous Integration and Deployment

**Priority:** Should Have

**Acceptance Criteria**

- Automated build and test checks execute for the agreed repository events.
- Failed checks are visible and prevent inappropriate release progression.
- Deployment automation uses protected configuration and secrets where supported.
- The deployment workflow is documented.

### TECH-013 — Complete Technical Documentation

**Priority:** Must Have

**Acceptance Criteria**

- The README describes the project, technology stack and setup procedures.
- Architecture, database and API documentation reflect the actual implementation.
- Demonstration instructions and simulated accounts are documented where appropriate.
- Known limitations and unimplemented functionality are clearly identified.

### TECH-014 — Complete Portfolio Case Study

**Priority:** Must Have for Portfolio Delivery

**Acceptance Criteria**

- The case study describes the project problem, scope, architecture and implemented functionality.
- Significant engineering decisions and technical challenges are explained.
- Testing and deployment claims are supported by actual evidence.
- AI-assisted development practices and developer verification responsibilities are documented accurately.
- Planned functionality is not represented as completed functionality.

## 14. Deferred Backlog

The following optional functionality remains outside the essential MVP delivery target:

| Backlog ID | Feature | Priority |
|---|---|---|
| OPT-001 | Interactive food map | Could Have |
| OPT-002 | Shareable impact summaries | Could Have |
| OPT-003 | Downloadable impact cards | Could Have |
| OPT-004 | Advanced impact charts | Could Have |
| OPT-005 | Profile image uploads | Could Have |
| OPT-006 | Notification preferences | Could Have |
| OPT-007 | Mark all notifications as read | Could Have |
| OPT-008 | Scheduled pickup reminders | Could Have |
| OPT-009 | Aggregated public impact dashboard | Could Have |

Optional items shall be expanded into detailed stories and acceptance criteria only when selected for implementation.

## 15. Definition of Ready

The following readiness checklist shall be used before selecting a work item for development:

- The objective and expected outcome are understood.
- The relevant requirements and business rules are identified.
- Acceptance criteria are clear and testable.
- Dependencies and technical risks are identified.
- Required resources and implementation context are available.
- Significant unresolved decisions are addressed or separated into investigation tasks.
- The work item is sufficiently small for the intended development cycle.
- An initial effort estimate has been established.

The Definition of Ready is a project-specific planning convention rather than a mandatory Scrum artifact.

## 16. Definition of Done

A development work item shall be considered complete when applicable conditions are satisfied:

- Implementation satisfies its acceptance criteria.
- Relevant functional and non-functional requirements are addressed.
- Authorization and input validation are enforced.
- Applicable business rules and data integrity constraints are preserved.
- Required automated tests are implemented and passing.
- Relevant frontend behaviour is verified.
- Build, type-checking and applicable lint checks pass.
- No unresolved release-blocking defects are introduced.
- Code changes have undergone developer review.
- Relevant documentation is updated.
- Changes are committed and merged through the agreed Git workflow.

Deployment to a public demonstration environment is required for release completion but is not necessarily required for every individual development issue.

## 17. Requirement Traceability

The following mappings establish initial links between MVP features and development stories.

| Story or Work Item | Related MVP Features |
|---|---|
| US-001 | MVP-M01 |
| US-002 | MVP-M02, MVP-M34 |
| US-003, US-004 | MVP-M03 |
| US-005 | MVP-M30 |
| US-006 | MVP-S12 |
| US-007 | MVP-S13 |
| US-008 | MVP-S14 |
| US-009 | MVP-M06 |
| US-010 | MVP-M07 |
| US-011 | MVP-M08, MVP-M15 |
| US-012 | MVP-M09 |
| US-013 | MVP-M10, MVP-M28 |
| US-014 | MVP-S01 |
| US-015 | MVP-M11 |
| US-016 | MVP-M12 |
| US-017 | MVP-M13 |
| US-018 | MVP-M14, MVP-M15 |
| US-019 | MVP-S02 |
| US-020 | MVP-S03 |
| US-021 | MVP-S04 |
| US-022 | MVP-M16, MVP-M19, MVP-M20 |
| US-023 | MVP-M17 |
| US-024 | MVP-M18, MVP-M20 |
| US-025 | MVP-M21 |
| US-026 | MVP-M22 |
| US-027 | MVP-M05, MVP-M08 |
| US-028 | MVP-M23, MVP-M24 |
| US-029 | MVP-M25 |
| US-030 | MVP-M26, MVP-M27, MVP-M28 |
| US-031 | MVP-M29 |
| US-032 | MVP-S05, MVP-S06, MVP-S07 |
| US-033 | MVP-S08 |
| US-034 | MVP-S09, MVP-S10, MVP-S11 |
| TECH-001 to TECH-005 | MVP-M31, MVP-M32, MVP-M33, MVP-M43 |
| TECH-006 | MVP-M04, MVP-M05, MVP-M34, MVP-M35, MVP-M36 |
| TECH-007 | MVP-M19, MVP-M20, MVP-M21, MVP-M22, MVP-M28 |
| TECH-008 | MVP-M37, MVP-M38, MVP-M39, MVP-M40 |
| TECH-009 | MVP-M31, MVP-M44 |
| TECH-010 | MVP-M34, MVP-M35, MVP-M36 |
| TECH-011 | MVP-M41 |
| TECH-012 | MVP-S15 |
| TECH-013, TECH-014 | MVP-M42 |

Detailed functional requirement, non-functional requirement and business rule references shall be attached to individual implementation issues during backlog refinement.

## 18. AI-Assisted Development Policy

AI-assisted tools may support:

- User story refinement.
- Acceptance criteria generation.
- Edge-case identification.
- Technical task decomposition.
- Implementation planning.
- Code generation and review.
- Automated test generation.
- Debugging and documentation.

AI-generated changes shall be reviewed against approved requirements and business rules.

The developer shall remain responsible for understanding implementation decisions, verifying correctness, executing tests and reviewing changes before integration.

Acceptance criteria shall not be weakened solely to accommodate an incorrect implementation.

## 19. Backlog Management

User stories and technical work items shall be transferred into the selected project management system during project planning.

Individual issues shall contain the relevant story, acceptance criteria, dependencies, technical tasks and verification requirements.

Effort estimates and sprint assignments shall be established after backlog refinement.

Work items may be divided, reordered or updated when necessary, provided that approved requirements and traceability are preserved.

## 20. Document Revision History

| Version | Description |
|---|---|
| 0.1 | Initial proposed backlog containing nine epics, 34 user stories, 14 technical work items, nine optional backlog items, acceptance criteria, readiness and completion conventions, and MVP traceability. |
