A code wiki for this local repository. Prioritize a concise quickstart,
architecture overview, source map, key workflows, domain concepts,
operations/runbook notes, testing guidance, and integration points. Inspect git
history to understand reasoning behind code changes and the progression of the
repository. Keep pages grounded in the repository structure and recent code
changes. Prefer practical navigation for engineers over generic summaries.

## Wiki & Rules Architecture

- **`openwiki/*` (Context Layer)**: Provides codebase context, architecture
  overviews, sitemaps, domain concepts, runbooks, and generated documentation.
  - **The docs are alive.** Agents may hand-edit `openwiki/*` and are
    **encouraged to fix drift on contact** — a page that contradicts the code is
    a bug, and the agent that noticed it is the one that fixes it. Read
    `openwiki/INSTRUCTIONS.md` first (it defines what the wiki is for), preserve
    each page's **YAML frontmatter** (`type`, `title`, `description`, `tags` —
    openwiki auto-indexes from it), and keep the edit grounded in the code you
    just read rather than in prose you assumed.
  - **Generated vs hand-authored.** `openwiki/tree.md` and the pipeline-produced
    survey pages are regenerated — do not hand-edit them; fire
    `openwiki code --update --print` (fire-and-forget) and read the codebase
    directly. Hand-authored pages (`openwiki/architecture/admin.md`,
    `openwiki/architecture/shadcn-migration.md`) are living specs: edit them
    **inline**, and record dated entries in their `§Amendments` / `§Deferments`
    sections so the numbered decisions stay readable.
  - **`openwiki/log.md`** is **strictly reverse-chronological — newest entry
    first**: always **prepend** a new `## [YYYY-MM-DD] …` block directly under
    the `**TL;DR**` line; never append to the bottom. It logs:
    - Reads from `openwiki/*`, `ROADMAP.md`, and `DESIGN.md`.
    - Edits to `openwiki/*`, `ROADMAP.md`, `DESIGN.md`, or core decisions.
    - `openwiki code --update --print` fire-and-forget invocations.
  - **`ROADMAP.md` is edited inline as we ship** — tick the boxes and rewrite
    the affected section in place; do **not** append a new milestone block at
    the bottom for work that belongs to an existing section. The requirement is
    that a supporting `openwiki/*` page carries the detail the roadmap
    summarises, so the lean roadmap always has somewhere deeper to point.
