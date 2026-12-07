# ADR-003: Technology Stack Selection

## Decision Metadata

| Attribute | Value |
|---|---|
| ADR ID | ADR-003 |
| Title | Technology Stack Selection |
| Status | Accepted — subject to compatibility validation |
| Date | 2026-12-06 |
| Project | FoodLoop |
| Related Issue | TECH-002 (#36) |
| Related ADR | ADR-001 — Monorepo Strategy |
| Decision Owner | Project Developer |

## 1. Context

FoodLoop is a mobile-first, responsive full-stack web application designed to facilitate surplus food redistribution between donors and receivers.

The application requires secure authentication, role-based authorization, food listing management, partial quantity reservations, pickup verification, notifications and redistribution impact tracking.

The selected technology stack must support reliable relational data management, transactional consistency, maintainability, responsive interfaces, automated testing and independent frontend and backend deployment.

The project is developed independently using an Agile-inspired and AI-assisted software engineering workflow.

## 2. Decision Drivers

The following criteria influence technology selection:

- Alignment with functional and non-functional requirements.
- Development productivity.
- Maintainability and modularity.
- Type safety.
- Security capabilities.
- Relational data integrity.
- Transaction and concurrency support.
- Responsive web development.
- Testing ecosystem.
- Deployment flexibility.
- Documentation and community support.
- Infrastructure and operational complexity.

## 3. Selected Technology Stack

### 3.1 Frontend

| Technology | Responsibility |
|---|---|
| React | Component-based user interface development |
| TypeScript | Static typing and compile-time validation |
| Vite | Development server and production build tooling |
| Tailwind CSS | Responsive styling and design token implementation |
| React Router | Client-side navigation |
| TanStack Query | Server-state management and API caching |
| Axios | HTTP communication |
| React Hook Form | Form state management |
| Zod | Runtime validation |
| Phosphor Icons | Consistent interface iconography |

The frontend will provide responsive interfaces for guests, donors and receivers across mobile, tablet and desktop devices.

Frontend validation will improve usability but will not replace authoritative backend validation.

### 3.2 Backend

| Technology | Responsibility |
|---|---|
| Node.js | Server-side application runtime |
| Express.js | HTTP server, REST API routing and middleware |
| TypeScript | Type-safe backend development |
| Zod | Request and configuration validation |
| Helmet | HTTP security headers |
| Express Rate Limit | Request rate limiting |
| Argon2 | Password hashing |
| Pino | Structured application logging |

The backend will implement a modular monolith architecture with separate responsibilities for routing, controllers, validation, business services and database access.

All authorization, inventory validation, lifecycle transitions and collection verification will be enforced by the backend.

Supporting library selections remain subject to compatibility validation.

### 3.3 Database and Data Access

| Technology | Responsibility |
|---|---|
| MySQL | Relational database management |
| Prisma ORM | Type-safe database access |
| Prisma Migrate | Database schema migration management |
| MySQL Workbench | Database inspection and administration |

MySQL is selected because FoodLoop requires structured relationships between users, listings, claims, pickup verification records and notifications.

Database transactions, constraints and appropriate concurrency controls will be used to maintain inventory consistency and prevent overbooking.

Prisma provides a structured data access layer but does not independently guarantee correct business logic or concurrency handling.

### 3.4 API Architecture

The frontend and backend will communicate through a versioned REST API using JSON.

The proposed API base path is:

`/api/v1`

The API will implement consistent response structures, HTTP status codes, authentication, authorization, input validation and error handling.

API contracts will be documented using OpenAPI.

### 3.5 Testing and Quality Assurance

| Technology | Responsibility |
|---|---|
| Vitest | Unit and applicable integration testing |
| Supertest | HTTP API integration testing |
| Playwright | End-to-end browser testing |
| Postman | Manual API exploration and validation |
| ESLint | Static code quality analysis |
| Prettier | Consistent code formatting |
| k6 | Performance and concurrency testing |
| axe | Automated accessibility checks |
| Lighthouse | Web performance and accessibility auditing |

Testing tools will be introduced incrementally according to implementation requirements.

### 3.6 Development and Delivery

| Technology | Responsibility |
|---|---|
| VS Code | Integrated development environment |
| Git | Distributed version control |
| GitHub | Source code hosting and pull requests |
| GitHub Projects | Backlog and sprint management |
| GitHub Actions | Continuous integration and delivery automation |
| npm | Dependency and package management |
| ChatGPT | AI-assisted planning, implementation, debugging and review |

AI-generated implementation must be reviewed, understood and validated by the developer before integration.

## 4. Alternatives Considered

| Category | Selected | Alternatives | Rationale |
|---|---|---|---|
| Frontend | React | Angular, Vue | Component ecosystem and development flexibility |
| Language | TypeScript | JavaScript | Improved type safety and maintainability |
| Build tooling | Vite | Next.js | Simpler separation of client application and REST backend |
| Styling | Tailwind CSS | Bootstrap, CSS Modules | Flexible responsive styling and reusable design tokens |
| Backend | Express.js | NestJS, Fastify | Lightweight framework with explicit architectural control |
| Database | MySQL | PostgreSQL, MongoDB | Relational integrity, transaction support and existing development environment |
| ORM | Prisma | Sequelize, direct SQL | Type-safe queries and migration management |
| API | REST | GraphQL | Resource-oriented contracts and straightforward integration |
| Architecture | Modular monolith | Microservices | Reduced infrastructure and distributed-system complexity |

## 5. Architectural Approach

FoodLoop will follow a three-tier logical architecture:

1. Presentation tier — responsive React frontend.
2. Application tier — modular Express backend.
3. Data tier — MySQL relational database accessed through Prisma.

The application will use a monorepo with separate frontend and backend directories.

The frontend will never communicate directly with the database.

Backend modules will encapsulate distinct business capabilities while operating within one deployable backend application.

## 6. Verified Development Environment

The following local development environment was verified on 2026-12-06.

| Component | Verified Version or Status |
|---|---|
| Node.js | 22.20.0 |
| npm | 10.9.3 |
| Git | 2.51.0.windows.2 |
| MySQL client | 9.6.0 |
| VS Code | 1.149.0 |
| GitHub CLI | 2.106.1 |
| MySQL96 service | Running |
| Local database port 3306 | TCP connection successful |
| Git working tree | Clean |

These versions represent the observed local environment rather than final production runtime requirements.

Exact application dependency versions will be selected during environment initialization and recorded in package manifests and lockfiles.

Supported runtime versions and database compatibility must be verified before production deployment.

## 7. Positive Consequences

- Consistent TypeScript usage across frontend and backend.
- Reusable frontend components.
- Clear separation of application responsibilities.
- Relational data integrity and transaction support.
- Established testing and development ecosystems.
- Reduced deployment complexity compared with microservices.
- Independent frontend and backend deployment.
- Improved maintainability through modular organization.

## 8. Trade-offs and Risks

- TypeScript introduces additional configuration and compilation requirements.
- Express requires explicit architectural conventions and middleware configuration.
- ORM abstraction may require specialized database queries for complex concurrency requirements.
- A modular monolith provides less independent module scaling than microservices.
- Third-party dependencies require ongoing security and compatibility maintenance.
- Client-side rendering may require additional optimization for initial loading performance and search engine visibility.
- The locally installed MySQL innovation release may differ from supported production database versions.

## 9. Engineering Guidelines

- Enable strict TypeScript configuration.
- Validate external input at runtime.
- Keep business logic separate from HTTP controllers.
- Enforce authorization and ownership on the server.
- Use database transactions for inventory-sensitive operations.
- Maintain version-controlled database migrations.
- Store secrets outside source control.
- Commit dependency lockfiles.
- Introduce dependencies only when justified.
- Implement automated tests for critical business workflows.
- Review and validate AI-generated code before merging.

## 10. Deferred Decisions

The following decisions will be documented separately during system design or implementation:

- Authentication and session management strategy.
- Database schema and indexing strategy.
- Transaction isolation and concurrency control.
- Pickup verification code lifecycle.
- Image storage provider.
- Location and mapping provider.
- Notification delivery architecture.
- Production hosting and database provider.
- Continuous integration and deployment configuration.
- Exact application dependency versions.

## 11. Decision Review Conditions

This decision should be reconsidered if:

- Selected dependencies are incompatible with supported runtime versions.
- Critical security vulnerabilities cannot be mitigated.
- Performance targets cannot be achieved.
- Deployment requirements introduce unacceptable limitations.
- Application requirements significantly exceed the selected architecture.
- Database compatibility or transactional requirements cannot be satisfied.

## 12. Conclusion

The selected technology stack provides a practical foundation for developing FoodLoop as a secure, maintainable and responsive full-stack web application.

The combination of React, TypeScript, Express, MySQL and Prisma supports the project's functional requirements while maintaining manageable development and operational complexity.

The decision remains subject to implementation validation, dependency compatibility testing and production environment verification.