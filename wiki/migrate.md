# Migrate

**TL;DR:** Standalone workspace migration and backup tool in `migrate/`, spun
off from `scripts/migrate.ts`. Backs up workspace state to Cloudflare R2,
restores from R2 backups, with a config file at `~/.migraterc`.

## Architecture

- **Runtime:** Bun 1.3.14+ exclusively. All I/O uses `Bun.file()`,
  `Bun.spawnSync()`, `Bun.write()`.
- **Config:** `~/.migraterc` in JSON. `migrate init` creates it.
  `migrate config set` modifies it. Falls back to environment variables.
- **R2 client:** Uses `aws4fetch` (only dep outside Bun stdlib) for
  S3-compatible API. XML list parsing via regex (no XML dep needed).
- **Path resolution:** Paths in config use `~` for `$HOME`, `{cwd}` for current
  working directory. Tar is invoked with `-C /` so leading `/` is stripped.

## CLI Reference

```
migrate backup     backup [--keep N] [--prefix P] [--dry-run]
migrate restore    restore [--backup KEY] [--supabase] [--dry-run]
migrate list       list [--prefix P]
migrate config     config <show|init|set>
migrate init       init
```

## Files

| File                    | Purpose                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `migrate/src/index.ts`  | CLI dispatch, backup/restore/list/config/init commands                                                          |
| `migrate/src/config.ts` | Config loader/writer, path resolver, defaults                                                                   |
| `migrate/src/r2.ts`     | R2 upload, download, delete, list operations                                                                    |
| `migrate/src/prompt.ts` | Interactive prompts: confirm, select, textInput. Ported from `in.js`. Uses Bun stdin/stdout with TTY detection. |
| `migrate/package.json`  | Bun project config, deps: aws4fetch + @types/bun                                                                |
| `migrate/tsconfig.json` | Strict TypeScript config, dom lib for BodyInit/fetch                                                            |

## Default Backup Paths

Mirrors the original `scripts/migrate.ts`: `~/.gemini/config`,
`~/.gemini/antigravity-cli/*`, `~/.atlasrc`, `~/.rlscleanerrc`, `~/.omniroute`,
`~/.openwiki`, `{cwd}/.env`, `{cwd}/supabase/.temp`, `{cwd}/supabase/seed.sql`,
`~/.config/opencode/opencode.json`, `{cwd}/.opencode/*`, `{cwd}/opencode.json`,
`{cwd}/.gossip`
