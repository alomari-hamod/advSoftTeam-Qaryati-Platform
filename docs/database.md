# Database Design & Data Dictionary

> **Qaryati Platform** · PostgreSQL 16 · Prisma ORM 6.x · Backend database reference

This document describes the **implemented relational schema** in [`prisma/schema.prisma`](../prisma/schema.prisma), rather than a proposed future database. It covers the data model, relationships, integrity constraints, migrations, and a field-level data dictionary.

## Contents

- [Overview](#overview)
- [Entity-relationship diagram](#entity-relationship-diagram)
- [Model catalog](#model-catalog)
- [Full data dictionary](#full-data-dictionary)
- [Relationships and deletion behavior](#relationships-and-deletion-behavior)
- [Enums](#enums)
- [Indexes and business rules](#indexes-and-business-rules)
- [Migrations and development workflow](#migrations-and-development-workflow)
- [Data integrity and security](#data-integrity-and-security)

## Overview

Qaryati stores structured information about Palestinian villages. `Village` is the core entity and belongs to a `Governorate`. Historical, demographic, agricultural, economic, and facility records reference a village. `Source` links evidence to supported records, while `User` and `AuditLog` support access control and activity tracing.

| Property | Implemented choice |
|---|---|
| Database management system | PostgreSQL 16 (project target) |
| Object-relational mapper | Prisma ORM 6.x; `prisma-client-js` generator |
| Schema source | [`prisma/schema.prisma`](../prisma/schema.prisma) |
| Connection | `DATABASE_URL` environment variable |
| Models | **14** |
| Enums | **8** |
| Record IDs | UUIDs for most entities; composite key for `VillageNeighbor` |
| Change management | Versioned Prisma migrations in [`prisma/migrations/`](../prisma/migrations/) |

## Entity-relationship diagram

The diagram below shows the **actual Prisma relations**. Optional links are marked as optional; an `AuditLog.entityId` is **not** a foreign-key relationship to arbitrary entities.

```mermaid
erDiagram
    Governorate ||--o{ Village : contains
    Village ||--o{ VillageAlias : has
    Village ||--o{ VillageNeighbor : outgoing
    Village ||--o{ VillageNeighbor : incoming
    Village ||--o{ PopulationRecord : populations
    Village ||--o{ HistoricalEvent : events
    Village ||--o{ Landmark : landmarks
    Village ||--o{ HeritageItem : heritage
    Village ||--o{ AgricultureItem : crops
    Village ||--o{ EconomicActivity : activities
    Village ||--o{ Facility : facilities

    Source |o--o{ Village : nameOrigin
    Source |o--o{ VillageAlias : aliasEvidence
    Source ||--o{ PopulationRecord : populationEvidence
    Source |o--o{ HistoricalEvent : eventEvidence
    Source |o--o{ Landmark : landmarkEvidence
    Source |o--o{ HeritageItem : heritageEvidence
    Source |o--o{ AgricultureItem : cropEvidence
    Source |o--o{ EconomicActivity : activityEvidence

    User |o--o{ Source : sourceCreator
    User |o--o{ PopulationRecord : populationCreator
    User |o--o{ PopulationRecord : populationReviewer
    User |o--o{ AuditLog : auditActor

    Governorate {
        uuid id PK
        string nameAr UK
        string code UK
    }
    Village {
        uuid id PK
        string slug UK
        string nameAr
        uuid governorateId FK
    }
    VillageAlias {
        uuid id PK
        uuid villageId FK
        string name
        string kind
    }
    VillageNeighbor {
        uuid villageId PK,FK
        uuid neighborId PK,FK
    }
    Source {
        uuid id PK
        string referenceCode UK
        string title
        string type
    }
    PopulationRecord {
        uuid id PK
        uuid villageId FK
        int referenceYear
        int population
        uuid sourceId FK
    }
    HistoricalEvent {
        uuid id PK
        uuid villageId FK
        string title
    }
    Landmark {
        uuid id PK
        uuid villageId FK
        string name
        string type
    }
    HeritageItem {
        uuid id PK
        uuid villageId FK
        string name
    }
    AgricultureItem {
        uuid id PK
        uuid villageId FK
        string cropName
    }
    EconomicActivity {
        uuid id PK
        uuid villageId FK
        string name
        string type
    }
    Facility {
        uuid id PK
        uuid villageId FK
        string name
        string type
    }
    User {
        uuid id PK
        string email UK
        string role
    }
    AuditLog {
        uuid id PK
        uuid actorId FK
        string entityType
        uuid entityId
        string action
    }
```

> **Diagram conventions:** A one-to-many link indicates a record can have zero or more related child records. A child-to-parent link is optional when the relevant foreign key is nullable (`String?`). `UK` indicates a unique key. The diagram intentionally omits non-key fields; the full scalar data dictionary follows.

## Model catalog

| Domain | Models | Responsibility |
|---|---|---|
| Administrative geography | `Governorate`, `Village`, `VillageAlias`, `VillageNeighbor` | Place identity, alternate names, neighbor links, and geographic details |
| Evidence and population | `Source`, `PopulationRecord` | Citations, provenance, and demographic history |
| Village content | `HistoricalEvent`, `Landmark`, `HeritageItem` | History, landmarks, and heritage |
| Local development | `AgricultureItem`, `EconomicActivity`, `Facility` | Crops, professions/industries, and public services |
| Security and accountability | `User`, `AuditLog` | Roles, record authorship, and change tracking |

## Full data dictionary

For each model, **all scalar columns** declared by Prisma are listed below. Prisma relation properties such as `village`, `source`, and `aliases` are object-navigation fields; the underlying foreign keys are included in the tables. Optional fields are indicated by `?` in the Prisma type.

### `Governorate`

An administrative governorate containing villages.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `nameAr` | `String` | Arabic name. | Unique; Max 120 characters |
| `nameEn` | `String?` | Optional English name. Nullable. | Max 120 characters |
| `code` | `String` | Governorate code. | Unique; Max 30 characters |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |
| `updatedAt` | `DateTime` | Last update timestamp. | Auto-updated |

**Model notes:** The `nameAr` and `code` values are each unique.

### `Village`

The central settlement record and parent of most village-specific content.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `slug` | `String` | Unique URL-friendly village identifier. | Unique; Max 160 characters |
| `nameAr` | `String` | Arabic name. | Max 160 characters |
| `nameEn` | `String?` | Optional English name. Nullable. | Max 160 characters |
| `nameOrigin` | `String?` | Optional explanation of the village name. Nullable. | — |
| `nameOriginSourceId` | `String?` | Optional citation foreign key for the name origin. Nullable. | UUID |
| `governorateId` | `String` | Required governorate foreign key. | UUID |
| `localAuthority` | `String?` | Optional local authority name. Nullable. | Max 200 characters |
| `locationDescription` | `String?` | Optional prose description of the location. Nullable. | — |
| `latitude` | `Decimal?` | Optional decimal latitude. Nullable. | Decimal(9,6) |
| `longitude` | `Decimal?` | Optional decimal longitude. Nullable. | Decimal(9,6) |
| `elevationMeters` | `Int?` | Optional elevation in meters. Nullable. | — |
| `landAreaKm2` | `Decimal?` | Optional land area in square kilometers. Nullable. | Decimal(12,3) |
| `historicalOverview` | `String?` | Optional village historical overview. Nullable. | — |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |
| `updatedAt` | `DateTime` | Last update timestamp. | Auto-updated |

**Model notes:** `slug` is unique; `governorateId` must reference an existing governorate. Location, land area, and historical overview are optional.

### `VillageAlias`

An alternative, historical, transliterated, or former name for a village.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `name` | `String` | Name variant as text. | Max 200 characters |
| `language` | `String?` | Optional language code. Nullable. | Max 10 characters |
| `kind` | `VillageNameKind` | Classification of the alternate name. Uses `VillageNameKind`. | — |
| `sourceId` | `String?` | Optional source supporting this name variant. Nullable. | UUID |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |

**Model notes:** A village cannot have duplicate `(villageId, name, kind)` combinations.

### `VillageNeighbor`

Directed relationship connecting a village to one of its neighbors.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `villageId` | `String` | Origin village ID (part of composite PK). | UUID |
| `neighborId` | `String` | Neighbor village ID (part of composite PK). | UUID |
| `note` | `String?` | Optional neighbor-relationship note. Nullable. | Max 250 characters |

**Model notes:** The ordered pair `(villageId, neighborId)` is the composite primary key. The schema does not enforce symmetric neighbor rows.

### `Source`

A bibliographic or institutional source used to establish provenance.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `referenceCode` | `String?` | Optional unique source reference code. Nullable. | Unique; Max 120 characters |
| `title` | `String` | Bibliographic source title. | Max 300 characters |
| `publisher` | `String` | Source publisher. | Max 200 characters |
| `type` | `SourceType` | Citation category (`SourceType`). | — |
| `url` | `String?` | Optional external source URL. Nullable. | — |
| `publishedYear` | `Int?` | Optional year of publication. Nullable. | — |
| `citationNote` | `String?` | Optional citation guidance. Nullable. | — |
| `isActive` | `Boolean` | Source availability flag, initially `true`. | Default: `true` |
| `createdById` | `String?` | Optional user who created the source. Nullable. | UUID |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |
| `updatedAt` | `DateTime` | Last update timestamp. | Auto-updated |

**Model notes:** `referenceCode` is optional and unique when provided. `isActive` defaults to `true`.

### `PopulationRecord`

A village population observation for a particular year and cited source.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `referenceYear` | `Int` | Observation year. | — |
| `population` | `Int` | Population count. | — |
| `sourceId` | `String` | Required source that substantiates this population figure. | UUID |
| `status` | `VerificationStatus` | Review state (`VerificationStatus`), initially `PENDING`. | Default: `PENDING` |
| `notes` | `String?` | Optional notes. Nullable. | — |
| `conflictNote` | `String?` | Optional note about disputed population values. Nullable. | — |
| `createdById` | `String?` | Optional user who entered the population record. Nullable. | UUID |
| `verifiedById` | `String?` | Optional reviewer who verified the population record. Nullable. | UUID |
| `verifiedAt` | `DateTime?` | Optional verification timestamp. Nullable. | — |
| `archivedAt` | `DateTime?` | Optional archival timestamp. Nullable. | — |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |
| `updatedAt` | `DateTime` | Last update timestamp. | Auto-updated |

**Model notes:** The same village/year can appear with distinct sources. The `(villageId, referenceYear, sourceId)` combination is unique, including when a record is archived.

### `HistoricalEvent`

A dated or undated historical event tied to a village.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `title` | `String` | Event title. | Max 200 characters |
| `description` | `String?` | Optional descriptive text. Nullable. | — |
| `eventYear` | `Int?` | Optional event year. Nullable. | — |
| `sourceId` | `String?` | Citation/source foreign key; optional in most content models. Nullable. | UUID |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |

**Model notes:** `eventYear` and `sourceId` are optional.

### `Landmark`

A village landmark, optionally with coordinates and a reference source.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `name` | `String` | Display name or item name. | Max 200 characters |
| `type` | `LandmarkType` | Landmark classification (`LandmarkType`). | — |
| `description` | `String?` | Optional descriptive text. Nullable. | — |
| `latitude` | `Decimal?` | Optional decimal latitude. Nullable. | Decimal(9,6) |
| `longitude` | `Decimal?` | Optional decimal longitude. Nullable. | Decimal(9,6) |
| `sourceId` | `String?` | Citation/source foreign key; optional in most content models. Nullable. | UUID |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |

**Model notes:** Location coordinates and source citation are optional.

### `HeritageItem`

An entry describing cultural or heritage content for a village.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `category` | `String` | Heritage category. | Max 100 characters |
| `name` | `String` | Display name or item name. | Max 200 characters |
| `description` | `String?` | Optional descriptive text. Nullable. | — |
| `sourceId` | `String?` | Citation/source foreign key; optional in most content models. Nullable. | UUID |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |

**Model notes:** `category` is a free-text string, not a Prisma enum.

### `AgricultureItem`

A crop associated with a village.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `cropName` | `String` | Crop name; unique within a village. | Max 160 characters |
| `description` | `String?` | Optional descriptive text. Nullable. | — |
| `sourceId` | `String?` | Citation/source foreign key; optional in most content models. Nullable. | UUID |

**Model notes:** Crop names are unique per village via `(villageId, cropName)`.

### `EconomicActivity`

An industry or profession connected with a village.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `name` | `String` | Display name or item name. | Max 160 characters |
| `type` | `EconomicActivityType` | Industry or profession (`EconomicActivityType`). | Default: `INDUSTRY` |
| `description` | `String?` | Optional descriptive text. Nullable. | — |
| `sourceId` | `String?` | Citation/source foreign key; optional in most content models. Nullable. | UUID |

**Model notes:** `type` defaults to `INDUSTRY` and may also be `PROFESSION`.

### `Facility`

A school, clinic, library, or other village facility.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `villageId` | `String` | Required village foreign key. | UUID |
| `name` | `String` | Display name or item name. | Max 200 characters |
| `type` | `FacilityType` | Facility classification (`FacilityType`). | — |
| `description` | `String?` | Optional descriptive text. Nullable. | — |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |

**Model notes:** `type` is a `FacilityType` enum; the model does not have a `sourceId`.

### `User`

A platform account and its access role.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `email` | `String` | Unique account email. | Unique; Max 250 characters |
| `passwordHash` | `String` | Password hash (not plaintext). | Max 255 characters |
| `role` | `UserRole` | Access role (`UserRole`), initially `VIEWER`. | Default: `VIEWER` |
| `isActive` | `Boolean` | Account activation flag, initially `true`. | Default: `true` |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |
| `updatedAt` | `DateTime` | Last update timestamp. | Auto-updated |

**Model notes:** Store a hashed password in `passwordHash`, never a plaintext password. `role` defaults to `VIEWER`.

### `AuditLog`

An audit event recording who changed what, before/after snapshots, and request correlation.

| Field | Prisma type | Meaning | Database constraints / behavior |
|---|---|---|---|
| `id` | `String` | UUID primary key. | PK; Default: `uuid()`; UUID |
| `actorId` | `String?` | Optional user foreign key for the actor. Nullable. | UUID |
| `entityType` | `String` | Name of audited entity type. | Max 80 characters |
| `entityId` | `String` | UUID of audited entity (not a general-purpose FK). | UUID |
| `action` | `AuditAction` | Recorded action (`AuditAction`). | — |
| `before` | `Json?` | Optional JSON snapshot of prior state. Nullable. | — |
| `after` | `Json?` | Optional JSON snapshot of subsequent state. Nullable. | — |
| `requestId` | `String?` | Optional HTTP correlation identifier. Nullable. | Max 100 characters |
| `createdAt` | `DateTime` | Creation timestamp. | Default: `now()` |

**Model notes:** `entityType`/`entityId` are a polymorphic reference recorded as values, not a database foreign key to each content table. Snapshots are optional JSON.

## Relationships and deletion behavior

### Required references

- `Village.governorateId` points to `Governorate.id` and uses **`onDelete: Restrict`**.
- Each `PopulationRecord` needs both a `Village` and a `Source`; both relations use **`Restrict`**.
- `VillageAlias`, `HistoricalEvent`, `Landmark`, `HeritageItem`, `AgricultureItem`, `EconomicActivity`, and `Facility` each have a required village relation using **`Restrict`**.

### Optional references

- `Village.nameOriginSourceId` and the optional `sourceId` on content records use **`onDelete: SetNull`** when the cited source is deleted.
- `Source.createdById`, `PopulationRecord.createdById`, `PopulationRecord.verifiedById`, and `AuditLog.actorId` use **`SetNull`** if the linked user is deleted.

### Neighbor relationships

- `VillageNeighbor` contains two references to `Village`: the origin (`villageId`) and neighbor (`neighborId`).
- Both relations use **`onDelete: Cascade`**, so a neighbor-link row is removed if either referenced village is deleted.
- Links are **directed**: creating A → B does not automatically create B → A at the database layer.

### Important deletion distinction

Most village-content relations use `Restrict`, so deleting a village with related rows can be rejected. `VillageNeighbor` is an exception with cascading deletion. `AuditLog.entityId` is stored as an identifier but is not a generic foreign key to the affected row; this allows logs to reference deleted entities.

## Enums

The following enum values are declared in the supplied Prisma schema. These values are persisted as enumerated types, not free-form strings.

| Enum | Permitted values | Purpose |
|---|---|---|
| `UserRole` | `ADMIN`, `EDITOR`, `REVIEWER`, `VIEWER` | User authorization role. |
| `VillageNameKind` | `ALTERNATIVE`, `HISTORICAL`, `TRANSLITERATION`, `FORMER` | Classification of village name variants. |
| `SourceType` | `CENSUS`, `GOVERNMENT`, `ACADEMIC`, `BOOK`, `WEBSITE`, `ARCHIVE`, `OTHER` | Bibliographic/source category. |
| `VerificationStatus` | `PENDING`, `VERIFIED`, `DISPUTED`, `REJECTED` | Population-record review status. |
| `LandmarkType` | `ARCHAEOLOGICAL`, `HERITAGE`, `RELIGIOUS`, `SPRING`, `VIEWPOINT`, `OTHER` | Landmark category. |
| `FacilityType` | `SCHOOL`, `CLINIC`, `LIBRARY`, `COMMUNITY_CENTER`, `PARK`, `SPORTS`, `OTHER` | Facility category. |
| `EconomicActivityType` | `INDUSTRY`, `PROFESSION` | Economic activity category. |
| `AuditAction` | `CREATE`, `UPDATE`, `DELETE`, `ARCHIVE`, `VERIFY`, `CONFLICT` | Recorded audit event type. |

## Indexes and business rules

The items below are derived from `@unique`, `@@unique`, `@@id`, and `@@index` in the schema. They are not an exhaustive description of indexes automatically created for primary keys or database internals.

| Model | Explicit rule / index | Why it matters |
|---|---|---|
| `Governorate` | Unique `nameAr`; unique `code` | Prevents duplicate governorate identities |
| `Village` | Unique `slug`; indexes `(governorateId, nameAr)` and `nameAr` | Slug uniqueness and village search/filter support |
| `VillageAlias` | Unique `(villageId, name, kind)`; index `name` | Prevents duplicate aliases in the same category and helps search |
| `VillageNeighbor` | Composite primary key `(villageId, neighborId)` | Prevents duplicate directed neighbor edges |
| `Source` | Unique `referenceCode`; index `(type, isActive)` | Citation identity and filtering |
| `PopulationRecord` | Unique `(villageId, referenceYear, sourceId)` | Allows multiple sources for the same village/year while preventing duplicate records for the same source |
| `PopulationRecord` | Index `(villageId, archivedAt, referenceYear DESC)`; indexes `sourceId`, `(status, archivedAt)` | Supports record history, source access, and review workflows |
| `HistoricalEvent` | Index `(villageId, eventYear)` | Village-event retrieval |
| `Landmark` | Index `(villageId, type)` | Landmark listing by type |
| `HeritageItem` | Index `(villageId, category)` | Heritage category filtering |
| `AgricultureItem` | Unique `(villageId, cropName)` | Prevents repeated crop entries per village |
| `EconomicActivity` | Index `(villageId, type)` | Industry/profession filtering |
| `Facility` | Index `(villageId, type)` | Facility category filtering |
| `User` | Unique `email` | Account identity |
| `AuditLog` | Index `(entityType, entityId, createdAt DESC)`; `(actorId, createdAt DESC)` | Efficient audit history by entity and actor |

### Population provenance example

Two observations for the **same village and reference year** are allowed when they cite **different source IDs**. This is intentional: conflicting or independently reported population data can coexist for verification. An archived observation still occupies its unique key.

## Migrations and development workflow

The repository's Prisma migrations evolve the database in a controlled way. The integrated project history discussed during team testing includes:

| Migration | Purpose |
|---|---|
| `202611220001_init_qaryati` | Initial relational schema |
| `20261129190000_add_economic_activity_type` | Adds the `EconomicActivityType` enum and related economic-activity changes |
| `202612010001_add_audit_delete_action` | Adds `DELETE` to the `AuditAction` enum |

The schema (not the database alone) is the authoritative model definition. Inspect migrations in [`prisma/migrations/`](../prisma/migrations/) before applying them to shared or production databases.

### Local commands (Windows PowerShell)

```powershell
# Generate the Prisma Client from the schema
npx.cmd prisma generate

# Show which migrations the configured database has applied
npx.cmd prisma migrate status

# Apply pending, already-reviewed migrations
npx.cmd prisma migrate deploy
```

`migrate status` is read-only. **`migrate deploy` changes the database**: confirm that the `.env` points to the intended database, and back up important data before applying migrations to a shared environment. Never commit `.env` or credentials.

### Isolated integration testing

The project includes [`scripts/test-isolated-db.cjs`](../scripts/test-isolated-db.cjs), which creates a separate local PostgreSQL database, applies migrations, and runs database integration and E2E tests.

```powershell
node --env-file=.env scripts/test-isolated-db.cjs
```

The script requires a reachable **local PostgreSQL** server and permissions to create databases. The generated test database is **not automatically dropped**, so clean it up intentionally when no longer needed. Avoid pointing ad-hoc integration tests at databases containing important data.

## Data integrity and security

1. **Foreign keys:** Use required references to prevent orphaned population/content records; nullable citations remain optional.
2. **Provenance:** Prefer attaching a `Source` to records that support it, especially population observations where it is mandatory.
3. **Unique keys:** Respect the schema's natural composite keys and source/village identifiers when importing data.
4. **User credentials:** `User.passwordHash` stores a hash. Never store plaintext passwords or publish credentials, database URLs, access tokens, or database exports containing personal information.
5. **Audit history:** `AuditLog` records `actorId`, `action`, `before`, `after`, and optional `requestId` for traceability. Its polymorphic `entityId` is not enforced as a foreign key across content tables.
6. **Deletion rules:** Distinguish hard deletes from archival (`PopulationRecord.archivedAt`) and review `Restrict`, `SetNull`, and `Cascade` semantics before deleting records.
7. **Schema changes:** Introduce structural changes through reviewed Prisma migrations, then regenerate Prisma Client and run integration/E2E tests.

## Related documentation

- [Project README](../README.md)
- [System architecture](architecture.md)
- [API modules](modules-api.md)
- [Student 5 implementation report](student5-implementation-report.md)
- [Student 5 test report](student5-testing-report.md)
- [Prisma schema](../prisma/schema.prisma)

---

*Generated from the Qaryati `prisma/schema.prisma` shared on 2026-12-03. If the schema changes, update this document and its ER diagram as part of the same pull request.*
