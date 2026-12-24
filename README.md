# FoodLoop

### Surplus Food Redistribution Platform

FoodLoop is a responsive full-stack web application that
connects surplus food donors with individuals and
organizations seeking food resources.

The application combines thoughtful product design with
transactional inventory management, secure reservations
and verified food collection.

![FoodLoop landing page](docs/case-study/screenshots/01-public-home-1440.png)

## Project Status

- Application implementation completed.
- Premium responsive interface implemented.
- Automated regression testing completed.
- MySQL and MariaDB CI workflows passing.
- Production release package prepared.
- Public deployment and hosted acceptance testing pending.

FoodLoop is a personal portfolio project developed through
an iterative, AI-assisted software engineering workflow.

## Core Features

### Donor

- Secure registration and authentication.
- Personalized donor dashboard.
- Food publication and image uploads.
- Listing and inventory management.
- Reservation tracking.
- Secure pickup verification.
- Collection confirmation.
- Personal impact reporting.

### Receiver

- Food discovery with search and filtering.
- Detailed food information.
- Partial quantity reservations.
- Reservation history and cancellation.
- Protected pickup information.
- Verified collection receipts.
- Personal impact reporting.

### Shared Capabilities

- Role-based access control.
- Profile management.
- Email verification and password recovery.
- Secure password changes.
- In-app notifications.
- Responsive navigation.
- Accessible forms and feedback.

## Application Preview

### Donor Dashboard

![Donor dashboard](docs/case-study/screenshots/04-donor-dashboard-1440.png)

### Receiver Food Discovery

![Receiver discovery](docs/case-study/screenshots/12-receiver-browse-1440.png)

Additional previews:

- [Mobile food discovery](docs/case-study/screenshots/12-receiver-browse-390.png)
- [Verified collection receipt](docs/case-study/screenshots/16-receiver-collection-receipt-1440.png)

Screenshots were captured using an isolated local
demonstration environment with fictional accounts
and illustrative food photography.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| Server State | TanStack Query |
| Routing | React Router |
| Forms | React Hook Form, Zod |
| Build Tool | Vite |
| Backend | Node.js 22, Express, TypeScript |
| Database | MySQL / MariaDB |
| ORM | Prisma |
| Security | Argon2id, opaque sessions, CSRF |
| Image Processing | Sharp |
| Email | Nodemailer |
| Logging | Pino |
| Testing | Vitest, Supertest, Node.js Test Runner |
| Browser Testing | Playwright |
| Continuous Integration | GitHub Actions |
| UI/UX Design | Figma |

Exact dependency versions are maintained in
the application package-lock files.

## System Architecture

    React and TypeScript Frontend
                |
                v
          Express REST API
                |
                v
      Authentication and Validation
                |
                v
          Business Services
                |
                v
             Prisma ORM
                |
                v
          MySQL / MariaDB

Background workers handle expiry processing,
notifications and durable email delivery.

## Engineering Highlights

### Transactional Inventory

Database transactions and integrity constraints
prevent overbooking and inconsistent inventory.

### Idempotent Mutations

Idempotency keys prevent duplicate business operations
when supported requests are retried.

### Secure Authentication

Argon2id password hashing, opaque sessions, CSRF
protection, rate limiting and role-based authorization
protect account workflows.

### Pickup Verification

Reservation-scoped credentials, encryption and
cryptographic digests protect pickup verification.
Completed collections are recorded permanently.

### Background Processing

Expiry scheduling, notification projection, durable
email jobs and retry handling support reliable workflows.

### Responsive Interface

Responsive layouts, keyboard navigation, accessible
dialogs, loading states, validation and recovery actions
support desktop and mobile usage.

## Automated Verification

| Test Suite | Passed |
|---|---:|
| Backend unit tests | 262 |
| Backend integration tests | 407 |
| Frontend automated tests | 382 |
| Chromium browser E2E tests | 14 |
| Demo isolation tests | 4 |
| **Total across verified suites** | **1,069** |

Database integrity tests are included within the backend
integration suite and are not counted twice.

Additional verification:

- MySQL and MariaDB CI workflows passed.
- Backend and frontend production builds passed.
- Application and test typechecks passed.
- 36 populated desktop and mobile screenshots captured.
- Zero horizontal overflow findings at the reviewed
  1440px and 390px viewport widths.

Hosted acceptance testing remains pending.

## Repository Structure

    foodloop/
        backend/
            prisma/
            src/
            tests/
        frontend/
            src/
            tests/
        docs/
        .github/
            workflows/

## Getting Started

The application requires Node.js 22, npm and a compatible
MySQL or MariaDB database.

Follow the documented setup instructions:

- [Local development](docs/development/01-local-development-setup.md)
- [Demonstration environment](docs/development/foodloop-local-demo.md)
- [Production infrastructure](docs/development/production-infrastructure.md)
- [Deployment release plan](docs/development/deployment-release-plan.md)

Never commit real environment credentials or use
production databases for automated tests.

## Documentation

### Requirements

- [Project overview](docs/01-project-overview.md)
- [Functional requirements](docs/02-functional-requirements.md)
- [Non-functional requirements](docs/03-non-functional-requirements.md)
- [Roles and permissions](docs/04-roles-and-permissions.md)
- [Business rules](docs/05-business-rules.md)
- [MVP scope](docs/06-mvp-scope.md)
- [User stories](docs/07-user-stories.md)

### Architecture

- [High-level design](docs/architecture/01-high-level-design.md)
- [Low-level design](docs/architecture/02-low-level-design.md)
- [Database ERD](docs/architecture/03-database-erd.md)
- [Database schema](docs/architecture/04-database-schema.md)
- [Authentication architecture](docs/architecture/05-authentication-authorization.md)
- [Transactional architecture](docs/architecture/06-transactions-concurrency.md)
- [REST API specification](docs/api/01-rest-api-specification.md)

### Quality Assurance

- [Automated testing](docs/testing/13-m6-automated-testing-verification.md)
- [Premium UI verification](docs/testing/15-premium-ui-final-verification.md)
- [Demo visual review](docs/development/foodloop-demo-visual-review.md)
- [Engineering case study](docs/case-study/README.md)

## Developer

**Fathima Shafeeka**

Product design, full-stack implementation, software
architecture and quality verification.

Created as a personal software engineering
portfolio project.
