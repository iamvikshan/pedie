# Wiki First

## Rule

Before answering architectural questions, creating database tables, or making
non-trivial modifications, read the wiki.

## Protocol

1. Open `openwiki/index.md`. Identify candidate pages.
2. Read those pages.
3. Answer using wiki content. Cite with clickable links.
4. Log reads in `openwiki/log.md`.
5. If wiki is stale: fire `openwiki code --update --print` in background, log
   invocation in `openwiki/log.md`, and read codebase directly.

## Reporting

- Non-trivial tasks: write to `.gossip/[TASK]_[PLAN|AUDIT|BLUEPRINT|REPORT].md`
- Trivial tasks: summarize inline.
- Milestones: append to `ROADMAP.md`.
