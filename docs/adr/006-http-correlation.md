# ADR 006 · Generate server-side HTTP correlation IDs

**Status:** Accepted

Generate a UUID at request entry and return it in the response header. Carry it through async request context so transactional audit writers can correlate without adding request-ID arguments across controllers and services. Script and direct service callers can operate without an HTTP context.

Use the matched route template and an explicit allowlist of HTTP log fields. This lowers disclosure risk and keeps route cardinality bounded. Errors can be investigated using the response status, request ID, and correlated records. [Operational notes](../student5-implementation-report.md)
