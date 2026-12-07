# FoodLoop — Application Structure and Code Organization

## Document Information

| Attribute | Value |
|---|---|
| Document | Application Structure and Code Organization |
| Version | 1.0 |
| Status | Proposed Design |
| Date | 2026-12-06 |
| Related Issue | TECH-002 (#36) |
| Repository Strategy | Monorepo |
| Architecture | Feature-based modular monolith |
| Frontend | React and TypeScript |
| Backend | Express and TypeScript |
| Database | MySQL and Prisma |

## 1. Introduction

This document defines the proposed repository structure, application organization, module responsibilities and coding conventions for FoodLoop.

The structure supports independent frontend and backend development while maintaining a shared repository, consistent engineering practices and clearly defined business boundaries.

## 2. Design Objectives

- Maintain separation of concerns.
- Organize related business functionality together.
- Support reusable frontend components.
- Establish clear backend module boundaries.
- Simplify feature development and testing.
- Reduce unnecessary coupling.
- Support independent frontend and backend builds.
- Enable maintainable AI-assisted development.
- Avoid premature architectural complexity.

## 3. Repository Strategy

FoodLoop uses a monorepo containing independently configured frontend and backend applications.

The repository also contains engineering documentation, project automation, cross-application tests and continuous integration configuration.

The monorepo does not initially require a dedicated workspace orchestration framework.

Additional monorepo tooling may be evaluated if dependency management or build coordination becomes sufficiently complex.

## 4. Root Repository Structure

```text
FoodLoop/
├── .github/
│   ├── workflows/
│   └── pull_request_template.md
├── docs/
│   ├── architecture/
│   ├── api/
│   ├── decisions/
│   ├── testing/
│   └── requirements documentation
├── frontend/
├── backend/
├── tests/
│   └── e2e/
├── scripts/
├── .gitignore
└── README.md
```

This tree represents the intended structure rather than the current repository contents.

Directories will be introduced when corresponding implementation work begins.

## 5. Frontend Structure

```text
frontend/
├── public/
├── src/
│   ├── app/
│   ├── assets/
│   ├── components/
│   │   ├── ui/
│   │   ├── forms/
│   │   └── feedback/
│   ├── features/
│   │   ├── auth/
│   │   ├── profile/
│   │   ├── listings/
│   │   ├── claims/
│   │   ├── pickup/
│   │   ├── dashboard/
│   │   ├── notifications/
│   │   └── impact/
│   ├── layouts/
│   ├── pages/
│   │   ├── public/
│   │   ├── donor/
│   │   └── receiver/
│   ├── hooks/
│   ├── lib/
│   ├── services/
│   ├── styles/
│   ├── types/
│   ├── utils/
│   └── main.tsx
├── tests/
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

Framework-generated configuration files may vary according to the selected package versions.

## 6. Frontend Responsibilities

| Directory | Responsibility |
|---|---|
| app | Application providers, routing and initialization |
| assets | Application images, icons and static resources |
| components/ui | Shared presentation components |
| components/forms | Reusable form controls |
| components/feedback | Loading, error and empty-state components |
| features | Business-specific functionality |
| layouts | Shared page layouts and navigation |
| pages | Route-level page composition |
| hooks | Shared React hooks |
| lib | Third-party library configuration |
| services | Shared HTTP client and API infrastructure |
| styles | Global styles and design tokens |
| types | Shared TypeScript definitions |
| utils | General-purpose utility functions |

## 7. Frontend Feature Organization

Individual features may contain:

```text
features/listings/
├── api/
│   └── listings.api.ts
├── components/
│   ├── FoodCard.tsx
│   ├── FoodListingForm.tsx
│   └── ListingFilters.tsx
├── hooks/
│   ├── useListings.ts
│   └── useCreateListing.ts
├── schemas/
│   └── listing.schema.ts
└── types/
    └── listing.types.ts
```

Feature-specific functionality should remain within the corresponding feature.

Shared abstractions should be extracted when multiple features genuinely require them.

Directories that contain no meaningful implementation are not required.

## 8. Frontend State Management

FoodLoop will distinguish between:

- Local component state.
- Shared application state.
- Server-managed data.
- Form state.
- URL-based navigation and filter state.

React state will manage local interactions.

React Context may provide authenticated application context.

TanStack Query is proposed for server data fetching, caching and mutation management.

React Hook Form and Zod are proposed for form handling and validation.

URL query parameters should represent appropriate discovery filters.

A separate global state management framework is not required unless justified by application complexity.

## 9. Frontend API Organization

Feature API functions will use a centralized HTTP client.

The shared HTTP client will manage:

- API base URL.
- Credentialed requests.
- CSRF header submission.
- Common HTTP configuration.
- Consistent error interpretation.

Feature-specific API functions will define individual endpoint requests.

React components should not duplicate HTTP configuration or embed unrelated network logic.

Frontend validation improves usability but does not replace backend validation.

## 10. Frontend Routing

Public, donor and receiver routes will use appropriate layouts and route guards.

Proposed route groups include:

- Public landing and authentication pages.
- Donor dashboard and listing management.
- Receiver discovery and claim management.
- Shared profile and notification functionality.

Protected frontend routes must verify authenticated application state.

Backend authorization remains authoritative for protected resources.

## 11. Backend Structure

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/
│   ├── database/
│   ├── middleware/
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── categories/
│   │   ├── listings/
│   │   ├── claims/
│   │   ├── inventory/
│   │   ├── pickup/
│   │   ├── dashboard/
│   │   ├── notifications/
│   │   ├── impact/
│   │   └── expiry/
│   ├── routes/
│   ├── errors/
│   ├── types/
│   ├── utils/
│   ├── app.ts
│   └── server.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── .env.example
├── package.json
└── tsconfig.json
```

Optional modules will be introduced according to the approved MVP and enhancement priorities.

## 12. Backend Module Organization

A typical business module may contain:

```text
modules/claims/
├── claims.routes.ts
├── claims.controller.ts
├── claims.service.ts
├── claims.repository.ts
├── claims.schema.ts
└── claims.types.ts
```

Not every module requires every file type.

Repository abstractions should be introduced when they improve data access organization, transaction handling or testability.

Unnecessary abstraction layers should be avoided.

## 13. Backend Layer Responsibilities

### Routes

- Define HTTP methods and endpoint paths.
- Attach authentication and authorization middleware.
- Attach request validation.
- Delegate requests to controllers.

### Controllers

- Extract validated request information.
- Invoke business services.
- Return appropriate HTTP responses.
- Delegate errors to centralized error handling.

Controllers must not contain complex business rules or direct inventory transaction logic.

### Services

- Implement business rules.
- Enforce resource-level authorization.
- Coordinate business operations.
- Manage appropriate transaction boundaries.
- Validate lifecycle transitions.
- Coordinate related modules.

### Repositories and Data Access

- Execute appropriately scoped database operations.
- Encapsulate reusable or complex queries where beneficial.
- Accept the active transaction context when required.
- Avoid unnecessary exposure of database records.

### Validation Schemas

- Define runtime request validation.
- Validate identifiers, types, lengths and allowed values.
- Reject unsupported request properties where appropriate.

### Types

- Define module-specific TypeScript interfaces and types.
- Represent service inputs and outputs.
- Support explicit API response contracts.

## 14. Backend Business Modules

| Module | Responsibility |
|---|---|
| auth | Registration, login, sessions and account authentication |
| users | User profile management |
| categories | Food category retrieval |
| listings | Food listing publication and management |
| claims | Partial reservation creation and cancellation |
| inventory | Shared inventory rules and consistency operations |
| pickup | Pickup verification and collection confirmation |
| dashboard | Role-specific dashboard summaries |
| notifications | User-specific notification functionality |
| impact | Completed redistribution reporting |
| expiry | Deadline enforcement and lifecycle reconciliation |

Inventory logic must have a consistent implementation rather than being independently duplicated across modules.

## 15. Shared Backend Infrastructure

### Configuration

The config directory will manage validated environment configuration and application settings.

### Database

The database directory will manage Prisma client initialization and shared database infrastructure.

### Middleware

Shared middleware may include:

- Authentication.
- Role authorization.
- CSRF protection.
- Request validation.
- Rate limiting.
- Request correlation.
- Error handling.

### Errors

The errors directory will define application error types and consistent error mapping.

### Routes

The root routes directory will assemble business module routes under the versioned API prefix.

### Utilities

Utilities will contain general-purpose functions that do not represent independent business modules.

## 16. Application Initialization

The app.ts file will construct and configure the Express application.

Its responsibilities include middleware registration, route registration and centralized error handling.

The server.ts file will manage runtime startup, listening configuration and graceful shutdown.

Separating application construction from server startup supports automated HTTP integration testing without requiring a permanently running development server.

## 17. Module Dependency Rules

Business modules must expose clearly defined interfaces.

The following dependency direction is proposed:

- Authentication depends on appropriate user and session data access.
- Listings depend on category and inventory functionality.
- Claims depend on listing and inventory functionality.
- Pickup depends on claim and inventory functionality.
- Expiry depends on inventory and lifecycle functionality.
- Dashboard and impact depend on authorized business data.
- Notifications consume relevant business events.

Circular dependencies must be avoided.

Shared inventory functions must not depend on HTTP controllers.

Infrastructure components must not depend on route-level presentation logic.

## 18. Database and Transaction Organization

Prisma schema and migration files will remain under the backend database configuration structure.

Transaction boundaries will be coordinated by the responsible business service.

Related data access functions must receive and use the same transaction context.

Critical business operations must not accidentally execute writes through a separate global Prisma client.

Database constraints and migrations must remain version controlled.

Generated Prisma client output will be managed according to the selected Prisma version and generation configuration.

## 19. Naming Conventions

| Item | Convention | Example |
|---|---|---|
| React components | PascalCase | FoodCard.tsx |
| React pages | PascalCase | BrowseFoodPage.tsx |
| React hooks | camelCase with use prefix | useListings.ts |
| Backend module folders | Lowercase | claims |
| Backend files | Feature and responsibility | claims.service.ts |
| Functions | camelCase | createClaim |
| TypeScript types | PascalCase | CreateClaimInput |
| Constants | UPPER_SNAKE_CASE | MAX_PAGE_SIZE |
| Database tables | snake_case | food_listings |
| Prisma models | PascalCase | FoodListing |
| API properties | camelCase | availableQuantity |
| API paths | Lowercase and kebab-case | /pickup-code |
| Environment variables | UPPER_SNAKE_CASE | DATABASE_URL |

## 20. TypeScript Guidelines

Both applications will use TypeScript.

The proposed engineering conventions include:

- Strict type checking.
- Explicit types at important module boundaries.
- Runtime validation for external data.
- Avoidance of unnecessary any types.
- Appropriate handling of nullable values.
- Explicit asynchronous error handling.
- Consistent import conventions.

TypeScript compile-time types must not be treated as runtime input validation.

## 21. Error Handling Organization

Backend errors will be converted into consistent API error responses.

Business services may produce typed application errors.

Controllers and middleware will forward unexpected errors to centralized handling.

Frontend features will distinguish between:

- Validation errors.
- Authentication errors.
- Authorization errors.
- Business conflicts.
- Network failures.
- Unexpected server errors.

User-facing error messages must not expose internal application details.

## 22. Testing Structure

Backend unit tests will focus on isolated business logic.

Backend integration tests will verify API behavior, authentication, database persistence and concurrency.

Frontend tests will verify reusable components and important user interactions.

Cross-application end-to-end tests will remain under the root tests/e2e directory.

Example:

```text
tests/
└── e2e/
    ├── auth.spec.ts
    ├── donor-listings.spec.ts
    ├── receiver-claims.spec.ts
    └── pickup-collection.spec.ts
```

Test fixtures must use simulated data.

Integration tests must use an isolated test database rather than production data.

## 23. Environment Configuration

Frontend and backend applications will maintain separate environment configuration.

Example files may include:

- frontend/.env.example.
- backend/.env.example.

Actual secret-bearing environment files must remain excluded from Git.

Frontend configuration must not contain database credentials, encryption keys or other backend secrets.

Environment variables must be validated during application initialization where appropriate.

## 24. Development Scripts

Each application will maintain relevant package scripts.

Proposed script responsibilities include:

| Script | Purpose |
|---|---|
| dev | Start development application |
| build | Create production build |
| start | Start production backend |
| lint | Run static code analysis |
| typecheck | Verify TypeScript types |
| test | Execute automated tests |
| test:integration | Execute integration tests |
| test:e2e | Execute end-to-end tests |

The exact script names and availability will be established during initialization.

Prisma migration and generation scripts will be configured according to the selected Prisma version.

## 25. Code Quality

FoodLoop will use consistent code formatting and static analysis.

Proposed tools include ESLint, Prettier and the TypeScript compiler.

Quality checks should include:

- Type checking.
- Linting.
- Automated tests.
- Production builds.
- Relevant database migration validation.

Quality checks must not be reported as passing unless they have actually executed successfully.

## 26. Git and Feature Development Workflow

Development will follow the established GitHub Flow strategy.

Each feature should be associated with an appropriate GitHub issue.

The expected workflow is:

1. Review issue requirements and acceptance criteria.
2. Create a focused development branch.
3. Identify affected modules.
4. Implement the required functionality.
5. Add appropriate automated tests.
6. Review the implementation.
7. Commit focused changes.
8. Create a pull request.
9. Verify acceptance criteria and applicable quality checks.
10. Merge completed work.

The project uses a solo development and self-review process.

Independent team approval must not be claimed where it has not occurred.

## 27. AI-Assisted Development

AI tools may support implementation planning, code generation, debugging, testing and documentation.

AI-generated changes must follow the approved architecture and project conventions.

Before requesting implementation, the developer should provide:

- Relevant GitHub issue.
- Acceptance criteria.
- Existing module structure.
- Relevant API contract.
- Applicable business rules.
- Relevant security and transaction requirements.

Generated code must be reviewed for correctness, maintainability and security.

AI tools must not receive production credentials or sensitive personal data.

## 28. Architecture Evolution

The initial repository structure is intentionally lightweight.

Additional abstractions, shared packages or infrastructure may be introduced when supported by actual requirements.

Architecture changes must be documented when they affect important engineering decisions.

The feature-based organization refines the earlier proposed layer-first folder examples in ADR-001 while preserving the accepted monorepo strategy.

Related architecture documentation must be reconciled before final approval.

## 29. Acceptance Criteria

The application structure will be considered established when:

- Frontend and backend applications are independently configured.
- Module responsibilities are documented.
- Application entry points are established.
- Shared infrastructure is appropriately separated.
- Environment configuration is documented.
- Development scripts are available.
- Testing directories support the required testing strategy.
- The project builds successfully.
- Actual implementation follows the agreed organization.

The implementation-related criteria will be verified during subsequent development tasks.

## 30. Conclusion

FoodLoop adopts a feature-based modular monolith within a monorepo.

The structure supports organized business functionality, reusable frontend components, separated backend responsibilities and independent application builds.

The proposed structure will be introduced progressively during implementation rather than through the premature creation of empty directories.