# FoodLoop — Non-Functional Requirements Specification

## Document Information

| Property | Details |
|---|---|
| Project Name | FoodLoop |
| Document Type | Non-Functional Requirements Specification (NFRS) |
| Version | 0.1 |
| Status | Reviewed Draft |
| Application Type | Mobile-first responsive full-stack web application |
| Development Methodology | Agile-inspired development |
| Development Approach | AI-assisted software engineering |
| Target Platform | Desktop, tablet and mobile browsers |
| Related Document | 02-functional-requirements.md, Version 0.2 |

## 1. Purpose

This document defines the non-functional requirements and quality attributes of FoodLoop.

The requirements establish measurable standards for security, performance, scalability, reliability, usability, accessibility, maintainability, privacy, compatibility, testability, observability and deployment.

These requirements shall guide system architecture, implementation decisions, testing activities and release readiness assessments.

## 2. Quality Objectives

FoodLoop aims to provide:

- Secure authentication and authorized access to application resources.
- Consistent inventory and collection records.
- Responsive and accessible user interfaces.
- Efficient application and API performance.
- Modular and maintainable source code.
- Reliable handling of application failures.
- Repeatable development, testing and deployment processes.
- Responsible AI-assisted software development.

## 3. Requirement Identification and Prioritization

Each non-functional requirement is assigned a unique identifier using the NFR-XXX format.

Requirements are provisionally prioritized using the MoSCoW method.

| Priority | Description |
|---|---|
| Must | Essential quality or operational requirement. |
| Should | Important quality improvement that may be introduced incrementally. |
| Could | Optional improvement subject to available resources. |
| Won't | Requirement excluded from the current release. |

Performance and operational targets in this document are proposed targets and shall not be represented as achieved until verified through testing.

## 4. Non-Functional Requirements

### 4.1 Security

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-001 | User passwords shall be stored using a secure password-hashing algorithm such as Argon2id or appropriately configured bcrypt. | Must |
| NFR-002 | Production communication between clients and servers shall be encrypted using HTTPS. | Must |
| NFR-003 | Authentication credentials and sessions shall be managed securely, with appropriate expiration and invalidation mechanisms. | Must |
| NFR-004 | Role-based authorization shall be enforced on all protected backend endpoints. | Must |
| NFR-005 | Resource ownership shall be validated before allowing access to or modification of private user records. | Must |
| NFR-006 | Incoming requests shall undergo server-side validation before processing. | Must |
| NFR-007 | Database operations shall use parameterized queries or secure ORM mechanisms to reduce SQL injection risks. | Must |
| NFR-008 | User-provided content shall be rendered safely to reduce cross-site scripting risks. | Must |
| NFR-009 | Authentication, pickup verification and other sensitive endpoints shall implement appropriate request rate limiting. | Must |
| NFR-010 | Database credentials, authentication secrets and API keys shall be managed through secure configuration and shall not be committed to source control. | Must |
| NFR-011 | Error responses shall not expose passwords, authentication credentials, database details or internal stack traces. | Must |
| NFR-012 | Uploaded files shall be validated against permitted file types, content and size restrictions when upload functionality is implemented. | Must |
| NFR-013 | Cross-origin access shall be restricted to authorized application origins where applicable. | Must |
| NFR-014 | Dependencies shall be reviewed for known security vulnerabilities before production deployment. | Must |
| NFR-015 | Authentication mechanisms shall include appropriate protection against cross-site request forgery when cookie-based authentication is used. | Must |
| NFR-016 | Pickup codes shall be generated using a cryptographically secure mechanism and protected against unauthorized disclosure, guessing and reuse. | Must |

### 4.2 Performance

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-017 | Core read API endpoints should achieve a p95 response time of 500 milliseconds or less under the defined baseline load-testing conditions. | Should |
| NFR-018 | Core write operations, including food claiming, should achieve a p95 response time of 1 second or less under baseline testing conditions. | Should |
| NFR-019 | Frequently queried database fields shall use appropriate indexing based on actual query patterns. | Should |
| NFR-020 | Food listings, claim history and notification records shall support bounded result sets or pagination. | Must |
| NFR-021 | Frontend assets and images should be optimized to reduce unnecessary network transfer and loading delays. | Should |
| NFR-022 | The frontend should avoid unnecessary API requests, repeated data fetching and avoidable rendering operations. | Should |
| NFR-023 | Key application pages should target a Largest Contentful Paint of 2.5 seconds or less under documented browser testing conditions. | Should |
| NFR-024 | The application shall provide visible loading feedback during operations that do not complete immediately. | Must |

### 4.3 Scalability

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-025 | The application architecture shall support incremental feature development without requiring a complete architectural redesign. | Must |
| NFR-026 | The application should support at least 50 concurrent simulated users under the defined baseline load-testing conditions. | Should |
| NFR-027 | Database queries shall avoid unnecessary retrieval of large datasets. | Must |
| NFR-028 | Application configuration shall support deployment across development and production environments. | Must |
| NFR-029 | Backend services should minimize unnecessary dependence on process-local state to support future deployment expansion. | Should |

The initial application shall use a modular monolithic architecture. Distributed services and advanced horizontal scaling are outside the initial project scope.

### 4.4 Reliability and Data Integrity

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-030 | Inventory quantities shall remain consistent with the total published portion quantity throughout all listing and claim operations. | Must |
| NFR-031 | Concurrent food claim requests shall not result in negative inventory or reservations exceeding the available quantity. | Must |
| NFR-032 | Inventory reservation, cancellation and collection operations shall preserve atomicity and consistency through appropriate database transaction mechanisms. | Must |
| NFR-033 | Repeated submission of the same claim request shall not create duplicate reservations or unintended inventory changes. | Must |
| NFR-034 | Repeated collection confirmation shall not generate duplicate collection records or inventory updates. | Must |
| NFR-035 | Failed database operations shall preserve existing valid records and prevent partially completed business transactions. | Must |
| NFR-036 | Listing and claim expiry validation shall use authoritative server-side time rather than relying on the client device clock. | Must |
| NFR-037 | The application shall handle network failures and unavailable backend services without presenting incorrect success confirmations. | Must |
| NFR-038 | Unexpected backend errors shall be handled consistently through centralized error-handling mechanisms. | Must |
| NFR-039 | Database relationships, uniqueness constraints and appropriate validation shall protect against invalid or orphaned records. | Must |

### 4.5 Usability and Responsiveness

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-040 | The application shall support responsive layouts across viewport widths from 320 pixels to 1920 pixels. | Must |
| NFR-041 | The application shall adopt a mobile-first interface development approach. | Must |
| NFR-042 | Core application workflows shall remain usable across supported mobile, tablet and desktop layouts. | Must |
| NFR-043 | Navigation, buttons, forms and status indicators shall maintain consistent behaviour and visual presentation. | Must |
| NFR-044 | Forms shall provide understandable validation messages associated with the relevant input fields. | Must |
| NFR-045 | Destructive operations shall provide appropriate confirmation or safeguards against accidental execution. | Must |
| NFR-046 | The application shall provide appropriate loading, empty, success and error states. | Must |
| NFR-047 | Primary interactive controls should provide touch target dimensions of at least 44 by 44 CSS pixels where practical. | Should |

### 4.6 Accessibility

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-048 | The application shall target WCAG 2.2 Level AA accessibility requirements for its supported functionality. | Must |
| NFR-049 | Normal-sized text shall maintain a minimum contrast ratio of 4.5:1, subject to applicable WCAG exceptions. | Must |
| NFR-050 | Large text shall maintain a minimum contrast ratio of 3:1, subject to applicable WCAG exceptions. | Must |
| NFR-051 | Core application functionality shall be operable using keyboard navigation. | Must |
| NFR-052 | Interactive elements shall provide visible keyboard focus indicators. | Must |
| NFR-053 | Form controls shall have meaningful and programmatically associated labels. | Must |
| NFR-054 | Meaningful images and icon-only controls shall provide appropriate accessible names or text alternatives. | Must |
| NFR-055 | Status information, validation errors and important notifications shall not rely solely on colour to communicate meaning. | Must |
| NFR-056 | Core functionality shall remain accessible when text is resized and content is reflowed according to applicable WCAG requirements. | Must |

Accessibility compliance shall be evaluated using automated tools and manual testing. Automated checks alone shall not be considered sufficient evidence of full WCAG compliance.

### 4.7 Maintainability and Code Quality

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-057 | The application shall maintain a modular separation between frontend, backend and database responsibilities. | Must |
| NFR-058 | Backend implementation shall separate request handling, business logic and database access where appropriate. | Must |
| NFR-059 | Frontend implementation shall use reusable components and consistent styling conventions. | Must |
| NFR-060 | TypeScript shall be used with appropriate type-checking configuration to improve code reliability. | Must |
| NFR-061 | Source code shall follow consistent formatting, naming and linting conventions. | Must |
| NFR-062 | Application configuration shall be separated from business logic and source code where appropriate. | Must |
| NFR-063 | Database schema changes shall be managed through version-controlled migrations. | Must |
| NFR-064 | Source code changes shall be tracked using Git version control. | Must |
| NFR-065 | Public API behaviour and important technical decisions shall be documented and maintained alongside implementation changes. | Must |
| NFR-066 | AI-generated code shall be reviewed, understood and tested before integration into the main application branch. | Must |

### 4.8 Privacy and Data Protection

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-067 | The application shall collect only personal information necessary for its defined functionality. | Must |
| NFR-068 | Private user information shall not be exposed through unauthorized API responses or public application pages. | Must |
| NFR-069 | Sensitive pickup addresses and contact details shall be accessible only to appropriately authorized users. | Must |
| NFR-070 | Public impact reports shall use aggregated information without exposing private user records. | Must |
| NFR-071 | Application logs shall exclude passwords, authentication secrets, pickup codes and unnecessary personal information. | Must |
| NFR-072 | Public demonstration environments shall use simulated accounts, food listings, contact details and collection information. | Must |
| NFR-073 | Sensitive credentials and personal information shall not be submitted to external AI development tools without appropriate authorization and safeguards. | Must |

### 4.9 Compatibility

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-074 | The application shall support current stable versions of Google Chrome, Microsoft Edge and Mozilla Firefox at the time of release testing. | Must |
| NFR-075 | The application should support current stable versions of Safari, including mobile Safari. | Should |
| NFR-076 | Core workflows shall be tested across representative mobile and desktop viewport sizes. | Must |
| NFR-077 | The application shall provide meaningful feedback when optional browser features or permissions are unavailable. | Must |

### 4.10 Testability and Quality Assurance

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-078 | Core business logic shall be structured to support automated unit testing. | Must |
| NFR-079 | Authentication, authorization, food listing management and claim management shall be verified through integration tests. | Must |
| NFR-080 | Concurrent food claiming shall be verified through database-backed concurrency tests. | Must |
| NFR-081 | The donor-to-receiver food redistribution workflow shall be verified through end-to-end testing. | Must |
| NFR-082 | Automated tests shall cover successful operations, invalid input, unauthorized access and relevant failure scenarios. | Must |
| NFR-083 | Critical business logic should target at least 80 percent line coverage, supported by meaningful behavioural assertions. | Should |
| NFR-084 | Required build, lint, type-check and automated test checks shall pass before a release is approved. | Must |
| NFR-085 | Known critical security vulnerabilities and release-blocking defects shall be resolved before public deployment. | Must |

Code coverage shall be treated as a supporting quality metric rather than proof that the application is defect-free.

### 4.11 Observability and Logging

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-086 | The backend shall record relevant application errors using structured logging. | Must |
| NFR-087 | Application logs should include timestamps, severity levels and request correlation identifiers where appropriate. | Should |
| NFR-088 | Critical listing, claim and inventory transitions shall be recorded for operational traceability. | Must |
| NFR-089 | The backend shall expose a health-check mechanism suitable for deployment verification. | Must |
| NFR-090 | Production monitoring should provide basic visibility into application availability and server errors. | Should |

### 4.12 Deployability and Recovery

| ID | Non-Functional Requirement | Priority |
|---|---|---|
| NFR-091 | Development, testing and production configurations shall be appropriately separated. | Must |
| NFR-092 | Application dependencies shall be version-controlled through package manifests and lockfiles. | Must |
| NFR-093 | The repository shall provide documented instructions for local installation and execution. | Must |
| NFR-094 | The project shall provide a sample environment configuration file without real credentials. | Must |
| NFR-095 | The project should implement automated continuous integration checks using GitHub Actions or an equivalent service. | Should |
| NFR-096 | Production deployment shall use validated configuration and secure communication. | Must |
| NFR-097 | Database backup and restoration procedures should be documented according to the selected hosting environment. | Should |
| NFR-098 | A recovery or rollback procedure should be documented for failed application releases. | Should |
| NFR-099 | Production deployments shall undergo smoke testing to verify essential application functionality. | Must |

## 5. Proposed Performance Testing Baseline

The following baseline provides an initial measurable target for evaluating application performance.

| Metric | Proposed Target |
|---|---|
| Concurrent simulated users | 50 |
| Seeded food listings | 1,000 |
| Seeded user accounts | 200 |
| Seeded claim records | 2,000 |
| Steady-state load-test duration | 5 minutes |
| Core read API p95 response time | 500 milliseconds or less |
| Core write API p95 response time | 1 second or less |
| Unexpected server error rate | Less than 1 percent |
| Inventory consistency violations | Zero |
| Duplicate reservations from repeated identical requests | Zero |
| Key-page Largest Contentful Paint | 2.5 seconds or less under documented browser conditions |

The final test environment shall document hardware or hosting specifications, database configuration, dataset size, request distribution, concurrency, network conditions and test duration.

Expected business-rule rejections and intentionally invalid requests shall be reported separately from unexpected server failures.

These targets are proposed for the portfolio application and may be revised based on the selected hosting infrastructure and measured results.

## 6. Security Verification Strategy

Security requirements shall be evaluated through appropriate automated and manual testing.

| Security Area | Verification Method |
|---|---|
| Authentication | Valid and invalid credential tests |
| Password storage | Database and implementation inspection |
| Role-based authorization | Protected endpoint integration tests |
| Resource ownership | Cross-account access rejection tests |
| Input validation | Invalid and malformed request tests |
| SQL injection protection | Query review and controlled security testing |
| Session management | Expiry and logout tests |
| Pickup code protection | Invalid, expired, repeated and unauthorized verification tests |
| Rate limiting | Controlled repeated-request tests |
| Secret management | Repository and configuration review |
| Dependency security | Dependency vulnerability scanning |
| Data privacy | API response and logging inspection |

All security testing shall be performed against authorized FoodLoop development or test environments.

## 7. Reliability Verification Strategy

| Scenario | Expected Result |
|---|---|
| Two receivers claim the final available portions concurrently | Total successful reservations do not exceed available inventory. |
| A claim request is submitted repeatedly | The same logical request does not create duplicate reservations. |
| A database operation fails during claim creation | Related inventory changes are rolled back. |
| A valid claim is cancelled | Reserved portions are released according to listing eligibility. |
| An expired listing receives a claim request | The request is rejected without inventory changes. |
| A completed pickup code is submitted again | No additional collection or inventory update occurs. |
| A donor cancels a listing with active claims | Affected reservations are transitioned consistently while completed collections remain unchanged. |
| The backend becomes unavailable | The frontend displays an appropriate failure state without reporting false success. |

## 8. Supported Device and Browser Testing

The following viewport widths are proposed as representative test sizes.

| Device Category | Viewport Width |
|---|---:|
| Small mobile | 320px |
| Standard mobile | 390px |
| Large mobile | 430px |
| Tablet | 768px |
| Small desktop | 1024px |
| Standard desktop | 1440px |
| Large desktop | 1920px |

Testing shall include navigation, form interaction, responsive layout behaviour, content overflow, accessibility and core business workflows.

## 9. Proposed Quality Assurance Tools

| Quality Area | Proposed Tool or Approach |
|---|---|
| Code formatting | Prettier |
| Static code analysis | ESLint |
| Type checking | TypeScript compiler |
| API testing | Postman |
| Unit testing | Vitest |
| Backend integration testing | Vitest and Supertest |
| End-to-end testing | Playwright |
| Load testing | k6 |
| Accessibility testing | axe-core and manual testing |
| Frontend performance | Lighthouse and browser developer tools |
| Dependency security | npm audit and GitHub dependency scanning |
| Continuous integration | GitHub Actions |
| Database verification | MySQL and Prisma tooling |

The final tool selection shall be confirmed during system design and development environment setup.

## 10. Release Quality Criteria

Before the initial public demonstration release, the following conditions shall be satisfied:

- Core donor and receiver workflows operate successfully.
- Mandatory authentication and authorization requirements are verified.
- Concurrent claims do not cause inventory inconsistencies.
- Duplicate claim and collection operations are prevented.
- Required automated tests pass.
- Production builds complete successfully.
- Required linting and type-checking checks pass.
- Critical security vulnerabilities and release-blocking defects are resolved.
- Core application workflows are verified across supported device sizes.
- Known limitations are documented.
- Installation and deployment instructions are available.
- Public demonstration data contains no real private information.

Any unmet optional performance or quality target shall be documented transparently with its associated limitation.

## 11. AI-Assisted Quality Assurance

AI-assisted tools may be used to support:

- Requirement analysis and quality attribute identification.
- Architecture and security review.
- Code review and refactoring suggestions.
- Automated test case generation.
- Performance optimization recommendations.
- Debugging and root-cause analysis.
- Documentation maintenance.

AI-generated recommendations shall not be accepted as evidence of successful implementation or testing.

The developer shall remain responsible for reviewing generated code, verifying application behaviour, executing tests and documenting actual results.

## 12. Operational Limitations

FoodLoop is developed as an independent software engineering portfolio project using simulated data.

The initial release does not claim:

- Commercial production readiness.
- Enterprise-scale infrastructure capacity.
- Guaranteed service-level agreements.
- Independently certified security compliance.
- Full accessibility certification.
- Commercial food-safety certification.
- Compliance with every regulatory requirement applicable to a live food redistribution service.

A real-world deployment would require additional operational, legal, privacy, food-safety and security assessments.

## 13. Pending Decisions

The following details shall be finalized during system design and implementation:

- Authentication and session management mechanism.
- Password hashing algorithm and configuration.
- Rate-limiting thresholds.
- Pickup code format, expiry and verification limits.
- Hosting infrastructure and deployment configuration.
- Database backup frequency and recovery objectives.
- Application logging and monitoring tools.
- Image upload restrictions and storage mechanism.
- Final load-testing environment.
- Final performance acceptance thresholds.
- Data retention and account management policies.

## 14. Document Revision History

| Version | Description |
|---|---|
| 0.1 | Initial non-functional requirements specification covering security, performance, scalability, reliability, usability, accessibility, maintainability, privacy, compatibility, testing, observability and deployment. |
