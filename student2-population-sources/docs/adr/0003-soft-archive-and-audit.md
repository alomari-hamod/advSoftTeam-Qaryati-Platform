# ADR 0003 — Archiving and Transactional Audit for Important Writes
**Status:** Proposed  
**Context:** Deleting or silently editing historical evidence destroys provenance. The fifth student owns the platform-wide audit subsystem.  
**Decision:** Population `DELETE` is logical archive via `archivedAt`. Store actor/action/before/after and timestamp in `AuditLog` within the same database transaction as writes. Prevent hard deletion of referenced Sources; inactive Sources retain existing references.  
**Alternatives:** Hard deletion, external best-effort log calls.  
**Trade-offs:** More storage and coordination with Audit owner; accurate history, transaction integrity and safe review.  
**Consequences:** Read APIs filter archived rows. Database retention/PII policies and generalized audit logging need team approval.
