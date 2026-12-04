# 006. Model providers split by capability, with a fake driver

- Status: accepted
- Date: 2026-12-04

## Context

Script writing, image understanding, speech, and image generation are bought from different vendors, priced differently, and fail differently.
Self-hosted models (vLLM, Ollama) speak the OpenAI protocol.
Tests and demos must run without paid keys.

## Decision

`packages/providers` defines one interface per capability: `LlmProvider`, `VisionProvider`, `TtsProvider`, `ImageProvider`.
Each capability is configured separately (`LLM_PROVIDER`, `VISION_PROVIDER`, `TTS_PROVIDER`, `IMAGE_PROVIDER`) with drivers `fake`, `openai`, and `openai_compatible` (same protocol, custom base URL).
Every call returns usage so the cost ledger stays complete.
The `fake` driver is deterministic, produces valid outputs (scripts that pass the schema, procedural images, silent speech tracks), and reports estimated usage.

## Alternatives considered

- One `ModelProvider` with every method: forces every vendor to implement everything and couples unrelated rate limits.
- LangChain or similar: more abstraction than four small interfaces need.

## Consequences

- Mixing vendors (a self-hosted LLM with a hosted TTS) is configuration, not code.
- Adding a vendor with a different protocol is one new driver file per capability.
