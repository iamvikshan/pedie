---
type: Reference
title: CI Inline Review Comments
description:
  Spec for upgrading scripts/ci-report.ts from workflow annotations to threaded
  inline review comments on the PR diff, as qodo and pullfrog post. Records the
  three constraints that make a naive implementation fail.
tags: [ci, github-actions, code-health, review, tooling, oxlint, devex]
---

# CI Inline Review Comments

**Status:** specified, not built.

## What exists

`scripts/ci-report.ts` runs every gate and emits two things:

1. **Workflow annotations** — `::error file=…,line=…,col=…::message` on stdout.
   GitHub renders these on the Files Changed tab.
2. **A sticky PR comment** — one markdown summary, updated in place on each push
   via `marocchino/sticky-pull-request-comment`.

## What is wanted

Threaded inline comments, the way qodo and pullfrog post them: attached to a
line, replyable, resolvable, and surviving as conversation.

Workflow annotations look similar but are not the same object. They are
ephemeral run output — not resolvable, not replyable, they do not appear in the
Conversation tab, and they vanish when the run is garbage-collected. For a
migration where a finding may be discussed across several pushes, a resolvable
thread is the difference between a review tool and a log.

## The API

One call creates a review with all its comments:

```
POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews
{
  "event": "COMMENT",
  "comments": [
    { "path": "src/…/file.tsx", "line": 42, "side": "RIGHT", "body": "…" }
  ]
}
```

`pull-requests: write` is required, which `code-health.yml` already grants.

Prefer one review over N individual `POST …/comments` calls: it produces a
single notification instead of thirty, and it is one request against the rate
limit.

## The three constraints

These are the reasons a naive implementation fails, and the reason this is a
spec rather than a patch.

### 1. A comment on a line outside the diff is rejected

GitHub 422s the entire review if any comment targets a line not present in the
diff. Since the gates lint the whole repo, most findings are on untouched lines
and cannot be commented on at all.

So the reporter must intersect findings with the changed-line set:

```
GET /repos/{owner}/{repo}/pulls/{n}/files   → per-file patch hunks
```

Parse each `patch` for `@@ -a,b +c,d @@` headers and collect the resulting
right-side line numbers. Only findings landing in that set may become inline
comments; **everything else stays in the sticky summary**, which is what makes
the summary still necessary rather than redundant.

### 2. Re-runs must not repost

Every push re-runs the gates. Without dedupe, the same finding is posted again
on each run and the PR fills with duplicates.

Before posting, fetch existing comments:

```
GET /repos/{owner}/{repo}/pulls/{n}/comments
```

Skip any finding whose `(path, line, rule-id)` already has a comment authored by
this workflow. Embed a stable marker in the body — an HTML comment such as
`<!-- pedie-ci:{rule}:{path}:{line} -->` — so matching is exact rather than a
fuzzy body comparison. This is the same trick the sticky-comment action uses.

Outdated threads (the line changed) should be left alone: GitHub marks them
outdated on its own, and deleting them destroys the conversation.

### 3. Volume

The repo carries a large, deliberately baselined debt, and the existing reporter
already caps annotations for that reason. Thirty inline comments on one PR is
noise, not review.

Cap inline comments at roughly 20, prioritising: new `error` severity first,
then `warning`, and within each, rules that are not part of the baselined
migration debt. The summary keeps the full count, so nothing is hidden — it is
only the inline channel that is rationed.

## Suggested shape

Additive; nothing about the current output changes.

```txt
scripts/
├── ci-report.ts          # unchanged: runs gates, writes the summary
└── ci/
    ├── diffLines.ts      # PR files → Map<path, Set<line>>
    ├── existing.ts       # existing bot comments → Set<marker>
    └── inlineReview.ts   # findings ∩ diff, minus existing, capped → one review
```

`ci-report.ts` gains a `--inline` flag, off by default, so a local run never
tries to reach the API. The workflow passes it only for
`github.event_name == 'pull_request'`.

The findings already carry everything needed: `oxlint --format=json` gives
`{ message, code, severity, filename, labels[].span{line,column} }`, and that
shape is what the current annotation emitter consumes.

## Acceptance

- A finding on a changed line appears as a resolvable inline thread.
- A finding on an unchanged line appears only in the sticky summary.
- Pushing again does not duplicate an existing comment.
- A run with zero eligible findings posts no review at all, rather than an empty
  one.
- The gate's exit code is unchanged: CI is advisory by design, and this changes
  presentation only.
