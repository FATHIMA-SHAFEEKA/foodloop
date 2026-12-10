# FoodLoop — Local Development Setup

## Document Information

| Attribute | Details |
|---|---|
| Project | FoodLoop |
| Version | 1.1 |
| Related Issue | #1 — TECH-001 |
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

MySQL is installed locally but is not yet connected to
the application.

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
    │   ├── src/
    │   │   ├── config/
    │   │   ├── middleware/
    │   │   │   └── error.middleware.ts
    │   │   ├── routes/
    │   │   ├── app.ts
    │   │   └── server.ts
    │   ├── .env.example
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

From Terminal 03 — Git & Testing (repository root), create the local configuration only if it does not already exist:

```powershell
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

Preserve existing local configuration; never commit `.env`.

The local environment configuration contains:

    NODE_ENV=development
    HOST=127.0.0.1
    PORT=5000

The .env file must not be committed to version control.

The .env.example file contains non-sensitive configuration
examples and is tracked in Git.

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

```powershell
npm run typecheck
npm run build
```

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

## 11. Version Control and Security

The repository excludes:

- Local environment files.
- Installed node_modules directories.
- Generated build output.
- Sensitive credentials and private keys.

Dependency lockfiles and environment examples are committed.

Real credentials must not be included in Git commits,
documentation or AI prompts.

## 12. Current Limitations

- MySQL connectivity and Prisma migrations are pending.
- The frontend contains a temporary integration screen.
- Automated testing infrastructure is pending.
- Production hosting and API routing are pending.
- Authentication and business features are not implemented.
- The health endpoint provides application liveness only.
- Lockfile-based dependency installation has been verified
in the existing checkout. Independent clean-clone verification has not yet been performed. Post-review lockfile synchronization was verified; a subsequent full npm ci was not recorded.

## 13. Related Documentation

- [Project Overview](../01-project-overview.md)
- [Technology Stack](../decisions/003-technology-stack.md)
- [High-Level Design](../architecture/01-high-level-design.md)
- [Application Structure](../architecture/07-application-structure.md)
- [Environment Testing](../testing/01-development-environment-testing.md)
