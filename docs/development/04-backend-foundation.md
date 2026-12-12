# FoodLoop — Backend Foundation Implementation

## 1. Document Information

| Attribute | Details |
|---|---|
| Project | FoodLoop |
| Document | Backend Foundation Implementation |
| Version | 1.0 |
| Date | 12 December 2026 |
| Technical Task | TECH-005 |
| GitHub Issue | #39 |
| Milestone | M0 — Engineering Foundation |
| Feature Branch | feat/39-backend-foundation |
| Status | Implemented and Verified — Ready for Final Review |

## 2. Purpose

This document describes the implementation of the FoodLoop backend application foundation.

The backend foundation establishes a reusable, maintainable and testable infrastructure for subsequent business modules, including authentication, food listings, partial quantity reservations, pickup verification and collection management.

The implementation follows the approved system architecture, REST API specification and application structure documentation.

## 3. Implementation Objectives

The backend foundation was implemented to:

- Establish a modular Express application.
- Provide versioned REST API routing.
- Validate application environment configuration.
- Standardize API success and error responses.
- Introduce reusable runtime request validation.
- Implement centralized error handling.
- Establish baseline HTTP security controls.
- Provide structured application and request logging.
- Integrate database connectivity with the server lifecycle.
- Support automated unit and HTTP integration testing.

## 4. Technology Stack

| Technology | Version | Responsibility |
|---|---|---|
| Node.js | 22.20.0 | Backend runtime |
| Express | 5.3.0 | HTTP application framework |
| TypeScript | 6.0.3 | Static type safety |
| Prisma | 7.10.1 | Database access |
| MySQL | 9.6.0 | Relational database |
| Zod | 4.6.7 | Runtime schema validation |
| Helmet | 9.0.0 | HTTP security headers |
| Pino | 10.4.0 | Structured logging |
| Express Rate Limit | 8.7.6 | Baseline API rate limiting |
| dotenv | 18.0.10 | Environment configuration |
| tsx | 4.23.15 | TypeScript execution |
| Supertest | 7.3.2 | HTTP integration testing |
| Node.js Test Runner | Built-in | Automated test execution |

Exact dependency resolutions are maintained in the backend package-lock.json file.

## 5. Backend Application Architecture

FoodLoop uses a modular monolithic backend architecture with separation between HTTP application configuration, server lifecycle management, request processing, business modules and database access.

The intended request processing flow is:

    Client Application
            |
            v
    Express Application
            |
            v
    Shared HTTP Middleware
            |
            v
    Versioned API Router
            |
            v
    Module Routes
            |
            v
    Request Validation
            |
            v
    Controller
            |
            v
    Business Service
            |
            v
    Prisma Database Access
            |
            v
    MySQL Database

The health module is implemented during this foundation stage. Business services and domain-specific database operations will be introduced incrementally during subsequent milestones.

### 5.1 Application and Server Separation

The Express application is defined independently in `backend/src/app.ts`.

Server startup, database connectivity and process signal handling are managed through `backend/src/server.ts` and the reusable server lifecycle module.

This separation enables HTTP integration tests to exercise the Express application without starting the normal application server or requiring a development database connection.

## 6. Implemented Directory Structure

    backend/
    ├── src/
    │   ├── config/
    │   │   ├── database.ts
    │   │   └── env.ts
    │   ├── database/
    │   │   └── prisma.ts
    │   ├── errors/
    │   │   └── app-error.ts
    │   ├── lifecycle/
    │   │   └── server-lifecycle.ts
    │   ├── middleware/
    │   │   ├── content-type.middleware.ts
    │   │   ├── error.middleware.ts
    │   │   ├── rate-limit.middleware.ts
    │   │   ├── request-id.middleware.ts
    │   │   ├── request-logger.middleware.ts
    │   │   └── validate.middleware.ts
    │   ├── modules/
    │   │   └── health/
    │   │       ├── health.controller.ts
    │   │       └── health.routes.ts
    │   ├── routes/
    │   │   └── index.ts
    │   ├── types/
    │   │   └── api.types.ts
    │   ├── utils/
    │   │   ├── api-response.ts
    │   │   ├── logger.ts
    │   │   └── validated-data.ts
    │   ├── app.ts
    │   └── server.ts
    ├── tests/
    │   ├── integration/
    │   │   ├── api-foundation.test.ts
    │   │   ├── middleware.test.ts
    │   │   ├── database-connection.ts
    │   │   └── database-integrity.test.ts
    │   └── unit/
    │       ├── app-error.test.ts
    │       ├── env.test.ts
    │       └── server-lifecycle.test.ts
    ├── prisma/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    └── tsconfig.json

The directory structure above highlights the principal implementation and testing files relevant to the backend foundation.

## 7. Environment Configuration

Application environment variables are validated using Zod before normal server startup.

### 7.1 Application Configuration

| Variable | Default | Validation |
|---|---|---|
| NODE_ENV | development | development, test or production |
| HOST | 127.0.0.1 | Non-empty trimmed string |
| PORT | 5000 | Integer between 1 and 65535 |
| LOG_LEVEL | info | Supported logging level |
| SHUTDOWN_TIMEOUT_MS | 10000 | Integer between 1000 and 60000 |

Supported logging levels include fatal, error, warn, info, debug, trace and silent.

The parsed configuration is immutable and exposes environment-specific flags for production and testing behavior.

Invalid environment configuration errors identify affected configuration fields without exposing submitted values.

### 7.2 Database Configuration

The existing database configuration remains separate from application configuration.

Development, migration, shadow and test database responsibilities are maintained through the previously established database implementation.

Actual database credentials are stored locally and excluded from version control.

The environment example file contains placeholder credentials only.

## 8. REST API Foundation

### 8.1 API Versioning

All implemented API endpoints are registered under:

    /api/v1

Versioned routing provides a consistent namespace for future business modules.

### 8.2 Standard Success Response

Successful API operations use a consistent JSON response structure.

    {
      "success": true,
      "data": {}
    }

### 8.3 Standard Error Response

API errors use the following structure:

    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "The submitted information is invalid."
      }
    }

Validation errors may additionally include field-level details.

### 8.4 Pagination

Reusable pagination response utilities support the following metadata:

- Current page.
- Page size.
- Total number of records.
- Total number of pages.

The response utilities establish the contract for future paginated endpoints. Database-backed listing pagination is not yet implemented.

### 8.5 HTTP Status Handling

The shared response infrastructure supports successful responses, resource creation, empty HTTP 204 responses and standardized error responses.

The application error abstraction supports validation, authentication, authorization, resource-not-found, conflict, payload-size, media-type, rate-limit and server error status categories.

Domain-specific error behavior will be implemented with the corresponding business modules.

## 9. Request Processing Middleware

The Express application registers its shared middleware in the following order:

1. Request identifier generation.
2. Structured request logging.
3. HTTP security headers.
4. API rate limiting.
5. JSON request body parsing.
6. Versioned API routing.
7. Unknown endpoint handling.
8. Centralized error handling.

Middleware ordering ensures that request correlation is available throughout normal request processing and error handling.

## 10. Runtime Request Validation

Reusable validation middleware is implemented using Zod.

The middleware supports validation of:

- Request bodies.
- Route parameters.
- Query parameters.

Successful validation stores parsed and transformed values in `res.locals.validated`.

This approach avoids replacing Express request query properties and allows downstream controllers to consume validated data.

Invalid requests are forwarded to centralized error handling using the application error abstraction.

Validation responses use generic field-level messages rather than reproducing submitted sensitive values.

Strict object validation, pagination defaults and schema transformations have been verified through automated integration tests.

Individual business modules remain responsible for defining appropriate schemas and attaching validation middleware to their routes.

## 11. Centralized Error Handling

The application error abstraction provides a consistent representation of expected application errors.

The centralized error middleware handles:

- Expected application errors.
- Invalid JSON requests.
- Oversized request payloads.
- Unsupported media types and encodings.
- Unexpected application failures.
- Asynchronous route errors.

Unexpected internal failures return safe error responses rather than exposing stack traces or internal exception messages.

Unknown endpoints return HTTP 404 with the RESOURCE_NOT_FOUND error code.

Internal service errors are handled without exposing their internal messages and details.

## 12. Baseline Security Controls

### 12.1 HTTP Security Headers

Helmet is used to apply baseline HTTP security headers.

HTTP Strict Transport Security is enabled in production configuration with a maximum age of 31536000 seconds and subdomain inclusion.

It is disabled for local development configuration.

The Express framework disclosure header is disabled.

### 12.2 Request Payload Limits

JSON request parsing is configured with a maximum payload size of 1 MB and strict parsing enabled.

Malformed JSON and oversized payloads are handled through standardized API errors.

### 12.3 API Rate Limiting

| Configuration | Value |
|---|---|
| Request limit | 300 |
| Time window | 15 minutes |
| Scope | /api/v1 |
| Standard headers | Draft-8 |
| Legacy headers | Disabled |
| Rejection status | HTTP 429 |
| Error code | RATE_LIMIT_EXCEEDED |
| Storage | Default in-memory store |

The rate limiter is reusable and supports configurable limits for isolated testing.

The current implementation provides a baseline single-process protection mechanism.

Distributed rate limiting and authentication-specific throttling remain future implementation requirements.

### 12.4 Proxy and Origin Configuration

Express trust proxy is explicitly disabled.

The development architecture uses the Vite proxy for same-origin frontend-to-backend communication.

Unrestricted cross-origin access is not enabled.

Production proxy configuration, trusted proxy boundaries and deployment-specific origin policies must be reviewed before release.

### 12.5 Security Scope

The implemented controls establish baseline HTTP application protection.

They do not constitute complete application security.

Authentication, session management, CSRF protection, role-based authorization, resource ownership checks and business-specific security controls remain pending.

## 13. Structured Logging and Request Correlation

Pino provides structured application logging.

The application generates a server-controlled request identifier for each HTTP request.

The identifier is returned through the X-Request-ID response header.

Client-supplied request identifiers are not trusted as the application's correlation identifier.

Request logging includes operational metadata such as:

- Request identifier.
- HTTP method.
- Response status code.
- Request duration.
- Aborted-request status.

Structured logging supports troubleshooting and correlation between HTTP responses and application events.

The request logging design avoids recording raw request bodies and credentials.

Sensitive-data protection remains an ongoing requirement for all future business modules.

## 14. Health Module

### 14.1 Endpoint

| Attribute | Value |
|---|---|
| Method | GET |
| Path | /api/v1/health |
| Access | Public |
| Success status | 200 OK |
| Cache policy | no-store |

### 14.2 Response

    {
      "success": true,
      "data": {
        "status": "ok"
      }
    }

The health endpoint provides a minimal application liveness response.

Infrastructure details, credentials and internal application configuration are not included.

The endpoint does not perform a database readiness check.

A separate readiness mechanism may be introduced during deployment preparation.

## 15. Database and Server Lifecycle

The backend integrates the existing Prisma database client with application startup and shutdown.

### 15.1 Startup Sequence

1. Load and validate application configuration.
2. Initialize the application server lifecycle.
3. Establish the database connection.
4. Start listening for HTTP requests.
5. Record successful application startup.

The application does not begin normal HTTP listening until the database connection operation has completed successfully.

Startup failures trigger database cleanup attempts while preserving the original failure.

### 15.2 Shutdown Sequence

1. Receive SIGINT or SIGTERM.
2. Begin controlled shutdown.
3. Stop accepting new HTTP connections.
4. Close idle connections and allow active requests to complete within the configured shutdown deadline.
5. Disconnect database resources.
6. Record shutdown completion.
7. Set the appropriate process exit code.

Repeated lifecycle shutdown calls reuse the existing shutdown promise.

A shutdown deadline prevents indefinite waiting for resource cleanup.

### 15.3 Verified Runtime Behavior

The compiled application successfully connected to the development database, accepted HTTP requests and closed database resources during shutdown.

Direct execution using `node dist/server.js` completed with exit code 0 following SIGINT.

Execution through `npm start` produced exit code 1 despite successful application shutdown logs. Direct Node.js execution completed with exit code 0, suggesting that the discrepancy may be related to the command invocation environment rather than application resource cleanup.

The precise npm/Windows wrapper-level cause has not been established.

## 16. Development and Quality Commands

Commands are executed from the backend directory.

| Command | Purpose |
|---|---|
| npm run dev | Start development server |
| npm run build | Generate Prisma client and compile application |
| npm start | Run compiled application |
| npm run typecheck | Validate application TypeScript |
| npm run typecheck:tests | Validate test TypeScript |
| npm run typecheck:prisma | Validate Prisma-related TypeScript |
| npm run test:unit | Execute backend unit tests |
| npm run test:api | Execute HTTP integration tests |
| npm test | Execute unit and HTTP integration tests |
| npm run test:db:connection | Verify runtime database connection |
| npm run test:db:integrity | Execute isolated database integration tests |
| npm audit | Inspect dependency vulnerabilities |
| npm audit --omit=dev | Inspect production dependency vulnerabilities |

The backend automated test suite is executed with NODE_ENV set to test.

Database integrity tests use the separately configured test database.

## 17. Engineering Decisions

| Decision | Rationale |
|---|---|
| Modular monolithic architecture | Maintain separation of responsibilities without unnecessary distributed-system complexity |
| Separate application and server lifecycle | Improve testability and resource management |
| Zod runtime validation | Validate untrusted runtime data in addition to static TypeScript types |
| Validated data stored in response locals | Preserve Express request behavior and expose parsed values to controllers |
| Centralized application errors | Standardize error responses and reduce duplicated handling |
| Pino structured logging | Provide consistent machine-readable operational logs |
| Server-generated request identifiers | Establish trustworthy application-level request correlation |
| Same-origin development proxy | Avoid unnecessary permissive cross-origin configuration |
| In-memory baseline rate limiting | Provide simple protection for the current single-process architecture |
| Node.js test runner and Supertest | Support lightweight backend testing and HTTP contract verification |
| Database connection before HTTP listening | Prevent normal startup when initial database connectivity fails |

## 18. Implementation Challenges and Resolutions

### 18.1 Strict TypeScript Header Validation

HTTP response header values may be undefined.

The request identifier integration test was corrected to account for the optional header type before performing pattern validation.

Application and test TypeScript compilation subsequently passed.

### 18.2 Shutdown Exit Code Investigation

An unexpected exit code was observed when stopping the compiled application through npm.

Direct Node.js execution was used to distinguish application shutdown behavior from the command invocation environment.

Database disconnection, shutdown completion and a zero exit code were verified during direct execution.

### 18.3 API Contract Consistency

Unknown endpoint handling was aligned with the documented RESOURCE_NOT_FOUND error code.

Reusable response utilities and centralized error handling were introduced to maintain consistent response contracts across future modules.

## 19. Verification Summary

| Verification | Result |
|---|---|
| Backend application typecheck | PASS |
| Backend test typecheck | PASS |
| Prisma TypeScript check | PASS |
| Backend production build | PASS |
| Backend unit tests | 22/22 PASS |
| HTTP integration tests | 40/40 PASS |
| Database regression tests | 22/22 PASS |
| Frontend regression tests | 60/60 PASS |
| Frontend lint and typecheck | PASS |
| Frontend production build | PASS |
| Backend dependency audits | 0 vulnerabilities reported |
| Frontend dependency audits | 0 vulnerabilities reported |
| Development database connectivity | PASS |
| Development migration status | Up to date |
| Test migration status | Up to date |
| Compiled application execution | PASS |
| Direct Node.js graceful shutdown | PASS |
| Application port cleanup | PASS |

A total of 144 distinct automated tests passed across the frontend, backend and database regression suites.

These results represent the executed test cases and do not establish complete code coverage or production security certification.

## 20. Acceptance Criteria Verification

| Acceptance Criterion | Implementation Evidence | Result |
|---|---|---|
| Express application configuration and modular routing established | Independent Express application, versioned router and health module | PASS |
| Request validation and centralized error handling available | Zod validation middleware, application errors and response utilities | PASS |
| Environment configuration validated appropriately | Immutable Zod-validated configuration and environment unit tests | PASS |
| Basic health endpoint available without exposing sensitive information | Minimal health response, no-store cache policy and HTTP integration tests | PASS |

All four TECH-005 functional acceptance criteria have been verified.

Final repository integration and project board completion remain pending.

## 21. Implementation Limitations

The following capabilities remain outside the completed backend foundation scope:

- Account registration and authentication.
- Session management and CSRF protection.
- Role-based and resource-level authorization.
- Food listing business operations.
- Partial reservation and transactional inventory management.
- Pickup verification and collection workflows.
- Database readiness monitoring.
- Distributed rate limiting.
- Production deployment and proxy configuration.
- Formal code coverage measurement.
- Independent security review and penetration testing.
- Full end-to-end business workflow verification.

Server lifecycle failure scenarios have been tested using controlled dependencies. Not every failure scenario has been reproduced against a live MySQL service.

The existing foundation provides infrastructure for these capabilities but does not claim that they are implemented.

## 22. Related Documentation

- [Application Structure](../architecture/07-application-structure.md)
- [High-Level Design](../architecture/01-high-level-design.md)
- [Low-Level Design](../architecture/02-low-level-design.md)
- [REST API Specification](../api/01-rest-api-specification.md)
- [Database Implementation](02-database-implementation.md)
- [Frontend Foundation Implementation](03-frontend-foundation.md)
- [Backend Foundation Testing](../testing/04-backend-foundation-testing.md)

## 23. Conclusion

The FoodLoop backend foundation has been implemented and verified through automated tests, static checks, dependency audits and compiled application runtime verification.

The implementation establishes reusable HTTP infrastructure, runtime validation, standardized API responses, centralized error handling, structured logging, baseline security controls and database lifecycle management.

The backend is prepared for incremental implementation of authentication and subsequent business modules.

Final documentation review, pull request integration and milestone completion are required before formally closing TECH-005.