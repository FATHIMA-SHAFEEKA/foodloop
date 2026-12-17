# Chapter 02 — Authentication and Accounts

## 1. Engineering Context

Following completion of the engineering foundation, the next milestone focused on implementing secure account management and establishing authenticated application workflows.

FoodLoop supports two primary account roles: Donor and Receiver.

Both roles require access to shared account functionality while maintaining appropriate restrictions on role-specific application features.

## 2. Implementation Objectives

The milestone addressed six development issues.

| Issue | User Story | Functionality |
|---|---|---|
| #2 | US-001 | Public landing page |
| #3 | US-002 | Account registration |
| #4 | US-003 | Account login |
| #5 | US-004 | Account logout |
| #6 | US-005 | Profile management |
| #40 | TECH-006 | Authentication and authorization controls |

The objective was to implement a complete authentication foundation rather than isolated login and registration screens.

## 3. Authentication Architecture

I selected database-backed opaque session authentication for FoodLoop.

This approach enables server-side session validation and explicit session revocation while avoiding the need to expose authentication tokens to frontend JavaScript.

The authentication workflow integrates the following layers:

- React authentication pages and form validation.
- Centralized frontend authentication state.
- Axios API communication.
- Express authentication middleware and controllers.
- Authentication and profile business services.
- Prisma database access.
- MySQL account and session persistence.

The browser receives an HttpOnly session cookie, while the database stores a cryptographic digest of the session token.

## 4. Key Technical Decisions

| Decision | Rationale |
|---|---|
| Database-backed sessions | Support explicit server-side session revocation |
| Argon2id password hashing | Protect stored account passwords |
| Opaque random session tokens | Avoid embedding account information in session credentials |
| Session token digests | Reduce exposure of reusable credentials through stored session records |
| HttpOnly cookies | Restrict direct JavaScript access to session credentials |
| Session-bound CSRF tokens | Protect authenticated state-changing requests |
| Server-side role authorization | Enforce permissions independently of frontend navigation |
| Zod validation | Establish consistent runtime input and response validation |
| Isolated test database | Reduce the risk of integration tests affecting development data |

These decisions were selected to support the project's current architecture and security requirements.

## 5. Full-Stack Implementation

### 5.1 Account Registration

Registration supports Donor and Receiver accounts.

The backend validates submitted information, normalizes email addresses and hashes passwords before persistence.

Account and profile creation are performed together to prevent incomplete account creation.

Successful registration directs the user to login rather than automatically creating an authenticated session.

### 5.2 Account Login

Login validates credentials and creates a database-backed authentication session.

Invalid credentials receive generic error responses to reduce unnecessary account information disclosure.

Successful authentication directs users to the appropriate role-specific application area.

### 5.3 Session Management

Session validation considers:

- Session existence.
- Session revocation.
- Account status.
- Absolute expiration.
- Idle expiration.
- Current account role.

The implemented configuration uses a 24-hour absolute session lifetime and a two-hour idle lifetime.

Session activity updates are designed to preserve newer activity timestamps when authenticated requests execute concurrently.

### 5.4 Logout

Logout revokes the relevant authentication session and clears the browser session cookie.

The frontend clears authentication-related state and private query data.

Repeated logout requests are handled safely, and logging out one session does not automatically revoke other independent sessions.

### 5.5 Profile Management

Authenticated users can retrieve and update their own permitted profile information.

Account identity and role fields remain protected against unauthorized modification.

Profile updates are validated on both the frontend and backend.

### 5.6 Frontend Integration

A centralized authentication provider manages loading, authenticated, unauthenticated and error states.

Protected routes restrict access to authenticated users, while role-specific routing separates Donor and Receiver application areas.

Guest-only routes prevent authenticated users from unnecessarily accessing login and registration pages.

The interface supports form validation, password visibility controls, feedback states and responsive account management screens.

## 6. Security Engineering

The authentication implementation includes layered security controls:

- Argon2id password hashing.
- Cryptographically generated session credentials.
- Hashed session token persistence.
- HttpOnly session cookies.
- Secure cookie configuration for production.
- SameSite cookie restrictions.
- Trusted-origin validation.
- Session-bound CSRF protection.
- Server-side role authorization.
- Registration and login rate limiting.
- Generic authentication failure responses.
- Sensitive logging-field redaction.
- API cache prevention.
- Restricted runtime database privileges.

The production configuration still requires deployment-specific validation.

## 7. Testing Strategy

Authentication verification combined unit testing, HTTP integration testing, database integration testing, frontend component testing and manual browser verification.

### Automated Regression Results

| Test Category | Passed | Failed |
|---|---:|---:|
| Frontend automated tests | 164 | 0 |
| Backend unit tests | 76 | 0 |
| Backend HTTP integration tests | 40 | 0 |
| Authentication integration tests | 96 | 0 |
| Database integrity tests | 22 | 0 |
| Total | 398 | 0 |

These are cumulative project regression results rather than exclusively authentication-specific tests.

The authentication implementation introduced 244 additional automated tests compared with the post-landing-page baseline.

### Manual Verification

| Verification Category | Result |
|---|---:|
| Authentication functional checks | 44/44 passed |
| Authentication responsive checks | 20/20 passed |
| Final frontend and backend quality gates | 12/12 passed |

Manual verification covered registration, login, session restoration, protected navigation, profile updates and logout behavior.

Responsive verification included five viewport sizes from small mobile to desktop.

The results represent recorded developer verification and do not establish complete accessibility conformance.

## 8. Engineering Challenges and Resolutions

### 8.1 Intermittent Database Connectivity

During authentication verification, database connection failures interrupted login processing and integration testing.

The investigation separated the problem into several layers:

- MySQL service availability.
- Network port availability.
- Database account authentication.
- Environment variable loading.
- Direct database driver connectivity.
- Prisma runtime connectivity.

Development database credentials were rotated, and connectivity was subsequently verified through direct MySQL authentication, isolated driver tests and the application database connection test.

Temporary diagnostic changes were removed after troubleshooting.

The final backend regression passed all seven quality gates.

Although connectivity was restored, the precise cause of the intermittent connection failures was not conclusively established.

### 8.2 Asynchronous Frontend Test Synchronization

An authentication provider test intermittently observed inconsistent timing between rendered authentication status and captured context state.

The test was updated to wait for both expected conditions before completing its assertions.

The correction addressed test synchronization without requiring a production authentication logic change.

The targeted authentication provider suite and complete frontend regression subsequently passed.

### 8.3 Native Dialog Testing

The logout confirmation interface uses the native HTML dialog element.

The DOM-based testing environment did not provide complete native dialog behavior.

Controlled dialog method mocks were introduced to support component-level verification.

Actual dialog interaction and responsive presentation were additionally checked through manual browser testing.

This distinction was important because mocked DOM behavior cannot independently verify native browser focus management.

## 9. AI-Assisted Engineering Workflow

AI assistance was used throughout implementation and debugging.

The workflow included:

1. Providing requirements and existing source context.
2. Reviewing proposed implementation approaches.
3. Integrating selected code changes.
4. Running compilation and targeted tests.
5. Investigating unexpected results.
6. Refining implementation or test behavior.
7. Executing complete regression verification.
8. Updating technical documentation.

AI-generated outputs were not treated as proof of correctness. Implementation decisions were evaluated against application behavior and recorded test results.

## 10. Measurable Engineering Outcomes

| Development Stage | Automated Tests |
|---|---:|
| Engineering foundation | 144 |
| Public landing page | 154 |
| Authentication and accounts | 398 |

The automated test suite increased by approximately 176.4% compared with the engineering foundation baseline.

The milestone established reusable authentication, authorization, session management and profile infrastructure for subsequent business workflows.

Both frontend and backend dependency audits reported zero known vulnerabilities at the time of the latest audit.

## 11. Known Limitations and Future Improvements

The following areas require additional consideration before production deployment:

- Automatic frontend handling of session expiration during normal API operations.
- Authentication state synchronization across browser tabs.
- Profile cache consistency during concurrent updates.
- Deployment-specific rate limiting and proxy configuration.
- Production HTTPS and cookie configuration verification.
- Frontend bundle-size optimization.
- Comprehensive accessibility assessment.
- Automated browser-based end-to-end testing.
- Formal code coverage measurement.
- Comprehensive application security assessment.

The preliminary secret scan reported five potential matches in environment templates. Subsequent manual inspection confirmed that the templates contain only fictional credentials or placeholders and do not contain actual passwords, API keys, authentication tokens or other secrets. This verification does not constitute a comprehensive application security assessment.

Password recovery and email verification are outside the current milestone implementation scope.

## 12. Engineering Reflection

The authentication milestone demonstrated that account management is a cross-layer engineering responsibility rather than simply a collection of user interface forms.

Reliable authentication required coordination between frontend state management, API contracts, backend authorization, database persistence and browser security behavior.

The debugging process also reinforced the importance of isolating failures systematically instead of repeatedly modifying unrelated application code.

Automated regression testing provided measurable confidence in the implemented behavior, while manual browser verification addressed interaction and layout characteristics that DOM-based tests could not independently establish.

## 13. Milestone Status

Authentication and account management implementation has been verified locally.

The implementation was squash merged into main through PR #56 on December 17, 2026 (commit c9af033). All six development issues were closed, all six project board items were marked Done, and the milestone was formally closed. Integration relied on local regression verification and developer self-review rather than GitHub CI or independent peer approval.

## Supporting Documentation

- [Authentication Architecture](../architecture/05-authentication-authorization.md)
- [REST API Specification](../api/01-rest-api-specification.md)
- [Authentication Implementation](../development/05-authentication-and-accounts.md)
- [Authentication Testing](../testing/05-authentication-and-accounts-testing.md)