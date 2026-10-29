# ADR-003: REST API Design and Versioning

**Status:** Accepted
**Project:** Qaryati – Palestinian Villages Knowledge Platform

## 1. Context

Qaryati is an API-centric backend platform that provides structured information about Palestinian villages.

The system requires consistent communication interfaces for village management, population records, geography, heritage, and other domain modules.

The APIs must be understandable, maintainable, testable, and suitable for future extensions.

## 2. Decision

We selected a **RESTful API architecture using JSON over HTTP**, implemented with NestJS.

The API follows resource-oriented URL conventions and uses standard HTTP methods and status codes.

All application endpoints use the following version prefix:

`/api/v1`

The initial implementation uses a fixed global prefix configured in `main.ts`.

### HTTP Methods

| Method | Purpose |
|---|---|
| GET | Retrieve resources |
| POST | Create resources |
| PATCH | Partially update resources |
| DELETE | Remove resources |

### HTTP Status Codes

| Status Code | Meaning |
|---|---|
| 200 OK | Successful retrieval, update, or deletion |
| 201 Created | Resource created successfully |
| 400 Bad Request | Invalid request data |
| 401 Unauthorized | Authentication required or invalid |
| 403 Forbidden | Insufficient permissions |
| 404 Not Found | Requested resource does not exist |
| 500 Internal Server Error | Unexpected server failure |

The actual status codes depend on the operation and implemented security controls.

## 3. Alternatives Considered

### GraphQL

GraphQL provides flexible data retrieval and allows clients to request specific fields.

However, REST was preferred because it offers simpler resource-oriented interfaces and aligns directly with the project requirements.

### RPC-Style APIs

RPC-style APIs emphasize actions rather than resources.

They were not selected because REST provides clearer conventions for CRUD operations and standard HTTP semantics.

### Unversioned REST APIs

An unversioned API would be simpler initially but could make future interface changes harder to manage.

Therefore, a version prefix was adopted from the beginning.

## 4. Rationale

REST was selected because it provides:

- Standard and well-understood HTTP methods.
- Clear resource-based endpoint organization.
- Compatibility with Apidog and Swagger/OpenAPI.
- Straightforward automated testing using Supertest.
- Consistent HTTP status codes and error handling.
- Maintainable interfaces for future modules.

API versioning also helps organize future changes without immediately replacing existing endpoint contracts.

## 5. API Design Conventions

The following conventions are adopted:

- Use plural resource names, such as `/villages`.
- Use HTTP methods to represent operations.
- Use JSON for request and response bodies.
- Validate incoming data using DTOs and ValidationPipe.
- Return consistent structured error responses.
- Use UUID identifiers for village resources.
- Use query parameters for searching and filtering.
- Apply authentication and authorization to protected operations.

Pagination, sorting, and advanced filtering will be implemented as the relevant modules develop.

## 6. Current Implementation

The Villages module currently exposes:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/villages` | Create a village |
| GET | `/api/v1/villages` | Retrieve and search villages |
| GET | `/api/v1/villages/:id` | Retrieve a village by ID |
| PATCH | `/api/v1/villages/:id` | Update village information |
| DELETE | `/api/v1/villages/:id` | Delete a village |

The current implementation uses in-memory storage.

Request validation and global HTTP exception handling have been implemented.

The APIs have been tested manually using Apidog and automatically using Jest and Supertest.

## 7. Consequences

### Advantages

- Consistent API naming and organization.
- Easier integration and documentation.
- Clear HTTP request and response semantics.
- Improved maintainability and testability.
- A foundation for future API evolution.

### Trade-offs

- API version changes require careful management.
- Multiple REST requests may be needed to retrieve related resources.
- Consistent endpoint design requires coordination between team members.

## 8. Future Work

The team will extend the API with:

- Persistent PostgreSQL storage through Prisma.
- Authentication and authorization.
- Pagination, filtering, and sorting.
- Additional domain-specific endpoints.
- Comprehensive Swagger/OpenAPI documentation.
- Integration and security testing.

The API conventions will be reviewed as new modules are introduced.