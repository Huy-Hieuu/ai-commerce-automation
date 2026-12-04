# 012. Vite + React single-page console

- Status: accepted
- Date: 2026-12-04

## Context

The console is an internal tool behind authentication: no SEO, no server rendering needs.
It imports `packages/core` directly to share rules (valid actions, capacity model).

## Decision

Vite, React, React Router, TanStack Query for server state with polling for live updates, Tailwind CSS for styling, Recharts for charts.
In Docker the built files are served by nginx, which also proxies `/api` to the API.

## Alternatives considered

- Next.js: server rendering and routing conventions we do not need, plus a Node server to run.

## Consequences

- Live updates use polling (2 seconds); server-sent events are a drop-in upgrade if polling load matters.
