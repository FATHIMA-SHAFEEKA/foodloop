# FoodLoop — REST API Specification

## Document Information

| Attribute | Value |
|---|---|
| Document | REST API Specification |
| Version | 1.0 |
| Status | Proposed API Contract |
| Date | 2026-12-06 |
| Related Issue | TECH-002 (#36) |
| API Style | REST |
| API Version | v1 |
| Data Format | JSON |
| Backend | Node.js, Express, TypeScript |

## 1. Introduction

This document defines the proposed REST API contract for FoodLoop.

The API provides communication between the responsive React frontend and the Express backend.

It supports account management, food listings, partial reservations, pickup verification, collection confirmation, notifications and redistribution impact reporting.

The specification establishes consistent resource paths, request validation, response formats, authorization boundaries and business error handling.

## 2. API Base URL

Local development:

`http://localhost:5000/api/v1`

Production:

`https://<api-host>/api/v1`

The production hostname remains undecided.

Production API communication must use HTTPS.

## 3. API Design Conventions

- Use plural resource names where appropriate.
- Use lowercase URL paths.
- Use kebab-case for multiword path segments.
- Use camelCase for JSON properties.
- Use UUID identifiers for business resources.
- Use ISO 8601 UTC timestamps.
- Use appropriate HTTP methods and status codes.
- Use explicit actions for significant lifecycle transitions.
- Preserve historical business records.
- Validate all external input at runtime.
- Apply server-side authentication and authorization.
- Return only explicitly permitted response attributes.
- Maintain versioned API contracts.

The frontend must not directly communicate with the database.

## 4. Authentication and Authorization

Protected endpoints require authenticated user context.

Supported account roles:

- DONOR.
- RECEIVER.

Guest users may access explicitly public endpoints.

Authorization must enforce both role permissions and resource ownership.

FoodLoop uses database-backed opaque authentication sessions.

The backend issues a protected HttpOnly session cookie after successful authentication.

Production cookies must use Secure, SameSite=Lax and Path=/ without a Domain attribute.

Sessions have an absolute lifetime of 24 hours and an inactivity timeout of two hours.

Authenticated state-changing requests require a valid session-bound CSRF token and trusted request origin.

The authentication architecture and ADR-004 define the detailed security requirements.

Frontend route protection does not replace backend authorization.

## 5. Request Conventions

JSON requests should include:

`Content-Type: application/json`

Inventory-sensitive mutation endpoints require an appropriate idempotency key.

Example:

`Idempotency-Key: example-request-001`

Image upload endpoints may use multipart/form-data.

The backend must enforce request size limits and reject unsupported content types where applicable.

## 6. Response Conventions

### 6.1 Successful Response

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

### 6.2 Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted information is invalid.",
    "details": [
      {
        "field": "quantity",
        "message": "Quantity must be a positive integer."
      }
    ]
  }
}
```

The details property is optional and must contain only safe client-facing information.

Unexpected errors must not expose stack traces, SQL queries, credentials or internal configuration.

### 6.3 Paginated Response

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

Proposed pagination defaults:

- Default page: 1.
- Default limit: 20.
- Maximum limit: 100.

Paginated queries must use deterministic ordering.

### 6.4 No Content Response

HTTP 204 responses must not contain a response body.

## 7. HTTP Status Codes

| Status | Meaning |
|---|---|
| 200 | Successful retrieval or operation |
| 201 | Resource created |
| 204 | Successful operation without response body |
| 400 | Invalid request |
| 401 | Authentication required or invalid |
| 403 | Insufficient permissions |
| 404 | Resource unavailable or not found |
| 409 | Business rule or resource state conflict |
| 413 | Request payload too large |
| 415 | Unsupported media type |
| 429 | Request rate limit exceeded |
| 500 | Unexpected internal error |
| 503 | Temporary service unavailability |

Protected resource endpoints may return 404 to avoid exposing the existence of resources owned by other users.

## 8. Authentication Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| POST | /auth/register | Public | Must |
| POST | /auth/login | Public | Must |
| POST | /auth/logout | Authenticated | Must |
| GET | /auth/me | Authenticated | Must |
| GET | /auth/csrf-token | Authenticated | Must |
| POST | /auth/forgot-password | Public | Should |
| POST | /auth/reset-password | Public | Should |
| POST | /auth/verify-email | Token-authorized | Should |
| POST | /auth/resend-verification | Authenticated | Should |
| POST | /auth/change-password | Authenticated | Should |

### 8.1 Register Account

POST /auth/register

Required request properties:

- email.
- password.
- displayName.
- role.

Conditional profile properties:

- phone.
- organizationName.
- organizationType.

The exact role-specific registration fields remain subject to requirements review.

Example request:

```json
{
  "email": "receiver@example.com",
  "password": "ExamplePassword123!",
  "displayName": "Demo Receiver",
  "role": "RECEIVER"
}
```

The example password is illustrative and must not be reused as a real credential.

Successful response: HTTP 201.

Response data includes the account identifier, email, role and permitted profile information.

Validation:

- Valid normalized email.
- Unique account email.
- Supported role.
- Applicable password policy.
- Required profile fields.

Account and profile creation must be atomic.

Successful registration does not automatically create an authenticated session. The user must authenticate through the login endpoint.

Possible errors:

- VALIDATION_ERROR.
- ACCOUNT_CONFLICT.
- RATE_LIMIT_EXCEEDED.

### 8.2 Login

POST /auth/login

Request properties:

- email.
- password.

Successful response: HTTP 200.

Successful login creates a database-backed opaque session and returns the authentication cookie through the Set-Cookie response header. Raw session tokens must not be included in the JSON response.

Invalid credentials must produce a generic authentication error.

Disabled accounts must not authenticate.

### 8.3 Logout

POST /auth/logout

Successful response: HTTP 204.

The backend must revoke the current database-backed session and clear the authentication cookie. The frontend must clear authenticated state and sensitive cached data.

### 8.4 Current Account

GET /auth/me

Successful response: HTTP 200.

Returns permitted account identity, role and profile information.

Password hashes and authentication secrets must never be returned.

### 8.5 Account Recovery and Verification

Optional account recovery and verification endpoints must use secure, time-limited and purpose-specific tokens.

Password recovery requests should avoid revealing whether an email address belongs to an existing account.

Detailed token lifecycle rules will be defined in the authentication architecture.

### 8.6 Retrieve CSRF Token

GET /auth/csrf-token

Access: Authenticated.

Priority: Must.

Returns a CSRF token bound to the current authenticated session.

Successful response: HTTP 200.

Response data contains the csrfToken property.

The response must include Cache-Control: no-store.

The frontend must submit the token through the X-CSRF-Token header for authenticated state-changing requests.

Missing or invalid authentication must produce HTTP 401.

Invalid CSRF tokens on protected mutations must produce HTTP 403.

The backend must also validate trusted request origins.

The token must become unusable when its associated session is revoked or expires.

## 9. User Profile Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| GET | /users/me/profile | Authenticated | Must |
| PATCH | /users/me/profile | Authenticated | Must |

### 9.1 Retrieve Profile

Returns the authenticated user's permitted profile information.

### 9.2 Update Profile

Permitted update properties may include:

- displayName.
- phone.
- organizationName.
- organizationType.
- preferredLocation.

Only explicitly allowed properties may be updated.

Role, password hash, account status and other protected account fields must not be modifiable through this endpoint.

Sensitive account changes require separate verification workflows.

## 10. Category Endpoint

GET /categories

Access: Authenticated.

Priority: Must.

Returns active food categories.

Example response:

```json
{
  "success": true,
  "data": [
    {
      "id": "4e8e4472-934b-4e54-8a88-4dd3170c74d1",
      "name": "Cooked meals",
      "slug": "cooked-meals"
    }
  ]
}
```

Historical inactive categories remain associated with existing listings.

## 11. Food Listing Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| GET | /listings | Receiver | Must |
| GET | /listings/:id | Authorized user | Must |
| POST | /listings | Donor | Must |
| PATCH | /listings/:id | Owning donor | Must |
| POST | /listings/:id/cancel | Owning donor | Must |
| GET | /donor/listings | Donor | Must |
| GET | /donor/listings/:id/claims | Owning donor | Must |
| POST | /listings/:id/images | Owning donor | Should |

### 11.1 Browse Available Food

GET /listings

Proposed query parameters:

| Parameter | Purpose | Priority |
|---|---|---|
| page | Page number | Must |
| limit | Page size | Must |
| categoryId | Category filter | Must |
| search | Keyword search | Should |
| dietaryType | Dietary filter | Should |
| location | Location filter | Should |
| sort | Supported sorting option | Should |

Only active, unexpired listings with positive available quantities may appear in receiver discovery results.

The response must exclude restricted pickup addresses, private contact information and verification codes.

Example listing summary:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Rice and Curry Buffet",
  "donorName": "Grand Hotel",
  "category": "Cooked meals",
  "dietaryType": "NON_VEGETARIAN",
  "availableQuantity": 40,
  "publicLocation": "Colombo",
  "pickupDeadline": "2026-12-07T12:00:00.000Z",
  "availabilityStatus": "AVAILABLE"
}
```

### 11.2 Retrieve Listing Details

GET /listings/:id

Returns authorized listing information.

Receivers without eligible claims receive only permitted discovery information.

The owning donor may retrieve full listing management information.

Receivers with eligible claims may access authorized pickup information through their claim details.

### 11.3 Publish Food Listing

POST /listings

Access: Donor.

Successful response: HTTP 201.

Example request:

```json
{
  "title": "Rice and Curry Buffet",
  "description": "Surplus cooked meals from a simulated event.",
  "categoryId": "4e8e4472-934b-4e54-8a88-4dd3170c74d1",
  "dietaryType": "NON_VEGETARIAN",
  "allergenInformation": "Donor-reported information",
  "storageInformation": "Donor-reported storage information",
  "handlingInstructions": "Donor-provided instructions",
  "totalQuantity": 40,
  "preparedAt": "2026-12-07T08:00:00.000Z",
  "pickupDeadline": "2026-12-07T12:00:00.000Z",
  "publicLocation": "Colombo",
  "pickupAddress": "Simulated pickup address",
  "pickupInstructions": "Demonstration pickup instructions"
}
```

The timestamps and food information are illustrative demonstration data.

The backend derives donorId from authenticated user context.

Initial inventory:

- Total: submitted totalQuantity.
- Available: totalQuantity.
- Reserved: 0.
- Collected: 0.
- Unavailable: 0.
- Status: ACTIVE.

Validation must enforce required food information, positive quantities, active categories and future pickup deadlines.

### 11.4 Update Listing

PATCH /listings/:id

Only the owning donor may update an eligible listing.

The backend must reject changes that invalidate active reservations or completed collections.

Total quantity must not be reduced below reserved and collected quantities.

Inventory-sensitive modifications must be transactional and support safe retry behavior.

### 11.5 Cancel Listing

POST /listings/:id/cancel

Requires an idempotency key.

The operation must:

- Verify donor ownership.
- Validate the current listing lifecycle.
- Cancel affected uncollected reservations.
- Invalidate associated pickup codes.
- Transfer remaining inventory into unavailable quantities.
- Preserve completed collection history.
- Record the significant lifecycle event.

All critical changes must occur atomically.

### 11.6 Donor Listing History

GET /donor/listings

Returns paginated listings belonging to the authenticated donor.

Optional filters include lifecycle status and pagination.

### 11.7 Associated Claims

GET /donor/listings/:id/claims

Returns authorized claims associated with a donor-owned listing.

Raw pickup codes must not be returned to the donor.

### 11.8 Listing Images

POST /listings/:id/images

Optional enhancement.

Requires ownership validation, supported image types, size limits and safe storage handling.

## 12. Claims and Reservation Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| POST | /claims | Receiver | Must |
| GET | /claims/me | Receiver | Must |
| GET | /claims/:id | Authorized owner | Must |
| POST | /claims/:id/cancel | Owning receiver | Must |

### 12.1 Create Reservation

POST /claims

Access: Receiver.

Requires an idempotency key.

Request:

```json
{
  "listingId": "550e8400-e29b-41d4-a716-446655440000",
  "quantity": 15,
  "acknowledged": true
}
```

Validation:

- Authenticated receiver.
- Valid listing identifier.
- Positive integer quantity.
- Required acknowledgement.
- Active and unexpired listing.
- Sufficient current availability.
- No existing active claim for the same receiver and listing.

The reservation must be concurrency-safe.

The following changes must occur atomically:

- Create reservation.
- Reduce available quantity.
- Increase reserved quantity.
- Establish the pickup verification record.
- Persist successful idempotency information.
- Record the significant business event.

Successful response: HTTP 201.

```json
{
  "success": true,
  "data": {
    "id": "a12f8b40-4d3a-4d72-9f6b-34a72f85b129",
    "listingId": "550e8400-e29b-41d4-a716-446655440000",
    "quantity": 15,
    "status": "RESERVED"
  }
}
```

Possible errors:

- AUTHENTICATION_REQUIRED.
- FORBIDDEN.
- VALIDATION_ERROR.
- RESOURCE_NOT_FOUND.
- LISTING_EXPIRED.
- LISTING_UNAVAILABLE.
- INSUFFICIENT_AVAILABILITY.
- ACTIVE_CLAIM_EXISTS.
- IDEMPOTENCY_CONFLICT.

### 12.2 Retrieve Receiver Claims

GET /claims/me

Returns paginated claims belonging to the authenticated receiver.

Supported filters may include claim status and pagination.

### 12.3 Retrieve Claim Details

GET /claims/:id

Returns claim information to the owning receiver or an appropriately authorized donor.

Response attributes must differ according to role and resource ownership.

Eligible receivers may retrieve associated pickup address, instructions and deadline.

Raw pickup codes must be retrieved through the dedicated protected endpoint.

### 12.4 Cancel Reservation

POST /claims/:id/cancel

Access: Owning receiver.

Requires an idempotency key.

The backend must verify that the claim remains eligible for cancellation.

If the listing is active and unexpired:

- Reduce reserved quantity.
- Restore available quantity.

If the listing has expired, the expiry lifecycle must be applied instead of restoring availability.

The operation must invalidate the pickup verification record and preserve historical information.

Successful response: HTTP 200 with the resulting claim status.

## 13. Pickup and Collection Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| GET | /claims/:id/pickup-code | Owning receiver | Must |
| POST | /pickup/verify | Owning donor | Must |
| POST | /claims/:id/collect | Owning donor | Must |

### 13.1 Retrieve Pickup Code

GET /claims/:id/pickup-code

Returns the pickup code only to the authenticated receiver who owns an eligible active claim.

The response must use appropriate cache-control restrictions, including no-store.

Expired, cancelled or collected claims must not expose usable codes.

Pickup codes use six-digit numeric strings generated through a cryptographically secure random number generator.

The selected persistence strategy uses keyed digests for verification and authenticated encryption for authorized receiver retrieval.

Implementation details and security validation are governed by the authentication architecture and ADR-004.

### 13.2 Verify Pickup Code

POST /pickup/verify

Required request properties:

- claimId: UUID identifying the intended claim.
- code: Six-digit numeric string.

The donor must select the associated claim before submitting the pickup code.

The backend must derive the associated listing from the claim and independently validate donor ownership.

Verification must be scoped to the identified claim rather than searching all pickup codes belonging to a listing.

The backend must validate:

- Authenticated donor.
- Listing ownership.
- Associated active claim.
- Code validity.
- Code expiration.
- Verification attempt restrictions.
- Current listing and claim eligibility.

Successful verification returns the associated claim identifier, quantity and permitted verification information.

Verification alone must not modify inventory.

Verification codes must not be exposed in logs.

### 13.3 Confirm Collection

POST /claims/:id/collect

Requires an idempotency key.

The backend must validate donor ownership, claim status, listing eligibility and valid server-side pickup verification state.

Collection requires valid server-side verification authorization bound to the same authenticated donor session.

Verification authorization expires at the earliest of five minutes after successful verification, the pickup code expiration, or the listing pickup deadline.

Missing, expired, revoked or unrelated sessions must invalidate the authorization.

Successful collection must consume the authorization within the same transaction as the inventory and collection updates.

Successful collection must atomically:

- Transition the claim to COLLECTED.
- Reduce reserved quantity.
- Increase collected quantity.
- Create a unique collection record.
- Consume the pickup verification record.
- Update the listing lifecycle if all portions are collected.
- Persist idempotency information.
- Record the significant business event.

Successful response: HTTP 200.

Repeated collection attempts must not modify inventory or create duplicate collection records.

## 14. Dashboard and Impact Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| GET | /donor/dashboard | Donor | Must |
| GET | /receiver/dashboard | Receiver | Must |
| GET | /impact/me | Authenticated | Should |
| GET | /impact/public | Public | Could |

Dashboard responses may include role-specific summaries, active listings or claims, and relevant upcoming pickup information.

Completed redistribution statistics must be derived from authoritative collection records.

Cancelled and expired claims must not contribute to completed redistribution totals.

Public impact responses must contain aggregate information without personal data.

Weight-based impact reporting is deferred until a measurement model is approved.

## 15. Notification Endpoints

| Method | Endpoint | Access | Priority |
|---|---|---|---|
| GET | /notifications | Authenticated | Should |
| PATCH | /notifications/:id/read | Owning user | Should |
| POST | /notifications/read-all | Authenticated | Could |

Notification retrieval must support pagination.

Only the associated user may retrieve notifications or modify their read status.

Marking an already-read notification as read must not produce an inconsistent state.

Notifications must not expose unauthorized resource information.

## 16. System Health Endpoint

GET /health

Access: Public with minimal response information.

Priority: Must.

Example response:

```json
{
  "success": true,
  "data": {
    "status": "ok"
  }
}
```

The endpoint must not expose database credentials, internal infrastructure details or sensitive configuration.

Separate readiness checks may be introduced during deployment.

## 17. Business Error Catalogue

| Error Code | HTTP Status |
|---|---|
| VALIDATION_ERROR | 400 |
| AUTHENTICATION_REQUIRED | 401 |
| INVALID_CREDENTIALS | 401 |
| FORBIDDEN | 403 |
| RESOURCE_NOT_FOUND | 404 |
| ACCOUNT_CONFLICT | 409 |
| LISTING_EXPIRED | 409 |
| LISTING_UNAVAILABLE | 409 |
| INSUFFICIENT_AVAILABILITY | 409 |
| ACTIVE_CLAIM_EXISTS | 409 |
| INVALID_STATE_TRANSITION | 409 |
| IDEMPOTENCY_CONFLICT | 409 |
| PICKUP_VERIFICATION_FAILED | 400 |
| COLLECTION_ALREADY_COMPLETED | 409 |
| PAYLOAD_TOO_LARGE | 413 |
| UNSUPPORTED_MEDIA_TYPE | 415 |
| RATE_LIMIT_EXCEEDED | 429 |
| INTERNAL_ERROR | 500 |
| SERVICE_UNAVAILABLE | 503 |

Pickup verification failures must avoid unnecessary disclosure of code validity or associated resource information.

A successful idempotent replay returns the original permitted success result rather than an unrelated duplicate-operation error.

## 18. Idempotency and Safe Retry

Inventory-sensitive operations must support safe retries.

Proposed covered operations:

- Listing publication.
- Inventory-sensitive listing updates.
- Listing cancellation.
- Reservation creation.
- Reservation cancellation.
- Collection confirmation.

Idempotency records are scoped to the authenticated user, operation and request key.

The backend must compare a canonical request fingerprint when an existing key is reused.

Identical successful requests must not produce duplicate mutations.

Conflicting payloads using the same key must be rejected.

The request fingerprint must include relevant resource identifiers and validated request properties.

The initial idempotency retention period is 24 hours.

Idempotency records are scoped to the authenticated user, operation and request key.

Concurrent duplicate requests must not produce duplicate business mutations.

A matching request fingerprint may replay the previously committed safe response, subject to current authentication and authorization.

A conflicting request fingerprint using the same scoped key must produce HTTP 409.

The frontend must not automatically retry unresolved mutations beyond the retention period without reconciling the current resource state.

## 19. Security and Privacy Requirements

The API must enforce:

- Runtime input validation.
- Authentication.
- Role-based authorization.
- Resource ownership.
- Explicit response field selection.
- Request size restrictions.
- Rate limiting.
- Appropriate CORS policies.
- CSRF protection where required.
- Safe error handling.
- Restricted pickup information.
- Privacy-aware logging.
- HTTPS in production.

The API must never return password hashes, session token digests, encryption keys or internal verification secrets.

## 20. Expiry Processing

Expiry processing is an internal backend responsibility.

A public endpoint for manually expiring listings is not required.

All relevant listing, reservation and collection operations must enforce the authoritative pickup deadline even if scheduled expiry processing is delayed.

Inventory-sensitive operations must use MySQL InnoDB transactions with READ COMMITTED isolation and listing-level row locking.

Request-time eligibility checks must enforce the authoritative pickup deadline.

Scheduled expiry processing must reconcile expired listings and claims through bounded transactional operations.

Transient database conflicts may be retried using the original idempotency key where applicable, with a maximum of three total transaction attempts.

The exact scheduler configuration and Prisma compatibility must be validated during implementation.

## 21. API Documentation Strategy

The API contract will be translated into an OpenAPI specification during implementation.

OpenAPI documentation should define:

- Endpoint paths and methods.
- Request schemas.
- Response schemas.
- Authentication schemes.
- Query parameters.
- Validation constraints.
- Error responses.
- Representative examples.

Swagger UI may be used to inspect and interact with implemented endpoints.

The OpenAPI specification must remain consistent with actual backend behavior.

Interactive documentation exposure in production must be reviewed.

## 22. API Testing Strategy

API testing will include:

- Successful requests.
- Invalid request bodies.
- Missing authentication.
- Incorrect account roles.
- Unauthorized resource access.
- Duplicate account registration.
- Invalid lifecycle transitions.
- Insufficient inventory.
- Concurrent reservation requests.
- Idempotent retries.
- Conflicting idempotency keys.
- Expired listing requests.
- Invalid pickup verification.
- Duplicate collection attempts.
- Pagination.
- Restricted response fields.

Postman may be used for exploratory testing.

Automated integration tests will use Supertest or an equivalent HTTP testing library with an appropriate MySQL test environment.

## 23. Requirements Traceability

| User Stories | API Area |
|---|---|
| US-002 to US-008 | Authentication and profile management |
| US-009 to US-014 | Donor dashboards and listing management |
| US-015 to US-021 | Receiver dashboards and food discovery |
| US-022 to US-027 | Reservations, concurrency and duplicate prevention |
| US-028 to US-031 | Pickup verification, collection and expiry |
| US-032 to US-034 | Notifications and impact |
| TECH-006 | Authentication and authorization controls |
| TECH-007 | Transactional data integrity |
| TECH-008 | Automated testing |
| TECH-013 | Technical documentation |

US-001 is primarily a frontend public landing page and does not require a dedicated API endpoint.

## 24. Remaining Implementation Decisions and Validation

The architecture baseline establishes the authentication mechanism, session lifetime, pickup verification strategy, idempotency policy and transaction concurrency strategy.

The following items require implementation validation:

- Database-backed opaque authentication sessions.
- Session expiration and revocation.
- Session-bound CSRF protection.
- Secure pickup code generation and persistence.
- Claim-specific pickup verification.
- Session-bound verification authorization.
- The 24-hour idempotency retention and authorized replay policy.
- READ COMMITTED transaction isolation and listing-level row locking.

The following items remain subject to detailed implementation decisions:

- Role-specific registration requirements.
- Complete request and response schemas.
- Account recovery and email verification token expiration.
- Notification reliability.
- Image storage.
- Geospatial filtering.
- Production API hostname and hosting configuration.

The API specification must be maintained alongside the actual implementation and automated integration tests.

## 25. Conclusion

This specification establishes the proposed communication contract between the FoodLoop frontend and backend.

The design supports secure resource access, partial quantity reservations, lifecycle transitions, safe retries and consistent error handling.

The contract will be refined into executable OpenAPI schemas and validated through automated integration testing during implementation.

No endpoint is considered implemented or verified solely because it appears in this document.