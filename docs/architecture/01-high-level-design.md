# FoodLoop — High-Level System Design

## Document Information

| Attribute | Value |
|---|---|
| Document | High-Level System Design |
| Version | 1.0 |
| Status | Proposed Design |
| Date | 2026-12-06 |
| Related Issue | TECH-002 (#36) |
| Architecture Style | Three-tier architecture with modular monolith backend |
| Documentation Approach | C4-inspired architectural modelling |

## 1. Introduction

FoodLoop is a mobile-first, responsive full-stack web application designed to facilitate surplus food redistribution between donors and receivers.

The system provides structured food listing management, food discovery, partial quantity reservations, pickup verification, account management, notifications and redistribution impact tracking.

This document defines the overall system architecture, component responsibilities, communication boundaries, security considerations and proposed deployment approach.

FoodLoop is developed as an independent engineering portfolio project using simulated demonstration data.

## 2. Architectural Objectives

The architecture is designed to support:

- Clear separation of concerns.
- Secure authentication and authorization.
- Reliable relational data management.
- Transactional inventory consistency.
- Prevention of duplicate reservations and overbooking.
- Responsive and accessible user interfaces.
- Modular and maintainable implementation.
- Automated testing.
- Independent frontend and backend deployment.
- Future extensibility without unnecessary distributed-system complexity.

## 3. System Context

### 3.1 Actors

| Actor | Responsibilities |
|---|---|
| Guest | Access public information, register and authenticate |
| Donor | Publish and manage food listings, view reservations, verify pickup codes and confirm collection |
| Receiver | Discover food, reserve portions, manage claims and access pickup verification codes |

Administrative functionality is outside the current MVP scope.

### 3.2 System Context Diagram

```mermaid
flowchart TD
    Guest[Guest]
    Donor[Donor]
    Receiver[Receiver]

    Guest --> FoodLoop
    Donor --> FoodLoop
    Receiver --> FoodLoop

    FoodLoop[FoodLoop Redistribution Platform]

    FoodLoop -. Optional integration .-> Storage[Image Storage]
    FoodLoop -. Optional integration .-> Maps[Mapping Service]
    FoodLoop -. Optional integration .-> Email[Email Service]
```

External service providers remain subject to separate architectural decisions.

## 4. Architectural Style

FoodLoop adopts a three-tier logical architecture consisting of:

1. Presentation tier.
2. Application tier.
3. Data tier.

The backend follows a modular monolith approach, where business capabilities are organized into separate modules within one deployable application.

The repository follows the monorepo strategy established in ADR-001.

The selected technology stack is documented in ADR-003.

## 5. Container Architecture

```mermaid
flowchart TD
    User[User Browser]

    subgraph FoodLoop[FoodLoop System Boundary]
        Frontend[React TypeScript Frontend]

        subgraph Backend[Node.js Express Backend]
            API[REST API and Middleware]
            Modules[Business Modules]
            ORM[Prisma Data Access Layer]

            API --> Modules
            Modules --> ORM
        end

        Database[(MySQL Database)]

        Frontend <-->|HTTPS JSON| API
        ORM <-->|Database Queries| Database
    end

    User --> Frontend
```

The frontend communicates with the backend through a versioned REST API.

The frontend must not directly access the database.

Prisma operates within the backend application and provides structured database access.

## 6. Presentation Tier

### 6.1 Technologies

- React.
- TypeScript.
- Vite.
- Tailwind CSS.

### 6.2 Responsibilities

- Responsive page rendering.
- Public and authenticated navigation.
- Role-specific interfaces.
- Form management.
- Client-side input validation.
- API communication.
- Server-state management.
- Loading, empty, error and success states.
- Accessible interface interactions.

The presentation tier improves usability but is not responsible for authoritative authorization or business rule enforcement.

## 7. Application Tier

### 7.1 Technologies

- Node.js.
- Express.js.
- TypeScript.
- Prisma ORM.

### 7.2 Responsibilities

- HTTP request handling.
- Authentication and authorization.
- Request validation.
- Business rule enforcement.
- Food listing lifecycle management.
- Partial quantity reservation management.
- Inventory consistency.
- Pickup verification.
- Collection confirmation.
- Notification processing.
- Impact calculations.
- Error handling and structured logging.

### 7.3 Logical Business Modules

| Module | Responsibilities |
|---|---|
| Authentication | Registration, login, logout and authentication lifecycle |
| Users | Account information and profile management |
| Listings | Food listing creation, editing, cancellation and discovery |
| Claims | Partial reservations, claim history and cancellation |
| Inventory | Quantity validation, consistency and concurrency control |
| Pickup | Pickup code verification and collection confirmation |
| Notifications | In-app business event notifications |
| Impact | Completed redistribution statistics |
| Expiry | Listing and claim expiration processing |

These modules represent logical business boundaries rather than independently deployed microservices.

Inventory-sensitive operations must coordinate through shared transactional business services.

### 7.4 Internal Responsibility Separation

The backend will separate:

- Routes.
- Middleware.
- Request validators.
- Controllers.
- Business services.
- Database access.
- Configuration and utilities.

Detailed module structure will be defined in the Low-Level Design document.

## 8. Data Tier

### 8.1 Technology

MySQL relational database with Prisma-based access and version-controlled migrations.

### 8.2 Responsibilities

- Persistent account and profile information.
- Food listing records.
- Reservation and claim records.
- Pickup verification information.
- Collection records or equivalent collection lifecycle data.
- Notification records.
- Inventory-related information.
- Relevant lifecycle and audit information.

### 8.3 Data Integrity

The database design will support:

- Primary and foreign keys.
- Unique constraints.
- Required field constraints.
- Appropriate indexes.
- Referential integrity.
- Transactional updates.
- Valid lifecycle transitions enforced through application logic and applicable database constraints.

The final entities, relationships and constraints will be defined in the database design phase.

## 9. Communication Architecture

| Communication | Protocol or Mechanism |
|---|---|
| Browser to frontend hosting | HTTPS |
| Frontend to backend | REST over HTTPS using JSON |
| Backend to database | MySQL database protocol through Prisma |
| Backend to external providers | Provider-specific secure API |

The proposed API base path is `/api/v1`.

API contracts will define request schemas, response schemas, status codes, authentication requirements and error structures.

Local development may use HTTP on localhost. Production communication must use appropriate encrypted transport.

## 10. Critical Business Workflow

### 10.1 Partial Quantity Reservation

```mermaid
sequenceDiagram
    actor Receiver
    participant Frontend
    participant API as Express API
    participant Service as Claims Service
    participant DB as MySQL via Prisma

    Receiver->>Frontend: Request food portions
    Frontend->>API: Submit reservation request
    API->>API: Authenticate and validate
    API->>Service: Request reservation
    Service->>DB: Begin transaction
    Service->>DB: Validate listing and reserve quantity atomically

    alt Reservation is valid
        Service->>DB: Persist claim and commit
        DB-->>Service: Reservation committed
        Service-->>API: Reservation result
        API-->>Frontend: Success response
        Frontend-->>Receiver: Display confirmation
    else Reservation cannot be completed
        Service->>DB: Roll back transaction
        Service-->>API: Business error
        API-->>Frontend: Error response
        Frontend-->>Receiver: Display meaningful error
    end
```

The backend must validate listing availability, ownership rules, expiry, requested quantity and duplicate reservation restrictions.

The transaction must prevent concurrent requests from reserving more portions than are available.

The selected concurrency strategy uses READ COMMITTED transaction isolation and listing-level row locking within MySQL InnoDB transactions.

Detailed transaction boundaries, locking order and retry behavior are defined in the [Transaction and Concurrency Architecture](06-transactions-concurrency.md).

### 10.2 Inventory Invariant

Total Portions = Available Portions + Reserved Portions + Collected Portions + Unavailable Portions.

All inventory quantities must remain non-negative integers.

Inventory updates must be atomic for reservation, cancellation, collection and expiry operations.

### 10.3 Pickup and Collection

The receiver accesses a pickup code associated with an eligible reservation.

The donor submits the code for server-side verification.

Verification alone must not complete collection or modify inventory.

Collection confirmation must validate the reservation again and atomically transition the reserved quantity into collected quantity.

The pickup code must become unusable after successful collection or another terminal claim state.

## 11. Security Architecture

Security controls will include:

- Secure password hashing.
- Authenticated sessions or tokens.
- Server-side role-based authorization.
- Resource ownership verification.
- Runtime input validation.
- Secure HTTP headers.
- Appropriate request rate limiting.
- Protected environment variables.
- Restricted database access.
- Safe error responses.
- Secure pickup verification.
- Privacy-aware logging.
- HTTPS in production.

FoodLoop uses database-backed opaque authentication sessions, protected HTTP cookies, session-bound CSRF protection, role-based authorization and resource ownership enforcement.

Detailed security controls are defined in the [Authentication and Authorization Architecture](05-authentication-authorization.md) and [Architecture Baseline](../decisions/004-architecture-baseline.md).

Frontend route protection must not replace backend authorization.

## 12. Reliability and Failure Handling

The architecture will address:

| Failure Scenario | Expected Handling |
|---|---|
| Invalid request | Reject with validation response |
| Unauthorized request | Reject without exposing protected information |
| Insufficient food availability | Reject reservation without inventory modification |
| Concurrent reservations | Preserve inventory consistency |
| Duplicate reservation request | Prevent duplicate inventory changes |
| Database transaction failure | Roll back affected operation |
| Network interruption | Display recoverable error and support safe retry |
| Expired listing | Reject new reservations |
| Invalid pickup code | Reject verification and apply appropriate attempt limits |
| Optional provider unavailable | Preserve core application functionality where possible |

Business-critical notifications must not be reported as successfully delivered unless delivery or persistence has been confirmed.

## 13. Proposed Deployment Architecture

```mermaid
flowchart TD
    Browser[User Browser]
    Frontend[Static Frontend Hosting]
    Backend[Node.js Application Hosting]
    Database[(Managed MySQL Database)]
    CI[GitHub Actions]
    Repository[GitHub Repository]

    Browser -->|HTTPS| Frontend
    Browser -->|HTTPS REST API| Backend
    Backend -->|Restricted Database Connection| Database

    Repository --> CI
    CI -. Build and Deploy .-> Frontend
    CI -. Build and Deploy .-> Backend
```

The proposed deployment separates frontend hosting, backend application hosting and database infrastructure.

Production hosting providers have not yet been selected.

Database connectivity must be restricted to authorized application infrastructure.

Production configuration will be managed through environment variables and platform-specific secret management.

## 14. Scalability and Performance

The initial architecture prioritizes maintainability and predictable behavior over premature optimization.

Planned measures include:

- Paginated listing and history queries.
- Appropriate database indexes.
- Efficient relational queries.
- Frontend asset optimization.
- Controlled database connection usage.
- Avoidance of unnecessary API requests.
- Transactional inventory operations.
- Performance and concurrency testing.

Performance targets are defined in the non-functional requirements.

Scalability claims must be supported by measured implementation results.

## 15. Observability

The application will support:

- Structured backend logging.
- Meaningful application error reporting.
- Health-check endpoints.
- Relevant lifecycle and security event records.
- Request correlation where appropriate.

Sensitive credentials, session tokens and pickup codes must not be exposed in logs.

## 16. Architectural Constraints and Trade-offs

- The application is developed independently.
- The backend uses a modular monolith rather than microservices.
- The system uses a relational database as its authoritative data source.
- The application prioritizes core redistribution workflows.
- Optional integrations must not unnecessarily block MVP delivery.
- Production infrastructure and exact dependency versions remain undecided.
- The portfolio demonstration does not represent a certified or operational food redistribution service.

## 17. Requirements Traceability

| Requirement Area | Architectural Component |
|---|---|
| Authentication and authorization | Authentication module and middleware |
| Donor listing management | Listings module |
| Food discovery | Frontend and listings module |
| Partial quantity reservations | Claims and inventory modules |
| Concurrent reservation prevention | Transactional data access |
| Pickup verification | Pickup module |
| Listing and claim expiry | Expiry module and server-side validation |
| Profile management | Users module |
| Notifications | Notifications module |
| Impact tracking | Impact module |
| Responsive accessibility | Presentation tier |
| Security and reliability | Cross-cutting application controls |

Detailed traceability will be maintained through requirements documents, GitHub issues, API contracts and test cases.

## 18. Pending Design Decisions

- Detailed backend module structure.
- Database ERD and schema.
- Database indexing and transaction strategy.
- REST API contracts.
- Authentication and session lifecycle.
- Pickup code generation and expiration policy.
- Image storage and location services.
- Notification reliability.
- Expiry processing strategy.
- Production deployment providers.

## 19. Conclusion

The proposed architecture provides a structured foundation for implementing FoodLoop as a responsive, maintainable full-stack web application.

The separation of presentation, application and data responsibilities supports modular development, secure business rule enforcement and transactional consistency.

The design will be refined through Low-Level Design, database modelling, API specification and implementation validation.