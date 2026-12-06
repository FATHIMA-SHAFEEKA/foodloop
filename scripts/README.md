# FoodLoop Project Management Automation

## Overview

This directory contains PowerShell utilities developed to automate the initial configuration of the FoodLoop GitHub repository and project management board.

## Scripts

### import-backlog.ps1

Imports user stories and technical work items from `docs/07-user-stories.md`.

Features:

- Markdown requirements parsing.
- Story ID and priority validation.
- Milestone and label mapping.
- Existing issue detection.
- Preview and explicit creation confirmation.

### configure-project.ps1

Configures Epic, Priority and Story Points fields for the initial GitHub Project backlog.

Features:

- Dynamic project field retrieval.
- Planning metadata validation.
- Repository and issue number matching.
- Single-item test mode.
- Explicit overwrite confirmation.

## Prerequisites

- PowerShell.
- GitHub CLI.
- Authenticated GitHub account with appropriate repository and project permissions.
- Existing FoodLoop repository, labels, milestones and project fields.

## Execution Policy

These scripts are intended for initial project setup rather than continuous synchronization.

The FoodLoop project has already been initialized. Do not execute mutation modes during normal application development.

## Validation Evidence

The initial automation successfully established:

- 34 user stories.
- 14 technical work items.
- 48 GitHub issues.
- 48 configured project items.
- 206 provisional story points.

Both scripts passed PowerShell syntax validation. Basic credential pattern checks returned no matches.

## Known Limitations

- Repository and project configuration are project-specific.
- The scripts assume the original 48-item backlog.
- Project field updates are not atomic across multiple API requests.
- Existing planning estimates may be overwritten after explicit confirmation.
- Automated unit tests have not been implemented.
- Duplicate detection depends on stable story IDs in issue titles.

## AI-Assisted Development

AI was used to assist with script generation, debugging and static code review. The developer executed the scripts, inspected the results and verified the resulting GitHub project configuration.