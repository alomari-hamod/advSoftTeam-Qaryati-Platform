# ADR-002: Database and Data Access Technology Selection

**Status:** Accepted
**Project:** Qaryati – Palestinian Villages Knowledge Platform

## 1. Context

Qaryati manages structured and interconnected information about Palestinian villages, including administrative affiliations, population records, historical events, landmarks, and information sources.

The system requires reliable relational data storage, data consistency, efficient querying, and support for complex relationships.

## 2. Decision

We selected **PostgreSQL** as the relational database management system.

**Prisma ORM** will be used for application-level database access, complemented by selected Raw SQL queries where appropriate.

## 3. Alternatives Considered

**MySQL**

A widely used relational database with strong ecosystem support. However, PostgreSQL was preferred for its advanced SQL capabilities and flexibility for complex relational queries.

**MongoDB**

Provides flexible document-based storage but was not selected because the project requires a relational database and manages strongly related entities.

**Direct SQL without an ORM**

Provides greater control over queries but increases the amount of manual data-access code and maintenance effort.

## 4. Rationale

PostgreSQL provides:

- Strong relational integrity and transaction support.
- Foreign keys and constraints for maintaining data consistency.
- Advanced SQL functionality and indexing capabilities.
- Support for complex queries involving multiple related entities.

Prisma provides:

- A structured database schema.
- Type-safe database access.
- Database migrations.
- Improved development productivity and maintainability.

Raw SQL will be used selectively to demonstrate appropriate query optimization and advanced database access.

## 5. Consequences

**Advantages:**

- Reliable relational data management.
- Clear relationships between domain entities.
- Type-safe application-level database operations.
- Easier database schema evolution using migrations.
- Flexibility to optimize selected queries using Raw SQL.

**Trade-offs:**

- Database schema changes require careful migration management.
- Prisma introduces an additional abstraction layer.
- Complex queries may require Raw SQL.
- Team members must coordinate changes to shared database models.

## 6. Implementation Status

PostgreSQL and Prisma have been selected but are not yet integrated into the application.

The current Villages module uses temporary in-memory storage.

Database schema design, entity relationships, constraints, indexing, and migration management will be finalized in coordination with the database team member before persistence integration.