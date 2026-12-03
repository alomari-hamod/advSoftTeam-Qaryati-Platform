# Qaryati Platform

**A structured, reliable API for documenting Palestinian villages and their cultural, historical, geographical, and socioeconomic heritage.**

Qaryati is a modular backend platform that makes information about Palestinian villages easier to preserve, organize, verify, and access. It provides versioned REST APIs for village profiles, population records, sources, historical events, heritage, landmarks, agriculture, economic activities, and community facilities. The system also includes authentication, role-based access control, and an audit trail for important changes.

> **Project scope:** This repository contains the **backend API**. Swagger/OpenAPI provides an interactive way to explore the available endpoints.

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Quick start: local development](#quick-start-local-development)
- [Run with Docker Compose](#run-with-docker-compose)
- [API reference](#api-reference)
- [Authentication and authorization](#authentication-and-authorization)
- [Database and migrations](#database-and-migrations)
- [Testing and quality assurance](#testing-and-quality-assurance)
- [Documentation](#documentation)
- [Security notes](#security-notes)

## Features

| Area | Capabilities |
| --- | --- |
| **Village management** | Create, read, update, delete, search, sort, and paginate village records |
| **Geography** | Geographical and settlement information, including place search |
| **Population and sources** | Population records and traceable information sources |
| **History and heritage** | Historical events, heritage items, and landmarks |
| **Agriculture and economy** | Crops and economic activities associated with villages |
| **Facilities** | Community facilities linked to village records |
| **Identity and access** | JWT authentication and role-based authorization |
| **Audit and observability** | Audit events, HTTP request correlation, and structured logs |
| **Engineering quality** | Unit, integration, and end-to-end tests; Docker packaging; CI workflow |

## Technology stack

| Layer | Technologies |
| --- | --- |
| Runtime and language | Node.js, TypeScript |
| API framework | NestJS |
| Database | PostgreSQL |
| Database access | Prisma ORM and Prisma Migrate |
| API specification | Swagger / OpenAPI |
| Authentication | JWT, Passport, bcrypt |
| Validation | `class-validator`, `class-transformer` |
| Testing | Jest, Supertest |
| Deployment tooling | Docker, Docker Compose |
| CI | GitHub Actions |

## Architecture

The application is organized into feature modules using NestJS controllers, services, and dependency injection. Prisma provides database access and manages schema migrations.

```mermaid
flowchart LR
    C[API clients] -->|HTTP /api/v1| A[NestJS API]
    A --> AUTH[JWT / RBAC]
    A --> M[Feature modules]
    M --> P[Prisma ORM]
    P --> DB[(PostgreSQL)]
    A --> AUDIT[Audit and request logging]
```

**Primary modules:** `villages`, `geography`, `populations`, `sources`, `history`, `heritage`, `landmarks`, `agriculture`, `economy`, `facilities`, `auth`, `users`, and `audit`.

Read the [architecture guide](docs/architecture.md) for detailed responsibilities, system decisions, and data flows.

## Repository structure

```text
qaryati-backend/
├── src/
│   ├── modules/            # Feature modules: villages, auth, geography, etc.
│   ├── populations/        # Population-related implementation
│   ├── sources/            # Sources and provenance
│   ├── prisma/             # Prisma integration
│   └── common/             # Shared utilities and request logging
├── prisma/
│   ├── schema.prisma       # Data model
│   └── migrations/         # Versioned database migrations
├── test/                   # End-to-end tests
├── docs/                   # Technical documentation and ADRs
├── scripts/                # Administrative and testing helpers
├── performance/            # Performance test scripts and evidence
├── .github/workflows/      # Continuous integration
├── Dockerfile
├── compose.yaml
└── README.md
```

## Quick start: local development

**Prerequisites:** an installed Node.js version compatible with the `engines` field in `package.json`, npm, and a reachable local PostgreSQL instance. The commands below use **Windows PowerShell**, matching the team's development setup.

1. Install dependencies:

   ```powershell
   npm.cmd ci
   ```

2. Create a private `.env` file using `.env.example` as the reference. Supply your own `DATABASE_URL`, JWT configuration, and application port. **Never commit `.env` or real credentials.**

3. Generate the Prisma client and apply committed migrations to the configured database:

   ```powershell
   npx.cmd prisma generate
   npx.cmd prisma migrate deploy
   ```

4. Start the development server:

   ```powershell
   npm.cmd run start:dev
   ```

The API is mounted under `/api/v1`. Swagger is available at `/api/docs` on the configured port; for example, `http://localhost:3001/api/docs` when `PORT=3001`.

> **Database safety:** `prisma migrate deploy` changes the database selected by `DATABASE_URL`. Confirm that it points to the intended local or test database before running the command.

## Run with Docker Compose

The repository includes a Docker-based workflow that starts PostgreSQL, applies migrations, and runs the API. Start Docker Desktop in **Linux-container mode** first.

### 1. Create private Docker credentials

Run this PowerShell snippet **once** from the repository root. It generates random credentials and refuses to overwrite an existing file:

```powershell
@'
const { writeFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
writeFileSync('.env.docker.local', [
  'QARYATI_DOCKER_DB_PASSWORD=' + randomBytes(32).toString('hex'),
  'QARYATI_DOCKER_JWT_SECRET=' + randomBytes(48).toString('hex'),
  '',
].join('\n'), { flag: 'wx', mode: 0o600 });
'@ | node
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls .env.docker.local /inheritance:r /grant:r ("*$($sid):(F)") '*S-1-5-18:(F)'
```

See [.env.docker.example](.env.docker.example) for the environment variable reference. Keep `.env.docker.local` private and reuse it with the same database volume.

### 2. Build and start

```powershell
docker compose --env-file .env.docker.local up --build --detach --wait
docker compose --env-file .env.docker.local ps --all
```

Open [Swagger UI](http://localhost:3001/api/docs) after the API becomes healthy.

### 3. Create an administrator account

Choose a strong password of at least 12 characters, then run:

```powershell
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Administrator password' -AsSecureString)).Password
try {
  docker compose --env-file .env.docker.local exec -T -e ADMIN_EMAIL -e ADMIN_PASSWORD api node scripts/create-admin.cjs
} finally {
  Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
}
```

### 4. Logs and shutdown

```powershell
docker compose --env-file .env.docker.local logs api
docker compose --env-file .env.docker.local down
```

`down` stops the stack without removing its named database volume. Avoid `down --volumes` unless you explicitly intend to delete persisted data.

For deployment verification and operational notes, see the [implementation report](docs/student5-implementation-report.md) and [testing report](docs/student5-testing-report.md).

## API reference

- **Base path:** `/api/v1`
- **Interactive documentation:** `/api/docs`
- **API reference:** [docs/api.md](docs/api.md) · **Four-module details:** [docs/modules-api.md](docs/modules-api.md)

Swagger describes the currently registered endpoints and DTOs. Use it as the main interactive API reference, with the module guide for additional examples and behavior notes.

## Authentication and authorization

The API uses **JWT-based authentication** and **role-based access control (RBAC)**. Public read endpoints and protected write endpoints have different requirements; inspect Swagger and controller annotations for the exact rules of each endpoint.

Administrative operations, audit access, and write actions should be performed only with appropriately authorized accounts. See the [Student 3 security and content handoff](docs/student3-handoff.md) for more implementation detail.

## Database and migrations

Database models are defined in [`prisma/schema.prisma`](prisma/schema.prisma), and schema changes are tracked under [`prisma/migrations/`](prisma/migrations/).

```powershell
npx.cmd prisma migrate status
npx.cmd prisma generate
```

To apply committed migrations to an **intended** database:

```powershell
npx.cmd prisma migrate deploy
```

The project maintains relationships between villages, names/aliases, sources, population, historical and cultural records, agricultural data, economic activities, facilities, users, and audit events.

## Testing and quality assurance

| Check | Command |
| --- | --- |
| TypeScript compilation check | `npx.cmd tsc --noEmit --project tsconfig.build.json` |
| Unit tests | `npm.cmd test -- --runInBand` |
| End-to-end tests | `npm.cmd run test:e2e -- --runInBand` |
| Isolated PostgreSQL integration + E2E | `node --env-file=.env scripts/test-isolated-db.cjs` |

**Most recent local verification (December 2026):** TypeScript passed; **101 unit tests**, **1 PostgreSQL integration test**, and **130 end-to-end tests** passed. One additional unit/integration-gated test was skipped in the normal unit run. These numbers are a recorded result, not a guarantee for future revisions.

The isolated database script requires a local PostgreSQL instance, a valid `.env`, and permission to create a temporary database. It creates a new test database, applies migrations, and executes integration and end-to-end tests without targeting the primary application database. The generated database remains until explicitly cleaned up.

Performance benchmark evidence and methodology are documented in [docs/performance-report.md](docs/performance-report.md).

## Documentation

| Resource | Purpose |
| --- | --- |
| [System architecture](docs/architecture.md) | Design and technical overview |
| [Database design & ERD](docs/database.md) | Prisma schema, relationships and data dictionary |
| [REST API reference](docs/api.md) | Endpoints, authentication, usage examples |
| [Installation and setup](docs/setup.md) | Local and Docker setup instructions |
| [Testing and QA](docs/testing.md) | Test strategy and recorded verification results |
| [API modules](docs/modules-api.md) | Module endpoint reference |
| [Student 3 handoff](docs/student3-handoff.md) | Authentication and village-content decisions |
| [Student 4 integration](docs/student4-integration-report.md) | Geography, agriculture, economy, facilities |
| [Student 4 testing](docs/student4-testing-report.md) | Validation and test evidence |
| [Student 5 implementation](docs/student5-implementation-report.md) | Auditing, observability, deployment |
| [Student 5 testing](docs/student5-testing-report.md) | Operational and integration verification |
| [Performance report](docs/performance-report.md) | Load-testing methodology and results |
| [Architecture decisions](docs/adr/) | Recorded technical decisions (ADRs) |
| [Database diagrams](docs/erd/) | ERD assets and data-model documentation |

## Security notes

- Never commit `.env`, `.env.docker.local`, database passwords, JWT secrets, or tokens.
- Use separate credentials and databases for development, testing, and deployments.
- Keep migrations versioned and review their impact before applying them to real data.
- Review dependency security advisories before upgrading packages; major upgrades require compatibility testing.
- Use pull requests and CI checks to review changes before merging them into `develop`.

---

**Qaryati Platform** — preserving village knowledge through structured, source-aware digital records.
