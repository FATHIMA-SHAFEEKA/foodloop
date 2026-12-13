# M1 — Authentication and Accounts: Testing

| Attribute | Details |
|---|---|
| Project | FoodLoop — Surplus Food Redistribution Platform |
| Milestone | M1 — Authentication & Accounts |
| Version | 0.1 |
| Last Updated | December 13, 2026 |
| Status | In Progress |

## 1. Testing Objective

Verify the correctness, accessibility, security and reliability of authentication and account management functionality against the documented acceptance criteria.

This document is maintained incrementally throughout M1.

## 2. Testing Environment

- Windows development environment.
- Node.js and npm.
- React and TypeScript.
- Vitest 5.1.2.
- React Testing Library.
- Jest DOM.
- React Router memory router.
- Chrome browser and responsive device emulation.

## 3. US-001 — Public Landing Page

### 3.1 Automated Acceptance Tests

Test file: `frontend/tests/unit/public-landing-page.test.tsx`

| Test ID | Description | Acceptance Criterion | Result |
|---|---|---|---|
| LP-001 | Communicates platform purpose | AC-001-01 | Pass |
| LP-002 | Displays both account roles | AC-001-01 | Pass |
| LP-003 | Opens registration from hero section | AC-001-02 | Pass |
| LP-004 | Opens login from hero section | AC-001-02 | Pass |
| LP-005 | Opens registration from donor card | AC-001-02 | Pass |
| LP-006 | Opens registration from receiver card | AC-001-02 | Pass |
| LP-007 | Opens registration from public navigation | AC-001-02 | Pass |
| LP-008 | Opens login from public navigation | AC-001-02 | Pass |
| LP-009 | Provides accessible page landmarks | AC-001-03 | Pass |
| LP-010 | Provides skip link targeting main content | AC-001-03 | Pass |

### 3.2 Manual Functional Verification

| Test ID | Verification | Result |
|---|---|---|
| LP-M001 | Homepage opens without authentication | Pass |
| LP-M002 | Platform purpose is displayed | Pass |
| LP-M003 | Donor account role is displayed | Pass |
| LP-M004 | Receiver account role is displayed | Pass |
| LP-M005 | Get started opens registration | Pass |
| LP-M006 | Sign in opens login | Pass |
| LP-M007 | Become a donor opens registration | Pass |
| LP-M008 | Become a receiver opens registration | Pass |
| LP-M009 | Browser Back returns to landing page | Pass |
| LP-M010 | No unexpected browser console errors observed | Pass |

### 3.3 Responsive Verification

| Test ID | Viewport | Dimensions | Result |
|---|---|---|---|
| LP-R001 | Small mobile | 320 × 568 | Pass |
| LP-R002 | Standard mobile | 390 × 844 | Pass |
| LP-R003 | Tablet | 768 × 1024 | Pass |
| LP-R004 | Small desktop | 1024 × 768 | Pass |
| LP-R005 | Desktop | 1440 × 900 | Pass |

Responsive verification considered content readability, navigation accessibility, account role card visibility, interactive controls and unintended horizontal overflow.

### 3.4 Static and Build Verification

| Verification | Result |
|---|---|
| Application TypeScript check | Pass |
| Test TypeScript check | Pass |
| ESLint | Pass |
| Vite production build | Pass |
| Git diff whitespace check | Pass |

### 3.5 Automated Regression Results

| Test Suite | Tests Passed |
|---|---:|
| API client | 8/8 |
| API error handling | 15/15 |
| Health service | 4/4 |
| Testing environment | 2/2 |
| UI components | 11/11 |
| Protected routes | 5/5 |
| Feedback components | 4/4 |
| Application routing | 11/11 |
| Public landing page | 10/10 |
| **Total** | **70/70** |

The complete frontend regression suite passed across nine test files.

Following the explicit Jest DOM matcher import, all ten dedicated landing page acceptance tests passed again.

A final complete frontend regression was subsequently executed, confirming 70/70 passing tests across nine test files, with an execution duration of 25.32 seconds and exit code 0.

### 3.6 Dependency Security Verification

Both the complete frontend dependency audit and production-only dependency audit reported zero vulnerabilities at the time of execution.

These results do not constitute a comprehensive application security assessment.

### 3.7 Defect Resolution

TypeScript TS2339 editor diagnostics were observed for Jest DOM assertion methods.

The issue was resolved by explicitly importing `@testing-library/jest-dom/vitest` in the acceptance test file.

Post-resolution verification confirmed:

- Editor diagnostics disappeared.
- Test TypeScript verification returned exit code 0.
- ESLint returned exit code 0.
- All ten dedicated acceptance tests passed.

### 3.8 Acceptance Criteria Assessment

| Acceptance Criterion | Evidence | Result |
|---|---|---|
| AC-001-01 | LP-001, LP-002 and manual functional checks | Pass |
| AC-001-02 | LP-003 through LP-008 and manual navigation checks | Pass |
| AC-001-03 | LP-009, LP-010 and five responsive checks | Pass |

### 3.9 Testing Limitations

- DOM-based tests do not independently establish browser layout correctness.
- Responsive checks were performed manually using browser emulation.
- Registration and login processing are outside US-001 scope.
- Full WCAG conformance has not been established.
- Backend and database regression suites were not rerun for this frontend-only change.

## 4. Cumulative Engineering Verification

| Test Category | Verified Tests |
|---|---:|
| Frontend automated tests | 70 |
| Backend unit tests | 22 |
| Backend HTTP integration tests | 40 |
| Database integration tests | 22 |
| **Total** | **154** |

The cumulative total combines the latest frontend verification with the previously verified backend and database foundation results.

## 5. Remaining Testing Scope

Registration, login, logout, profile management, session handling, authorization, CSRF protection and associated security testing will be documented as the remaining M1 features are implemented.