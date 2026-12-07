# FoodLoop — Low-Level System Design

## Document Information

| Attribute | Value |
|---|---|
| Document | Low-Level System Design |
| Version | 1.0 |
| Status | Proposed Design |
| Date | 2026-12-06 |
| Related Issue | TECH-002 (#36) |
| Related Document | 01-high-level-design.md |
| Architecture | Feature-based modular monolith |

## 1. Introduction

This document defines the internal application architecture of FoodLoop, including frontend organization, backend component responsibilities, business module boundaries, request processing, validation, error handling, state management and testing considerations.

The design refines the High-Level System Design and establishes implementation conventions for subsequent development.

Detailed database schemas, API contracts and security mechanisms will be specified in their respective architecture documents.

## 2. Design Principles

The application will follow the following engineering principles:

- Separation of concerns.
- Single responsibility principle.
- High cohesion within business modules.
- Low coupling between modules.
- Explicit dependency boundaries.
- Reusable components and business services.
- Authoritative server-side validation.
- Transactional consistency.
- Secure-by-default implementation.
- Avoidance of unnecessary abstractions.
- Testability and maintainability.

SOLID principles will be applied where they provide practical value without introducing unnecessary complexity.

## 3. Backend Component Architecture

The backend will use Node.js, Express.js, TypeScript and Prisma.

### 3.1 Request Processing Architecture

```mermaid
flowchart TD
    Client[Frontend Client]
    Route[Express Route]
    Middleware[Authentication and Authorization]
    Validator[Request Validation]
    Controller[Controller]
    Service[Business Service]
    Repository[Data Access]
    Database[(MySQL)]
    ErrorHandler[Central Error Middleware]

    Client --> Route
    Route --> Middleware
    Middleware --> Validator
    Validator --> Controller
    Controller --> Service
    Service --> Repository
    Repository --> Database

    Middleware -. Errors .-> ErrorHandler
    Validator -. Errors .-> ErrorHandler
    Controller -. Errors .-> ErrorHandler
    Service -. Errors .-> ErrorHandler
    Repository -. Errors .-> ErrorHandler

    ErrorHandler --> Client
```

The diagram represents a typical protected endpoint. Public endpoints may omit authentication or role authorization middleware.

### 3.2 Routes

Routes define:

- HTTP methods.
- Resource endpoint paths.
- Applicable middleware.
- Request validation.
- Associated controller functions.

Routes must not contain complex business logic or direct database queries.

### 3.3 Middleware

Middleware provides cross-cutting functionality, including:

- Authentication.
- Role-based authorization.
- Request rate limiting.
- Security headers.
- Request parsing.
- Request correlation.
- Logging.
- Error handling.

Middleware must reject unauthorized requests before protected operations are executed.

Resource-specific ownership checks must also be performed within the appropriate business operation.

### 3.4 Validators

Validation schemas will use Zod or an equivalent validated dependency.

Validators will inspect:

- Request bodies.
- Route parameters.
- Query parameters.
- Required fields.
- Data types.
- Supported enumerations.
- Input lengths and ranges.
- Basic formatting requirements.

Database-dependent rules, including listing availability and ownership, must be enforced by business services.

### 3.5 Controllers

Controllers are responsible for:

- Receiving validated HTTP input.
- Retrieving authenticated user context.
- Invoking business services.
- Returning appropriate HTTP status codes.
- Mapping service results into API response structures.
- Forwarding errors to centralized error handling.

Controllers must not implement complex business rules or manage inventory transactions directly.

### 3.6 Services

Services implement domain-specific business logic.

Responsibilities include:

- Authorization and resource ownership checks.
- Business rule validation.
- Lifecycle transition enforcement.
- Transaction coordination.
- Inventory consistency.
- Coordination between business modules.
- Generation of domain-specific results and errors.

Services should remain independent of Express request and response objects where practical.

### 3.7 Data Access

Data access functions will use Prisma to communicate with MySQL.

Responsibilities include:

- Retrieving persistent records.
- Creating and updating records.
- Applying query filters.
- Supporting pagination.
- Executing transactional database operations.
- Returning required data to business services.

Dedicated repository abstractions will be introduced where they improve testability or encapsulate complex queries.

Simple Prisma queries do not require unnecessary wrapper layers.

Transaction-sensitive data access functions must use the transaction context supplied by the coordinating service.

### 3.8 Database

MySQL provides persistent relational storage.

Database responsibilities include:

- Primary and foreign key enforcement.
- Unique constraints.
- Required field constraints.
- Applicable quantity constraints.
- Transaction execution.
- Index-supported data retrieval.
- Referential integrity.

Business rules that cannot be expressed directly through database constraints must be enforced through transactional application logic.

## 4. Backend Module Architecture

### 4.1 Authentication Module

Responsibilities:

- Account registration.
- Credential validation.
- Password hashing.
- Authentication lifecycle.
- Logout.
- Optional password recovery and email verification.

Dependencies:

- Users module.
- Authentication configuration.
- Password hashing utilities.
- Authentication persistence.

The authentication mechanism will be defined in a separate architecture decision.

### 4.2 Users Module

Responsibilities:

- Account retrieval.
- Profile management.
- Contact information updates.
- User role information.
- Privacy-aware user data access.

The module must not expose password hashes, authentication secrets or unnecessary personal information.

### 4.3 Listings Module

Responsibilities:

- Create food listings.
- Retrieve available listings.
- Retrieve donor-owned listings.
- Update eligible listings.
- Cancel eligible listings.
- Apply category and supported discovery filters.
- Enforce listing ownership.
- Coordinate listing lifecycle changes.

The listings module must coordinate inventory-sensitive operations with the inventory and claims modules.

### 4.4 Claims Module

Responsibilities:

- Reserve available food portions.
- Retrieve receiver-owned claims.
- Retrieve claims associated with donor-owned listings.
- Cancel eligible reservations.
- Prevent duplicate reservations.
- Coordinate inventory updates.
- Enforce claim lifecycle transitions.

Claim creation and cancellation must be transactional.

### 4.5 Inventory Module

Responsibilities:

- Validate requested quantities.
- Maintain inventory consistency.
- Coordinate atomic quantity changes.
- Prevent concurrent overbooking.
- Support cancellation, collection and expiry operations.
- Enforce inventory invariants.

Inventory operations must not depend on frontend availability values.

The database and transactional business services remain authoritative.

### 4.6 Pickup Module

Responsibilities:

- Generate or coordinate pickup verification codes.
- Retrieve eligible receiver pickup information.
- Validate donor ownership.
- Verify pickup codes.
- Confirm collection.
- Prevent repeated collection.
- Invalidate verification codes after terminal transitions.

Verification and collection confirmation are separate business operations.

Verification alone must not modify inventory.

### 4.7 Notifications Module

Responsibilities:

- Create in-app business event notifications.
- Retrieve user-specific notifications.
- Manage notification read status.
- Prevent unauthorized notification access.

Notifications are planned platform enhancements.

Notification failures must not cause duplicate reservations or inconsistent inventory.

### 4.8 Impact Module

Responsibilities:

- Calculate donor redistribution statistics.
- Calculate receiver collection statistics.
- Support aggregate impact reporting where implemented.

Only successfully completed collection quantities may contribute to completed redistribution statistics.

Cancelled and expired quantities must not be counted as collected food.

### 4.9 Expiry Module

Responsibilities:

- Identify expired listings.
- Transition eligible reservations into expired states.
- Prevent reservations against expired listings.
- Coordinate unavailable inventory quantities.
- Preserve historical collection information.

Request-time expiry validation must remain effective even if scheduled expiry processing is delayed.

The scheduling mechanism will be finalized during implementation design.

## 5. Module Dependency Boundaries

```mermaid
flowchart TD
    Auth[Authentication] --> Users[Users]
    Claims[Claims] --> Listings[Listings]
    Claims --> Inventory[Inventory]
    Listings --> Inventory
    Pickup[Pickup] --> Claims
    Pickup --> Inventory
    Expiry[Expiry] --> Inventory
    Impact[Impact] --> Records[Completed Collection Data]

    Auth --> Data[Data Access]
    Users --> Data
    Listings --> Data
    Claims --> Data
    Inventory --> Data
    Pickup --> Data
    Expiry --> Data
    Records --> Data

    Claims -. Business Events .-> Notifications[Notifications]
    Pickup -. Business Events .-> Notifications
    Listings -. Business Events .-> Notifications

    Notifications --> Data
    Data --> Database[(MySQL)]
```

Module dependencies must remain explicit.

Cross-module operations must use defined service interfaces rather than directly modifying another module's private implementation.

Circular dependencies must be avoided.

The diagram describes logical dependencies and does not require each module to become a separate deployable service.

## 6. Frontend Component Architecture

### 6.1 Application Router

The application router will manage:

- Public routes.
- Authenticated routes.
- Donor-specific routes.
- Receiver-specific routes.
- Not-found routes.
- Unauthorized access navigation.

Frontend route protection improves user experience but does not replace backend authorization.

### 6.2 Pages and Layouts

Pages compose route-specific features and reusable interface components.

Layouts provide shared navigation, page structure and responsive behavior.

Pages should avoid unnecessary duplication of business and API communication logic.

### 6.3 Feature Components

Feature components implement domain-specific user interactions.

Proposed feature areas include:

- Authentication.
- Food listings.
- Food discovery.
- Claims.
- Pickup verification.
- Profile management.
- Notifications.
- Impact reporting.

### 6.4 Shared Components

Reusable components may include:

- Buttons.
- Input fields.
- Select fields.
- Dialogs.
- Status badges.
- Food listing cards.
- Loading indicators.
- Empty states.
- Error messages.
- Confirmation interfaces.

Shared components should remain independent of domain-specific business logic where practical.

### 6.5 Hooks

React hooks will encapsulate reusable behavior, including:

- Authentication context access.
- API queries and mutations.
- Form interactions.
- Pagination.
- Filtering.
- Responsive behavior where required.

Hooks must follow React lifecycle and dependency requirements.

### 6.6 API Client

A centralized API client will manage:

- API base URL.
- HTTP request configuration.
- Authentication transport.
- Response parsing.
- Consistent error handling.
- Request cancellation where appropriate.

Authentication transport will follow the selected security architecture.

Sensitive credentials must not be embedded in frontend source code or public environment variables.

## 7. Frontend State Management

State will be separated according to responsibility.

| State Category | Proposed Mechanism |
|---|---|
| Local interface state | React useState or useReducer |
| Form state | React Hook Form |
| Server state | TanStack Query |
| Authentication context | React Context with server validation |
| Search and filter state | URL parameters or local state |
| Shared application configuration | Central configuration modules |

Server-state caches must not be treated as authoritative inventory data.

After successful inventory mutations, affected queries must be invalidated or updated using confirmed server responses.

Sensitive user-specific cached data must be cleared when authentication changes or the user logs out.

A global state management library will not be introduced unless justified by application complexity.

## 8. Partial Reservation Request Flow

```mermaid
sequenceDiagram
    actor Receiver
    participant UI as React Frontend
    participant Route as Express Route
    participant Auth as Auth Middleware
    participant Validator
    participant Controller
    participant Service as Claims Service
    participant DB as MySQL via Prisma

    Receiver->>UI: Submit requested quantity
    UI->>Route: POST /api/v1/claims
    Route->>Auth: Authenticate and authorize
    Auth->>Validator: Validate request
    Validator->>Controller: Pass validated input
    Controller->>Service: Reserve portions
    Service->>DB: Begin transaction
    Service->>DB: Check eligibility and reserve atomically

    alt Valid reservation
        Service->>DB: Persist claim and commit
        DB-->>Service: Committed result
        Service-->>Controller: Reservation result
        Controller-->>UI: HTTP 201 Created
        UI-->>Receiver: Display confirmation
    else Invalid reservation
        Service->>DB: Roll back if required
        Service-->>Controller: Domain error
        Controller-->>UI: Appropriate error response
        UI-->>Receiver: Display meaningful error
    end
```

The exact concurrency mechanism and idempotency contract will be defined in dedicated design documents.

The service must not trust the quantity displayed by the frontend.

## 9. Inventory Consistency

The application must preserve the following invariant:

Total = Available + Reserved + Collected + Unavailable.

All quantities must be non-negative integers.

The following operations require coordinated transactional behavior:

- Reservation creation.
- Reservation cancellation.
- Listing quantity changes.
- Listing cancellation.
- Collection confirmation.
- Expiry processing.

Availability checks and inventory modifications must be performed using an appropriate concurrency-safe strategy.

A normal read followed by an unprotected update is insufficient to prevent concurrent overbooking.

## 10. Error Handling Architecture

The backend will use centralized error handling.

Proposed error categories include:

- Validation errors.
- Authentication errors.
- Authorization errors.
- Resource-not-found errors.
- Business rule conflicts.
- Rate-limit errors.
- Unexpected internal errors.

### 10.1 Proposed HTTP Status Mapping

| Status | Purpose |
|---|---|
| 200 | Successful retrieval or update |
| 201 | Successful resource creation |
| 204 | Successful operation without response body |
| 400 | Invalid request |
| 401 | Authentication required or invalid |
| 403 | Insufficient permissions |
| 404 | Resource unavailable or not found |
| 409 | Business rule or resource state conflict |
| 429 | Request rate limit exceeded |
| 500 | Unexpected internal server error |
| 503 | Temporary service unavailability |

The final API specification will determine endpoint-specific status codes.

Protected resource errors must avoid exposing unnecessary information about resource existence.

### 10.2 Proposed Error Response

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_AVAILABILITY",
    "message": "The requested quantity is no longer available."
  }
}
```

Internal stack traces, database details and sensitive information must not be exposed to clients.

### 10.3 Proposed Success Response

```json
{
  "success": true,
  "data": {
    "id": "example-claim-id",
    "status": "RESERVED",
    "quantity": 15
  }
}
```

These structures are preliminary conventions rather than finalized API contracts.

Responses using HTTP 204 must not include a response body.

## 11. Security Design

The application will implement:

- Secure password hashing.
- Server-side authentication.
- Role-based authorization.
- Resource ownership verification.
- Runtime request validation.
- Appropriate CORS configuration.
- CSRF protection where required by the authentication mechanism.
- Request rate limiting.
- Secure HTTP headers.
- Restricted database credentials.
- Environment-based secret management.
- Privacy-aware logging.
- Pickup verification attempt controls.

The authenticated user identity must be derived from trusted authentication context rather than an arbitrary user ID supplied in the request body.

Detailed authentication and authorization design will be documented separately.

## 12. Configuration Management

Environment-specific configuration will be centralized and validated at application startup.

Configuration may include:

- Application port.
- Database connection configuration.
- Allowed frontend origins.
- Authentication settings.
- Logging configuration.
- External provider settings.

Missing mandatory configuration should prevent application startup with a safe diagnostic message.

Real credentials must not be committed to source control.

Frontend environment variables must be treated as publicly accessible.

## 13. Logging and Observability

Structured backend logs will support debugging and operational inspection.

Relevant events include:

- Application startup.
- Request completion.
- Unexpected application errors.
- Authentication failures.
- Significant listing and claim transitions.
- Collection confirmation.
- Database connectivity failures.

Passwords, authentication tokens, pickup codes and unnecessary personal information must not appear in logs.

Health-check endpoints will support application availability monitoring.

## 14. Testing Architecture

### 14.1 Unit Testing

Unit tests will focus on:

- Business rule validation.
- Quantity calculations.
- Lifecycle transition rules.
- Validation schemas.
- Utility functions.

### 14.2 Integration Testing

Integration tests will verify:

- API request handling.
- Authentication and authorization.
- Database persistence.
- Transaction rollback.
- Concurrent reservations.
- Duplicate request prevention.
- Resource ownership restrictions.

Concurrency and transaction behavior must be tested against an appropriate real MySQL test database.

### 14.3 End-to-End Testing

End-to-end tests will verify complete application workflows, including:

- Registration and login.
- Donor food listing creation.
- Receiver food discovery.
- Partial quantity reservation.
- Pickup verification and collection.
- Reservation cancellation.
- Unauthorized access prevention.

Tests must use isolated simulated data rather than production user information.

## 15. Dependency Management

Dependencies must be introduced according to actual implementation requirements.

The project will:

- Maintain package manifests and lockfiles.
- Validate runtime compatibility.
- Review dependency security risks.
- Avoid unnecessary packages.
- Maintain consistent TypeScript configuration.
- Document significant dependency decisions.

AI-generated code must not introduce additional packages without justification.

## 16. Proposed Implementation Sequence

1. Initialize frontend and backend applications.
2. Establish configuration and database connectivity.
3. Establish routing, validation and error handling.
4. Implement authentication and user accounts.
5. Implement listing management and discovery.
6. Implement claims and transactional inventory operations.
7. Implement pickup verification and collection.
8. Implement expiry handling.
9. Implement selected platform enhancements.
10. Complete security, testing and deployment validation.

Testing and security controls will be introduced throughout implementation rather than postponed until the final stage.

Expiry eligibility checks must be implemented from the first listing and reservation operations.

## 17. Supporting Detailed Specifications

The following design areas are governed by the supporting architecture specifications and ADR-004.

- Database entity relationships and physical schema.
- Exact API endpoint contracts.
- Authentication and session strategy.
- Transaction isolation and locking.
- Idempotency persistence.
- Pickup code generation and verification lifecycle.
- Expiry scheduling.
- Notification persistence and delivery guarantees.
- Exact frontend and backend directory structure.
- Production infrastructure.

### Supporting Architecture Documents

- [Database ERD](03-database-erd.md)
- [Physical Database Schema](04-database-schema.md)
- [REST API Specification](../api/01-rest-api-specification.md)
- [Authentication and Authorization](05-authentication-authorization.md)
- [Transaction and Concurrency Architecture](06-transactions-concurrency.md)
- [Application Structure](07-application-structure.md)
- [Architecture Baseline](../decisions/004-architecture-baseline.md)

The selected architecture baseline takes precedence over preliminary design assumptions.

Implementation-specific compatibility, security, performance and integration requirements must be validated during development.

## 18. Conclusion

The Low-Level System Design establishes the internal application boundaries and implementation conventions for FoodLoop.

The proposed feature-based architecture supports maintainability, testability, secure business logic and transactional data consistency.

The design remains subject to refinement during database modelling, API specification, security design and implementation validation.