# Qaryati Platform — REST API Reference

> **Backend API documentation** · NestJS · TypeScript · PostgreSQL · Prisma 6.x  
> **Document version:** 1.0 · **Prepared:** 3 December 2026  
> **Status:** Detailed reference for Geography, Agriculture, Economy and Facilities; confirmed core routes and a guide to the remaining APIs.

Qaryati provides a versioned REST API for preserving and managing structured information about Palestinian villages: geography, demographics, historical records, cultural heritage, agriculture, local economic activities, facilities, and the sources supporting those records. It includes JWT authentication, role-based authorization, validation, and transactional audit logging.

**Source-of-truth note:** This guide is based on the project's supplied `docs/modules-api.md`, observed API interactions, the shared Prisma schema, and integration handoff information. Sections explicitly labelled **Confirm in Swagger** should be reconciled with the current controllers before treating them as a complete endpoint contract. For the exact live API surface and DTOs, use the application's generated Swagger specification.

---

## Contents

1. [Getting started](#1-getting-started)
2. [Authentication and authorization](#2-authentication-and-authorization)
3. [Common conventions and errors](#3-common-conventions-and-errors)
4. [Village management](#4-village-management)
5. [Geography API](#5-geography-api)
6. [Agriculture API](#6-agriculture-api)
7. [Economy API](#7-economy-api)
8. [Facilities API](#8-facilities-api)
9. [Population records and sources](#9-population-records-and-sources)
10. [History, heritage, landmarks, users and audit](#10-history-heritage-landmarks-users-and-audit)
11. [Testing and API exploration](#11-testing-and-api-exploration)
12. [Maintaining this reference](#12-maintaining-this-reference)

---

## 1. Getting started

### API base URL

All documented endpoints use the global API prefix:

```text
/api/v1
```

The full development URL depends on `PORT` in `.env`. For example:

```text
http://localhost:3001/api/v1
```

The earlier four-module guide used `localhost:3000`; both are possible deployment configurations. **Do not hard-code the port in clients.** Docker Compose documentation uses port `3001`.

### Interactive Swagger documentation

```text
http://localhost:3001/api/docs
```

Replace `3001` with the configured server port. Swagger is the best place to inspect exact response schemas, available query parameters, and per-operation security settings.

### Transport conventions

| Item | Convention |
| --- | --- |
| Protocol | HTTP/HTTPS, depending on environment |
| Format | JSON request and response bodies |
| API prefix | `/api/v1` |
| Resource identifiers | UUID strings |
| Protected calls | `Authorization: Bearer <access-token>` |
| Request body | `Content-Type: application/json` |
| Success responses | `200 OK` or `201 Created`, depending on operation |
| Validation | NestJS DTO validation via `class-validator` / `class-transformer` |

### PowerShell request example

```powershell
$baseUrl = 'http://localhost:3001/api/v1'
Invoke-RestMethod -Method Get -Uri "$baseUrl/villages"
```

---

## 2. Authentication and authorization

Qaryati uses JWT bearer authentication with role-based access control (RBAC). The shared roles are:

| Role | Purpose |
| --- | --- |
| `ADMIN` | Administrative operations, including protected deletions |
| `EDITOR` | Creating and editing village-related content |
| `REVIEWER` | Review-oriented access where the controller explicitly permits it |
| `VIEWER` | Read-only account role unless a controller grants further access |

These are role definitions, **not** a promise that every module applies identical permissions. Always defer to each controller's guards and role decorators.

### Known authentication routes

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/auth/register` | Register an account |
| `POST` | `/auth/login` | Authenticate and obtain a JWT |
| `GET` | `/auth/me` | Return the authenticated user |

The exact registration/login response properties are defined by the current Auth controller and Swagger schema. A successful login has been observed returning an `accessToken`.

### Login example

```powershell
$baseUrl = 'http://localhost:3001/api/v1'
$credentials = @{
    email = 'user@example.com'
    password = '<your-private-password>'
} | ConvertTo-Json

$login = Invoke-RestMethod `
    -Uri "$baseUrl/auth/login" `
    -Method Post `
    -ContentType 'application/json' `
    -Body $credentials

$headers = @{ Authorization = "Bearer $($login.accessToken)" }
$me = Invoke-RestMethod -Uri "$baseUrl/auth/me" -Headers $headers
$me | Select-Object email, role, isActive
```

**Security:** Never commit credentials, JWT values, or `.env` files; never include real tokens in documentation screenshots or issue reports. Authentication endpoints include rate-limiting tests.

### Four-module authorization matrix

| Operation | Geography | Agriculture | Economy | Facilities |
| --- | --- | --- | --- | --- |
| `GET` / search | Public | Public | Public | Public |
| `POST` | `ADMIN`, `EDITOR` | `ADMIN`, `EDITOR` | `ADMIN`, `EDITOR` | `ADMIN`, `EDITOR` |
| `PATCH` | `ADMIN`, `EDITOR` | `ADMIN`, `EDITOR` | `ADMIN`, `EDITOR` | `ADMIN`, `EDITOR` |
| `DELETE` | `ADMIN` | `ADMIN` | `ADMIN` | `ADMIN` |

The matrix above is derived from the supplied four-module API reference. Other modules may have different rules.

---

## 3. Common conventions and errors

### HTTP methods

| Method | Typical behavior |
| --- | --- |
| `GET` | Read or search resources |
| `POST` | Create a resource |
| `PATCH` | Partially update a resource |
| `DELETE` | Delete a resource or clear a resource's fields, depending on route |

### Status codes

| Code | Meaning | Common cause |
| --- | --- | --- |
| `200` | OK | Successful read, update, or delete |
| `201` | Created | Successful resource creation |
| `400` | Bad Request | Invalid UUID, missing field, failed DTO validation, or empty update |
| `401` | Unauthorized | Missing or invalid JWT |
| `403` | Forbidden | Authenticated user lacks required role |
| `404` | Not Found | Village, source, or target resource does not exist |
| `409` | Conflict | Uniqueness violation or blocked operation due to related records |
| `429` | Too Many Requests | Throttling/rate limiting, where enabled |
| `500` | Internal Server Error | Unexpected application/server error |
| `503` | Service Unavailable | External geography lookup unavailable, where mapped by the API |

Error body shape is governed by the application's exception filter. The examples here are illustrative; retrieve the exact schema from Swagger or a real API response.

### Pagination, filtering, and sorting

The Villages API supports search, filtering, sorting, and pagination. Population/source modules also have pagination mechanisms. **Parameter names and response envelopes may differ by module**: use the controller annotations and Swagger specification rather than assuming every list uses the same envelope.

### Source provenance

Where a record accepts `sourceId`, a supplied source must exist and be active. A missing optional source may be represented by `null`. Population records require a valid source, while several content modules allow an optional source.

---

## 4. Village management

The Villages module is the central resource for the platform. Many other records reference a village using `villageId`.

### Endpoints

| Method | Route | Description | Access |
| --- | --- | --- | --- |
| `GET` | `/villages` | List/search villages | Public |
| `GET` | `/villages/:id` | Get a village | Public |
| `POST` | `/villages` | Create a village | `ADMIN`, `EDITOR` |
| `PATCH` | `/villages/:id` | Update a village | `ADMIN`, `EDITOR` |
| `DELETE` | `/villages/:id` | Delete a village | `ADMIN` |

Supported list features include name search, governorate filtering, pagination (`page` and `limit`), and sorting. Consult Swagger for exact query syntax and defaults.

### Example: create a village

```http
POST /api/v1/villages
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "nameAr": "قرية تجريبية",
  "nameEn": "Example Village",
  "governorate": "Nablus"
}
```

The create DTO requires `nameAr` and `governorate`. Other supported fields include English and alternate/historical names and a name-origin description; consult the DTO for their current validation rules.

### Persistence and deletion

Village data is stored in PostgreSQL. Deletion is a **hard delete** and may be blocked by existing related records; the service maps a foreign-key conflict to an HTTP `409` response. The Audit module records a `DELETE` action when a village is successfully deleted.

---

## 5. Geography API

Geography adds physical location details to **existing `Village` records** and supports settlement search via OpenStreetMap Nominatim. Geography does **not** create a separate database table.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/geography/search?name=Jayyus` | Search settlements using OpenStreetMap Nominatim |
| `GET` | `/geography/villages/:villageId` | Get stored village geography |
| `POST` | `/geography` | Save geography for an existing village |
| `PATCH` | `/geography/villages/:villageId` | Update stored village geography |
| `DELETE` | `/geography/villages/:villageId` | Clear stored geography fields |

### Create/update example

```http
POST /api/v1/geography
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "latitude": 32.200713,
  "longitude": 35.035446,
  "elevation": 520,
  "areaKm2": 12.45
}
```

**Data mapping:** `latitude`, `longitude`, `elevation`, and `areaKm2` map to the `Village` database fields `latitude`, `longitude`, `elevationMeters`, and `landAreaKm2`.

**Important behavior:** `DELETE /geography/villages/:villageId` clears geography fields **without deleting the village itself**. Search results are suggestions from an external service and are **not saved automatically**. Results can change over time or fail when Nominatim is unavailable.

---

## 6. Agriculture API

Agriculture manages village crop records in `AgricultureItem`.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/agriculture/villages/:villageId/crops` | List a village's crops |
| `POST` | `/agriculture/crops` | Add a crop |
| `PATCH` | `/agriculture/crops/:id` | Modify a crop |
| `DELETE` | `/agriculture/crops/:id` | Delete a crop |

### Create example

```http
POST /api/v1/agriculture/crops
Authorization: Bearer <access-token>
Content-Type: application/json
```

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Olives",
  "description": "Olive cultivation is a major local activity.",
  "sourceId": null
}
```

### Example response

```json
{
  "id": "e5859699-8ac4-474c-860a-35c9c150e97b",
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Olives",
  "description": "Olive cultivation is a major local activity.",
  "sourceId": null,
  "source": null
}
```

The public API field `name` maps to `AgricultureItem.cropName` in Prisma. Crop names are unique within a village, enforced by `@@unique([villageId, cropName])`. The `description` and `sourceId` fields are optional. Empty PATCH bodies are rejected.

---

## 7. Economy API

Economy manages village economic activities in `EconomicActivity`.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/economy/villages/:villageId/activities` | List activities |
| `POST` | `/economy/activities` | Add an economic activity |
| `PATCH` | `/economy/activities/:id` | Modify an economic activity |
| `DELETE` | `/economy/activities/:id` | Delete an economic activity |

### Create example

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Olive Oil Production",
  "type": "industry",
  "description": "Local olive oil production",
  "sourceId": null
}
```

`type` accepts case-insensitive `industry` or `profession`, persisted as Prisma's `EconomicActivityType` enum (`INDUSTRY` or `PROFESSION`). The relevant migration adds this field with an `INDUSTRY` default for existing database rows.

---

## 8. Facilities API

Facilities manages community infrastructure records in `Facility`.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/facilities/villages/:villageId` | List village facilities |
| `POST` | `/facilities` | Create a facility |
| `PATCH` | `/facilities/:id` | Modify a facility |
| `DELETE` | `/facilities/:id` | Delete a facility |

### Create example

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Community Center",
  "type": "community",
  "description": "Local community services building"
}
```

### Facility types

The database `FacilityType` enum includes:

```text
SCHOOL, CLINIC, LIBRARY, COMMUNITY_CENTER, PARK, SPORTS, OTHER
```

The input is case-insensitive. Legacy input `community` maps to `COMMUNITY_CENTER`, while API responses use lowercase labels such as `community_center`.

---

## 9. Population records and sources

The project includes source-backed village population records. The data model allows more than one source for the same village and year, while preventing a duplicate `(villageId, referenceYear, sourceId)` combination.

### Previously documented population routes — confirm in Swagger

The project's earlier integration handoff listed these routes. They should be checked against the **current** controller before they are treated as definitive:

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/villages/:villageId/populations` | List population records |
| `GET` | `/villages/:villageId/populations/summary` | Population summary |
| `POST` | `/villages/:villageId/populations` | Add a record |
| `GET` | `/population-records/:id` | Retrieve a record |
| `PATCH` | `/population-records/:id` | Update a record |
| `PATCH` | `/population-records/:id/verify` | Verify a record |
| `DELETE` | `/population-records/:id` | Remove/archive as implemented by the current controller |

**Important:** The `PopulationRecord` model includes `referenceYear`, `population`, `sourceId`, `status`, optional verification metadata, and `archivedAt`. Its verification states are `PENDING`, `VERIFIED`, `DISPUTED`, and `REJECTED`. Avoid interpreting a historical DELETE route as a hard delete without checking current behavior.

### Sources

The previously verified source listing route is:

```http
GET /api/v1/sources
```

Other source create/update operations exist in the Sources service and must be read from the current `sources.controller.ts` or Swagger before exact method/path/security details are published here. Sources include title, publisher, type, optional publication year/URL, a reference code, and active status. Source uniqueness conflicts are mapped to `409 Conflict` where implemented.

---

## 10. History, heritage, landmarks, users and audit

These modules are part of the integrated backend. Their exact **controller routes, role decorators and DTO response shapes were not included in the supplied four-module reference**; do not infer them solely from database model names.

| Module | Responsibility | Canonical route reference |
| --- | --- | --- |
| History | Historical events associated with a village | Swagger / `src/modules/history/*controller.ts` |
| Heritage | Cultural and heritage items | Swagger / `src/modules/heritage/*controller.ts` |
| Landmarks | Local landmarks and landmark types | Swagger / `src/modules/landmarks/*controller.ts` |
| Users | User administration and account status/roles | Swagger / `src/modules/users/*controller.ts` |
| Audit | Authenticated access to audit records | Swagger / `src/modules/audit/audit.controller.ts` |

### Audit model and request correlation

Audit records are stored in `AuditLog` with fields including `entityType`, `entityId`, `action`, optional `actorId`, `before`, `after`, `requestId`, and `createdAt`.

```text
AuditAction: CREATE | UPDATE | DELETE | ARCHIVE | VERIFY | CONFLICT
```

Audit entries are created with database writes in transactions where implemented, so the audit record and the change can succeed or fail together. HTTP request correlation allows logs to be connected using request identifiers. Access to audit data should be restricted by the controller's authorization rules.

### Find the exact routes in VS Code

Run this **read-only** PowerShell command from the repository root to list route annotations in the current code:

```powershell
Get-ChildItem src -Recurse -Filter '*controller.ts' -File |
    Select-String -Pattern '@Controller\(', '@Get\(', '@Post\(', '@Patch\(', '@Put\(', '@Delete\(' |
    Select-Object Path, LineNumber, Line
```

This is a discovery aid, not a complete route resolver: global prefixes, controller prefixes, custom decorators, guards, and DTOs still need to be considered. Swagger provides the fully composed routes.

---

## 11. Testing and API exploration

### Recorded verification results

The integrated backend was verified locally in December 2026 with the following results:

| Test category | Result |
| --- | --- |
| TypeScript check | 0 errors |
| Unit tests | 101 passed; 1 skipped |
| PostgreSQL integration | 1 passed (isolated database) |
| E2E tests | 130 passed |

**Reproduce the checks:**

```powershell
npx.cmd tsc --noEmit --project tsconfig.build.json
npm.cmd test -- --runInBand
npm.cmd run test:e2e -- --runInBand
```

For isolated PostgreSQL migration + integration + E2E testing:

```powershell
node --env-file=.env scripts/test-isolated-db.cjs
```

This helper creates an additional test database and leaves it in PostgreSQL after the run. It needs a local database connection and database-creation permissions. The regular E2E tests use the database referenced by `.env`; ensure all committed migrations are deployed before running them, especially `add_economic_activity_type` and `add_audit_delete_action`.

### Example: public agriculture query

```powershell
$baseUrl = 'http://localhost:3001/api/v1'
$villageId = '<existing-village-uuid>'
Invoke-RestMethod -Method Get -Uri "$baseUrl/agriculture/villages/$villageId/crops"
```

### Example: authenticated agriculture write

```powershell
$body = @{
    villageId = '<existing-village-uuid>'
    name = 'Olives'
    description = 'Example for API documentation'
} | ConvertTo-Json

Invoke-RestMethod `
    -Method Post `
    -Uri "$baseUrl/agriculture/crops" `
    -Headers $headers `
    -ContentType 'application/json' `
    -Body $body
```

Here `$headers` is the JWT bearer header created in [Section 2](#2-authentication-and-authorization). The examples use placeholders; supply a real existing village UUID and your own private test credentials.

---

## 12. Maintaining this reference

Treat the application controllers, DTOs, Prisma schema, and generated OpenAPI spec as the authoritative implementation. When a route changes:

1. Update its controller/DTO and Swagger annotations.
2. Update relevant automated tests.
3. Update this document and `docs/modules-api.md` in the same Pull Request.
4. Verify example requests against a disposable test database.
5. Keep secrets, access tokens, and personal information out of committed examples.

### Related project documentation

- [Project README](../README.md)
- [Architecture guide](architecture.md)
- [Database design and ERD](database.md)
- [Four-module detailed API reference](modules-api.md)
- [Student 3 integration handoff](student3-handoff.md)
- [Student 4 testing report](student4-testing-report.md)
- [Student 5 implementation report](student5-implementation-report.md)
- [Student 5 testing report](student5-testing-report.md)

---

*Qaryati Platform — documentation for development, integration, testing, and academic project delivery.*
