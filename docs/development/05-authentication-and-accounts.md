# M1 — Authentication and Accounts: Implementation

| Attribute | Details |
|---|---|
| Project | FoodLoop — Surplus Food Redistribution Platform |
| Milestone | M1 — Authentication & Accounts |
| Version | 1.0 |
| Last Updated | December 17, 2026 |
| Status | Completed — merged and milestone closed |

## 1. Introduction

This document records the implementation of authentication and account management functionality within FoodLoop. It is maintained incrementally throughout the milestone.

## 2. Implementation Scope

| Story | Functionality | Status |
|---|---|---|
| US-001 | Public landing page | Implemented and verified |
| US-002 | Account registration | Implemented and verified |
| US-003 | Account login | Implemented and verified |
| US-004 | Account logout | Implemented and verified |
| US-005 | Profile management | Implemented and verified |
| TECH-006 | Authentication and authorization controls | Implemented and verified |

## 3. US-001 — Public Landing Page

### 3.1 Objective

Enable unauthenticated visitors to understand the purpose of FoodLoop, identify the available account roles and navigate to registration or login.

### 3.2 Implementation Approach

The public landing page established during the engineering foundation milestone was reviewed against the user story acceptance criteria.

The existing implementation was enhanced rather than replaced, preserving the established frontend architecture, reusable components and design system.

### 3.3 Implemented Features

- Clear introduction to the surplus food redistribution platform.
- Explicit Donor and Receiver account role descriptions.
- Dedicated registration links for both account roles.
- Registration and login navigation.
- Semantic heading hierarchy and accessible section labels.
- Responsive account role cards.
- Touch-friendly navigation controls.
- Preservation of existing public layout and accessibility features.

### 3.4 Technical Implementation

The landing page uses React, TypeScript, Tailwind CSS, React Router and Phosphor Icons.

Existing design tokens, typography, reusable Card components and centralized route constants are retained.

The landing page does not require backend API communication or an authenticated session.

### 3.5 Modified Components

| File | Purpose |
|---|---|
| frontend/src/pages/public/HomePage.tsx | Landing page enhancements |
| frontend/tests/unit/public-landing-page.test.tsx | Dedicated acceptance tests |

### 3.6 Navigation Behaviour

Registration links navigate to `/register`, while login links navigate to `/login`.

The donor and receiver registration links currently share the registration route. Account role selection and registration processing are implemented under US-002.

### 3.7 Engineering Decisions

- Reuse the existing frontend foundation.
- Preserve centralized route definitions.
- Avoid unnecessary dependencies and backend changes.
- Maintain responsive and accessible interface structures.
- Introduce dedicated automated tests for requirements traceability.

### 3.8 Implementation Challenges

VS Code reported TypeScript TS2339 diagnostics for Jest DOM assertion methods in the newly created acceptance test file.

The command-line TypeScript verification and automated tests continued to pass.

An explicit import of `@testing-library/jest-dom/vitest` resolved the editor diagnostics. Subsequent test typechecking, linting and acceptance test execution passed.

The precise underlying editor project association issue was not independently established.

### 3.9 Verification Summary

- Dedicated acceptance tests: 10/10 passed.
- Frontend regression tests: 70/70 passed.
- Manual functional checks: 10/10 passed.
- Manual responsive checks: 5/5 passed.
- TypeScript verification: Passed.
- ESLint verification: Passed.
- Production build: Passed.
- Dependency audits: Zero reported vulnerabilities at the time of verification.

### 3.10 Limitations

At the original landing-page verification, registration and login were placeholders. Both destinations are now implemented.

Responsive verification was performed manually. Full accessibility conformance and production security readiness have not been independently established.

## 4. US-002 — Account Registration

Registration supports Donor and Receiver accounts. React Hook Form and Zod validate the form; the API independently validates and normalizes email, enforces password length of 15–128 characters and rejects unsupported roles and protected properties. Passwords are hashed with Argon2id. Account and profile creation are atomic; duplicate normalized email is handled as a conflict. Registration does not create a session. Successful registration redirects to login with email prefilled. Optional profile fields may be omitted.

## 5. US-003 — Account Login

The login API validates credentials, uses generic credential errors and creates an opaque database-backed session for an active account. The frontend restores account state and obtains a session-bound CSRF token before exposing authenticated routes. Donors and receivers are directed to their respective workspaces; eligible internal destinations are restored after login. Guest-only routes redirect authenticated users. Dashboard domain content remains placeholder functionality for M2.

## 6. US-004 — Account Logout

The shared dashboard header provides a sign-out control and native confirmation dialog. Cancellation preserves the session. Confirmed logout revokes the applicable session, clears its cookie and clears private frontend query state. Other sessions remain unaffected. Repeated logout is safe; active sessions require valid CSRF protection. Inactive sessions can have their cookie cleared without a CSRF token, subject to trusted-origin checks. Failed logout clears private client state and exposes an error state rather than asserting server-side success.

## 7. US-005 — Profile Management

Authenticated users retrieve and update their own profile. Editable fields include display name, phone, organization name, organization type and preferred location. Email and role are read-only. The API rejects protected fields and invalid values; omitted fields are preserved by partial updates and nullable fields can be cleared. The frontend provides validation, save/discard controls, loading and error states, and updates the user-scoped query cache after a successful mutation.

## 8. TECH-006 — Authentication and Authorization Controls

| Control | Implementation |
|---|---|
| Password storage | Argon2id, memory cost 19456 KiB, time cost 2, parallelism 1 |
| Session | Random 32-byte opaque token; SHA-256 digest stored in database |
| Lifetime | 24-hour absolute and 2-hour idle expiration |
| Cookie | HttpOnly, SameSite=Lax, Path=/; Secure and __Host- prefix in production |
| CSRF | Session-bound HMAC token and trusted-origin validation |
| Authorization | Server-side authentication and role checks; own-profile access |
| Rate limiting | Registration 5/hour; login 5 failed attempts/15 minutes per account/client and 20 total requests/15 minutes per client |
| Privacy | API no-store responses, sensitive logging redaction, generic server errors |

Session activity updates preserve newer timestamps under concurrent requests. The frontend keeps the CSRF token in memory, uses credentialed API requests and clears private query state on authentication transitions. Production origins must be explicitly configured with HTTPS.

### 8.1 API integration

| Method | Endpoint (relative to /api/v1) | Purpose |
|---|---|---|
| POST | /auth/register | Create account |
| POST | /auth/login | Authenticate and establish session |
| GET | /auth/me | Retrieve current account |
| GET | /auth/csrf-token | Obtain session-bound token |
| POST | /auth/logout | Revoke session and clear cookie |
| GET | /me/profile | Retrieve own profile |
| PATCH | /me/profile | Update own profile |

## 9. Engineering Challenges and Decisions

- Intermittent Prisma pool failures (P2010/45028 and login P2039) were investigated using direct MySQL authentication, isolated driver checks and runtime verification. The development credential was rotated locally; final connectivity and regression passed. The exact cause of intermittent failures was not established. Temporary diagnostics were removed.
- An intermittent frontend authentication-provider test was corrected to wait for both rendered status and captured context. No production behavior was changed by that test correction.
- Native dialog methods were mocked in DOM tests; browser behavior was separately checked manually.
- Prisma remains on the verified 7.10.1 version; a major release-candidate upgrade was not adopted.

## 10. Verification and Remaining Work

Final backend regression: 234/234 tests, seven quality gates passed on December 17. Frontend regression: 164/164 tests across 18 files, five quality gates passed on December 16. Authentication manual functional checks: 44/44; responsive checks: 20/20 (developer-reported). Landing-page historical checks are recorded separately. See the [testing report](../testing/05-authentication-and-accounts-testing.md).

Both full npm dependency audits reported zero vulnerabilities on December 17, 2026. The preliminary secret scan identified five potential matches in environment templates. Subsequent local inspection confirmed that both templates contain only fictional credentials or placeholders, with no actual passwords, tokens or other secrets. This is not a comprehensive security audit.

Remaining considerations: automatic session-expiry handling and profile cache consistency, cross-tab session synchronization, production rate-limit storage and proxy configuration, frontend bundle optimization, and full accessibility and deployment verification. Manual logout HTTP status was not inspected; automated logout tests passed. Password recovery and email verification are outside the current M1 implementation.

Implementation was verified locally and integrated into main through PR #56 (c9af033). All six development issues were closed, all six project board items were moved to Done, and M1 was formally closed on December 17, 2026.
