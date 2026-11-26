# ADR 0001 — Modular Monolith + Shared PostgreSQL
**Status:** Proposed (requires team approval)  
**Context:** Educational backend project with 5 parallel owners; requirements prioritize maintainability, security, testability and justifiable architecture.  
**Decision:** One NestJS process split into cohesive modules (Village, Population, Sources, History, Geography, Auth, Audit) with explicit service dependencies; one PostgreSQL relational schema with Prisma and migrations. Keep domain rules within services, avoid HTTP calls between local modules.  
**Alternatives:** Microservices add deployment and distributed transaction complexity; unstructured monolith increases coupling.  
**Trade-offs:** Shared schema requires coordination and migrations; lower operational overhead and simpler consistency/testing.  
**Consequences:** Agree on DTOs, AppModule imports and single PrismaService before merging feature branches.
