# Qaryati Platform – Geography, Agriculture, Economy and Facilities API

**Base URL:** `http://localhost:3000/api/v1`

All four modules are integrated with the shared PostgreSQL database through Prisma. They use the same UUID identifiers, authentication guards, role model, and audit log as the main `develop` backend.

## Access rules

| Operation | Access |
|---|---|
| GET / search | Public |
| POST | ADMIN, EDITOR |
| PATCH | ADMIN, EDITOR |
| DELETE | ADMIN |

Write operations require `Authorization: Bearer <access-token>`.

## 1. Geography

| Method | Endpoint | Description |
|---|---|---|
| GET | `/geography/search?name=Jayyus` | Search settlements using OpenStreetMap Nominatim |
| GET | `/geography/villages/:villageId` | Read saved coordinates and physical geography |
| POST | `/geography` | Save geography on an existing village |
| PATCH | `/geography/villages/:villageId` | Update saved geography |
| DELETE | `/geography/villages/:villageId` | Clear saved geography fields |

Create example:

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "latitude": 32.200713,
  "longitude": 35.035446,
  "elevation": 520,
  "areaKm2": 12.45
}
```

The coordinates, elevation and land area are saved in the existing `Village` row (`latitude`, `longitude`, `elevationMeters`, `landAreaKm2`). There is intentionally no duplicate Geography table. Deleting geography clears only those four fields; it does not delete the village.

Search depends on the external OpenStreetMap Nominatim service and may return different results over time. Search results are not automatically saved; an editor must select and submit the coordinates.

## 2. Agriculture

| Method | Endpoint | Description |
|---|---|---|
| GET | `/agriculture/villages/:villageId/crops` | List crops for a village |
| POST | `/agriculture/crops` | Create a crop record |
| PATCH | `/agriculture/crops/:id` | Update a crop record |
| DELETE | `/agriculture/crops/:id` | Delete a crop record |

Create example:

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Olives",
  "description": "Olive cultivation is a major local activity.",
  "sourceId": null
}
```

The API's `name` field maps to Prisma's `AgricultureItem.cropName`. `description` and `sourceId` are optional. A crop name must be unique within the same village.

## 3. Economy

| Method | Endpoint | Description |
|---|---|---|
| GET | `/economy/villages/:villageId/activities` | List economic activities for a village |
| POST | `/economy/activities` | Create an economic activity |
| PATCH | `/economy/activities/:id` | Update an economic activity |
| DELETE | `/economy/activities/:id` | Delete an economic activity |

Create example:

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Olive Oil Production",
  "type": "industry",
  "description": "Local olive oil production",
  "sourceId": null
}
```

`type` accepts `industry` or `profession` (case-insensitive). It is persisted as the Prisma `EconomicActivityType` enum. The migration adds the enum and field with `INDUSTRY` as the default for any pre-existing rows.

## 4. Facilities

| Method | Endpoint | Description |
|---|---|---|
| GET | `/facilities/villages/:villageId` | List facilities for a village |
| POST | `/facilities` | Create a facility |
| PATCH | `/facilities/:id` | Update a facility |
| DELETE | `/facilities/:id` | Delete a facility |

Create example:

```json
{
  "villageId": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Community Center",
  "type": "community",
  "description": "Local community services building"
}
```

Facility types are based on the shared `FacilityType` enum: `SCHOOL`, `CLINIC`, `LIBRARY`, `COMMUNITY_CENTER`, `PARK`, `SPORTS`, `OTHER`. Input is case-insensitive; the legacy input `community` is normalized to `COMMUNITY_CENTER`. Responses use lowercase names such as `community_center`.

## Validation and persistence

- All village and record identifiers are UUIDs.
- A referenced village must exist.
- If `sourceId` is supplied, it must refer to an active source.
- All writes are executed in database transactions and recorded in `AuditLog`.
- Empty PATCH bodies are rejected.
- Prisma unique and relation errors are translated into useful HTTP errors.
- Data persists in PostgreSQL across application restarts.

Typical status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409`, and `503` for external geography lookup failures.
