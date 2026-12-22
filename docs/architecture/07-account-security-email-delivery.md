# FoodLoop - Account Security and Email Delivery Architecture

## 1. Overview

FoodLoop provides account security capabilities for donor and receiver
accounts, including email verification, password recovery, password
reset and authenticated password change.

The system separates account mutations from external email delivery
through a persistent database-backed queue.

This architecture improves delivery resilience and reduces the
dependency of authentication requests on external SMTP availability.

## 2. Security Objectives

- Protect account credentials and security tokens.
- Prevent unauthorized account mutations.
- Prevent token replay and expired token consumption.
- Reduce account enumeration through generic recovery responses.
- Preserve atomicity across account security operations.
- Revoke existing sessions after password changes and resets.
- Support recoverable email delivery after process interruption.
- Avoid exposing sensitive values through application logs.

## 3. Account Security Lifecycle

### 3.1 Registration

Account creation and initial email verification job creation occur
within the same database transaction.

Registration does not require synchronous SMTP delivery.

### 3.2 Email Verification

Verification tokens are associated with the intended account and
token purpose.

The token repository validates token state and expiration before
allowing consumption.

Successful verification updates the account verification state.

### 3.3 Password Recovery

The public recovery endpoint creates an email job for both known
and unknown email addresses and returns a generic response.

Account lookup and token preparation occur asynchronously.

Unknown, disabled or otherwise ineligible accounts cannot receive
a newly issued recovery token.

An unprepared recovery job is discarded when the account was
updated after the job was created.

This is a conservative stale-request protection policy.

The design reduces account-enumeration opportunities but does not
establish perfectly identical response timing.

### 3.4 Password Reset and Change

The system uses account-level transaction coordination to protect
credential changes and account token consumption.

Password reset and authenticated password change update the
password hash and revoke existing sessions.

A password change notification is persisted within the same
transaction as the account mutation.

Authenticated password changes require current-password
validation and CSRF protection.

The frontend requires the user to sign in again following a
confirmed password change.

### 3.5 Session Creation

Login verifies credentials before acquiring the account lock.

The current account state and password hash are checked again
inside the transaction before creating a session.

This prevents a verified but outdated credential snapshot from
creating a new session after a concurrent password change.

## 4. Security Token Protection

Account security tokens are generated using cryptographically
secure randomness.

The account token repository stores SHA-256 token digests rather
than directly storing raw reusable tokens.

Token purposes are separated between email verification and
password recovery.

Consumption requires an active account, a matching token purpose,
an unexpired token and an unused, non-invalidated token.

Token issuance invalidates superseded eligible tokens and enforces
an account-level issuance cooldown.

The email delivery queue may temporarily retain encrypted raw
token material so delivery retries can reuse the original token.

## 5. Persistent Email Queue

### 5.1 Job Types

- EMAIL_VERIFICATION
- PASSWORD_RECOVERY
- PASSWORD_CHANGED

### 5.2 Job States

| State | Meaning |
| --- | --- |
| PENDING | Available for processing or scheduled retry |
| PROCESSING | Claimed by a worker through a processing lease |
| DELIVERED | Email transport reported successful submission |
| DISCARDED | Job is no longer eligible for delivery |
| FAILED | Retry or expiry policy prevents further processing |

DELIVERED does not guarantee that a recipient received or read
the email.

### 5.3 Queue Policy

| Configuration | Value |
| --- | --- |
| Worker interval | 5 seconds |
| Worker batch size | 10 |
| Maximum attempts | 5 |
| Processing lease | 120 seconds, bounded by job expiry |
| Initial retry delay | 15 seconds |
| Retry strategy | Exponential backoff |
| Recovery job lifetime | 15 minutes |
| Verification job lifetime | 60 minutes |
| Password change notice lifetime | 24 hours |
| Terminal record retention | 7 days |

Queue lifetimes are distinct from the account token validity
policy.

### 5.4 Concurrency and Crash Recovery

Workers claim eligible jobs using conditional database updates
and unique processing lease identifiers.

Lease ownership is checked before completing a job.

Abandoned processing jobs can become eligible again after their
lease expires, subject to the retry and expiration policies.

Token issuance and encrypted payload preparation occur within
the same transaction.

Prepared tokens may be reused during eligible delivery retries.

## 6. Email Payload Encryption

Pending token-bearing email payloads are protected using
AES-256-GCM authenticated encryption.

The encryption process binds the payload to its intended job
context and key version using authenticated associated data.

The application configuration requires an independent, persistent
email job encryption key.

Relevant environment variables:

- EMAIL_JOB_ENCRYPTION_KEY
- EMAIL_JOB_KEY_VERSION

Actual encryption keys must never be committed to source control.

All active application instances processing the same queue must
use compatible key configuration.

Terminal job transitions remove recipient identifiers, encrypted
payload material, token references and processing lease data.

Completed metadata is eligible for retention cleanup after
seven days.

Recipient email addresses are stored in the queue while needed
for processing. Payload encryption is not equivalent to
encryption of the entire database.

## 7. Email Transport

The application supports:

- Development preview transport.
- Test memory transport.
- Production SMTP transport.

Domain, origin and SMTP configuration are defined through the
backend environment configuration.

Production deployment requires appropriate TLS configuration,
mail credentials and a trusted HTTPS application origin.

Development preview output must not be exposed in production.

## 8. Application Lifecycle

The account email worker starts as part of the application
server lifecycle outside the test environment.

Startup checks that the required queue schema is available.

Shutdown stops accepting new HTTP connections and requests
background worker termination.

The existing shutdown deadline covers HTTP closure, background
worker shutdown and database disconnection.

The database connection is not intentionally closed while normal
worker shutdown remains incomplete.

If the deadline expires, the application may terminate and
abandoned email processing leases become recoverable.

## 9. Frontend Behavior

Confirmed password changes redirect users to the sign-in page.

The application performs a full navigation to remove the previous
in-memory authentication and query state.

Rejected operations retain visible error feedback.

Network failures communicate that the operation outcome could
not be confirmed rather than reporting a false success.

Password fields are cleared after completed API attempts.

The sign-in notice query parameter is informational only and
does not grant authentication or authorization.

## 10. Database Migration

Migration:

20261222170000_account_email_jobs

The migration introduces the persistent account email job table
and queue scheduling, lease, expiry and completion indexes.

The migration has been applied to the local development database
and the isolated test database.

Both schemas were verified as up to date.

## 11. Verification Evidence

Verification date: 2026-12-22.

| Test category | Passed |
| --- | ---: |
| Backend unit tests | 234 |
| Backend integration tests | 404 |
| Frontend unit and component tests | 305 |
| Total | 943 |

Additional verified checks:

- Backend application typecheck.
- Backend test typecheck.
- Backend production compilation.
- Frontend typecheck.
- Frontend production build.
- Development and test database migration status.
- Git working-tree diff verification.

One existing frontend route test failed during a heavily
parallel regression run.

The unchanged test passed independently and during the complete
sequential frontend regression suite.

The sequential verification command is:

    npm run test -- --no-file-parallelism

The recorded results represent successful local automated
verification runs, not an independent security certification.

## 12. Operational Limitations

### 12.1 Email Delivery Guarantees

SMTP is an external operation and cannot be committed atomically
with a MySQL database transaction.

If the transport accepts a message and the application stops
before recording delivery, a later attempt may send a duplicate.

Delivery is retry-based and bounded by job lifetime and attempts.
Exactly-once delivery is not guaranteed.

### 12.2 Key Rotation

Payloads record a key version, but the current configuration
supports a single active encryption key.

Automated multi-key rotation and re-encryption are not implemented.

Planned key rotation requires a controlled deployment procedure
that accounts for outstanding encrypted jobs and backups.

### 12.3 Production Readiness

Real SMTP connectivity and inbox delivery require deployment
environment verification.

Production operations also require:

- Secure secret injection and key management.
- Queue depth, failure and lease monitoring.
- Database backup and restoration testing.
- HTTPS and deployment configuration verification.
- Distributed rate-limit review when horizontally scaling.
- Dependency vulnerability review.
- Manual browser testing of account recovery and security flows.

These activities remain separate from local regression success.

## 13. Security References

- OWASP Forgot Password Cheat Sheet:
  https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html

- OWASP Cryptographic Storage Cheat Sheet:
  https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html

## 14. Implementation Status

Account security functionality and persistent email delivery
are implemented and locally regression-tested.

Production operational validation remains outstanding.
