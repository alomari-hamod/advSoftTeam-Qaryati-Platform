# Qaryati – System Architecture

## 1. System Overview

Qaryati is an API-centric backend platform designed to organize and manage structured information about Palestinian villages.

The platform covers village identity, administrative information, geographical locations, historical population records, heritage, landmarks, agriculture, local economy, public facilities, and information sources.

The project focuses on developing a maintainable, secure, testable, and extensible backend system while demonstrating professional software engineering practices.

## 2. Technology Stack

The following technologies have been selected for the project:

| Component | Technology |
|---|---|
| Programming Language | TypeScript |
| Runtime Environment | Node.js |
| Backend Framework | NestJS |
| Architecture | Modular Monolith + Layered Architecture |
| Database | PostgreSQL |
| ORM | Prisma and parameterized SQL for row locking |
| Authentication | JWT + Passport |
| Authorization | Role-based access control |
| API Documentation | Apidog + Swagger/OpenAPI |
| Unit Testing | Jest |
| End-to-End Testing | Jest + Supertest |
| Performance Testing | k6 |
| Containerization | Root Docker Compose stack for the integrated backend |

## 3. Architectural Style

Qaryati adopts a Modular Monolith architecture combined with Layered Architecture principles.

The system is deployed as a single backend application, while its functionality is organized into modules with clearly defined responsibilities.

Each module is intended to maintain a separation between request handling, business logic, and data access.

This approach was selected because it provides clear module boundaries without introducing the deployment and communication complexity of a microservices architecture.

The architecture also supports incremental development by the five project members.

## 4. Layered Architecture

The API processes requests through these layers.

**HTTP Request → Controller → Service → Repository/Data Access → PostgreSQL**

### 4.1 Controller Layer

The Controller layer receives HTTP requests, maps them to application operations, and returns HTTP responses.

Examples include:

- Creating a village.
- Retrieving village information.
- Updating existing records.
- Deleting village records.

Controllers should remain focused on HTTP-related responsibilities rather than implementing complex business rules.

### 4.2 Service Layer

The Service layer implements application and business logic.

The village controller uses `VillagesPrismaService` for persistent creation, retrieval, search, update, and deletion.

Services are responsible for coordinating operations and enforcing applicable business rules.

### 4.3 Data Access Layer

Domain services use the shared Prisma service for PostgreSQL access. Village updates and deletes use a parameterized row lock before taking their audit snapshots.

## 5. Module Organization

The main domain boundaries are summarized below.

| Module | Responsibility |
|---|---|
| Villages | Village identity, names, administration, and discovery |
| Population | Historical population records |
| Auth | Authentication and authorization |
| Users | User accounts and related information |
| Geography | Geographic information and external mapping integration |
| Heritage | History, heritage, and landmarks |
| Community | Agriculture, economy, and public facilities |
| Sources | Information references and provenance |
| Audit | Change tracking and data quality |

Geography integrates an external geocoding provider through a service boundary. The shared request middleware and audit store support the domain modules.

## 6. Repository structure

| Path | Responsibility |
| --- | --- |
| `src/main.ts` and `src/app.module.ts` | Bootstrap, configuration, and module wiring |
| `src/common` | Shared authorization, validation, error handling, and request logging |
| `src/modules`, `src/populations`, and `src/sources` | Domain controllers and services |
| `src/prisma` and `prisma` | Shared ORM service, schema, and migrations |
| `test` and `performance` | HTTP suites and k6 workloads |
| `docs/erd` and `docs/adr` | Data model and architecture decisions |

## 7. REST API Design

The application currently uses the global API prefix:

`/api/v1`

The Villages module exposes:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/villages` | Create a village |
| GET | `/api/v1/villages` | List and search villages |
| GET | `/api/v1/villages/:id` | Retrieve a village |
| PATCH | `/api/v1/villages/:id` | Update a village |
| DELETE | `/api/v1/villages/:id` | Delete a village |

Village lists support filtering, search, sorting, and optional pagination. Swagger is available at `/api/docs`. [Domain API guide](modules-api.md)

## 8. Validation and Error Handling

Request validation is implemented using DTO classes, `class-validator`, `class-transformer`, and NestJS ValidationPipe.

The application also uses a global HTTP exception filter to standardize error responses.

The error format includes:

- HTTP status code.
- Error message.
- Error classification.
- Request path.
- Timestamp.

The environment configuration is managed using `@nestjs/config`, with Joi validation for settings such as `NODE_ENV` and `PORT`.

Local environment variables are stored in `.env`, while `.env.example` provides a shareable configuration template.

## 9. Testing strategy

Jest unit tests exercise services and HTTP middleware. The database integration suite and Supertest E2E suites run against a freshly migrated PostgreSQL test database. [Testing report](student5-testing-report.md)

## 10. Security and data management

Passport validates bearer JWTs and looks up active accounts. Guards enforce role requirements on protected endpoints. Passwords are hashed with bcrypt. PostgreSQL stores village and account data, provenance, and transactional audit events. The audit API requires the administrator role. [Student 3 authentication handoff](student3-handoff.md) ? [Audit and logging implementation](student5-implementation-report.md)

## 11. Performance and verification

The village list uses an explicit Prisma projection. k6 measures read and authenticated write workloads. Backend CI verifies the root application with PostgreSQL, and the HTTP middleware attaches a request ID to audit events and access logs. [Performance results](performance-report.md) ? [Backend CI workflow](../.github/workflows/backend-ci.yml)

## 12. Architectural Rationale

The chosen architecture balances modularity, maintainability, testability, and implementation complexity.

A Modular Monolith provides a practical foundation for the project's academic scope, while layering encourages separation of concerns and controlled dependencies.

The architecture will be reviewed as the project grows, and important design decisions will be documented through Architecture Decision Records.
