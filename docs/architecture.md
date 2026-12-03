# Qaryati Platform — System Architecture

> **Technical architecture reference**  
> **Application:** Qaryati Backend  
> **Architectural style:** Modular Monolith with Layered Architecture  
> **Stack:** TypeScript · Node.js · NestJS · Prisma · PostgreSQL

---

## Table of Contents

1. [Purpose and Scope](#1-purpose-and-scope)
2. [Architecture at a Glance](#2-architecture-at-a-glance)
3. [Technology Stack](#3-technology-stack)
4. [Architectural Style and Rationale](#4-architectural-style-and-rationale)
5. [Layers and Responsibilities](#5-layers-and-responsibilities)
6. [Modules and Domain Boundaries](#6-modules-and-domain-boundaries)
7. [Request Lifecycle](#7-request-lifecycle)
8. [Authentication and Authorization](#8-authentication-and-authorization)
9. [Persistence, Provenance, and Consistency](#9-persistence-provenance-and-consistency)
10. [External Integrations](#10-external-integrations)
11. [Observability and Audit Logging](#11-observability-and-audit-logging)
12. [API and Error-Handling Conventions](#12-api-and-error-handling-conventions)
13. [Deployment and Runtime Topology](#13-deployment-and-runtime-topology)
14. [Testing and Quality Assurance](#14-testing-and-quality-assurance)
15. [Repository Organization](#15-repository-organization)
16. [Design Trade-offs and Evolution](#16-design-trade-offs-and-evolution)
17. [Related Documentation](#17-related-documentation)

---

## 1. Purpose and Scope

Qaryati is an API-centric backend for organizing structured, source-backed information about Palestinian villages. The application handles village identity and administration, geographical attributes, historical population records, landmarks, heritage, agriculture, economic activities, facilities, and references.

The architecture is designed to make this information maintainable, verifiable, and accessible through REST endpoints while supporting authenticated editorial workflows.

**This document describes the integrated backend architecture.** It does not assume an existing frontend deployment. For route-by-route examples, see the [API guide](api.md); for the relational schema and ERD, see the [database guide](database.md).

### Architectural goals

- **Maintainability:** clearly separated domain modules and responsibilities.
- **Data integrity:** relational constraints, validation, and controlled writes.
- **Traceability:** sources, verification metadata, audit events, and request correlation.
- **Security:** password hashing, JWT authentication, and role-based authorization.
- **Testability:** automated unit, integration, and end-to-end tests.
- **Operational simplicity:** one deployable API supported by PostgreSQL and Docker Compose.

## 2. Architecture at a Glance

Qaryati uses **one NestJS backend application**, organized into domain-oriented modules that share PostgreSQL through a Prisma data-access layer. The system is a **Modular Monolith**, rather than a set of independently deployed microservices.

### 2.1 System context and deployment boundaries

```mermaid
flowchart TB
    client[API Client / Swagger UI]

    subgraph app[Qaryati Backend - NestJS]
        ingress[HTTP Pipeline\nMiddleware / Guards / Validation]
        domain[Domain Modules\nControllers and Services]
        prisma[Shared Prisma Service]
        obs[Request Logging and Audit]
        ingress --> domain
        domain --> prisma
        domain --> obs
    end

    db[(PostgreSQL)]
    geo[OpenStreetMap Nominatim\nExternal Geocoding]

    client -->|REST / JSON| ingress
    prisma -->|SQL / Transactions| db
    obs -->|Audit records| prisma
    domain -->|Geography search| geo
```

**Reading the diagram:** clients communicate with the API over HTTP; NestJS modules coordinate application behavior; Prisma stores and reads structured data in PostgreSQL. Geography search is the documented external service boundary. The audit and request-logging concerns cross multiple domain operations.

### 2.2 Core architectural decisions

| Area | Decision | Why it matters |
|---|---|---|
| Application boundary | One NestJS deployment | Simplifies local development and deployment |
| Internal organization | Domain modules | Helps five contributors work on distinct responsibilities |
| Separation of concerns | Controller → Service → Data Access | Keeps HTTP concerns separate from business rules |
| Persistence | PostgreSQL + Prisma ORM | Provides relational integrity and migrations |
| Identity and access | JWT + Passport + RBAC | Protects editorial operations |
| Record traceability | Sources + verification + audit logs | Supports review and accountability |
| Runtime packaging | Docker Compose | Reproducible API/database startup |

## 3. Technology Stack

| Component | Technology | Role |
|---|---|---|
| Language | TypeScript | Typed application implementation |
| Runtime | Node.js | Backend JavaScript runtime |
| Web framework | NestJS | Dependency injection, modules, controllers, and providers |
| Database | PostgreSQL | Persistent relational data |
| ORM and migration tooling | Prisma 6.x | Schema modeling, client access, and migrations |
| Target database version | PostgreSQL 16 | Version indicated by the Prisma schema contract |
| Authentication | JWT with Passport | Bearer-token authentication |
| Authorization | NestJS role guards | Role-based access control |
| Validation | DTOs, `class-validator`, `class-transformer` | Request validation and transformation |
| Configuration | `@nestjs/config` + Joi | Environment configuration validation |
| API explorer | Swagger/OpenAPI | Interactive API reference |
| Unit tests | Jest | Isolated behavior tests |
| HTTP E2E tests | Jest + Supertest | Application request/response tests |
| Performance tests | k6 | Read and authenticated write workload measurement |
| Packaging and CI | Docker Compose + backend CI | Local deployment and automated verification |

## 4. Architectural Style and Rationale

### 4.1 Modular Monolith

A **Modular Monolith** has one independently deployed application, but divides code into modules with explicit functional responsibilities. Qaryati's villages, sources, population, authentication, and other domains live inside the same backend process.

This choice reduces the service discovery, distributed transactions, separate deployment pipelines, and inter-service network communication that a microservices design would introduce. For a five-member academic project, the approach balances independent feature development with manageable operational complexity.

### 4.2 Layered Architecture

Within a module, work is separated into API handling, application logic, and persistence:

```mermaid
flowchart LR
    A[Client] --> B[Controller]
    B --> C[Application Service]
    C --> D[Prisma / Data Access]
    D --> E[(PostgreSQL)]
```

This is a **logical responsibility model**. Not every module has a separate repository class: the documented implementation includes services that access a shared Prisma provider directly. The architecture should not imply a repository abstraction that is not present in the codebase.

## 5. Layers and Responsibilities

### 5.1 HTTP and controller layer

Controllers define routes, select request/response shapes, and delegate work to service providers. Example operations include creating a village, listing villages with filters, reading a record, updating fields, and deleting a record.

### 5.2 Application service layer

Services implement business rules and coordinate dependent operations. The village persistence workflow is represented by `VillagesPrismaService` in the existing architecture reference. Other domain services handle their respective records and mappings.

### 5.3 Data access layer

Domain services use the shared Prisma service to access PostgreSQL. The village update/delete implementation uses parameterized row locking around the relevant audit snapshot to maintain appropriate concurrency behavior.

### 5.4 Cross-cutting infrastructure

These concerns span modules rather than belonging to one business domain:

- Request validation and transformation.
- JWT authentication and authorization guards.
- Global HTTP exception handling.
- Request ID propagation and structured request logging.
- Database-backed audit events.
- Environment configuration and Swagger setup.

## 6. Modules and Domain Boundaries

The following are **logical responsibilities** reflected in the existing architecture reference. They do not assert that every row corresponds to a single physical folder or standalone NestJS module.

| Domain | Responsibility | Main data concepts |
|---|---|---|
| Villages | Identity, alternative names, governorates, village listing and discovery | `Village`, `VillageAlias`, `Governorate`, `VillageNeighbor` |
| Population | Historical population data, provenance, and review metadata | `PopulationRecord` |
| Authentication | Sign-in, credential validation, token handling, and access control | JWT, Passport, guards |
| Users | User accounts and role assignments | `User` |
| Geography | Location data and geocoding lookup | Coordinates and physical attributes stored on `Village` |
| History, Landmarks, and Heritage | Historical events, sites, and cultural records | `HistoricalEvent`, `Landmark`, `HeritageItem` |
| Agriculture | Village crop records | `AgricultureItem` |
| Economy | Local industries and professions | `EconomicActivity` |
| Facilities | Schools, clinics, and other public facilities | `Facility` |
| Sources | Data provenance and references | `Source` |
| Audit | Change traceability and actor information | `AuditLog` |

**Important distinction:** geography attributes are stored directly on `Village`; the schema does **not** define a separate `Geography` table. Several domains refer to a shared `Source` record to preserve information provenance.

## 7. Request Lifecycle

A typical protected write request follows the sequence below. The exact ordering of middleware, guards, pipes, and filters is controlled by NestJS configuration; the diagram shows their logical responsibilities rather than a guarantee for every endpoint.

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant H as HTTP Pipeline
    participant G as Auth / Role Guards
    participant V as Controller / DTO Validation
    participant S as Domain Service
    participant P as Prisma
    participant DB as PostgreSQL

    C->>H: HTTP request + optional Bearer JWT
    H->>G: Attach request context / request ID
    G->>G: Authenticate and authorize if required
    alt Access denied
        G-->>C: 401 or 403 response
    else Access permitted
        G->>V: Forward request
        V->>V: Validate and transform input
        V->>S: Invoke business operation
        S->>P: Read or write data
        P->>DB: Parameterized query / transaction
        DB-->>P: Database result
        P-->>S: Persisted record(s)
        opt Audited write
            S->>P: Persist corresponding audit event
            P->>DB: Insert AuditLog in transaction
        end
        S-->>V: Application result
        V-->>C: HTTP JSON response
    end
```

**Examples:**

- `GET /api/v1/villages`: search/filter/read village data.
- `POST /api/v1/villages`: validate input, enforce access rules, persist data, and record applicable audit information.
- `PATCH /api/v1/villages/:id`: check the target, update it, and maintain traceability.

For detailed route contracts and payloads, consult [API Documentation](api.md) and [Module API Guide](modules-api.md).

## 8. Authentication and Authorization

### 8.1 Authentication

Passport verifies bearer JWTs and resolves an active user account. The stored password representation is a **bcrypt hash**, not plaintext. API consumers include a token in the `Authorization: Bearer <token>` header when calling protected routes.

### 8.2 Role-based access control

The database defines the following roles:

| Role | Intended access scope |
|---|---|
| `ADMIN` | Administrative actions and restricted audit access |
| `EDITOR` | Authorized content creation and updates |
| `REVIEWER` | Review-oriented workflows according to route-specific guards |
| `VIEWER` | Read-oriented access according to route-specific guards |

Permissions are **endpoint-specific**. For the geography, agriculture, economy, and facilities API described in [the existing module guide](modules-api.md): `GET` is public; `POST` and `PATCH` require `ADMIN` or `EDITOR`; and `DELETE` requires `ADMIN`. Do not generalize this matrix to unrelated endpoints without inspecting their guards.

### 8.3 Security boundaries

- The backend validates and transforms HTTP input before application operations.
- Authenticated endpoints require a valid token and an eligible role.
- The audit API is restricted to administrators in the documented implementation.
- Database credentials and token secrets belong in private environment files, **not** committed documentation.

See [Student 3 Authentication Handoff](student3-handoff.md) for implementation-specific details.

## 9. Persistence, Provenance, and Consistency

### 9.1 Relational model

The shared Prisma schema defines the relational contract for villages, population, sources, cultural content, community data, users, and audit logs. Primary keys are generally UUIDs; associations use explicit foreign keys.

A full schema-level ERD and the field definitions belong in [Database Documentation](database.md). The schema itself is maintained in [`prisma/schema.prisma`](../prisma/schema.prisma).

### 9.2 Data provenance and verification

Population records reference a specific source. The schema allows **different sources for the same village and reference year**, while keeping `(villageId, referenceYear, sourceId)` unique. Relevant record statuses include `PENDING`, `VERIFIED`, `DISPUTED`, and `REJECTED`.

Source references also appear on village aliases, historical events, landmarks, heritage items, agriculture, and economic activities. Optional provenance references are not equivalent to validated truth; the application exposes provenance for review.

### 9.3 Transactions and audit events

The existing module documentation states that geography, agriculture, economy, and facilities write operations use database transactions and audit logging. The architecture also describes row locking for selected village update/delete operations to coordinate the record snapshot and change.

The `AuditLog` schema records the actor where known, entity type, entity ID, action, optional before/after JSON, request ID, and creation timestamp. Supported action values include `CREATE`, `UPDATE`, `DELETE`, `ARCHIVE`, `VERIFY`, and `CONFLICT`.

## 10. External Integrations

Geography lookup uses **OpenStreetMap Nominatim** as an external geocoding provider. Results depend on an external service and can change over time. Searching does not automatically persist data: an authorized user selects coordinates and submits a separate save operation.

```mermaid
flowchart LR
    A[API Client] -->|Geography search request| B[Geography Controller]
    B --> C[Geography Service]
    C -->|Geocoding query| D[OpenStreetMap Nominatim]
    D -->|Candidate matches| C
    C --> B
    B -->|Search results| A
    A -.->|Separate authorized save| E[Geography write endpoint]
    E --> F[(Village fields in PostgreSQL)]
```

As documented, external lookup failures may surface as `503 Service Unavailable`. Service availability and results should not be assumed when the provider is unreachable.

## 11. Observability and Audit Logging

Qaryati records operational metadata so individual requests can be investigated and linked to relevant data changes.

### 11.1 Request logging and correlation

HTTP middleware attaches a request identifier, and application logs use structured JSON output. Where a write creates an audit event, the request ID can connect the operational log entry with the corresponding database change.

### 11.2 Audit vs. application logs

| Mechanism | Main purpose | Storage |
|---|---|---|
| Application/request logging | Investigate HTTP operations and failures | JSON application logs |
| Audit logging | Trace changed data, action type, and actor | PostgreSQL `AuditLog` |

Audit records support accountability, but do not replace application metrics or a full production monitoring stack. See the [Student 5 Implementation Report](student5-implementation-report.md) for exact behavior.

## 12. API and Error-Handling Conventions

### 12.1 REST interface

- **Global API prefix:** `/api/v1`
- **OpenAPI/Swagger route:** `/api/docs`
- **Typical payload format:** JSON
- **Identifiers:** UUIDs for domain records

The standard village routes are:

| Method | Path | Intent |
|---|---|---|
| `POST` | `/api/v1/villages` | Create a village |
| `GET` | `/api/v1/villages` | List/search villages |
| `GET` | `/api/v1/villages/:id` | Read a village |
| `PATCH` | `/api/v1/villages/:id` | Update a village |
| `DELETE` | `/api/v1/villages/:id` | Delete a village |

Village lists support filtering/search, sorting, and optional pagination as described by the existing project documentation.

### 12.2 Input validation and standardized errors

DTOs and NestJS `ValidationPipe` validate input. A global HTTP exception filter standardizes error response information such as status code, message, error classification, path, and timestamp.

Common HTTP codes in the module API reference include `200`, `201`, `400`, `401`, `403`, `404`, `409`, and, for geography provider failures, `503`. The **exact error JSON shape** should be taken from the live Swagger specification or route tests rather than inferred from these conceptual fields.

## 13. Deployment and Runtime Topology

### 13.1 Docker Compose

The repository supports an integrated Docker Compose stack with an API service and PostgreSQL service. The documented startup flow waits for PostgreSQL, applies Prisma migrations, and starts the API.

```mermaid
flowchart TB
    U[Developer / API Consumer]
    subgraph D[Docker Compose]
        API[NestJS API Container]
        PG[(PostgreSQL Container + Volume)]
        API -->|Prisma queries| PG
    end
    U -->|HTTP| API
```

The existing README describes the Docker deployment and private credential generation; follow it instead of storing passwords in documentation:

- [Repository README](../README.md) — Docker setup, startup, administrator bootstrap, and logs.
- [Docker environment template](../.env.docker.example) — variable names only.
- [Student 5 Deployment Verification](student5-testing-report.md) — documented smoke checks.

**Local vs. Docker ports:** the existing module API guide uses `http://localhost:3000/api/v1` for local development. The integrated Docker README documents Swagger at `http://localhost:3001/api/docs`. These refer to different runtime configurations; always verify the active port before making requests.

### 13.2 Configuration

Configuration uses `@nestjs/config` and Joi validation, including settings such as `NODE_ENV` and `PORT`. Keep `.env` and `.env.docker.local` private; publish only non-secret example configuration files.

## 14. Testing and Quality Assurance

Qaryati combines several complementary verification methods:

| Test level | Framework/tool | Purpose |
|---|---|---|
| Static type checking | TypeScript compiler | Check build-time type correctness |
| Unit tests | Jest | Verify components and services |
| Database integration tests | Prisma + PostgreSQL test environment | Verify persistence and migrations |
| End-to-end tests | Jest + Supertest | Exercise HTTP and security behavior |
| Performance tests | k6 | Measure selected read/write workloads |
| CI | Backend CI workflow | Automate configured checks |

### Latest locally verified results

The final integrated local verification reported:

- **TypeScript build check:** passed.
- **Unit tests:** 101 passed; 1 skipped.
- **Database integration test:** 1 passed in an isolated PostgreSQL environment.
- **End-to-end tests:** **130 passed across 7 suites**.
- **Prisma migrations:** the local database's pending migrations were applied successfully before the final E2E run.

These results describe a particular successful local run, **not** a claim that every future commit or CI run has passed.

Useful commands from the established workflow:

```powershell
npx.cmd tsc --noEmit --project tsconfig.build.json
npm.cmd test -- --runInBand
npm.cmd run test:e2e -- --runInBand
```

For integration-test isolation and performance findings, consult [Student 5 Testing Report](student5-testing-report.md) and [Performance Report](performance-report.md).

## 15. Repository Organization

The repository paths documented for the integrated application are:

```text
qaryati-backend/
├── src/
│   ├── main.ts                 # Bootstrap and HTTP setup
│   ├── app.module.ts           # Root NestJS module
│   ├── common/                 # Shared security and HTTP concerns
│   ├── modules/                # Domain implementations
│   ├── populations/            # Population-related code
│   ├── sources/                # Source-related code
│   └── prisma/                 # Shared Prisma service
├── prisma/
│   ├── schema.prisma           # Database contract
│   └── migrations/             # Versioned schema changes
├── test/                       # E2E and integration tests
├── performance/                # k6 workloads
├── docs/
│   ├── api.md                  # Consolidated API documentation
│   ├── database.md             # Database and ERD documentation
│   ├── architecture.md         # This document
│   ├── modules-api.md          # Detailed community/geography API guide
│   ├── erd/                    # Relational diagrams
│   └── adr/                    # Architecture Decision Records
└── README.md                   # Main entry point
```

This is an **orientation map**, not a complete inventory of every project file or nested module.

## 16. Design Trade-offs and Evolution

### Strengths

- A single deployable application keeps setup and cross-module development approachable.
- NestJS modules give boundaries for parallel team ownership.
- Prisma and PostgreSQL provide relational integrity and reproducible migrations.
- Provenance, verification states, and audit events improve trust and traceability.
- Unit, integration, E2E, and load testing provide multiple kinds of evidence.

### Trade-offs

- One deployment means backend modules share runtime availability and release cycles.
- Shared database access makes it important to protect module boundaries in code reviews.
- External geocoding availability and usage constraints are outside the application's control.
- Audit coverage, permission consistency, and documentation accuracy require ongoing maintenance.

### Possible future evolution

Potential improvements—**not claims of implemented features**—include richer OpenAPI examples, monitoring dashboards, improved service-boundary contracts, and dedicated deployment automation. A switch to microservices would be justified only by demonstrated scaling or organizational needs.

Document significant architecture changes in the existing [Architecture Decision Records](adr/).

## 17. Related Documentation

| Document | Focus |
|---|---|
| [Main README](../README.md) | Overview, setup, and Docker instructions |
| [Database Documentation](database.md) | Database schema, constraints, and ERD |
| [API Documentation](api.md) | Consolidated REST API overview |
| [Module API Guide](modules-api.md) | Geography, agriculture, economy, and facilities |
| [Student 3 Handoff](student3-handoff.md) | Authentication and village-content decisions |
| [Student 5 Implementation Report](student5-implementation-report.md) | Logging, audit, operational integration |
| [Student 5 Testing Report](student5-testing-report.md) | Test results and deployment verification |
| [Performance Report](performance-report.md) | k6 workload findings |
| [ERD directory](erd/) | Existing ERD resources |
| [ADR directory](adr/) | Recorded architectural decisions |
| [Backend CI workflow](../.github/workflows/backend-ci.yml) | Automated backend checks |

---

*Documentation scope: Qaryati integrated backend architecture. Keep this guide in sync with actual module wiring, API guards, database migrations, and deployment behavior as the project evolves.*
