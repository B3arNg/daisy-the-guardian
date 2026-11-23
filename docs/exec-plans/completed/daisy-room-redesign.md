# Daisy's Room redesign (direction 1)

Owner request 2026-11-23: replace the boxed "Pixel Hearth" dashboard, which reads as generic and AI-made, with a real game scene. Branch `feature/daisy-room` (Orca worktree `daisy-room`, based on `develop` at `0768faf`).

## Goal

The signed-in home is Daisy's room, a pixel scene where the app's three functions are objects:

| Object | Function | Old component |
|---|---|---|
| Kitchen counter | Make a treat = log a mood (core, secondary, tertiary, note) | `EmotionSelector` |
| Jar shelf | History: one jar per log, filters, detail | `Dashboard` |
| Wall calendar | Week rhythm and a 30-day strip | `WeeklyChart` |

Daisy walks, blinks, reacts to clicks, eats the treat you made and comments on it. HUD numbers are real: cheese = total logs, streak = consecutive days with a log.

## Decisions

- UI copy in Vietnamese, centralised in `src/game/copy.ts`. Stored values stay English (`emotion_logs` columns unchanged); labels are translated at display time.
- Fonts: Press Start 2P and Silkscreen have no Vietnamese glyphs. Use Tiny5 (pixel display, has the Vietnamese subset) and VT323 (dialogue, Vietnamese subset). Checked against the Google Fonts CSS API on 2026-11-23.
- Scene is drawn in code on a 320x180 logical canvas, scaled by an integer factor in device pixels so pixels stay square. Room art is hand-written pixel maps; Daisy uses the existing sprite downsampled to its native 64x64 grid (it was a 3x upscale), plus generated blink and munch frames.
- Accessibility: every scene object is also a real button (hotspot and bottom action bar), dialogs are modal with focus return and Escape, `prefers-reduced-motion` stops walking, particles and typewriter text.
- One data hook (`useEmotionLogs`) fetches the user's logs once and refetches on a realtime change, replacing three separate fetches. Pure stats functions are unit-tested.
- No schema, RLS or auth-flow change. Auth logic is kept; only its presentation changes.

## Prior art

No existing pattern in the project. References: MDN "Crisp pixel art look" (`image-rendering: pixelated`, `imageSmoothingEnabled = false`, integer scaling), Phaser's `pixelArt`/integer zoom option (same idea: render low-res, scale by whole numbers). Approach chosen: render to an offscreen 320x180 buffer, blit with integer device-pixel scale; avoids a game-engine dependency.

## Acceptance

- Sign-in (username, email, wrong password), sign-up form, Google button still work.
- Make a treat end to end: row inserted with the right English values, Daisy eats, jar appears, HUD updates, without reload.
- Shelf filters (today, 7 days, 30 days, all; emotion) and jar detail; calendar shows the right counts.
- 1452, 768 and 390 px; keyboard only; reduced motion; no console errors; no horizontal scroll.
- lint, tests, build pass.
