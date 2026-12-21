# FoodLoop - Claims, Reservations and Pickup

## 1. Implementation status

Milestone: M3 - Claims, Reservations and Pickup

Backend implementation: Complete

Backend automated verification: Passed

Frontend implementation: Pending

## 2. Implemented capabilities

- Partial quantity reservations.
- Multiple receivers reserving the same listing.
- Receiver reservation history and status filtering.
- Authorized reservation details.
- Receiver reservation cancellation.
- Private pickup information retrieval.
- Six-digit pickup credentials.
- Donor pickup verification.
- Verification attempt limits.
- Session-bound collection authorization.
- Atomic collection confirmation.
- Inventory reconciliation and listing completion.
- Transaction rollback and safe retries.

## 3. REST API endpoints

All endpoints use the /api/v1 prefix.

| Method | Endpoint | Authorized role |
| --- | --- | --- |
| POST | /claims | Receiver |
| GET | /claims/me | Receiver |
| GET | /claims/:id | Authorized receiver or donor |
| POST | /claims/:id/cancel | Owning receiver |
| GET | /claims/:id/pickup-code | Owning receiver |
| POST | /pickup/verify | Owning donor |
| POST | /claims/:id/collect | Owning donor |

## 4. Reservation lifecycle

RESERVED reservations may transition to COLLECTED,
CANCELLED or EXPIRED according to business rules.

Automatic expiry processing is scheduled for M4.

Elapsed pickup deadlines are already enforced by
the relevant M3 operations.

## 5. Inventory integrity

The following invariant must be preserved:

totalQuantity = availableQuantity + reservedQuantity
                + collectedQuantity + unavailableQuantity

Reservation creation transfers available inventory
to reserved inventory.

Receiver cancellation restores eligible reserved
inventory to available inventory.

Collection transfers reserved inventory to collected
inventory.

A listing becomes COMPLETED when its entire quantity
has been collected and no reserved quantity remains.

## 6. Transaction and concurrency controls

- Database transactions protect multi-record mutations.
- Listing rows are locked before reservation rows.
- Active reservation rows are locked deterministically.
- Inventory is checked before mutation.
- Database uniqueness prevents duplicate active claims.
- Collection uniqueness prevents duplicate collections.
- Idempotency protects reservation creation,
  cancellation and collection confirmation.
- Failed transactions roll back their idempotency records.

## 7. Pickup credential security

- Cryptographically generated six-digit codes.
- HMAC-SHA256 verification digests.
- AES-256-GCM encrypted credential storage.
- Reservation-bound authenticated encryption.
- Separate encryption and digest keys.
- Timing-safe digest comparison.
- Expiration and invalidation checks.
- Temporary verification attempt restrictions.
- Collection authorization bound to the verified session.
- Credential consumption after successful collection.
- Private pickup responses prevent HTTP caching.

## 8. Environment configuration

Required production variables:

- PICKUP_ENCRYPTION_KEY
- PICKUP_DIGEST_KEY

Both keys must contain 64 hexadecimal characters
representing independent 32-byte keys.

Actual secrets must never be committed to Git.

Production configuration rejects missing, malformed
or identical pickup keys.

Key rotation and deployment secret management remain
release preparation responsibilities.

## 9. Auditability

Reservation creation, cancellation, verification
and collection operations generate audit records.

Successful business mutations and their associated
audit records are committed transactionally.

Failed pickup verification attempts are persisted
for verification security enforcement.

## 10. Remaining work

- Receiver reservation frontend.
- Donor verification and collection frontend.
- Browser-based end-to-end verification.
- Automatic listing and reservation expiry.
- Notifications.
- Production deployment and runtime smoke testing.
- Operational secret rotation strategy.
