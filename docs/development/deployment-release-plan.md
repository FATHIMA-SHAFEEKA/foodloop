# FoodLoop - Deployment and Release Plan

## Release scope

The initial hosted release is a personal portfolio demonstration
using fictional accounts and food listings. It must not be treated
as an operational public food redistribution service.

## Architecture

- Production React frontend served by the Express application.
- Existing versioned REST API under /api/v1.
- Same-origin session cookies and CSRF protection.
- Persistent relational database.
- Persistent listing image storage.
- Account email, notification and expiry workers.
- HTTPS through the deployment environment.

## Hosting configuration

The compiled frontend directory may be configured using
FRONTEND_DIST_DIRECTORY.

Existing separate frontend development remains supported.

## Publication gates

- Confirm hosting account eligibility and zero recurring cost.
- Verify database engine and migration compatibility.
- Configure and verify certificate-based database TLS.
- Validate trusted reverse proxy configuration.
- Preserve image storage across service restarts.
- Configure secure email delivery where supported.
- Store runtime secrets outside source control.
- Verify HTTPS and secure session cookies.
- Confirm database backup and recovery procedures.
- Verify the complete hosted donor and receiver workflow.
- Run automated regression verification before release.

## Current status

The main branch CI baseline passed at commit 1b535bc.

Hosting compatibility, live acceptance testing and cloud
configuration must be verified separately. No hosted deployment
is claimed by this document.
