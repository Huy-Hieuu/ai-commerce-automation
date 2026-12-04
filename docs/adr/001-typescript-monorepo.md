# 001. TypeScript monorepo with pnpm workspaces

- Status: accepted
- Date: 2026-12-04

## Context

The API, the workers, and the console share domain rules: stages, state transitions, compliance checks, cost and capacity models.
If those rules are duplicated, the console and the workers will disagree.
The team is small, so one language across backend and frontend lowers the cost of every change.

## Decision

One repository, pnpm workspaces, TypeScript everywhere.
`apps/*` are deployables (api, worker, web).
`packages/*` are libraries with one responsibility each (core, db, queue, providers, render, storage, channels).
Packages export their TypeScript source; apps run with `tsx` and the console is bundled by Vite, so there is no separate build step per package.

## Alternatives considered

- Python backend with a TypeScript console: strong media and ML ecosystem, but the domain rules would exist twice.
- Separate repositories: clean ownership, but every cross-cutting change needs coordinated releases.
- Nx or Turborepo: useful at many more packages; plain pnpm scripts are enough today.

## Consequences

- `packages/core` is imported by both the worker and the browser, so it must stay free of IO.
- Running TypeScript through `tsx` in containers is simple; if cold start or memory matters later, bundle each app with esbuild.
