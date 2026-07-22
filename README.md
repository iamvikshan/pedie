<div align="center">

# Pedie

> "There is no rest for me in this life. Perhaps in the next."

[![wakatime](https://wakatime.com/badge/gitlab/vixshan/pedie.svg)](https://wakatime.com/badge/gitlab/vixshan/pedie)
[![Build & Push Docker Image](https://github.com/iamvikshan/pedie/actions/workflows/release.yml/badge.svg)](https://github.com/iamvikshan/pedie/actions/workflows/release.yml)
[![Sync to GitLab](https://github.com/iamvikshan/pedie/actions/workflows/sync.yml/badge.svg)](https://github.com/iamvikshan/pedie/actions/workflows/sync.yml)

</div>

Premium refurbished electronics e-commerce platform built on Next.js, Supabase,
and Zod.

## Project Hub

This repository consolidates system guidelines and technical documentation
inside the openwiki/ directory.

- **Wiki Sitemap**: Refer to [openwiki/index.md](openwiki/index.md) for the
  sitemap and indexing of all content pages (including Design System,
  Application Architecture, Database relational schemas, and Logistics
  processes).
- **Workspace Roadmap**: Refer to [ROADMAP.md](ROADMAP.md) for active
  implementation phases and detours (max 254 lines).
- **Directory Structure**: Refer to [openwiki/tree.md](openwiki/tree.md) for the
  tree of tracked files.

## Developer Quick Start

Ensure Bun version 1.3.14 or greater is installed locally.

### Start the Development Server

```bash
bun dev
```

### Run Linting and Type Verification

```bash
bun run check
```

### Execute Tests

```bash
bun test
```

### Format Codebase

```bash
bun run f
```

### Build for Production

```bash
bun run build
```

### Sync Local Supabase Types

Ensure Docker and the local Supabase container stack are running, then execute:

```bash
bun db types
```
