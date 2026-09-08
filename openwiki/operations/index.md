# Files

- [CI Inline Review Comments](ci-inline-review.md) - Spec for upgrading scripts/ci-report.ts from workflow annotations to threaded inline review comments on the PR diff, as qodo and pullfrog post. Records the three constraints that make a naive implementation fail.
- [Database CLI and Migration Consolidation](database-cli.md) - The bun db entry point replacing scripts/db/supabase.sh, and the pg_dump-based snapshot workflow that consolidates the migration chain into one baseline. Records why Supabase's own squash is the wrong tool, exactly what the snapshot must carry that a public-schema dump drops, and the MCP-drift repair path.
- [Operations and Development Runbooks](runbooks.md) - Detailed walkthroughs for local database syncs, M-Pesa/PayPal integration testing, checkout state machines, and testing boundaries.
