# FoodLoop — User Roles and Permissions Specification

## Document Information

| Property | Details |
|---|---|
| Project Name | FoodLoop |
| Document Type | User Roles and Permissions Specification |
| Version | 0.1 |
| Status | Reviewed Draft |
| Application Type | Mobile-first responsive full-stack web application |
| Access Control Model | RBAC with resource ownership and contextual authorization |
| Related Documents | 02-functional-requirements.md, 03-non-functional-requirements.md |

## 1. Purpose

This document defines the user roles, access permissions, resource ownership restrictions and authorization requirements of FoodLoop.

The specification establishes the foundation for secure frontend navigation, backend API authorization, database access restrictions and authorization testing.

The application shall enforce the principle of least privilege by granting users only the permissions necessary to perform their authorized responsibilities.

## 2. Access Control Model

FoodLoop shall implement Role-Based Access Control (RBAC) combined with resource ownership and contextual authorization checks.

Authorization decisions shall consider:

- Whether the user is authenticated.
- The authenticated user's assigned role.
- Whether the requested operation is permitted for that role.
- Whether the user owns or has an authorized relationship with the requested resource.
- Whether the resource's current status permits the operation.
- Whether applicable business rules and validation requirements are satisfied.

The backend shall serve as the authoritative source for authorization decisions.

Frontend visibility restrictions shall improve usability but shall not replace backend authorization.

## 3. System Actors

### 3.1 Guest

A guest represents an unauthenticated visitor.

Guests shall be permitted to access public application functionality without possessing a registered account.

Permitted functionality includes:

- Accessing the public landing page.
- Viewing aggregated public impact information when implemented.
- Registering a donor or receiver account.
- Accessing the login page.
- Requesting password recovery when implemented.
- Completing supported account verification procedures.

Guests shall not be permitted to access protected dashboards, private records, food claiming functionality or food listing management.

Guest shall represent an unauthenticated application state rather than a stored database role.

### 3.2 Donor

A donor is an authenticated user responsible for publishing and managing surplus food listings.

Potential donor account types include restaurants, hotels, bakeries, catering services, organizations and individual food providers.

Donors shall be permitted to:

- Access their donor home page and dashboard.
- Create and publish surplus food listings.
- View their own active and historical listings.
- Edit their own eligible listings.
- Cancel their own eligible listings.
- View inventory quantities associated with their listings.
- View claims associated with their own listings.
- Verify pickup codes associated with their own listings.
- Confirm eligible food collections.
- View their own redistribution impact.
- Manage their own profile.
- Access their own notifications.
- Log out securely.

Donors shall not be permitted to:

- Create receiver claims using a donor account.
- Modify listings owned by another donor.
- Access unrelated receiver claims.
- Verify pickup codes associated with another donor's listings.
- Modify another user's profile.
- Access another user's private notifications.
- Assign themselves unauthorized roles.
- Directly modify protected inventory or collection records outside authorized business operations.

### 3.3 Receiver

A receiver is an authenticated user responsible for discovering, reserving and collecting available surplus food.

Potential receiver account types include individuals, charities and community organizations.

Receivers shall be permitted to:

- Access their receiver home page.
- Browse available food listings.
- Search and filter available food.
- View permitted food listing information.
- Reserve available portions through partial quantity claims.
- View their own active claims.
- View their own pickup codes.
- Access authorized collection instructions.
- Cancel their own eligible claims.
- View their own collection history.
- View their own redistribution impact.
- Manage their own profile.
- Access their own notifications.
- Log out securely.

Receivers shall not be permitted to:

- Publish donor food listings.
- Modify or cancel donor listings.
- Modify another receiver's claims.
- Access another receiver's pickup codes.
- Confirm their own collections without authorized donor verification.
- Directly modify listing inventory.
- Reserve quantities exceeding current availability.
- Claim expired or cancelled food listings.
- Assign themselves unauthorized roles.

### 3.4 Automated System Processes

Automated system processes shall perform authorized internal operations required to maintain application consistency.

These operations may include:

- Validating food listing and claim expiry.
- Updating expired resource statuses.
- Maintaining inventory consistency.
- Generating notifications.
- Calculating aggregated impact statistics.
- Recording significant operational events.

Automated processes shall not be represented as publicly selectable user roles.

### 3.5 Administrator Role

A dedicated administrator role is excluded from the initial MVP.

Administrative account management, moderation, dispute resolution and advanced reporting may be considered in future releases.

## 4. Role Assignment Policy

| ID | Policy |
|---|---|
| RP-001 | Each registered account shall have one primary role in the initial release. |
| RP-002 | Supported registered roles shall be DONOR and RECEIVER. |
| RP-003 | Guests shall not be assigned a stored database role. |
| RP-004 | Users shall select an allowed role during registration. |
| RP-005 | The backend shall validate role values against the supported role definitions. |
| RP-006 | Users shall not be permitted to modify their assigned role through standard profile update operations. |
| RP-007 | Unsupported or unauthorized role assignment requests shall be rejected. |
| RP-008 | Authentication credentials shall identify the authenticated user through a trusted server-validated mechanism. |
| RP-009 | Authorization decisions shall not rely solely on role values supplied by the frontend. |
| RP-010 | Multi-role accounts and role switching are excluded from the initial release. |

## 5. Permission Matrix

The following permission symbols are used throughout this document:

| Symbol | Meaning |
|---|---|
| Y | Operation permitted |
| N | Operation not permitted |
| C | Operation permitted subject to ownership, eligibility or contextual restrictions |

Permissions describe the intended behaviour of features when implemented. Optional features remain subject to MVP prioritization.

### 5.1 Public Access and Authentication

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-001 | Access public landing page | Y | Y | Y |
| PER-002 | View aggregated public impact | Y | Y | Y |
| PER-003 | Register a new account | Y | N | N |
| PER-004 | Log in | Y | N | N |
| PER-005 | Request password recovery | Y | N | N |
| PER-006 | Complete authorized account verification | C | C | C |
| PER-007 | Log out | N | Y | Y |
| PER-008 | Access donor dashboard | N | Y | N |
| PER-009 | Access receiver home page | N | N | Y |

### 5.2 Food Listing Management

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-010 | Create food listing | N | Y | N |
| PER-011 | Upload food listing images | N | C | N |
| PER-012 | View own food listings | N | Y | N |
| PER-013 | View own listing history | N | Y | N |
| PER-014 | Edit food listing | N | C | N |
| PER-015 | Cancel food listing | N | C | N |
| PER-016 | View detailed inventory of own listings | N | C | N |
| PER-017 | View claims associated with own listings | N | C | N |
| PER-018 | Modify another donor's listing | N | N | N |
| PER-019 | Directly modify protected inventory counters | N | N | N |

Inventory changes shall occur through authorized listing and claim business operations rather than unrestricted direct updates.

### 5.3 Food Discovery

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-020 | Browse available food listings | N | N | Y |
| PER-021 | Search available food | N | N | Y |
| PER-022 | Filter food listings | N | N | Y |
| PER-023 | View permitted food listing details | N | C | C |
| PER-024 | View available portion quantities | N | C | Y |
| PER-025 | Discover food by location | N | N | Y |
| PER-026 | Access interactive food map | N | N | Y |
| PER-027 | View restricted pickup addresses | N | C | C |

Donor access to listing details shall be restricted to owned listings.

Receiver access to listing details shall be restricted to discoverable listings and listings associated with their own claims.

Detailed pickup addresses shall be disclosed only to the listing owner and receivers with an authorized collection-related purpose.

### 5.4 Claim Management

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-028 | Create food claim | N | N | C |
| PER-029 | Select claim quantity | N | N | C |
| PER-030 | View own active claims | N | N | Y |
| PER-031 | View own claim history | N | N | Y |
| PER-032 | Cancel own eligible claim | N | N | C |
| PER-033 | View claims associated with owned listings | N | C | N |
| PER-034 | View another receiver's unrelated claim | N | N | N |
| PER-035 | Modify another receiver's claim directly | N | N | N |
| PER-036 | Claim expired or cancelled food | N | N | N |
| PER-037 | Reserve more than available quantity | N | N | N |
| PER-038 | Directly modify claim status | N | N | N |

Claim status changes shall occur through authorized business operations such as reservation, cancellation, expiry and collection confirmation.

Donor listing cancellation may indirectly cancel associated active claims through the approved listing cancellation workflow.

### 5.5 Pickup and Collection Management

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-039 | View own active pickup code | N | N | C |
| PER-040 | Submit pickup code for verification | N | C | N |
| PER-041 | Confirm eligible food collection | N | C | N |
| PER-042 | View authorized collection instructions | N | C | C |
| PER-043 | Retrieve another receiver's pickup code | N | N | N |
| PER-044 | Verify pickup for another donor's listing | N | N | N |
| PER-045 | Confirm an expired or cancelled claim | N | N | N |
| PER-046 | Repeat completed collection processing | N | N | N |

Pickup verification shall require an authenticated donor with ownership of the associated listing.

Successful verification shall not authorize unrelated operations or permit repeated collection processing.

### 5.6 Profile Management

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-047 | View own profile | N | Y | Y |
| PER-048 | Update permitted profile information | N | C | C |
| PER-049 | Update preferred location | N | Y | Y |
| PER-050 | Change own password | N | C | C |
| PER-051 | Update own profile image | N | C | C |
| PER-052 | Manage own notification preferences | N | Y | Y |
| PER-053 | Modify another user's profile | N | N | N |
| PER-054 | Change assigned account role | N | N | N |

Sensitive account changes shall require appropriate additional verification.

### 5.7 Notifications and Impact Reporting

| Permission ID | Operation | Guest | Donor | Receiver |
|---|---|---|---|---|
| PER-055 | View own notifications | N | Y | Y |
| PER-056 | Mark own notification as read | N | C | C |
| PER-057 | Mark all own notifications as read | N | Y | Y |
| PER-058 | Access another user's notifications | N | N | N |
| PER-059 | View own redistribution impact | N | Y | Y |
| PER-060 | View own historical impact statistics | N | Y | Y |
| PER-061 | Share non-sensitive impact summary | N | C | C |
| PER-062 | View aggregated public impact | Y | Y | Y |
| PER-063 | Access another user's private impact records | N | N | N |
| PER-064 | Directly modify calculated impact statistics | N | N | N |

## 6. Resource Ownership and Relationship Rules

Role-based authorization shall be supplemented by resource-specific authorization.

### 6.1 Food Listing Ownership

Each food listing shall be associated with the donor account responsible for publishing it.

Only the owning donor shall be permitted to edit, cancel or manage the listing through authorized operations.

The backend shall determine ownership using trusted database relationships and the authenticated user's identity.

### 6.2 Claim Ownership

Each food claim shall be associated with the receiver account that created it and the food listing being reserved.

Receivers shall be permitted to access and manage only their own eligible claims.

Donors shall be permitted to access claim information only when the claim belongs to a listing they own.

Donor access to associated claims shall be limited to information necessary for authorized collection management.

### 6.3 Pickup Code Access

Pickup codes shall be associated with individual claims.

Receivers shall be permitted to retrieve pickup codes only for their own eligible claims.

Donors shall be permitted to submit codes for verification against claims associated with their own listings.

Donors shall not be provided unrestricted access to stored pickup codes.

Pickup codes shall become invalid when the associated claim is completed, cancelled or expired.

### 6.4 Profile Ownership

Users shall be permitted to view and modify only their own private profile information.

Public or collection-related user information shall be restricted to explicitly permitted fields.

### 6.5 Notification Ownership

Each notification shall be associated with its intended recipient.

Only the intended recipient shall be permitted to retrieve or update the notification's read status.

### 6.6 Impact Record Access

Private impact statistics shall be calculated from completed collections associated with the authenticated user's authorized records.

Public impact information shall contain aggregated, non-sensitive data.

## 7. Contextual Authorization Rules

Possessing the correct role and resource ownership shall not automatically authorize every operation.

| ID | Authorization Condition |
|---|---|
| AR-001 | Food listing modification shall require donor ownership and an eligible listing status. |
| AR-002 | Food listing cancellation shall require donor ownership and satisfaction of the approved cancellation policy. |
| AR-003 | Food claiming shall require an authenticated receiver, an active listing, an unexpired deadline and sufficient available quantity. |
| AR-004 | Claim cancellation shall require receiver ownership and an eligible active claim. |
| AR-005 | Pickup verification shall require donor ownership of the associated listing and a valid pickup code. |
| AR-006 | Collection confirmation shall require successful pickup verification and an eligible claim status. |
| AR-007 | Completed, cancelled and expired claims shall not be reopened through standard user operations. |
| AR-008 | Sensitive profile modifications shall require additional verification where applicable. |
| AR-009 | Restricted pickup information shall be disclosed only to authorized users with a legitimate collection-related purpose. |
| AR-010 | Authorization and business eligibility shall be revalidated when protected operations are processed. |
| AR-011 | Inventory and claim eligibility checks shall remain consistent during concurrent operations. |
| AR-012 | Client-provided resource ownership, user identifiers and role values shall not override trusted server-side authorization decisions. |

## 8. Proposed Frontend Route Protection

The following route structure is conceptual and shall be finalized during frontend architecture design.

### 8.1 Public Routes

| Proposed Route | Access |
|---|---|
| / | Public |
| /login | Guest |
| /register | Guest |
| /forgot-password | Guest |
| /reset-password | Authorized recovery flow |
| /verify-email | Authorized verification flow |
| /impact | Public, when implemented |

### 8.2 Donor Routes

| Proposed Route | Access |
|---|---|
| /donor/home | Donor |
| /donor/dashboard | Donor |
| /donor/listings | Donor |
| /donor/listings/new | Donor |
| /donor/listings/:id | Owning donor |
| /donor/listings/:id/edit | Owning donor |
| /donor/listings/:id/claims | Owning donor |
| /donor/pickup/verify | Donor |
| /donor/impact | Donor |

### 8.3 Receiver Routes

| Proposed Route | Access |
|---|---|
| /receiver/home | Receiver |
| /receiver/browse | Receiver |
| /receiver/food/:id | Receiver with permitted listing access |
| /receiver/claims | Receiver |
| /receiver/claims/:id | Owning receiver |
| /receiver/claims/:id/pickup | Owning receiver with eligible claim |
| /receiver/impact | Receiver |

### 8.4 Shared Protected Routes

| Proposed Route | Access |
|---|---|
| /profile | Authenticated user |
| /profile/edit | Authenticated user |
| /notifications | Authenticated user |
| /settings | Authenticated user, when implemented |

### 8.5 Frontend Navigation Behaviour

Unauthenticated users attempting to access protected routes shall be redirected to the login page.

Authenticated users attempting to access functionality belonging to another role shall receive an appropriate access-denied response or safe redirection.

Frontend route guards shall support navigation and usability but shall not be considered sufficient authorization controls.

## 9. Proposed Backend Authorization Architecture

Protected API requests shall undergo appropriate authentication, role authorization, input validation, resource authorization and business logic validation.

The proposed backend authorization components include:

| Component | Responsibility |
|---|---|
| Authentication middleware | Validate authentication credentials and establish the authenticated user context. |
| Role authorization middleware | Verify that the authenticated role permits the requested operation. |
| Request validation | Validate request parameters, body content and supported input values. |
| Resource authorization | Verify ownership and authorized relationships using trusted records. |
| Business logic validation | Verify resource status, deadlines, quantities and other operation-specific rules. |
| Error-handling middleware | Return consistent and secure error responses. |

Resource authorization and business logic validation may be implemented within service-layer operations when necessary to preserve transactional consistency.

Authorization shall be enforced independently of frontend navigation restrictions.

## 10. Proposed API Access Matrix

The following endpoints are illustrative and shall be finalized during API design.

| HTTP Method | Proposed Endpoint | Access Requirement |
|---|---|---|
| POST | /api/v1/auth/register | Guest |
| POST | /api/v1/auth/login | Guest |
| POST | /api/v1/auth/logout | Authenticated user |
| GET | /api/v1/auth/me | Authenticated user |
| POST | /api/v1/auth/forgot-password | Public recovery flow |
| POST | /api/v1/auth/reset-password | Valid recovery authorization |
| GET | /api/v1/donor/listings | Donor, own listings |
| POST | /api/v1/listings | Donor |
| PATCH | /api/v1/listings/:id | Owning donor |
| POST | /api/v1/listings/:id/cancel | Owning donor, eligible listing |
| GET | /api/v1/listings | Receiver |
| GET | /api/v1/listings/:id | Authorized donor or receiver |
| GET | /api/v1/listings/:id/claims | Owning donor |
| POST | /api/v1/claims | Receiver, eligible listing |
| GET | /api/v1/claims/my | Receiver |
| GET | /api/v1/claims/:id | Authorized receiver or associated donor |
| POST | /api/v1/claims/:id/cancel | Owning receiver, eligible claim |
| GET | /api/v1/claims/:id/pickup-code | Owning receiver, eligible claim |
| POST | /api/v1/pickups/verify | Authorized donor |
| POST | /api/v1/claims/:id/complete | Authorized donor, valid verification |
| GET | /api/v1/profile | Authenticated user, own profile |
| PATCH | /api/v1/profile | Authenticated user, permitted fields |
| GET | /api/v1/notifications | Authenticated user, own notifications |
| PATCH | /api/v1/notifications/:id/read | Notification owner |
| GET | /api/v1/impact/me | Authenticated user |
| GET | /api/v1/impact/public | Public, when implemented |

The API shall not expose unrestricted operations for modifying user roles, inventory counters, claim statuses or calculated impact statistics.

## 11. API Error Response Policy

| HTTP Status | Meaning | Application Usage |
|---|---|---|
| 200 | OK | Successful retrieval or operation |
| 201 | Created | Successful creation of a resource |
| 204 | No Content | Successful operation without a response body |
| 400 | Bad Request | Invalid or malformed request |
| 401 | Unauthorized | Missing, expired or invalid authentication |
| 403 | Forbidden | Authenticated user lacks the required permission |
| 404 | Not Found | Resource does not exist or its existence is intentionally concealed |
| 409 | Conflict | Resource state or business rule prevents the operation |
| 429 | Too Many Requests | Applicable request limit exceeded |
| 500 | Internal Server Error | Unexpected server-side failure |

Error responses shall not expose sensitive implementation details or unauthorized resource information.

The final API design shall establish consistent response structures and determine when resource concealment requires a 404 response instead of a 403 response.

## 12. Data Visibility and Privacy

The application shall apply data minimization and role-appropriate response filtering.

| Data Category | Authorized Visibility |
|---|---|
| Public impact statistics | Public, aggregated data only |
| Food name, category and description | Authorized listing viewers |
| General pickup area | Authorized listing viewers |
| Detailed pickup address | Listing owner and authorized receivers with eligible claims |
| Donor contact information | Authorized collection-related access only |
| Receiver contact information | Receiver and associated donor, limited to necessary collection information |
| Private claim history | Claim owner; associated donor receives only relevant claim information |
| Pickup code | Owning receiver through an authorized retrieval operation |
| Password hash | Internal authentication processing only |
| Authentication secrets | Authorized internal application components only |
| Private notifications | Intended recipient |
| Private impact statistics | Authorized account owner |
| Internal operational logs | Authorized development or operational access only |

Password hashes, authentication secrets and unrestricted private account records shall not be included in standard API responses.

## 13. Authorization Security Requirements

| ID | Security Requirement |
|---|---|
| ASR-001 | Protected API endpoints shall enforce authentication. |
| ASR-002 | Protected operations shall enforce role-based authorization. |
| ASR-003 | Resource ownership and authorized relationships shall be verified on the backend. |
| ASR-004 | The application shall prevent unauthorized cross-account access. |
| ASR-005 | User-supplied identifiers shall not be treated as proof of resource ownership. |
| ASR-006 | Profile update operations shall accept only explicitly permitted fields. |
| ASR-007 | User roles and protected account attributes shall not be modifiable through unrestricted request payloads. |
| ASR-008 | Authorization shall not depend solely on hidden frontend controls or protected frontend routes. |
| ASR-009 | Pickup verification shall enforce claim eligibility, listing ownership, expiry and attempt restrictions. |
| ASR-010 | Authorization failures shall not expose unnecessary sensitive information. |
| ASR-011 | Significant authorization failures and critical business operations shall be logged appropriately without recording sensitive credentials. |
| ASR-012 | Automated tests shall verify both permitted and prohibited operations. |
| ASR-013 | Authorization shall follow a deny-by-default approach when permission cannot be established. |

## 14. Authorization Testing Strategy

| Test ID | Test Scenario | Expected Result |
|---|---|---|
| AUTHZ-001 | Guest attempts to access donor dashboard data | Request rejected with 401 |
| AUTHZ-002 | Receiver attempts to create a food listing | Request rejected with 403 |
| AUTHZ-003 | Donor attempts to create a receiver claim | Request rejected with 403 |
| AUTHZ-004 | Donor edits an owned eligible listing | Operation permitted |
| AUTHZ-005 | Donor attempts to edit another donor's listing | Request rejected with 403 or 404 according to API policy |
| AUTHZ-006 | Receiver retrieves an owned claim | Operation permitted |
| AUTHZ-007 | Receiver attempts to retrieve another receiver's claim | Request rejected with 403 or 404 |
| AUTHZ-008 | Receiver attempts to retrieve another receiver's pickup code | Request rejected with 403 or 404 |
| AUTHZ-009 | Donor verifies a pickup associated with an owned listing and eligible claim | Operation permitted when verification succeeds |
| AUTHZ-010 | Donor attempts to verify a pickup associated with another donor's listing | Request rejected without revealing unauthorized claim information |
| AUTHZ-011 | Receiver attempts to confirm their own collection | Request rejected with 403 |
| AUTHZ-012 | Receiver attempts to cancel another receiver's claim | Request rejected with 403 or 404 |
| AUTHZ-013 | Receiver cancels an owned eligible claim | Operation permitted |
| AUTHZ-014 | User attempts to modify their role through a profile update | Request rejected without changing the role |
| AUTHZ-015 | User attempts to access another user's notification | Request rejected with 403 or 404 |
| AUTHZ-016 | Expired authentication credentials are used | Request rejected with 401 |
| AUTHZ-017 | Donor attempts to complete an expired claim | Request rejected without changing inventory |
| AUTHZ-018 | A completed claim is submitted for collection confirmation again | No duplicate collection or inventory update occurs |
| AUTHZ-019 | User submits an unsupported role during registration | Request rejected with 400 |
| AUTHZ-020 | Receiver attempts to claim more portions than currently available | Request rejected without inventory inconsistency |
| AUTHZ-021 | User attempts to access restricted pickup information without an eligible claim | Request rejected or restricted information omitted |
| AUTHZ-022 | User attempts to update protected inventory or account attributes directly | Unauthorized changes are rejected |
| AUTHZ-023 | User logs out and attempts to reuse invalidated authentication credentials | Request rejected with 401 |
| AUTHZ-024 | Public impact information is requested | Only permitted aggregated information is returned |

Authorization tests shall be executed against controlled FoodLoop development or test environments using simulated accounts.

## 15. Requirement Traceability

| Authorization Area | Related Requirements |
|---|---|
| Registration and role assignment | FR-003, FR-004, FR-005, FR-101 |
| Authentication and logout | FR-006, FR-007, FR-009, FR-082 |
| Donor listing ownership | FR-020, FR-021, FR-023, FR-084 |
| Receiver claim ownership | FR-039, FR-040, FR-043, FR-084 |
| Pickup authorization | FR-024, FR-025, FR-057, FR-094, FR-095 |
| Role-based access | FR-083, NFR-004 |
| Resource ownership | FR-084, NFR-005 |
| Server-side validation | FR-085, NFR-006 |
| Secure error handling | FR-087, NFR-011 |
| Privacy and restricted information | FR-098, NFR-067, NFR-068, NFR-069 |
| Authorization testing | NFR-079, NFR-082 |
| Secure pickup code management | NFR-016 |

## 16. AI-Assisted Authorization Review

AI-assisted development tools may support:

- Permission matrix review.
- Identification of missing authorization checks.
- Evaluation of resource ownership restrictions.
- Identification of insecure role assignment behaviour.
- Generation of positive and negative authorization test cases.
- Review of API response data exposure.
- Review of authentication and authorization middleware.

AI-generated authorization implementations shall be reviewed and tested before integration.

The developer shall remain responsible for validating security decisions and verifying that protected resources cannot be accessed through unauthorized operations.

## 17. Scope Limitations

The following access control functionality is excluded from the initial release:

- Dedicated administrator dashboard.
- Multi-role user accounts.
- Dynamic role creation.
- Custom user-defined permission groups.
- Enterprise single sign-on.
- Organization-level multi-user account management.
- Delegated account access.
- Commercial identity verification and certification.

These features may be considered in future releases based on product requirements.

## 18. Pending Decisions

The following details shall be finalized during system design and implementation:

- Authentication and session management mechanism.
- Exact session expiration and invalidation policy.
- Password recovery and email verification implementation.
- Final frontend route structure.
- Final REST API endpoint definitions.
- Pickup verification authorization lifetime and completion mechanism.
- Detailed pickup address disclosure and contact information policies.
- Final authorization error response conventions.
- Account recovery and sensitive profile update procedures.
- Final MVP feature priorities.

## 19. Document Revision History

| Version | Description |
|---|---|
| 0.1 | Initial roles and permissions specification defining RBAC, resource ownership, contextual authorization, permission matrices, protected routes, proposed API access rules and authorization testing. |
