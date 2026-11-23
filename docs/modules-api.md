# Qaryati Platform – Domain Modules API

## Overview

This document describes the Agriculture, Economy, Facilities, and Geography REST API endpoints.

**Base URL:** `http://localhost:3000/api/v1`

All endpoints use JSON. POST and PATCH requests accept JSON request bodies.

## 1. Agriculture API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/agriculture/villages/:villageId/crops` | Get crops for a village |
| POST | `/agriculture/crops` | Create a crop record |
| PATCH | `/agriculture/crops/:id` | Update a crop record |
| DELETE | `/agriculture/crops/:id` | Delete a crop record |

## 2. Economy API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/economy/villages/:villageId/activities` | Get economic activities for a village |
| POST | `/economy/activities` | Create an economic activity |
| PATCH | `/economy/activities/:id` | Update an economic activity |
| DELETE | `/economy/activities/:id` | Delete an economic activity |

## 3. Facilities API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/facilities/villages/:villageId` | Get facilities for a village |
| POST | `/facilities` | Create a facility |
| PATCH | `/facilities/:id` | Update a facility |
| DELETE | `/facilities/:id` | Delete a facility |

### Example: Create a Facility

**POST** `/api/v1/facilities`

Request:

```json
{
  "villageId": 1,
  "name": "Community Center",
  "type": "community"
}
```

Example response:

```json
{
  "id": 4,
  "villageId": 1,
  "name": "Community Center",
  "type": "community"
}
```

## 4. Geography API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/geography/search?name=Jayyus` | Search for a location using OpenStreetMap Nominatim |
| GET | `/geography/villages/:villageId` | Get stored geography for a village |
| POST | `/geography` | Create geographic information |
| PATCH | `/geography/villages/:villageId` | Update geographic information |
| DELETE | `/geography/villages/:villageId` | Delete geographic information |

### Example: Search for a Village

**GET** `/api/v1/geography/search?name=Jayyus`

Example response:

```json
{
  "totalResults": 1,
  "matchingSettlements": 1,
  "results": [
    {
      "placeId": 211131046,
      "name": "Jayyous, Area B, West Bank, Palestinian Territories",
      "latitude": 32.2007128,
      "longitude": 35.0354456,
      "category": "place",
      "type": "village"
    }
  ]
}
```

Search results depend on the external OpenStreetMap service and may change.

## 5. Validation and Error Handling

The application uses NestJS DTO validation and a global ValidationPipe.

Typical responses include:

- `200 OK` — successful retrieval, update, or deletion.
- `201 Created` — successful resource creation.
- `400 Bad Request` — invalid request data.
- `404 Not Found` — requested resource does not exist.
- `409 Conflict` — duplicate geographic information.
- `503 Service Unavailable` — external geography service is unavailable.

## 6. Current Limitations

- Domain records currently use in-memory storage and do not persist after restarting the application.
- Geography search depends on the OpenStreetMap Nominatim API.
- PostgreSQL/Prisma persistence is planned for future development.

## 7. Testing

The project uses Jest for automated testing.

Run:

```powershell
npm.cmd run build
npm.cmd test -- --runInBand
```

The Geography service includes tests for CRUD operations, duplicate records, missing records, location search, and external API failures.
