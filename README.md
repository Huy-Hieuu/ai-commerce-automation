# ai-commerce-automation

An AI commerce content engine: product data in, original, licensed, human-approved short-form videos out.
Every stage is an idempotent job with retries, dead-lettering, an audit trail, and a cost ledger.
Multi-brand, multi-channel, and built to grow from 100 to 10,000 approved assets per day.

> Work in progress.
> Phase 1 (plan, architecture, domain core) is in place; the pipeline, console, and automation land next.
> See [docs/PLAN.md](docs/PLAN.md).

## Docs

- [Plan](docs/PLAN.md): phases and what each one demos.
- [Architecture](docs/ARCHITECTURE.md): context, containers, pipeline, state machine, data model, scaling path.
- [Operations](docs/OPERATIONS.md): SLOs, failure handling, approval policy, compliance, runbooks.
- [Costs](docs/COSTS.md): cost per approved asset, formulas, worked example.
- [Decisions](docs/adr/README.md): architecture decision records.

## Develop

```bash
pnpm install
pnpm check   # lint + typecheck + unit tests
```

## License

[MIT](LICENSE)
