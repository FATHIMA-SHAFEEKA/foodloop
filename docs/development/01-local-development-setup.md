# FoodLoop — Local Development Setup

## Document Information

| Attribute | Details |
|---|---|
| Project | FoodLoop |
| Version | 1.2 |
| Related Issues | #1 — TECH-001, #37 — TECH-003 |
| Milestone | M0 — Engineering Foundation |
| Status | Implemented |
| Last Updated | 2026-12-10 |

## 1. Purpose

This document describes the tools, dependencies, configuration
and commands required to run the FoodLoop application in a
local development environment.

FoodLoop uses a monorepo containing independently managed
frontend and backend applications.

## 2. Development Environment

### 2.1 Verified Tools

| Tool | Verified Version |
|---|---|
| Node.js | 22.20.0 |
| npm | 10.9.3 |
| Git | 2.51.0 |
| GitHub CLI | 2.106.1 |
| Visual Studio Code | 1.149.0 |
| MySQL Server | 9.6.0 |

Both packages declare Node.js `>=22.12.0 <23`; Node.js 22.20.0 was verified. The engine declaration is advisory under default npm settings.

MySQL is installed locally and Prisma runtime connectivity
has been verified using a restricted application account.

Separate development, shadow and integration testing
databases are configured.

Database connection integration into the backend server
startup and shutdown lifecycle remains pending.

### 2.2 Frontend Technologies

| Technology | Version |
|---|---|
| React | 19.3.1 |
| React DOM | 19.3.1 |
| TypeScript | 6.0.3 |
| Vite | 8.4.1 |
| ESLint | 10.16.0 |

### 2.3 Backend Technologies

| Technology | Version |
|---|---|
| Express | 5.3.0 |
| TypeScript | 6.0.3 |
| tsx | 4.23.15 |
| dotenv | 18.0.10 |
| Node.js type definitions | 22.x |
| Express type definitions | 5.0.6 |
| Prisma ORM | 7.10.1 |
| Prisma Client | 7.10.1 |
| Prisma MariaDB Adapter | 7.10.1 |
| Database test runner | Node.js built-in test runner |

Exact dependency resolutions are recorded in the
respective package-lock.json files.

## 3. Repository Structure

    FoodLoop/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── services/
│   │   └── App.tsx
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   ├── seed.ts
│   │   └── tsconfig.json
│   ├── src/
│   │   ├── config/
│   │   ├── database/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── fixtures/
│   │   ├── helpers/
│   │   ├── integration/
│   │   └── tsconfig.json
│   ├── .env.example
│   ├── .env.test.example
│   ├── .gitignore
│   ├── prisma7.config.ts
│   ├── prisma.test.config.ts
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
├── docs/
├── scripts/
├── .github/
├── .gitignore
└── README.md

## 4. Repository Installation

Clone the repository using an account with repository access.

    git clone https://github.com/FATHIMA-SHAFEEKA/foodloop.git
    cd foodloop

Run the following commands in separate PowerShell terminals opened at the repository root. Stop any running development servers first.

Terminal 01 — Frontend Server:

```powershell
cd frontend
npm ci
```

Terminal 02 — Backend Server:

```powershell
cd backend
npm ci
```

Keep Terminal 03 — Git & Testing at the repository root. If a terminal is already in its application directory, omit the `cd` command.

The npm ci command installs dependencies using the committed
lockfiles to support reproducible development environments.

## 5. Environment Configuration

## 5. Environment Configuration

### 5.1 Local Environment Files

From Terminal 03 — Git & Testing, at the repository root, create the local configuration files only if they do not already exist:

```powershell
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}

if (-not (Test-Path backend/.env.test)) {
    Copy-Item backend/.env.test.example backend/.env.test
}
```

Preserve existing local configuration.

Replace placeholder credentials locally before executing database operations.

### 5.2 Database Prerequisites

The local MySQL server must contain:

| Database | Purpose |
|---|---|
| foodloop_dev | Application development |
| foodloop_shadow | Prisma migration development |
| foodloop_test | Automated integration testing |

The following database accounts must be provisioned with appropriate database-scoped permissions:

- foodloop_migrator
- foodloop_app
- foodloop_tester

The application must not use the MySQL root account.

See the Database Implementation guide for database access responsibilities and configuration details.

### 5.3 Environment Variables

| Variable | Purpose |
|---|---|
| NODE_ENV | Application environment |
| HOST | Backend listening address |
| PORT | Backend listening port |
| DATABASE_URL | Prisma migration connection |
| SHADOW_DATABASE_URL | Development shadow database connection |
| DB_HOST | Runtime database host |
| DB_PORT | Runtime database port |
| DB_USER | Runtime database account |
| DB_PASSWORD | Runtime database password |
| DB_NAME | Runtime database name |
| DB_CONNECTION_LIMIT | Maximum configured pool connections |

Connection URL passwords must be URL-encoded. DB_PASSWORD contains the original raw password.

The dedicated test migration configuration does not require a shadow database connection.

### 5.4 Initialize the Database

Ensure MySQL is running.

In Terminal 02 — Backend Server, from the backend directory, execute:

```powershell
npm run db:generate

.\node_modules\.bin\prisma.cmd migrate deploy --config prisma7.config.ts

npm run db:status

npm run db:seed

npm run test:db:connection
```

The development seed creates five food categories.

To initialize the isolated test database:

```powershell
npm run db:test:migrate
npm run db:test:status
npm run test:db:integrity
```

Do not execute development seed operations against the test database.

### 5.5 Credential Protection

The .env and .env.test files must remain outside version control.

The .env.example and .env.test.example files contain placeholder configuration and are intended for version control.

Never include real credentials in commits, documentation, logs or AI prompts.

## 6. Running the Application

### 6.1 Backend Server

In Terminal 02 — Backend Server (`backend/`):

    npm run dev

Backend URL:

    http://127.0.0.1:5000

### 6.2 Frontend Server

In Terminal 01 — Frontend Server (`frontend/`):

    npm run dev

Frontend URL:

    http://localhost:5173

### 6.3 General Development Terminal

Maintain a third terminal at the repository root for
Git commands, API testing and development verification.

Only one backend server should listen on port 5000
at a time.

## 7. Frontend–Backend Communication

The frontend communicates with the backend through
relative REST API paths.

    React frontend
        |
        | GET /api/v1/health
        v
    Vite development proxy
        |
        v
    Express backend

The Vite development proxy forwards requests beginning
with /api to http://127.0.0.1:5000.

This configuration avoids cross-origin requests during
local frontend development.

Production API routing will be configured separately.

The frontend validates the health response at runtime and applies a 5,000 ms timeout using `AbortSignal.timeout` and `AbortSignal.any`. The component cancels requests on cleanup and displays an error on failure. Compatibility with older browsers has not been verified.

The backend uses centralized error middleware for malformed JSON (400), oversized JSON (413) and unexpected errors (500). The JSON body limit is 1 MiB; unknown routes retain the separate 404 handler. The 500 path has not been deliberately exercised in this cycle.

## 8. Health Endpoint

Method: GET

Endpoint:

    /api/v1/health

Direct backend request:

    http://127.0.0.1:5000/api/v1/health

Expected HTTP status: 200 OK

Expected JSON response:

```json
{
  "success": true,
  "data": {
    "status": "ok"
  }
}
```

The endpoint verifies application liveness.
It does not verify database connectivity or readiness.

## 9. Build and Quality Commands

Stop the development servers before running these checks.

Terminal 01 — Frontend Server (`frontend/`):

```powershell
npm run build
npm run lint
```

Terminal 02 — Backend Server (`backend/`):

npm run typecheck
npm run typecheck:tests
npm run typecheck:prisma
npm run build
npm run test:db:connection
npm run test:db:integrity
npm audit
npm audit --omit=dev

MySQL must be running and the development and test databases
must be configured before executing database integration tests.

Prisma Client generation is automatically executed before
application typechecking, compilation and database integrity
testing.

### Compiled Backend

In Terminal 02 (`backend/`), stop the development server, build successfully, then run `npm start`. This executes the compiled JavaScript application.

## 10. Troubleshooting

### Port Already in Use

Error: EADDRINUSE

Cause: Another process is listening on the required port.

Resolution: Stop the duplicate development server.
Do not terminate unrelated processes without identifying them.

### Connection Refused

Error: ERR_CONNECTION_REFUSED

Cause: The requested server is not accepting connections.

Resolution: Verify that the appropriate development server
is running and that the URL and port are correct.

### Import Resolution Failure

Cause: A filename does not match its import path.

Resolution: Verify the file location, spelling, capitalization
and import statement.

### Directory Navigation Failure

Cause: Attempting to enter a directory while already inside it.

Resolution: Use Get-Location to inspect the working directory.

### Dependency Download Failure

Cause: Temporary network or npm registry connectivity problems.

Resolution: Verify connectivity using npm ping and retry
the installation when the connection is available.

### npm package resolution failure

If `npm --prefix` resolves the root package.json and reports ENOENT, run npm directly inside `frontend/` or `backend/`. Do not create a root package.json. To inspect lockfile root metadata in Windows PowerShell, use Node.js rather than ConvertFrom-Json, which may reject empty property names.

### MySQL Authentication Failure

Error: ERROR 1045

Verify the database account, original raw password, host and port.

If MySQL client option files may be interfering with authentication, retry using the --no-defaults option as the first command-line option.

Do not reset database passwords or change server-wide authentication settings without diagnosing the issue.

### MySQL Database Permission Failure

Error: ERROR 1044

Verify the authenticated database account and its assigned database-scoped privileges.

Use an authorized administrative account to inspect and correct missing grants.

Do not grant global privileges to application accounts.

### Prisma Client Generation Failure

Run Prisma commands from the backend directory using the locally installed Prisma version.

```powershell
npm run db:generate
```

Avoid unintentionally installing a different Prisma CLI version through commands executed at the repository root.

### Test Database Configuration Failure

Verify that .env.test targets foodloop_test using the foodloop_tester account.

The test migration configuration and test database client reject unexpected database targets.

Do not disable these safety checks to resolve connection failures.

### PowerShell Text Encoding

If Markdown punctuation or directory tree characters display incorrectly, read the file explicitly using UTF-8:

```powershell
Get-Content README.md -Encoding UTF8
```

Incorrect terminal rendering does not necessarily indicate that the underlying file is corrupted.

## 11. Version Control and Security

The repository excludes:

- Local environment files.
- Installed node_modules directories.
- Generated build output.
- Sensitive credentials and private keys.

Dependency lockfiles and environment examples are committed.

Real credentials must not be included in Git commits,
documentation or AI prompts.

The repository also excludes:

- Local test environment credentials.
- Generated Prisma Client files.
- Local AI assistant tooling.

Prisma schema files, migration history, seed implementation,
test source files and non-sensitive environment templates
are maintained in version control.

Applied migration files must not be modified retrospectively.
Future database changes require new migrations.

## 12. Current Limitations

- The frontend contains a temporary integration screen.
- Database connectivity is verified independently; backend
  startup and shutdown lifecycle integration remains pending.
- Automated database integration testing is implemented.
  Application-level and end-to-end testing remain pending.
- Production hosting and API routing are pending.
- Authentication and business features are not implemented.
- The health endpoint provides application liveness only.
- Database concurrency and complete transactional inventory
  workflows remain pending.
- Production database backup, recovery and load testing have
  not been verified.
- Independent clean-clone verification remains pending.
- Lockfile-based installation was previously verified in the
  existing checkout. A fresh installation following TECH-003
  has not yet been recorded.

## 13. Related Documentation

- [Project Overview](../01-project-overview.md)
- [Technology Stack](../decisions/003-technology-stack.md)
- [High-Level Design](../architecture/01-high-level-design.md)
- [Application Structure](../architecture/07-application-structure.md)
- [Environment Testing](../testing/01-development-environment-testing.md)
- [Database Implementation](02-database-implementation.md)
- [Database Integration Testing](../testing/02-database-integration-testing.md)
- [Physical Database Schema](../architecture/04-database-schema.md)
