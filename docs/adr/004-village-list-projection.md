# ADR 004 · Limit village list data retrieval

**Status:** Accepted

The village list API needs a small subset of the persisted identity, governorate, and alias data. Prisma query tracing showed that the original list loaded full rows and relations and mapped away most fields.

Use a Prisma projection with the existing search predicates, relation loading, pagination, and response mapper. The captured 20-row result fell from 18,654 to 4,674 serialized bytes. k6 results varied by load. A new index would add write and storage costs, while the measured high-match scan completed in under 0.5 ms. [Performance report](../performance-report.md)
