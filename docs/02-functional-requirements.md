# FoodLoop — Functional Requirements Specification

## Document Information

| Property | Details |
|---|---|
| Project Name | FoodLoop |
| Document Type | Functional Requirements Specification (FRS) |
| Version | 0.2 |
| Status | Reviewed Draft |
| Application Type | Mobile-first responsive full-stack web application |
| Development Methodology | Agile-inspired development |
| Development Approach | AI-assisted software engineering |
| Target Platform | Desktop, tablet and mobile browsers |
| Project Category | Independent software engineering portfolio project |

## 1. Purpose

This document defines the functional requirements of FoodLoop and establishes the foundation for system design, database modelling, API development, implementation, testing and requirement traceability.

The specification describes the expected system behaviour, user interactions, functional modules and operational constraints required to support surplus food redistribution.

## 2. System Overview

FoodLoop is a full-stack web application designed to facilitate surplus food redistribution by connecting food donors with receivers.

Donors can publish surplus food listings containing information about food availability, quantities, dietary characteristics, preparation details, pickup locations and collection deadlines.

Receivers can discover available food, reserve required quantities and complete collections through a pickup verification mechanism.

The system supports partial quantity claiming, allowing multiple receivers to reserve portions from a single food listing without exceeding the available quantity.

FoodLoop maintains consistent inventory records, manages collection statuses and provides redistribution impact statistics based on completed collections.

The initial application will operate as a portfolio demonstration using simulated data rather than a live food distribution service.

## 3. System Actors

| Actor | Description |
|---|---|
| Guest | An unauthenticated visitor who can access public information, register and log in. |
| Donor | A registered user who publishes surplus food, manages listings, monitors reservations and confirms collections. |
| Receiver | A registered user who discovers food, reserves available portions and completes collections. |
| System | Automated application processes responsible for validation, inventory management, status transitions, notifications and reporting. |

The initial version does not include a dedicated administrator module.

## 4. Requirement Identification and Prioritization

Each functional requirement is assigned a unique identifier using the FR-XXX format.

Requirement identifiers support traceability between requirements, GitHub issues, implementation tasks, acceptance criteria and test cases.

Requirements are provisionally prioritized using the MoSCoW method.

| Priority | Definition |
|---|---|
| Must | Essential functionality required for the core application. |
| Should | Important functionality that may be delivered after the initial core workflow. |
| Could | Optional functionality implemented when time and resources permit. |
| Won't | Functionality excluded from the current release. |

Final release priorities will be established during MVP planning.

## 5. Functional Requirements

### 5.1 Module 01 — Public Access and Authentication

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-001 | The system shall allow guests to access the public landing page. | Must |
| FR-002 | The system shall allow guests to view aggregated public impact information when available. | Could |
| FR-003 | The system shall allow users to register using either the donor or receiver role. | Must |
| FR-004 | The system shall collect and validate mandatory registration information, including name, email address, password and selected role. | Must |
| FR-005 | The system shall prevent duplicate accounts using the same normalized email address. | Must |
| FR-006 | The system shall authenticate registered users using valid credentials. | Must |
| FR-007 | The system shall redirect authenticated users to the appropriate role-based home page or dashboard. | Must |
| FR-008 | The system shall allow users to reset forgotten passwords through a secure, time-limited verification mechanism. | Should |
| FR-009 | The system shall allow authenticated users to log out and invalidate the applicable authentication session. | Must |
| FR-010 | The system shall support email address verification through a secure verification mechanism. | Should |

### 5.2 Module 02 — Donor Functionality

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-011 | The system shall provide donors with a home page and dashboard containing relevant listing and collection information. | Must |
| FR-012 | The system shall allow authenticated donors to create and publish surplus food listings. | Must |
| FR-013 | The system shall allow donors to upload food images subject to supported file type and size restrictions. | Should |
| FR-014 | The system shall allow donors to specify food names, descriptions, categories and dietary information. | Must |
| FR-015 | The system shall require donors to specify the total number of portions as a positive integer. | Must |
| FR-016 | The system shall allow donors to specify preparation or packaging time, where applicable, and a valid future pickup deadline. | Must |
| FR-017 | The system shall allow donors to provide pickup locations, addresses and collection instructions. | Must |
| FR-018 | The system shall allow donors to provide allergen, storage and food-handling information, including an explicit unknown status when information is unavailable. | Must |
| FR-019 | The system shall allow donors to view their active, completed, expired and cancelled listings. | Must |
| FR-020 | The system shall allow donors to edit their own eligible listings without invalidating existing reservations or completed collections. | Must |
| FR-021 | The system shall allow donors to cancel eligible listings and update associated uncollected claims consistently. | Must |
| FR-022 | The system shall display total, available, reserved, collected and unavailable quantities associated with each listing. | Must |
| FR-023 | The system shall allow donors to view claims associated with their own food listings. | Must |
| FR-024 | The system shall allow donors to submit pickup codes for server-side verification against their own listings. | Must |
| FR-025 | The system shall allow donors to confirm successful food collections following valid pickup verification. | Must |
| FR-026 | The system shall allow donors to view their redistribution impact statistics. | Should |
| FR-027 | The system shall allow donors to share non-sensitive impact summaries. | Could |

### 5.3 Module 03 — Receiver Functionality

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-028 | The system shall provide receivers with a home page containing relevant food discovery and collection information. | Must |
| FR-029 | The system shall allow receivers to browse active, unexpired listings with available portions. | Must |
| FR-030 | The system shall allow receivers to search for food listings using relevant keywords. | Should |
| FR-031 | The system shall allow receivers to filter available food listings by category. | Must |
| FR-032 | The system shall allow receivers to filter listings using donor-provided dietary information. | Should |
| FR-033 | The system shall allow receivers to discover food listings based on a selected location. | Should |
| FR-034 | The system shall allow receivers to explore available food listings through an interactive map interface. | Could |
| FR-035 | The system shall allow receivers to view detailed food information, including descriptions, dietary information, allergens, availability and collection requirements. | Must |
| FR-036 | The system shall display the latest available portion quantity for each food listing. | Must |
| FR-037 | The system shall allow receivers to select a positive integer quantity within the currently available portion limit. | Must |
| FR-038 | The system shall require receivers to acknowledge the available food-handling information and collection requirements before submitting a claim. | Must |
| FR-039 | The system shall allow authenticated receivers to submit valid food claims and receive a confirmation or rejection response. | Must |
| FR-040 | The system shall allow receivers to securely access the pickup code associated with their own active claim. | Must |
| FR-041 | The system shall allow receivers to view their upcoming food collections. | Must |
| FR-042 | The system shall allow receivers to view their completed, expired and cancelled claim history. | Must |
| FR-043 | The system shall allow receivers to cancel their own eligible claims before collection and expiry. | Must |
| FR-044 | The system shall allow receivers with valid claims to view the relevant pickup address, instructions and deadline. | Must |
| FR-045 | The system shall display the current status of each receiver claim. | Must |
| FR-046 | The system shall allow receivers to view their redistribution impact statistics. | Should |
| FR-047 | The system shall allow receivers to share non-sensitive impact summaries. | Could |

### 5.4 Module 04 — Claim and Inventory Management

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-048 | The system shall support partial quantity claims, allowing multiple receivers to reserve portions from the same listing. | Must |
| FR-049 | The system shall validate that each requested quantity is a positive integer and does not exceed the current available quantity. | Must |
| FR-050 | The system shall reject claim requests against expired listings, regardless of the status displayed by the frontend. | Must |
| FR-051 | The system shall reject claim requests against cancelled, closed or otherwise unavailable listings. | Must |
| FR-052 | The system shall prevent overbooking when multiple receivers submit concurrent claim requests against the same listing. | Must |
| FR-053 | The system shall reserve the requested portions and reduce the available quantity following a successful claim. | Must |
| FR-054 | The system shall release reserved portions following an eligible claim cancellation and restore them to availability only when the associated listing remains active and unexpired. | Must |
| FR-055 | The system shall update listing availability according to its remaining quantity, lifecycle status and pickup deadline. | Must |
| FR-056 | The system shall generate a secure, single-use pickup code associated with each successful claim. | Must |
| FR-057 | The system shall validate pickup codes against their associated claims, listing ownership, current claim status and expiry conditions. | Must |
| FR-058 | The system shall prevent repeated collection confirmation or repeated inventory updates for the same claim. | Must |
| FR-059 | The system shall record successful collections, including claim reference, listing reference, collected quantity and completion timestamp. | Must |
| FR-060 | The system shall identify expired listings and uncollected claims and apply the appropriate expiry transitions. | Must |
| FR-061 | The system shall maintain consistent inventory and claim records when an operation fails by applying all related changes atomically or rolling them back. | Must |

### 5.5 Module 05 — Profile Management

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-062 | The system shall allow authenticated users to view their own profile information. | Must |
| FR-063 | The system shall allow users to update permitted contact information, subject to validation and additional verification for sensitive changes. | Must |
| FR-064 | The system shall allow users to update their preferred location information. | Should |
| FR-065 | The system shall allow authenticated users to change their passwords after verifying their current credentials. | Should |
| FR-066 | The system shall allow users to manage supported notification preferences. | Could |
| FR-067 | The system shall allow users to upload or update profile images subject to file validation requirements. | Could |

### 5.6 Module 06 — Notifications

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-068 | The system shall generate an in-app notification for the relevant donor following a successful food claim. | Should |
| FR-069 | The system shall generate an in-app claim confirmation notification for the relevant receiver. | Should |
| FR-070 | The system shall notify affected users when a listing or claim is cancelled. | Should |
| FR-071 | The system shall generate collection deadline reminders for eligible active claims. | Could |
| FR-072 | The system shall notify the relevant donor and receiver following successful collection confirmation. | Should |
| FR-073 | The system shall allow authenticated users to view their own notifications. | Should |
| FR-074 | The system shall allow users to mark individual notifications as read. | Should |
| FR-075 | The system shall allow users to mark all their notifications as read. | Could |

Notifications shall initially be delivered through the application. External push notifications, SMS and advanced email notification services are excluded from the initial release.

### 5.7 Module 07 — Impact and Reporting

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-076 | The system shall calculate the total number of portions successfully redistributed using completed collection records. | Should |
| FR-077 | The system shall calculate estimated food weight redistributed only when sufficient weight or conversion data is available. | Could |
| FR-078 | The system shall allow donors to view impact statistics associated with their own completed collections. | Should |
| FR-079 | The system shall allow receivers to view impact statistics associated with their own completed claims. | Should |
| FR-080 | The system shall allow users to view historical impact trends over supported reporting periods. | Could |
| FR-081 | The system shall calculate aggregated public impact statistics without exposing personal information or counting the same collection more than once. | Could |

Impact statistics shall exclude cancelled, expired and uncollected reservations.

Estimated food weight and other derived metrics shall be clearly identified as estimates.

The system shall not present estimated portions as verified numbers of people fed.

### 5.8 Module 08 — System Access and Error Handling

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-082 | The system shall restrict protected functionality to authenticated users with valid authentication credentials. | Must |
| FR-083 | The system shall enforce role-based authorization for donor and receiver functionality on the backend. | Must |
| FR-084 | The system shall enforce resource ownership checks to prevent unauthorized access to private listings, claims, profiles and notifications. | Must |
| FR-085 | The system shall validate incoming requests and return meaningful validation errors for invalid input. | Must |
| FR-086 | The system shall return appropriate responses for unavailable, inaccessible or nonexistent resources. | Must |
| FR-087 | The system shall provide meaningful user feedback for failed operations without exposing sensitive internal system information. | Must |
| FR-088 | The application shall display appropriate loading and empty states during data retrieval and when no relevant records exist. | Must |

### 5.9 Additional Cross-Module Requirements

The following requirements address edge cases and missing functionality identified during requirement review.

| ID | Functional Requirement | Priority |
|---|---|---|
| FR-089 | The system shall validate mandatory listing information before allowing a food listing to be published. | Must |
| FR-090 | The system shall prevent duplicate claim creation caused by repeated submission or retry of the same request. | Must |
| FR-091 | The system shall prevent a receiver from creating more than one active claim for the same listing under the proposed MVP claiming policy. | Must |
| FR-092 | The system shall prevent donors from reducing the total listing quantity below the combined reserved and collected quantities. | Must |
| FR-093 | The system shall prevent donors from modifying critical collection information in a way that invalidates existing active claims. | Must |
| FR-094 | The system shall invalidate pickup codes when their associated claims are completed, cancelled or expired. | Must |
| FR-095 | The system shall restrict repeated unsuccessful pickup code verification attempts. | Must |
| FR-096 | The system shall update reserved and collected quantities consistently when a claim is successfully completed. | Must |
| FR-097 | The system shall prevent expired or cancelled food portions from being returned to active availability. | Must |
| FR-098 | The system shall restrict detailed pickup addresses and private contact information to authorized users with a legitimate collection-related purpose. | Must |
| FR-099 | The system shall record significant claim, listing and inventory status transitions for traceability and debugging. | Must |
| FR-100 | The application shall provide recoverable error states and retry options where appropriate, without creating duplicate operations. | Must |
| FR-101 | The system shall reject registration and profile requests that attempt to assign unsupported or unauthorized user roles. | Must |
| FR-102 | The system shall prevent invalid status transitions, including completing cancelled or expired claims and reopening completed claims. | Must |
| FR-103 | The system shall clearly identify donor-provided food information and shall not represent such information as independently verified food-safety certification. | Must |

## 6. Proposed System Status Definitions

Food listings and receiver claims shall maintain separate lifecycle statuses.

This separation is necessary because a single food listing may contain multiple claims with different collection statuses.

### 6.1 Food Listing Statuses

| Status | Description |
|---|---|
| Active | The listing is published and has not been cancelled, closed or expired. |
| Completed | All listed portions have been successfully collected. |
| Expired | The pickup deadline has passed before all portions were collected. |
| Cancelled | The donor has cancelled the listing and any remaining active reservations. |

### 6.2 Listing Availability States

Availability states are derived from listing quantities and lifecycle status.

| Availability State | Description |
|---|---|
| Available | The listing is active and all portions remain available. |
| Partially Reserved | The listing has available portions and some portions are reserved or already collected. |
| Fully Reserved | No portions remain available, but one or more reservations are awaiting collection. |
| Unavailable | The listing is completed, expired, cancelled or otherwise unavailable for new claims. |

Availability shall not be determined solely by a manually assigned status. The system shall also consider current inventory quantities and pickup deadlines.

### 6.3 Claim Statuses

| Status | Description |
|---|---|
| Reserved | The claim has been successfully created and the requested portions are reserved. |
| Collected | The reserved portions have been successfully collected and verified. |
| Cancelled | The claim has been cancelled before successful collection. |
| Expired | The collection deadline has passed without successful collection. |

Completed, cancelled and expired claims shall be treated as terminal states.

## 7. Inventory Management Model

Each food listing shall maintain consistent quantities representing its inventory.

| Quantity | Description |
|---|---|
| Total Portions | The total number of portions published by the donor. |
| Available Portions | Portions currently eligible for new claims. |
| Reserved Portions | Portions associated with active, uncollected claims. |
| Collected Portions | Portions associated with successfully completed collections. |
| Unavailable Portions | Portions no longer eligible for claiming due to expiry or cancellation. |

The following inventory invariant shall be maintained:

Total Portions = Available Portions + Reserved Portions + Collected Portions + Unavailable Portions

All quantity values shall remain non-negative integers.

### 7.1 Example

A donor publishes 40 portions of surplus food.

| Operation | Available | Reserved | Collected | Unavailable |
|---|---:|---:|---:|---:|
| Listing published | 40 | 0 | 0 | 0 |
| Receiver A reserves 15 portions | 25 | 15 | 0 | 0 |
| Receiver B reserves 10 portions | 15 | 25 | 0 | 0 |
| Receiver A completes collection | 15 | 10 | 15 | 0 |
| Receiver B cancels before expiry | 25 | 0 | 15 | 0 |
| Remaining portions expire | 0 | 0 | 15 | 25 |

The total quantity remains consistent throughout each operation.

Inventory quantities may be stored or derived from related records according to the final database design.

## 8. Proposed Operational Rules

The following operational rules establish the initial functional boundaries. Detailed business rules will be documented separately.

1. Each registered account shall have one primary role in the initial release.

2. Only authenticated donors shall be permitted to publish food listings.

3. Only authenticated receivers shall be permitted to reserve available food portions.

4. Multiple receivers may reserve portions from the same listing.

5. A receiver may maintain only one active claim per listing under the proposed MVP policy.

6. Each successful claim shall reserve a specific quantity of food.

7. The initial release shall support collection of the entire reserved quantity per claim. Partial collection of an individual claim is excluded.

8. A receiver may cancel an active claim before collection and expiry.

9. A cancelled claim shall release its reserved quantity. The quantity shall become available again only if the associated listing remains active and unexpired.

10. A donor may cancel an eligible listing. Existing completed collections shall remain unchanged, while active uncollected claims shall be cancelled consistently.

11. A listing shall not accept new claims after its pickup deadline.

12. A pickup code shall be valid only for its associated active claim and authorized donor.

13. Successful collection confirmation shall invalidate the pickup code and prevent repeated completion.

14. Expired and cancelled claims shall not be eligible for collection confirmation.

15. Inventory reservation, cancellation and collection operations shall preserve data consistency.

16. The backend shall act as the authoritative source of inventory availability, authorization decisions and claim status.

17. Impact statistics shall be based on completed collections.

18. Food-handling and allergen information shall be presented as donor-provided information rather than independent food-safety verification.

## 9. Module Dependencies

| Module | Primary Dependencies |
|---|---|
| Public Access and Authentication | User accounts and authentication services |
| Donor Functionality | Authentication, authorization, food listing management |
| Receiver Functionality | Authentication, published listings, inventory availability |
| Claim and Inventory Management | User accounts, food listings, database transactions |
| Profile Management | Authentication and user account management |
| Notifications | Successful listing, claim, cancellation and collection events |
| Impact and Reporting | Completed collection records |
| System Access and Error Handling | All application modules |

Authentication, authorization and core listing management shall be established before implementing the complete claiming workflow.

Impact reporting and notifications shall depend on reliable core business operations.

## 10. Functional Scope Exclusions

The following functionality is excluded from the initial application scope:

- Online payments and financial transactions.
- Delivery fleet management and delivery scheduling.
- Real-time messaging and chat.
- Native Android and iOS applications.
- AI-powered food recommendation engines.
- Microservices architecture.
- Multi-country operations.
- Advanced administrator management.
- Multiple roles within a single user account.
- Partial collection of an individual claim.
- Commercial food-safety certification.
- Real-world food redistribution operations.

Optional features such as interactive maps, impact sharing, advanced notifications and historical reporting may be introduced after the core application is operational.

## 11. Requirement Validation and Traceability

Functional requirements shall be validated through corresponding acceptance criteria and test cases.

Each implementation task should reference the relevant functional requirement identifiers.

Example traceability structure:

| Requirement ID | Implementation Task | Verification Method |
|---|---|---|
| FR-003 | User registration | API integration test |
| FR-012 | Create food listing | API and end-to-end tests |
| FR-048 | Partial quantity claiming | Integration test |
| FR-052 | Prevent concurrent overbooking | Concurrent database integration test |
| FR-054 | Restore eligible cancelled quantities | Integration test |
| FR-057 | Pickup code verification | API and authorization tests |
| FR-058 | Prevent duplicate collection confirmation | Integration test |
| FR-084 | Resource ownership validation | Authorization test |
| FR-090 | Prevent duplicate claim submission | Idempotency integration test |

Implementation status and test results shall be recorded as development progresses.

A requirement shall not be considered implemented solely because its user interface has been completed.

## 12. AI-Assisted Requirement Review

AI-assisted tools are used to support requirement analysis, identify missing functionality, evaluate potential edge cases and investigate technical dependencies.

AI-generated recommendations are subject to developer review and validation.

The developer remains responsible for approving requirements, selecting implementation approaches, verifying application behaviour and maintaining documentation accuracy.

## 13. Pending Decisions

The following details shall be finalized during subsequent requirement engineering and system design activities:

- Mandatory registration fields for each user role.
- Exact listing and claim cancellation conditions.
- Pickup code format, expiry policy and verification attempt limits.
- Food preparation, packaging and pickup timestamp validation rules.
- Detailed location and address visibility policies.
- Authentication and session management strategy.
- Food listing image storage strategy.
- Duplicate-request protection mechanism.
- Notification delivery and reminder scheduling.
- Final MVP feature priorities.
- Detailed acceptance criteria and measurable non-functional requirements.

The operational rules and status definitions in this document remain proposed until reviewed and approved.

## 14. Document Revision History

| Version | Description |
|---|---|
| 0.1 | Initial functional requirements specification with partial quantity claiming support. |
| 0.2 | Reviewed and refined requirements addressing inventory consistency, concurrency, duplicate requests, authorization, cancellation, pickup verification, status management and requirement traceability. |
