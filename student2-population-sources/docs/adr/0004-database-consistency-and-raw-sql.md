# ADR 0004 — Serializable Writes, Indexed Reads, Parameterized Native Query
**Status:** Proposed  
**Context:** Competing population submissions can occur concurrently; project explicitly requires ORM and selected Raw SQL plus performance analysis.  
**Decision:** Use Prisma ORM by default; serializable interactive transactions with bounded retry (`P2034`) for population writes; indexes on village/year/source, verification state and audit lookups. Use parameterized `$queryRaw` for population history summary (count, min year, max year).  
**Alternatives:** Read-committed transactions may expose concurrency anomalies; writing all SQL manually increases maintenance; caching early lacks measured benefit.  
**Trade-offs:** Serializable transactions may retry under contention and cost some throughput; measured optimization will determine future changes.  
**Consequences:** Integration tests must include concurrent writes; student 5 measures read-heavy/write-heavy k6 scenarios before/after any index/caching change.
