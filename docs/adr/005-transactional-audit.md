# ADR 005 · Record audit events in the mutation transaction

**Status:** Accepted

A mutation followed by a separate audit write could commit a business change without an audit row. Use the same Prisma transaction for both operations. Lock village rows before taking before snapshots, and reuse the existing serializable transaction for account changes.

The approach adds a database write and can fail the mutation when audit persistence fails. Account snapshots have a narrow field allowlist. Audit retrieval uses existing administrator guards and bounded pagination.
