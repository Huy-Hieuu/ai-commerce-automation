# 013. Biome for lint and format, Vitest for tests

- Status: accepted
- Date: 2026-12-04

## Context

Lint, format, and tests must be fast enough to run on every save and in CI on every push.

## Decision

Biome handles both linting and formatting with one config.
Vitest runs unit tests across packages from the root; end-to-end tests run against a live `docker compose` stack with a separate config.

## Alternatives considered

- ESLint + Prettier: more plugins, two tools, slower.
- Jest: slower with TypeScript and ESM.

## Consequences

- Some ESLint-only rules are not available; none are needed today.
