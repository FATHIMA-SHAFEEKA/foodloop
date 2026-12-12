# FoodLoop — Frontend Foundation Implementation

## Document Information

| Attribute | Details |
|---|---|
| Project | FoodLoop — Surplus Food Redistribution Platform |
| Document | Frontend Foundation Implementation |
| Version | 1.0 |
| Date | 11 December 2026 |
| Technical Task | TECH-004 |
| GitHub Issue | #38 |
| Milestone | M0 — Engineering Foundation |
| Feature Branch | `feat/38-frontend-foundation` |
| Status | Implemented and Verified — Ready for Merge |

## 1. Purpose

This document records the implementation of FoodLoop's frontend engineering foundation. The objective is to establish a maintainable, scalable and testable frontend architecture before implementing individual application features.

The foundation supports consistent API communication, reusable user interface components, responsive application layouts, centralized routing and role-aware navigation.

## 2. Technology Stack

| Technology | Responsibility |
|---|---|
| React | Component-based user interface |
| TypeScript | Static typing and application contracts |
| Vite | Development server and production bundling |
| Tailwind CSS | Responsive styling and design tokens |
| React Router | Application routing and navigation |
| TanStack Query | Server-state management |
| Axios | Centralized HTTP communication |
| Zod | Runtime response and input validation |
| React Hook Form | Form management for upcoming features |
| Phosphor Icons | Consistent application iconography |
| Fontsource | Locally bundled application fonts |
| Vitest | Automated frontend testing |
| React Testing Library | Component and interaction testing |
| jsdom | Simulated DOM testing environment |
| ESLint | Static code analysis |

React Hook Form and its validation integration are installed for subsequent feature development. Functional account and listing forms are outside the current foundation scope.

## 3. Frontend Application Structure

The frontend follows a feature-oriented architecture with shared application infrastructure.

| Directory | Responsibility |
|---|---|
| `src/app/` | Application providers, route definitions and router initialization |
| `src/components/ui/` | Reusable interface primitives |
| `src/components/feedback/` | Loading, error and empty states |
| `src/features/auth/` | Authentication context, types, hooks and route guards |
| `src/layouts/` | Public and authenticated application layouts |
| `src/pages/public/` | Public application pages |
| `src/pages/shared/` | Shared pages and temporary feature placeholders |
| `src/services/` | HTTP client, error normalization and API services |
| `src/styles/` | Global styling and design tokens |
| `src/types/` | Shared TypeScript contracts |
| `tests/unit/` | Automated frontend tests |

The structure allows additional feature modules to be introduced without duplicating shared infrastructure.

## 4. Design System Implementation

The frontend uses a mobile-first design system derived from FoodLoop's established visual direction.

### 4.1 Colour Tokens

| Token | Value |
|---|---|
| Brand primary | `#2563EB` |
| Brand hover | `#1D4ED8` |
| Brand pressed | `#1E40AF` |
| Brand light | `#EAF1FF` |
| Background | `#FFFFFF` |
| Surface | `#F6F8FC` |
| Primary content | `#0F1B33` |
| Secondary content | `#5B677A` |
| Tertiary content | `#6B7280` |
| Border | `#E5E9F0` |
| Strong border | `#CBD5E1` |
| Error | `#C62828` |
| Accent | `#F26B4F` |

### 4.2 Typography

Inter Variable is used for general interface typography. Manrope Variable is available for numeric information, quantities and dashboard metrics.

Typography, spacing, border radii and semantic colours are centralized within the global stylesheet.

### 4.3 Accessibility Foundations

The implementation includes visible keyboard focus indicators, semantic HTML, associated form labels, native required-field attributes, accessible validation descriptions, reduced-motion preferences and navigation skip links.

These measures establish an accessibility foundation but do not constitute verified WCAG 2.2 AA compliance.

## 5. Application Providers

Application-wide providers are centralized through `AppProviders`.

The provider structure includes:

- TanStack Query provider.
- Authentication context provider.

This separates application initialization from individual page components.

## 6. API Communication

A centralized Axios client provides consistent HTTP communication.

Configuration includes:

- Relative API base URL: `/api/v1`.
- Default request timeout of 10 seconds.
- Credentialed request support.
- JSON response acceptance.
- Disabled absolute URL overriding.
- Centralized response error normalization.
- In-memory CSRF token handling.

The Vite development server proxies API requests to the local Express backend.

The relative API URL supports the planned same-origin deployment approach.

## 7. API Error Handling

API failures are normalized into a shared `ApiError` representation.

Supported error categories include validation, authentication, authorization, not found, conflict, rate limiting, network failure, timeout, cancellation, server failure and unexpected errors.

User-facing messages are normalized to avoid exposing raw server implementation details.

The health service validates its response at runtime using Zod.

## 8. Server-State Management

TanStack Query is configured as the shared server-state management solution.

The initial configuration includes:

- A 30-second stale time.
- A five-minute garbage collection time.
- Refetching on window focus and reconnection.
- Limited retry behaviour for eligible transient failures.
- Disabled automatic mutation retries.

These values are initial engineering defaults and may be adjusted following feature implementation and performance evaluation.

## 9. Authentication and Protected Routing

Authentication is represented through four explicit states:

- Loading.
- Unauthenticated.
- Authenticated.
- Error.

The protected route component evaluates authentication state before rendering protected content.

Unauthenticated users are redirected to the login route. Authenticated users without the required role are redirected to the access-denied page.

Session verification failures prevent access to protected content.

The current authentication provider deliberately defaults to an unauthenticated state. Real backend session integration will be implemented during the authentication milestone.

Frontend route guards are navigation controls and do not replace backend authentication, authorization or ownership enforcement.

## 10. Application Routing

Centralized route constants define public, donor, receiver and shared application paths.

| Route | Purpose |
|---|---|
| `/` | Public landing page |
| `/login` | Login placeholder |
| `/register` | Registration placeholder |
| `/donor/dashboard` | Donor dashboard placeholder |
| `/donor/listings` | Donor listings placeholder |
| `/donor/listings/create` | Listing creation placeholder |
| `/donor/claims` | Incoming claims placeholder |
| `/receiver/dashboard` | Receiver dashboard placeholder |
| `/receiver/browse` | Food discovery placeholder |
| `/receiver/claims` | Receiver claims placeholder |
| `/profile` | Shared profile placeholder |
| `/notifications` | Shared notifications placeholder |
| `/access-denied` | Access-denied feedback |
| Unmatched routes | Not-found feedback |

Route definitions are separated from browser-router initialization to support isolated testing with an in-memory router.

## 11. Responsive Application Layouts

Two reusable layout implementations support three application experiences.

The public layout provides branding, authentication navigation, main content and a footer.

The authenticated dashboard layout provides role-specific navigation, a desktop sidebar, mobile bottom navigation and a shared content area.

Donor and receiver navigation configurations are maintained independently while sharing the same layout implementation.

This reduces duplication and supports consistent interface behaviour.

## 12. Reusable Interface Components

| Component | Responsibility |
|---|---|
| Button | Consistent actions, variants, disabled and loading states |
| Input | Accessible labels, required indicators, validation and helper text |
| Card | Consistent content containers |
| Brand | Shared FoodLoop branding and home navigation |
| LoadingState | Accessible loading feedback |
| ErrorState | Error messages and optional retry actions |
| EmptyState | Empty content feedback and optional actions |

These components provide a foundation for subsequent Figma-based feature implementation.

## 13. Automated Testing

The frontend testing environment uses Vitest, React Testing Library, jsdom and user-event.

Independent TypeScript configuration validates the application test files.

The verified frontend regression suite contains 60 automated tests across eight test files.

Detailed test results are recorded in the frontend foundation testing report.

## 14. Development Workflow

Implementation followed an issue-based development workflow:

1. Review technical requirements and architecture.
2. Create a dedicated feature branch.
3. Implement application infrastructure.
4. Implement reusable components and layouts.
5. Introduce automated tests.
6. Investigate and resolve test failures.
7. Perform regression verification.
8. Prepare documentation and final review.
9. Submit and merge the pull request after successful verification.

AI-assisted implementation was combined with manual code integration, terminal execution, debugging and verification.

## 15. Current Limitations

- Backend session authentication is not yet integrated.
- CSRF header behaviour is implemented on the client, but backend enforcement remains outstanding.
- Feature pages are temporary placeholders.
- Final Figma screen implementation remains outstanding.
- Dashboard responsiveness has been verified using simulated authentication states. Responsive behaviour with actual backend-authenticated sessions will be verified during authentication integration.
- Full accessibility compliance has not been established.
- Production hosting and SPA route fallback configuration remain outstanding.
- End-to-end application testing will be introduced during subsequent milestones.

## 16. Conclusion

The frontend foundation establishes the technical structure required for FoodLoop's upcoming feature development.

The implementation provides centralized API communication, reusable components, role-aware routing, responsive layout infrastructure and automated testing support.

Final regression and responsive acceptance verification have been completed. Integration remains subject to final pull request review and merge.

## 17. Final Acceptance Verification

The frontend foundation implementation completed its final automated regression testing and manual responsive acceptance verification.

The final verification included:

- 60 passing frontend automated tests across eight test suites.
- 22 passing database integration tests.
- Successful application and test TypeScript checks.
- Successful ESLint verification.
- Successful production build.
- Zero reported vulnerabilities in the executed dependency audits.
- Successful donor and receiver dashboard responsive verification across five viewport sizes.
- Successful horizontal overflow verification.
- Removal of temporary browser testing fixtures.
- Successful Git staged whitespace verification.

The responsive dashboard verification used simulated authentication states without modifying the production authentication provider.

The frontend foundation is ready for integration through Pull Request #53.

Real authentication integration, feature-specific functionality, end-to-end testing and comprehensive accessibility and security verification will be addressed in subsequent milestones.
