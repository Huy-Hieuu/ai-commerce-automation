---
version: alpha
name: Cutting Room
description: >-
  The design language of the Content Engine operator console.
  An editing suite for short video at volume: a quiet screening-room canvas,
  one signal colour per production stage, monochrome actions, and rendered frames as the only heroes.
colors:
  # Light theme, "paper". The default.
  canvas: "#f3f1ec"
  surface: "#ffffff"
  raised: "#ffffff"
  sunken: "#eae7e0"
  ink: "#14161b"
  ink-2: "#3b4049"
  muted: "#666a73"
  faint: "#9c9fa6"
  line: "#e2ded6"
  line-strong: "#cbc5ba"
  action: "#14161b"
  on-action: "#ffffff"
  focus: "#2f5bea"
  ok: "#1d8348"
  warn: "#a2660a"
  danger: "#c2372b"
  stage-script: "#b8930a"
  stage-source: "#0f8a9c"
  stage-compliance: "#1d8348"
  stage-render: "#a23a91"
  stage-caption: "#cf4a35"
  stage-qc: "#3552c9"
  stage-review: "#14161b"
  stage-done: "#6f7480"
  stage-fail: "#c2372b"
  # Dark theme, "screening room".
  canvas-dark: "#0a0c10"
  surface-dark: "#12151b"
  raised-dark: "#191d25"
  sunken-dark: "#0e1015"
  ink-dark: "#f1f3f6"
  ink-2-dark: "#c3c8d1"
  muted-dark: "#8b93a1"
  faint-dark: "#5f6673"
  line-dark: "#222732"
  line-strong-dark: "#353c4a"
  action-dark: "#f1f3f6"
  on-action-dark: "#0a0c10"
  focus-dark: "#8db0ff"
  ok-dark: "#4cc38a"
  warn-dark: "#e5b93c"
  danger-dark: "#f06a5d"
  stage-script-dark: "#e8c547"
  stage-source-dark: "#44c7db"
  stage-compliance-dark: "#4cc38a"
  stage-render-dark: "#d877c8"
  stage-caption-dark: "#f0775f"
  stage-qc-dark: "#7c93f5"
  stage-review-dark: "#f1f3f6"
  stage-done-dark: "#8b93a1"
  stage-fail-dark: "#f06a5d"
typography:
  display:
    fontFamily: Archivo Variable
    fontSize: 38px
    fontWeight: 740
    fontStretch: 122%
    lineHeight: 1.02
    letterSpacing: -0.026em
  figure:
    fontFamily: Archivo Variable
    fontSize: 30px
    fontWeight: 700
    fontStretch: 116%
    lineHeight: 1.05
    letterSpacing: -0.03em
  title:
    fontFamily: Archivo Variable
    fontSize: 16px
    fontWeight: 680
    fontStretch: 112%
    lineHeight: 1.12
    letterSpacing: -0.01em
  body:
    fontFamily: Archivo Variable
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Archivo Variable
    fontSize: 12.5px
    fontWeight: 600
    lineHeight: 1.4
  eyebrow:
    fontFamily: JetBrains Mono Variable
    fontSize: 10.5px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.1em
    textTransform: uppercase
  data:
    fontFamily: JetBrains Mono Variable
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
  script:
    fontFamily: Instrument Serif
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
rounded:
  xs: 4px
  sm: 7px
  md: 10px
  lg: 14px
  xl: 20px
  full: 999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 20px
  xl: 36px
  page-x: 36px
  page-x-mobile: 16px
  rail: 232px
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: 36px
    padding: 0 16px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.line-strong}"
    rounded: "{rounded.full}"
    height: 36px
    padding: 0 16px
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: 36px
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "#ffffff"
    rounded: "{rounded.full}"
    height: 36px
  panel:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.line}"
    rounded: "{rounded.lg}"
    padding: 20px
  stat-tile:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.line}"
    rounded: "{rounded.lg}"
    padding: 16px 18px 14px
  lane:
    backgroundColor: "{colors.sunken}"
    borderColor: "{colors.line}"
    rounded: "{rounded.lg}"
    width: 178px
  lane-folded:
    backgroundColor: "{colors.sunken}"
    borderColor: "{colors.line}"
    rounded: "{rounded.lg}"
    width: 44px
  video-card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.line}"
    rounded: "{rounded.md}"
    padding: 8px
  frame:
    aspectRatio: 9 / 16
    rounded: 5px
  player:
    backgroundColor: "#000000"
    aspectRatio: 9 / 16
    rounded: 18px
  status-pill:
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: 3px 9px 3px 8px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.line-strong}"
    rounded: "{rounded.md}"
    height: 38px
    padding: 8px 12px
  nav-item:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    height: 36px
  nav-item-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: 36px
  empty-state:
    borderColor: "{colors.line-strong}"
    borderStyle: dashed
    rounded: "{rounded.xl}"
    padding: 56px 24px
---

# Cutting Room

The design system for the Content Engine operator console.
The code that implements it lives in `apps/web/src/styles/`, and `tokens.css` is the source of truth for every value in the front matter above.

## Overview

The console is where one operator runs a video factory: hundreds of short product videos move from script to published, and a person signs off on each one.
The interface borrows from the place where video has always been finished, the editing suite.
The room is quiet and neutral so the picture on the monitor is judged fairly, the scopes use colour only to carry a signal, and every control is where the hand expects it.

Three rules hold the whole system together.

1. **Colour means stage.**
   Each production stage owns exactly one signal colour, taken from the logic of broadcast colour bars, and keeps it on the board, in tables, in charts, and in the timeline.
   Colour is never decoration.
2. **Actions are monochrome.**
   The primary action is an ink pill: near-black on paper, near-white in the dark.
   No brand hue competes with the stage colours or with the videos.
3. **Frames are the heroes.**
   The rendered 9:16 frame is the brightest and most saturated thing on any screen.
   Chrome stays flat and low-contrast around it.

The tone is confident and editorial rather than playful.
Density is high but calm: an operator should read the state of the factory in one glance, then go deep on one video without changing tools.

The system ships two themes with equal care.
"Paper" is the light default: warm off-white canvas, white cards, ink text.
"Screening room" is the dark theme: a near-black cool canvas where frames glow.
Both carry a faint warm glow top-left and a cool glow top-right of the page, like light spilling from a monitor.

## Colors

### Neutrals

| Role | Paper (light) | Screening room (dark) | Use |
| --- | --- | --- | --- |
| `canvas` | `#f3f1ec` | `#0a0c10` | Page background. |
| `surface` | `#ffffff` | `#12151b` | Panels, cards, stat tiles, inputs. |
| `raised` | `#ffffff` | `#191d25` | Dialogs, tooltips, the selected segment of a segmented control. |
| `sunken` | `#eae7e0` | `#0e1015` | The rail, lanes, wells, option cards at rest. |
| `ink` | `#14161b` | `#f1f3f6` | Headings, figures, primary text. |
| `ink-2` | `#3b4049` | `#c3c8d1` | Secondary text, nav labels. |
| `muted` | `#666a73` | `#8b93a1` | Ledes, captions, eyebrows, table heads. |
| `faint` | `#9c9fa6` | `#5f6673` | Placeholders, disabled text, zero counts. |
| `line` | `#e2ded6` | `#222732` | Default 1px borders and row dividers. |
| `line-strong` | `#cbc5ba` | `#353c4a` | Input borders, hover borders, chart baselines. |

Light neutrals lean warm, dark neutrals lean cool.
That is deliberate: paper and a dark room are different materials, not the same palette inverted.

### Action and focus

| Role | Paper | Screening room | Use |
| --- | --- | --- | --- |
| `action` | `#14161b` | `#f1f3f6` | Primary buttons, selected chips, count badges, checked controls. |
| `on-action` | `#ffffff` | `#0a0c10` | Text and icons on `action`. |
| `focus` | `#2f5bea` | `#8db0ff` | The 2px focus ring only. Never a fill. |

### Stage colours

One colour per stage, in pipeline order.
They are the only saturated colours the chrome may use.

| Stage | Token | Paper | Screening room |
| --- | --- | --- | --- |
| Script | `stage-script` | `#b8930a` | `#e8c547` |
| Sourcing | `stage-source` | `#0f8a9c` | `#44c7db` |
| Compliance | `stage-compliance` | `#1d8348` | `#4cc38a` |
| Render | `stage-render` | `#a23a91` | `#d877c8` |
| Captions | `stage-caption` | `#cf4a35` | `#f0775f` |
| Auto QC | `stage-qc` | `#3552c9` | `#7c93f5` |
| Review | `stage-review` | `#14161b` | `#f1f3f6` |
| Approved, published | `stage-done` | `#6f7480` | `#8b93a1` |
| Failed | `stage-fail` | `#c2372b` | `#f06a5d` |

Review is ink on purpose.
It is the one stage a person owns, so it takes the colour of the action button.

### Status

| Role | Paper | Screening room | Use |
| --- | --- | --- | --- |
| `ok` | `#1d8348` | `#4cc38a` | Passed checks, cleared licences, approved bars, profit. |
| `warn` | `#a2660a` | `#e5b93c` | Warnings, medium risk. |
| `danger` | `#c2372b` | `#f06a5d` | Failed checks, blocked licences, errors, high risk, destructive buttons. |

Tinted fills are always derived, never hard-coded: `color-mix(in srgb, <colour> 9-15%, transparent)` for the fill and `color-mix(in srgb, <colour> 66-72%, ink)` for the text on it.
That keeps every pill legible in both themes without a second palette.

## Typography

Three families, each with one job.

- **Archivo Variable** is the voice of the console.
  It has a width axis, so headings and figures are set expanded (`font-stretch` 110-125%) and heavy, while body text stays at normal width.
  The expanded cut gives the product its own face without a second sans.
- **JetBrains Mono Variable** is for machine facts: eyebrows, table heads, timecodes, ids, costs, counts, p95 times.
  If a machine wrote it or measured it, it is mono.
- **Instrument Serif** is for words that end up in a video: the hook line of a script, and the title of an empty state.
  It is the only serif and it is never used for UI labels.

| Role | Family | Size | Weight | Stretch | Tracking | Use |
| --- | --- | --- | --- | --- | --- | --- |
| `display` | Archivo | 28-38px fluid | 740 | 122% | -0.026em | Page title, one per page. |
| `figure` | Archivo | 24-76px | 700-760 | 116-125% | -0.03 to -0.05em | Stat values, batch total, capacity target. |
| `title` | Archivo | 16-24px | 680-720 | 112-116% | -0.01 to -0.02em | Panel and section titles, the video title. |
| `body` | Archivo | 14px | 400 | 100% | 0 | Default text, line-height 1.5. |
| `label` | Archivo | 12-13.5px | 600-660 | 100% | 0 | Buttons, nav, form labels, pills. |
| `eyebrow` | JetBrains Mono | 10.5px | 500 | - | 0.1em, uppercase | Overlines, table heads, stat labels. |
| `data` | JetBrains Mono | 10-12.5px | 400-600 | - | 0 | Costs, counts, timecodes, references. |
| `script` | Instrument Serif | 30px | 400 | - | -0.01em | Hook lines and empty-state titles. |

Numbers are tabular everywhere (`font-variant-numeric: tabular-nums`) so columns of figures line up.
Uppercase appears only in the mono eyebrow.
Sentence case everywhere else, including buttons and headings.

## Layout

- **Shell.**
  A fixed 232px rail on the left and a fluid main column.
  The rail groups destinations by the job they do: Produce, Ship, Measure.
  The rail foot holds the live pipeline status, the API docs link, and the theme toggle.
- **Page.**
  36px side padding, 34px top.
  Reading pages cap at 1240px; working pages (board, review, new batch, analytics, capacity) run to 1720px.
- **Page head.**
  Mono eyebrow, expanded display title, one-sentence lede in `muted`, actions aligned right on the title baseline.
- **Spacing.**
  A 4px base.
  Gaps inside a component are 4-12px, between components 12-20px, between sections 36px.
  Grids of tiles and panels use 10-14px gutters so a dense page still reads as one sheet.
- **The board.**
  One lane per stage, left to right in pipeline order, with the colour-bar strip above it sized by the videos in each stage.
  A lane with no videos folds to a 44px spine with a vertical label, so lanes with work get the room.
  A lane that is wide lays its cards out in columns.
  Lanes scroll inside themselves; the page does not.
- **The review workstation.**
  Three columns: queue, screen, evidence.
  The screen is sticky and sized to the viewport height so the whole 9:16 frame is always visible.

### Responsive behaviour

| Width | Behaviour |
| --- | --- |
| above 1320px | Full layouts as described. |
| 1100-1320px | Review tightens its queue; the batch total drops below the form; verdict tiles stack. |
| 900-1100px | The review queue becomes a horizontal filmstrip above the screen; two-column analytics and capacity grids become one. |
| below 900px | The rail becomes a drawer behind a scrim. A sticky top bar carries the mark and theme toggle. A bottom tab bar keeps Board, Review, Products and Analytics one tap away, plus Menu. Stat tiles go two-up. Lanes become swipeable 74vw columns and folded lanes are hidden. Card grids go two-up. Navigation targets are at least 44px. |

## Elevation & Depth

Depth is carried by surface tone and hairlines first, shadow second.

| Level | Paper | Screening room | Use |
| --- | --- | --- | --- |
| 0 | `canvas`, no border | `canvas`, no border | The page. |
| 1 | `surface` + 1px `line` + a 1px soft shadow | `surface` + 1px `line` + a 1px inner top highlight | Panels, tiles, cards. |
| 2 | Level 1 + `0 10px 28px` at 7% | Level 1 + `0 12px 32px` at 35% | The current queue row, tooltips, selected cards. |
| 3 | `0 28px 70px` at 16% | `0 30px 80px` at 60% | The player, dialogs, the floating action bar, the mobile drawer. |

In the dark theme a shadow cannot be seen against a near-black canvas, so elevation there is a lighter surface plus a 1px inner highlight on the top edge.
Wells go the other way: `sunken` is darker than the canvas in both themes.

The only gradients are the two page glows (warm at 13-14%, cool at 9-16% opacity, both fading to transparent) and the moving bar on a card that a machine is working on.
No glassmorphism on content.
Blur is used only behind the mobile top bar, the tab bar, and dialog scrims.

## Shapes

- Radii step with size: 4px (ticks, legend swatches), 7px (thumbnails in lists), 10px (cards, inputs, option cards), 14px (panels, tiles, lanes), 20px (dialogs, empty states, the capacity target), 18px for the player.
- Everything you can press is a pill (`999px`): buttons, chips, segmented controls, status pills, count badges, presets.
  Shape tells you what is interactive before colour does.
- The 9:16 frame is the signature shape.
  It appears at 40px wide on cards and in the queue, and at full height in the player, always with the same ratio and a hairline ring.
- Stage markers are small vertical bars (4 x 14px), not dots, echoing colour bars.
  Brand markers are 8px dots.
  The two never share a shape, so a brand colour is never mistaken for a stage.
- Icons are 1.5px stroke line icons on a 24px grid, drawn in `currentColor`, sized 16-22px.
- The mark is a rounded square monitor showing six colour bars: the six machine stages.

## Components

### Buttons

Pills, 36px high (28px small, 48px large), label weight 620.
Primary is `action` on `on-action`.
Secondary is `surface` with a `line-strong` border that turns `ink` on hover.
Ghost has no border and gets an 8% ink wash on hover.
Danger is solid `danger` and is used only for irreversible steps.
Keyboard shortcuts sit inside the button as a small mono `kbd` cap.
There is one primary button per view.

### Navigation

Rail items are 36px rows with a line icon.
The active item is a `surface` card with a hairline ring, not a coloured bar.
The review item carries a count badge in `action`.

### Stat tile

Mono eyebrow label, expanded figure, one line of `muted` context.
A tile may carry a sparkline drawn in `ink-2` with a 7% ink area.
Only money that is profit takes the `ok` colour; every other figure is ink.

### Colour-bar strip

A 6px row of segments above the board, one per stage, each in its stage colour and sized by the number of videos in that stage.
Empty stages stay visible at 32% opacity so the order of the pipeline is always readable.

### Lane and video card

A lane is a `sunken` column with a stage bar, the stage name, a mono count, and a mono line of live health (`p95 86s · 7% retried`).
A card is a 9:16 frame, the product name (two lines at most), the brand line, and a mono line with template and age.
Before a render exists the frame shows the product shot under a wash of the stage colour.
A card a machine is working on has a 2px bar in the stage colour sweeping along its bottom edge.
A failed card shows the stage it failed in and a small Retry button.

### Player and cut list

The player is a black 9:16 surface with an 18px radius and the deepest shadow in the system.
Under it sits the cut list: one segment per scene, sized by duration, hook and call to action in full ink, beats at 34%.
Pressing a segment seeks the video to that scene.
A mono line below gives duration, resolution, template and file size.

### Evidence panel

The right-hand panel answers "can this ship?" in order: what it is, the three verdicts (compliance, auto QC, licences), the decision buttons, then tabs for script, checks, media and licences, history and cost.
Verdict tiles show a round pass or fail mark and jump to the matching tab.
The script tab sets the hook in Instrument Serif, then numbered beats with the shot each one uses.

### Status pill, risk, licence chip

Status pills are tinted with their stage colour and lead with a 6px dot.
Risk is five 4 x 11px ticks plus a word, green, amber or red, so it reads in a dense queue without a number.
Licence chips say the channel name with a check or a cross; a blocked chip is always paired with a sentence that says why.

### Forms

Inputs are 38px, `surface`, `line-strong` border, 10px radius.
Choices that deserve explanation (templates, channels) are option cards: a `sunken` tile that becomes `surface` with an ink ring when selected.
Sliders have a 4px track and an ink thumb.
Checkboxes and radios use the native control with `accent-color: action`.
Multi-step forms number their steps with a small mono circle.

### Tables

Mono uppercase heads, 11px row padding, hairline dividers, a 3% ink hover wash.
Money and counts are right-aligned mono.
A row that represents a video starts with its frame.

### Charts

Charts are drawn in CSS and SVG, with no chart library.
Bars and columns are flat, with 2-5px radii and no gradients.
Approved is `ok`, rejected is a 24% ink grey, and anything about a stage uses that stage's colour.
Every chart has a plain-language title, a text alternative (`aria-label` or a "Show as a table" disclosure), and direct labels instead of a legend where there is room.

### States

Every data view has four states and they look deliberate.

- **Loading.**
  Skeleton blocks in the exact shape of the content (a frame, two lines), shimmering at 7-13% ink.
  Layout does not shift when data arrives.
- **Empty.**
  A dashed 20px-radius well, a round icon, a serif title that says what is true ("Nothing approved yet"), one sentence, and the next action as a button.
- **Populated.**
  As specified above.
- **Error.**
  The same well with a `danger`-tinted icon, the reason in plain words, and a Try again button.
  A failure that leaves stale data on screen shows an inline `danger` note above it instead of replacing it.

### Motion

Motion is small and functional: 150ms colour transitions, a 220ms drawer, the working bar on a card, the pulse on the "Pipeline online" dot, and the skeleton shimmer.
All of it stops under `prefers-reduced-motion`, and no state is communicated by motion alone.

## Do's and Don'ts

**Do**

- Use a stage colour only for that stage, wherever the stage appears.
- Keep the primary action ink or white, and keep it to one per view.
- Let the video frame be the most colourful thing on the screen.
- Set anything a machine measured in mono: costs, times, counts, ids.
- Write labels in sentence case and in the operator's words ("Waiting for review", not "IN_REVIEW").
- Pair every colour signal with a word or an icon, so the console works in greyscale.
- Design loading, empty and error with the same care as the populated view.
- Check every change in both themes and at 390px wide.
- Keep focus rings visible: 2px `focus`, 2px offset, on every interactive element.

**Don't**

- Don't introduce a brand accent, and never purple or a purple-to-blue gradient.
- Don't use a stage colour as decoration, as a button fill, or for a brand.
- Don't put gradients, glows or blur on content surfaces.
- Don't use uppercase outside the mono eyebrow.
- Don't use the serif for UI labels, or the expanded width for body text.
- Don't add drop shadows in the dark theme to fake depth; lighten the surface instead.
- Don't show a spinner where a skeleton can hold the layout.
- Don't truncate a product name to one line on a card; two lines, then clamp.
- Don't show a number without its unit or its denominator.
- Don't hard-code a colour in a component; add or reuse a token in `tokens.css`.
  The only exceptions are the black of the player and the scrims that sit on top of imagery.
