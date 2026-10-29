# ADR-001: Architecture Style Selection

**Status:** Accepted
**Project:** Qaryati – Palestinian Villages Knowledge Platform

## 1. Context

Qaryati requires a backend architecture that supports multiple functional areas, including village management, population records, geography, heritage, and user authentication.

The system must be maintainable, testable, and suitable for collaborative development by a five-member team.

## 2. Decision

We selected **Modular Monolith combined with Layered Architecture**.

The application will operate as a single deployable backend while organizing functionality into separate modules.

Within each module, responsibilities will be separated into Controller, Service, and Data Access layers.

## 3. Alternatives Considered

**Traditional Monolithic Architecture**

Simple to develop and deploy, but may become difficult to maintain without clear module boundaries.

**Microservices Architecture**

Supports independent service deployment and scaling but introduces additional complexity in communication, deployment, testing, and data consistency.

## 4. Rationale

The selected architecture provides a balance between modularity and development simplicity.

It allows team members to work on different functional areas while maintaining one application and a consistent development environment.

The layered structure also improves separation of concerns and testability.

## 5. Consequences

**Advantages:**
- Clear separation of responsibilities.
- Easier development and deployment compared with microservices.
- Improved maintainability and testability.
- Suitable for the project's scope and team size.

**Trade-offs:**
- Modules share one application deployment.
- Independent scaling of individual modules is limited.
- Module boundaries must be enforced to avoid tight coupling.

## 6. Implementation Status

The NestJS project and initial Villages module have been created.

Controller and Service layers are implemented for the current in-memory village operations.

A dedicated persistent data-access layer will be introduced during PostgreSQL and Prisma integration.