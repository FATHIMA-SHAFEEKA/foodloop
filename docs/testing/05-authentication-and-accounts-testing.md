# M1 — Authentication and Accounts: Testing

| Attribute | Details |
|---|---|
| Project | FoodLoop — Surplus Food Redistribution Platform |
| Milestone | M1 — Authentication & Accounts |
| Version | 1.0 |
| Last Updated | December 17, 2026 |
| Status | Local verification completed — implementation merged |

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
- Backend and database regression suites were not rerun for the original frontend-only landing-page change; they were subsequently rerun for M1.

## 4. Authentication and Account Verification

### 4.1 Automated test traceability

| Test identifiers | Coverage | Passed |
|---|---|---:|
| AUTH-U001–008 | Password hashing and verification | 8/8 |
| AUTH-U009–020 | Registration validation | 12/12 |
| AUTH-U021–028 | Login validation | 8/8 |
| AUTH-U029–039 | CSRF generation and validation | 11/11 |
| AUTH-U040–054 | Profile validation | 15/15 |
| AUTH-I001–002 | Test environment isolation | 2/2 |
| AUTH-I003–012 | Registration | 10/10 |
| AUTH-I013–024, 078–082 | Login and rate limiting | 17/17 |
| AUTH-I025–040 | Session and role authorization | 16/16 |
| AUTH-I041–055 | CSRF and logout | 15/15 |
| AUTH-I056–077 | Profile retrieval and updates | 22/22 |
| AUTH-I083–096 | Security and concurrency regression | 14/14 |
| AUTH-F001–094 | Frontend authentication, routing, forms, profile and logout | 94/94 |

Backend authentication tests use the isolated MySQL test database, Node.js test runner and Supertest. Frontend tests use Vitest and React Testing Library. These ranges summarize the recorded suites, not a new execution or a formal acceptance-criterion mapping.

### 4.2 Manual functional verification

| Recorded identifiers | Scope | Result |
|---|---|---|
| AUTH-M001–017 | Registration, login, session restoration and access restrictions | 17/17 |
| AUTH-M018–028 | Donor profile | 11/11 |
| AUTH-M029–034 | Receiver profile | 6/6 |
| AUTH-M035–044 | Logout confirmation, cancellation and session isolation | 10/10 |
| **Total** | | **44/44** |

Developer-reported Chrome checks used separate normal and incognito sessions. Manual logout HTTP status was not inspected. Backend automated logout verification passed.

### 4.3 Responsive verification

| Viewport | Login | Registration | Profile | Logout dialog |
|---|---|---|---|---|
| 320 × 568 | Pass | Pass | Pass | Pass |
| 390 × 844 | Pass | Pass | Pass | Pass |
| 768 × 1024 | Pass | Pass | Pass | Pass |
| 1024 × 768 | Pass | Pass | Pass | Pass |
| 1440 × 900 | Pass | Pass | Pass | Pass |

AUTH-R001–020: 20/20 developer-reported checks passed. Historical landing-page checks in section 3 are separate.

## 5. Cumulative Engineering Verification

| Test category | Passed | Failed |
|---|---:|---:|
| Frontend automated | 164 | 0 |
| Backend unit | 76 | 0 |
| Backend HTTP integration | 40 | 0 |
| Authentication integration | 96 | 0 |
| Database integrity | 22 | 0 |
| **Total automated** | **398** | **0** |

Frontend final regression: December 16, 2026, 18 files, 164 tests. Backend final regression: December 17, 2026, 234 tests, no skipped or cancelled tests. Repeated executions are not additional distinct tests. Authentication manual and responsive checks total 64; the landing page separately records 15 historical manual checks.

### 5.1 Final quality gates

| Gate | Result |
|---|---|
| Frontend application typecheck | Pass |
| Frontend test typecheck | Pass |
| Frontend lint | Pass |
| Frontend automated regression | Pass |
| Frontend production build | Pass |
| Runtime database connection | Pass |
| Backend application typecheck | Pass |
| Backend test typecheck | Pass |
| Backend unit and HTTP tests | Pass |
| Authentication integration | Pass |
| Database integrity | Pass |
| Backend production build | Pass |

### 5.2 Security and defect verification

Both full npm audits returned exit code 0 and zero reported vulnerabilities on December 17, 2026. The filename scan found no unexpected sensitive files. Five potential matches in environment templates were subsequently reviewed locally. All four manual template security checks passed. The scan does not cover all secret formats or Git history. Windows line-ending warnings were observed without reported whitespace errors.

Intermittent database pool failures recovered following local credential and connection checks; final runtime verification confirmed the development database, restricted application account, UTC timezone, strict SQL mode and five seeded categories. Root cause remains unconfirmed. The frontend provider test synchronization correction passed subsequent regression. The frontend production build passed with a bundle-size warning (619.20 kB JavaScript, 191.40 kB gzip); optimization is deferred to M6.

## 6. Remaining Testing Scope

Production session-expiry behavior, profile cache consistency, distributed rate limiting, full browser E2E automation, accessibility conformance, load testing, code coverage, clean-clone verification and deployment verification remain outstanding. Passing tests do not establish complete security or production readiness. Repository integration and formal milestone closure were completed on December 17, 2026. Verification was based on local testing and developer self-review; no GitHub CI checks or independent peer approval were reported for PR #56.
