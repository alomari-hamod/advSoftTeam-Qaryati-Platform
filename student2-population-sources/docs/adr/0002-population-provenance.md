# ADR 0002 — Population Observations Are Historical, Source-Backed Records
**Status:** Proposed  
**Context:** Population varies by year and evidence. Different official or historical references may disagree.  
**Decision:** Separate `PopulationRecord` from `Village`. Require `referenceYear`, nonnegative `population`, and valid `sourceId`. Allow multiple sources for the same village/year, with `UNIQUE(villageId, referenceYear, sourceId)`. Flag numerical conflicts as DISPUTED, preserve evidence and write audit records.  
**Alternatives:** Storing one `population` field on Village loses history; unique(village,year) rejects competing evidence.  
**Trade-offs:** More records, review workflow and conflict logic; stronger traceability and scholarly integrity.  
**Consequences:** Reviewers must resolve ambiguity before marking records VERIFIED. Zero is allowed.
