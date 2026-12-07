
# ADR-001: Monorepo Repository Strategy

## Status

Accepted

## Date

2026-12-04

## Context

FoodLoop is an independent full-stack software engineering
project consisting of a responsive frontend, backend REST
API, relational database integration, automated tests,
technical documentation and deployment configuration.

A repository organization strategy is required to support
maintainable development, version control, feature-based
implementation and AI-assisted engineering.

## Alternatives Considered

### Option 1: Monorepo

Maintain the frontend, backend, documentation and
supporting configuration within a single Git repository.

### Option 2: Multi-repository

Maintain separate Git repositories for the frontend,
backend and other application components.

## Decision

FoodLoop will adopt a monorepo repository strategy.

The frontend and backend will be maintained as separate
application directories within the same Git repository.

Each application will maintain its own dependencies,
configuration and build process where appropriate.

## Rationale

- Simplifies repository management for an independent
  developer.
- Supports coordinated frontend and backend changes.
- Maintains centralized technical documentation.
- Enables a unified product backlog and issue tracker.
- Provides relevant cross-layer context for AI-assisted
  development.
- Simplifies repository navigation and portfolio review.
- Supports integrated testing and CI/CD workflows.

## Consequences

### Positive

- Centralized version control and development history.
- Easier coordination of full-stack feature changes.
- Consistent project documentation.
- Reduced repository management overhead.

### Trade-offs

- Repository size may increase as the project grows.
- CI/CD workflows may require path-based filtering.
- Clear boundaries must be maintained between applications.
- Repository-level access applies to both applications.

## Implementation Guidelines

- Maintain separate frontend and backend directories.
- Keep application responsibilities clearly separated.
- Exclude dependencies, secrets and generated artifacts
  from version control.
- Maintain architecture decisions in docs/decisions/.
- Support independent application deployment.
- Introduce additional shared packages only when justified.

## Review Conditions

Reconsider this decision if FoodLoop develops substantially
different team ownership, access control requirements or
independent repository lifecycle requirements.

## Decision Ownership

FoodLoop Project Developer

## Subsequent Architecture Refinement

The monorepo strategy remains accepted.

The initial application folder structure has been refined through the detailed system architecture.

The frontend uses a feature-oriented React application structure with shared components and services.

The backend uses a feature-based modular monolith, with routes, controllers, validation, business logic and data access organized within the relevant domain modules.

The current application structure is defined in:

- [Application Structure](../architecture/07-application-structure.md)
- [Architecture Baseline](004-architecture-baseline.md)

These documents take precedence over the preliminary folder structure presented in this ADR.
