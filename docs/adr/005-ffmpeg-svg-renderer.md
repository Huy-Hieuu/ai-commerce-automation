# 005. SVG frames + FFmpeg as the default renderer

- Status: superseded by [014](014-hyperframes-local-renderer.md)
- Date: 2026-12-04

## Context

We need at least three templates, batch rendering on CPU nodes, deterministic output, and captions that look the same on every machine.
Remotion renders React compositions in headless Chrome, which is flexible but needs a browser per render node and is slower per second of video.
FFmpeg builds differ: some lack `drawtext` or `libass`, which breaks text rendering.

## Decision

Templates compose each beat as SVG (layout, typography, product imagery) and rasterise it with resvg using fonts bundled in the repo.
FFmpeg only does motion (push-in, pan, cross-fade), audio mixing, overlay of caption images, and encoding.
This needs nothing from FFmpeg beyond core filters, so the same output comes from a laptop and a render node.

## Alternatives considered

- Remotion: richer animation and a React authoring model; kept as an option behind the same template contract for motion-heavy templates.
- FFmpeg `drawtext` and `subtitles`: fewer moving parts, but depends on FFmpeg build flags and gives weaker typography.
- Cloud render APIs: fast to start, but per-minute pricing and less control over quality checks.

## Consequences

- Text layout (wrapping, sizing) is our code, covered by tests.
- Heavy motion graphics are harder; that is the trigger to add a Remotion template.
