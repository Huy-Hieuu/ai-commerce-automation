# 014. Local HyperFrames compositions, with the SVG renderer retained

- Status: accepted
- Date: 2026-12-09
- Supersedes: [005](005-ffmpeg-svg-renderer.md) as the default renderer

## Context

The still-frame renderer is reproducible, but its motion affects the entire raster and captions cannot animate independently. Product films need restrained scene motion and readable kinetic captions without paid media, cloud rendering, or an account.

## Decision

`VIDEO_RENDERER=hyperframes` is the default behind the existing `renderDraft` / `burnCaptions` functions. We pin HyperFrames 0.10.23 and GSAP 3.14.2. Each job writes local HTML scene compositions, bundled fonts, images and GSAP into its attempt directory. A paused timeline is seekable at any frame. No CDN assets or HeyGen cloud/account are used. Docker includes Chromium; Node 22.19+ and FFmpeg are required. Rendering uses one browser worker per job. The CLI serializes local renders per user account, so elapsed time can include its render-lock wait. Each process defaults to one render and one caption job at a time, with 8/7 minute hard timeouts. These browser stages are heavier than the SVG path; the prior concurrent demo run exhausted the 3 minute caption budget, so the default is deliberately bounded.

Portrait scenes centre a large product hero, with lower-third captions and a persistent price/CTA. The render stage produces product scenes and mixes the existing voice tracks and licensed music with FFmpeg. The separate caption stage uses HyperFrames to composite every timed cue (including hook and CTA), then copies the original audio. The FFmpeg loudness chain explicitly declares stereo after `loudnorm`, including on FFmpeg 5.1 in the Debian CI image. It still stores the WebVTT sidecar. QC measures the final file, and approval and publishing contracts are unchanged. The registry's Pill Karaoke, Soft Blur In and CTA Lockup primitives inform the caption and arrival implementations; see `packages/render/NOTICE.md`.

`VIDEO_RENDERER=svg` explicitly selects the retained resvg/FFmpeg implementation. Failed HyperFrames jobs do **not** silently fall back. An item persists its renderer so a caption retry cannot switch engines after a configuration change; older items without that field use the legacy caption path.

Audit metadata records the engine and measured wall seconds. The cost ledger retains its existing **estimated** vCPU-seconds calculation (wall time × configured render threads). It is not a CPU profiler, provider invoice, or measured cloud bill; Chrome and FFmpeg utilization vary. Offline provider usage also remains estimated. Stage-run durations include failed attempts, while the existing ledger records successful stage outcomes only.

## Alternatives considered

- Replacing the queues or caption contract: unnecessary; renderer functions already provide the required boundary.
- Deleting SVG: removes a tested option for installations without Chromium.
- Cloud rendering or generated stock footage: conflicts with the offline, zero-spend demo requirement.

## Consequences

- Chromium adds memory and install size; render concurrency should be tuned with measured throughput. The old capacity planner assumptions are illustrative, not HyperFrames benchmarks.
- Exact bytes can differ across Chrome/FFmpeg versions; pin the container/runtime for reproducible pixels and timing. “Deterministic” means the composition has no random clocks or external assets.
- Caption timing comes from script segments, not speech recognition. Fake TTS is silent; karaoke timing within each cue is evenly distributed and must not be presented as word-level alignment to recorded speech.
- Each attempt removes its scratch composition; reproduce an asset with the running pipeline and the same product/script/provider inputs.
