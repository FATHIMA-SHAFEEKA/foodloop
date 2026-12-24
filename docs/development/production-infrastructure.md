# FoodLoop — Production Infrastructure

## Deployment topology

- React production assets served by Express.
- REST API and frontend share the same HTTPS origin.
- MySQL-compatible relational database.
- Persistent image storage outside the application source.
- Authenticated encrypted SMTP transport.
- Background notification, expiry and account email workers.

## Environment isolation

Development, automated testing, local demonstration and release
environments must use separate database identities.

Release migrations use a dedicated, explicitly configured database.
No release migration command loads development dotenv configuration
or requires a shadow database.

## Transport security

Production database connections verify server certificates.
A plaintext database exception is limited to an explicitly selected
literal loopback connection.

SMTP uses implicit TLS on port 465 and requires STARTTLS on other
configured ports.

Reverse proxies are trusted only when their IP addresses have
been independently verified.

## Production commands

Backend build:

    npm ci
    npm run build:release

Frontend build:

    npm ci
    npm run build

After secure release credentials have been configured and the
database identity verified:

    npm run db:release:deploy
    npm run db:release:status

Backend startup:

    npm start

## Compatibility verification

The original MySQL CI workflow remains in place.
A separate MariaDB 11.4 workflow verifies migrations,
backend and frontend regression, demonstration isolation,
production compilation and browser workflows.

MariaDB compatibility is not confirmed until the workflow passes.

## Portfolio deployment boundaries

Use fictional demonstration data. Do not expose local credentials,
private pickup information, real recipient details or production secrets.

Verify HTTPS, database transport, storage persistence, email delivery,
worker operation and hosted browser acceptance before marking
the application as publicly deployed.

Free hosting limits and eligibility must be confirmed separately.
