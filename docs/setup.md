# Qaryati Platform — Installation and Setup Guide

> **Scope:** Integrated NestJS backend. This guide covers local Windows/PowerShell development and the repository's Docker Compose workflow.
>
> **Source of truth:** The repository's `package.json`, `.env.example`, `.env.docker.example`, Prisma schema, Docker Compose configuration, and root `README.md`. Actual environment values are machine-specific and must not be committed.

## Contents

1. [Overview](#1-overview)
2. [Prerequisites](#2-prerequisites)
3. [Repository checkout](#3-repository-checkout)
4. [Local development setup](#4-local-development-setup)
5. [Docker Compose setup](#5-docker-compose-setup)
6. [Create an administrator](#6-create-an-administrator)
7. [Verify the installation](#7-verify-the-installation)
8. [Available npm scripts](#8-available-npm-scripts)
9. [Troubleshooting](#9-troubleshooting)
10. [Configuration and security guidelines](#10-configuration-and-security-guidelines)
11. [Related documentation](#11-related-documentation)

## 1. Overview

Qaryati is a TypeScript/NestJS REST API for maintaining structured information about Palestinian villages. The integrated backend uses PostgreSQL for persistence and Prisma for schema management and data access.

The API uses the global prefix `/api/v1`. The integrated Docker configuration documents Swagger at `http://localhost:3001/api/docs`; when running the Node.js application locally on its default port, the corresponding URL is typically `http://localhost:3000/api/docs`, provided that the port has not been changed.

Two supported workflows are described:

| Workflow | Best suited for | Database | API process |
| --- | --- | --- | --- |
| Local development | Editing and debugging in VS Code | Reachable PostgreSQL instance | `npm.cmd run start:dev` |
| Docker Compose | Reproducible integrated startup | Private PostgreSQL Compose service | Compose `api` service |

**Do not mix the two sets of environment files.** `.env` configures local Node.js execution; `.env.docker.local` is for the Compose stack.

## 2. Prerequisites

### Local development

- Git, for cloning and updating the project.
- Node.js and npm. The integration was verified in a Node.js 24 environment; use the repository's supported version if it declares a specific one.
- PostgreSQL, reachable from the machine (locally installed or run in Docker). The Prisma schema targets PostgreSQL, and the project's architecture documentation specifies PostgreSQL 16.
- VS Code (recommended, not required).
- Docker Desktop if PostgreSQL will be provided by a container.

Verify your tools in PowerShell:

```powershell
git --version
node --version
npm.cmd --version
```

For Docker-based work, also check:

```powershell
docker --version
docker compose version
```

In Windows PowerShell, this guide uses `npm.cmd` and `npx.cmd` to avoid potential PowerShell script-execution-policy errors with the `npm.ps1` and `npx.ps1` shims.

## 3. Repository checkout

Clone the project:

```powershell
git clone https://github.com/alomari-hamod/advSoftTeam-Qaryati-Platform.git
```

Open the backend project directory that contains `package.json`, `prisma/`, and `src/` in VS Code. Depending on the checkout layout, the application may be in a nested `qaryati-backend` directory.

```powershell
code .
```

**Before continuing:** make sure the current folder is the application's repository root; the commands below assume `package.json` is in the working directory.

## 4. Local development setup

### 4.1 Install dependencies

```powershell
npm.cmd ci
```

`npm ci` installs the versions locked in `package-lock.json`. If the repository does not provide that lockfile, use `npm.cmd install` instead.

### 4.2 Configure the local environment

Create a private `.env` from the repository's example if the file does not already exist:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Then open `.env` in VS Code and fill in the settings **listed in `.env.example`**. Do not replace an existing working `.env` file blindly.

At minimum, Prisma needs a valid `DATABASE_URL` pointing to the PostgreSQL database used by this local application. Authentication and other components may require additional values documented in `.env.example`; follow that template rather than inventing configuration names or defaults.

> **Security:** Never paste a real database URL, JWT secret, administrator password, or full `.env` contents into a Git commit, an issue, or a report.

### 4.3 Prepare PostgreSQL

Start the PostgreSQL server or container that corresponds to the connection URL in `.env`. The database and account referenced by `DATABASE_URL` must exist and allow the required migrations. The application and Prisma CLI need access to that same server.

If using Docker Desktop for a PostgreSQL container, ensure Docker Desktop is running before proceeding. Starting the full Compose stack is an **alternative** to local development, not a prerequisite for every local installation.

### 4.4 Generate the Prisma Client

```powershell
npm.cmd run prisma:generate
```

This runs the repository's `prisma generate` script, producing the client for the current `prisma/schema.prisma`.

### 4.5 Apply versioned database migrations

```powershell
npm.cmd run db:migrate
```

This runs `prisma migrate deploy` against the database specified by the local environment. It applies **existing** migrations; it is not a command for creating a new migration.

Review migration status when needed:

```powershell
npx.cmd prisma migrate status
```

Avoid `prisma migrate reset` on a database containing data you want to preserve: it is destructive.

### 4.6 Start the application

```powershell
npm.cmd run start:dev
```

NestJS starts in watch mode and rebuilds after source changes. Leave this terminal running while testing the API. Stop the process with `Ctrl + C`.

For a compiled application:

```powershell
npm.cmd run build
npm.cmd run start:prod
```

The production script runs `node dist/main`; run the build first.

### 4.7 Access the API

For a local application using the default port `3000`:

- API prefix: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/api/docs`

If the `PORT` environment variable changes, use the configured port instead. API endpoints and required authorization are detailed in [API Documentation](api.md).

## 5. Docker Compose setup

The integrated repository provides a Compose stack for the backend and its PostgreSQL dependency. Docker Desktop should be running in Linux-container mode.

### 5.1 Create a private Docker environment file

Use the **secure, non-overwriting generator** documented in the root [README](../README.md#run-the-integrated-backend-with-docker-compose). It creates `.env.docker.local` with randomly generated database and JWT credentials and restricts Windows access to the file.

Use `.env.docker.example` as a reference for configuration names, and retain the same `.env.docker.local` whenever you reuse the existing Docker database volume.

Do **not** commit `.env.docker.local` or copy credentials from documentation examples.

### 5.2 Build and start services

```powershell
docker compose --env-file .env.docker.local up --build --detach --wait
```

The integrated startup workflow waits for PostgreSQL, applies the versioned Prisma migrations, and starts the API if the required services are ready, as documented in the repository README.

Inspect service status:

```powershell
docker compose --env-file .env.docker.local ps --all
```

### 5.3 Access the containerized API

- Swagger UI: `http://localhost:3001/api/docs`
- API prefix: `http://localhost:3001/api/v1`

These addresses reflect the **documented integrated Compose mapping**. If the Compose configuration is customized, use its configured host port.

### 5.4 Inspect logs

```powershell
docker compose --env-file .env.docker.local logs api
```

The application writes structured request logs, including request-correlation information. See [Architecture](architecture.md) and the [Student 5 implementation report](student5-implementation-report.md).

### 5.5 Stop services while preserving data

```powershell
docker compose --env-file .env.docker.local down
```

This stops and removes the stack's containers and network. It does **not** request volume removal. Avoid adding `--volumes` unless you deliberately want to delete persisted Compose volume data.

## 6. Create an administrator

A first administrator can be created with the existing helper script, once the database is running and migrated. Choose a strong, unique password of at least 12 characters, consistent with the root README.

**For the Compose deployment**, use the example in the root [README](../README.md#run-the-integrated-backend-with-docker-compose), which passes `ADMIN_EMAIL` and `ADMIN_PASSWORD` to `node scripts/create-admin.cjs` within the `api` container without writing them to a tracked file.

**For local Node.js execution**, the repository exposes:

```powershell
npm.cmd run admin:create
```

The script executes `node --env-file=.env scripts/create-admin.cjs`. Supply the required `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables securely in the current process environment before invoking it; clear them afterward. Never add administrator credentials to version-controlled files.

## 7. Verify the installation

Verify the application's build and type correctness:

```powershell
npx.cmd tsc --noEmit --project tsconfig.build.json
```

Execute unit tests:

```powershell
npm.cmd test -- --runInBand
```

Execute end-to-end tests with a reachable, appropriately configured PostgreSQL test environment:

```powershell
npm.cmd run test:e2e -- --runInBand
```

Optional code-quality checks:

```powershell
npm.cmd run lint
npm.cmd run test:cov
```

**Verified integration checkpoint (December 3, 2026):** TypeScript compilation completed without errors, 101 unit tests passed (with one unit test skipped), an isolated Prisma integration test passed, and all 130 E2E tests passed across seven suites after applying the outstanding migrations. These are recorded test results, not a guarantee that every future environment will produce identical numbers.

For detailed tests and database-isolation notes, see [Testing Report](student5-testing-report.md) and [Architecture](architecture.md).

## 8. Available npm scripts

The following commands come from the inspected `package.json` scripts:

| Script | Underlying action | Use |
| --- | --- | --- |
| `npm.cmd run build` | `nest build` | Compile the NestJS backend |
| `npm.cmd run deploy` | `nest deploy` | Nest CLI deployment workflow; configure before using |
| `npm.cmd run start` | `nest start` | Start the application |
| `npm.cmd run start:dev` | `nest start --watch` | Local development with file watching |
| `npm.cmd run start:debug` | `nest start --debug --watch` | Development with debugging |
| `npm.cmd run start:prod` | `node dist/main` | Start the compiled output |
| `npm.cmd run lint` | `oxlint --type-aware src/ test/` | Type-aware linting |
| `npm.cmd run format` | `prettier --write "src/**/*.ts" "test/**/*.ts"` | **Modify** source and test formatting |
| `npm.cmd test` | Jest with VM Modules enabled | Unit test suite |
| `npm.cmd run test:watch` | Jest watch mode | Rerun tests on changes |
| `npm.cmd run test:cov` | Jest coverage mode | Generate test coverage |
| `npm.cmd run test:debug` | Jest debugger | Investigate tests |
| `npm.cmd run test:e2e` | Jest E2E config | HTTP integration tests |
| `npm.cmd run prisma:generate` | `prisma generate` | Regenerate Prisma Client |
| `npm.cmd run db:migrate` | `prisma migrate deploy` | Apply committed database migrations |
| `npm.cmd run admin:create` | `node --env-file=.env scripts/create-admin.cjs` | Create an administrator |

**Note:** `npm.cmd run format` rewrites matched files, and `npm.cmd run deploy` may perform deployment actions depending on CLI configuration. Do not run them only to verify installation.

## 9. Troubleshooting

### PowerShell blocks `npm.ps1`

Use the `.cmd` shim shown throughout this guide (`npm.cmd` / `npx.cmd`) rather than changing the machine-wide execution policy.

### Prisma cannot reach PostgreSQL

Confirm PostgreSQL is running, `.env` targets the intended host/port/database, and the configured credentials have the needed permissions. For a Docker-hosted database, verify Docker Desktop and the container are up.

### E2E tests return unexpected `500` responses after pulling new code

Check whether migrations are pending:

```powershell
npx.cmd prisma migrate status
```

If pending migrations are reported **and you have confirmed the intended database connection**, apply the repository's migrations:

```powershell
npm.cmd run db:migrate
```

This resolved a local audit/village E2E mismatch during the final integration checkpoint. Always check the target database before applying migrations.

### Swagger is not available

Check that the API is running, verify the configured `PORT` or Compose host mapping, and use `/api/docs` rather than `/api/v1/docs` for the documented Swagger route.

### Port is already in use

Identify the other process/container bound to the requested port, then stop it or configure a different API port. Avoid starting both local and Compose APIs on the same host port without checking port mappings.

### Docker Compose refuses to start

Verify Docker Desktop is running, `.env.docker.local` exists, and the Compose command is executed from the correct project root. Review service status and logs to identify which dependency failed.

## 10. Configuration and security guidelines

- Treat `.env`, `.env.docker.local`, database URLs, JWT secrets, and administrator passwords as private.
- Use the committed example files to explain **variable names**, not to publish actual values.
- Use strong, distinct secrets for each environment; do not reuse development credentials in production.
- Apply committed Prisma migrations rather than editing the database schema manually.
- Back up important database contents before changes or migrations in non-disposable environments.
- Review `git status` before pushing to ensure no environment or generated secrets are staged.
- Never expose database ports or Swagger interfaces publicly without an intentional security configuration.
- Keep the root README and this document synchronized when application startup scripts or container ports change.

## 11. Related documentation

- [Project README](../README.md)
- [System Architecture](architecture.md)
- [API Reference](api.md)
- [Database Design and ERD](database.md)
- [Domain API Guide](modules-api.md)
- [Student 3 Handoff](student3-handoff.md)
- [Student 5 Implementation Report](student5-implementation-report.md)
- [Student 5 Testing Report](student5-testing-report.md)
- [Performance Report](performance-report.md)

---

*Document prepared from the inspected project scripts, user-provided repository documentation, and verified local integration results. Confirm environment-specific values against the files in the checked-out repository before deployment.*
