# ADR-002: Git Branching and Commit Strategy

## Status

Accepted

## Context

FoodLoop requires a consistent version control workflow that supports incremental development, isolated changes, requirements traceability, code review, automated testing and future continuous integration.

The project is developed independently using an Agile-inspired and AI-assisted engineering approach.

## Decision

FoodLoop adopts GitHub Flow as its primary branching strategy and Conventional Commits as its commit message convention.

The main branch represents stable, integrated application code. Development work is performed through short-lived branches associated with specific GitHub issues where applicable.

## Branch Naming Convention

- `feature/<issue-number>-<description>`
- `fix/<issue-number>-<description>`
- `hotfix/<issue-number>-<description>`
- `refactor/<issue-number>-<description>`
- `docs/<issue-number>-<description>`
- `test/<issue-number>-<description>`
- `chore/<issue-number>-<description>`

Standalone maintenance and documentation branches may omit the issue number when no associated issue exists.

## Commit Convention

Commit messages follow the format:

`type(scope): description`

Supported types include feat, fix, docs, style, refactor, test, chore, build, ci and perf.

Commits should be focused, descriptive and logically related.

## Development Workflow

1. Select a prioritized GitHub issue.
2. Review its requirements and acceptance criteria.
3. Update the project board status.
4. Create a short-lived development branch.
5. Plan and implement the required changes.
6. Review AI-generated code where applicable.
7. Execute relevant validation and testing.
8. Commit and push the changes.
9. Create a pull request referencing the associated issue.
10. Perform a documented code review or self-review.
11. Merge changes after satisfying applicable quality requirements.
12. Update issue status and project documentation.

## Quality Requirements

- Application changes must be reviewed before merging.
- Applicable acceptance criteria must be satisfied.
- Relevant tests must pass.
- Secrets and sensitive information must not be committed.
- AI-generated code must be understood and validated by the developer.
- Implementation and testing claims must be supported by evidence.

## Alternatives Considered

### Git Flow

Provides structured development and release branches but introduces additional complexity for an independently developed web application.

### Trunk-Based Development

Supports frequent integration but requires strong automated testing and disciplined integration practices.

## Rationale

GitHub Flow provides a lightweight and traceable development process suitable for FoodLoop's scope, repository structure and planned deployment workflow.

## Consequences

Benefits include isolated development, clearer change history, improved traceability and compatibility with automated CI/CD workflows.

The approach requires disciplined branch management, focused commits and consistent pull request reviews.

## Review Conditions

This decision may be reconsidered if FoodLoop introduces multiple development teams, complex release schedules or additional production environments.