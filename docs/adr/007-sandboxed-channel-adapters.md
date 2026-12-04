# 007. Channel adapters; social channels are sandboxed until authorised

- Status: accepted
- Date: 2026-12-04

## Context

Each sales channel has its own publish API, rules, and metrics.
Posting must only happen through authorised business accounts and official APIs.
The project must be demoable without any account.

## Decision

A `ChannelAdapter` has two operations: `publish` and `fetchMetrics`.
`file_export` is a real adapter that writes the video, captions, thumbnail, and a post manifest to storage.
`tiktok_shop` and `instagram_reels` are sandbox adapters: they validate against channel rules, return sandbox ids, synthesise deterministic metrics, and contain no network code.

## Alternatives considered

- Browser automation for posting: violates platform terms and is fragile.
- Third-party social schedulers: possible later as another adapter.

## Consequences

- Going live on a channel is a new adapter implementation plus credentials, with no pipeline changes.
- Demo metrics are synthetic and labelled as such in the console.
