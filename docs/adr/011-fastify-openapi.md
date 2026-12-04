# 011. Fastify with zod schemas and generated OpenAPI

- Status: accepted
- Date: 2026-12-04

## Context

The API is used by the console, n8n, and future integrations.
Request validation and documentation must not drift apart.

## Decision

Fastify with `fastify-type-provider-zod`: each route declares zod schemas for params, query, and body.
The same schemas generate the OpenAPI document served at `/docs`.

## Alternatives considered

- NestJS: more structure than this API needs.
- Express: no built-in schema validation or serialization.

## Consequences

- A route without a schema is visible in review because it does not appear in the docs.
- Response schemas are not declared yet, so the docs describe inputs precisely and outputs only loosely.
