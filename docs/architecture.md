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
| Database | PostgreSQL (planned integration) |
| ORM | Prisma + selected Raw SQL queries (planned) |
| Authentication | JWT + Passport (planned) |
| Authorization | Role-Based Access Control (planned) |
| API Documentation | Apidog + Swagger/OpenAPI |
| Unit Testing | Jest |
| End-to-End Testing | Jest + Supertest |
| Performance Testing | k6 (planned) |
| Containerization | Docker + Docker Compose (planned) |

## 3. Architectural Style

Qaryati adopts a Modular Monolith architecture combined with Layered Architecture principles.

The system is deployed as a single backend application, while its functionality is organized into modules with clearly defined responsibilities.

Each module is intended to maintain a separation between request handling, business logic, and data access.

This approach was selected because it provides clear module boundaries without introducing the deployment and communication complexity of a microservices architecture.

The architecture also supports incremental development by the five project members.

## 4. Layered Architecture

The intended request-processing flow is:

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

For example, `VillagesService` currently supports village creation, retrieval, searching, updating, and deletion.

Services are responsible for coordinating operations and enforcing applicable business rules.

### 4.3 Data Access Layer

A dedicated data-access layer is planned for database operations.

It will use Prisma for standard relational database access and selected Raw SQL queries where appropriate.

The current village implementation uses temporary in-memory storage. Persistent database integration has not yet been implemented.

## 5. Module Organization

The planned modules are:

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

These are proposed logical module boundaries. Their final interfaces and dependencies will be refined during implementation.

Currently, the Villages module has been implemented as the first functional module.

## 6. Current Project Structure

The relevant current structure is:

```text
src/
├── main.ts
├── app.module.ts
├── common/
│   └── filters/
│       └── http-exception.filter.ts
├── config/
└── modules/
    └── villages/
        ├── dto/
        │   ├── create-village.dto.ts
        │   └── update-village.dto.ts
        ├── villages.controller.ts
        ├── villages.service.ts
        ├── villages.module.ts
        └── villages.service.spec.ts

test/
├── app.e2e-spec.ts
└── villages.e2e-spec.ts
```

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

The current version uses a fixed version prefix. Additional pagination, sorting, filtering, and domain-specific APIs will be introduced as development progresses.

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

## 9. Testing Strategy

The project currently uses Jest for unit testing and Jest with Supertest for end-to-end testing.

The Villages module has been tested for:

- Village creation and retrieval.
- Searching and updating.
- Village deletion.
- Invalid request validation.
- Missing resources.
- Structured HTTP error responses.

The latest completed test runs reported seven passing unit tests and ten passing end-to-end tests across their respective test suites.

These results demonstrate successful testing of the current in-memory implementation, not the completion of database integration or full system verification.

## 10. Security and Data Management

Authentication, authorization, and persistent data management are planned for subsequent development stages.

The intended security approach includes JWT, Passport, role-based access control, and secure password hashing using Argon2.

Audit logging and source provenance will be introduced to support accountability and data reliability.

Write operations are currently implemented for development and testing purposes and must be protected before production deployment.

## 11. Deployment and Performance

Docker and Docker Compose will be used to provide consistent application and database environments.

Performance testing will be conducted using k6, covering read-heavy and authenticated write-oriented workloads.

The team will measure latency, throughput, and error rates, identify a performance bottleneck, implement an evidence-based improvement, and compare the results.

These activities remain planned and have not yet been completed.

## 12. Current Status and Next Steps

**Completed:**

- Initial NestJS project setup.
- GitHub repository integration and development branching.
- Initial modular project organization.
- Versioned REST API prefix.
- Functional in-memory Villages CRUD operations.
- Request validation using DTOs.
- Global HTTP exception handling.
- Environment configuration and Joi validation.
- Initial unit and end-to-end tests.

**Remaining work:**

- Finalize module boundaries and dependency rules.
- Design the database ERD and Prisma schema.
- Replace in-memory storage with PostgreSQL persistence.
- Implement authentication and authorization.
- Extend village information and related domain modules.
- Add API documentation and security-focused tests.
- Complete Docker deployment and performance analysis.
- Review code changes through Pull Requests.
- Maintain and update Architecture Decision Records.

## 13. Architectural Rationale

The chosen architecture balances modularity, maintainability, testability, and implementation complexity.

A Modular Monolith provides a practical foundation for the project's academic scope, while layering encourages separation of concerns and controlled dependencies.

The architecture will be reviewed as the project grows, and important design decisions will be documented through Architecture Decision Records.
