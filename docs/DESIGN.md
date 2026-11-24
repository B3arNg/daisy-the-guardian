---
version: 3.0
name: Daisy's Room — Daisy the Guardian design system
description: "The app is a small pixel game: a hamster's room at real local time, with the app's functions as objects in it. Wood frames, paper panels, honey for the main action, Vietnamese copy in Daisy's voice."
---

# Daisy's Room

Replaced the boxed "Pixel Hearth" dashboard on 2026-11-23 (plan: `docs/exec-plans/completed/daisy-room-redesign.md`). The old dashboard read as a generic template; the rule now is that every feature lives in the scene or in a window opened from it.

## Structure

- **Outside (signed out):** the front of Daisy's house (`src/game/outside.ts`), Daisy peeking from the round window; the sign-in form is a wooden window on the right (desktop) or below the scene (mobile).
- **Room (signed in):** `src/game/room.ts`, 320x180 logical pixels. Objects that are functions: kitchen counter (make a treat), wall calendar (week and month), jar shelf (history). Decoration with behaviour: clock shows real time, window sky follows the time of day, lamp lights at dusk and night, Daisy wanders, runs in the wheel, sleeps in the basket from 23:00 to 06:00, eats the treat you made. Each log is a jar on the shelf (newest 12) and a cell on the calendar.
- **Bottom bar:** Daisy's dialogue box (typewriter) and three wooden buttons that mirror the scene objects, so nothing depends on finding a hotspot.
- **Windows:** `<dialog>` with a wooden frame and paper body; title on a hanging plaque.

## Rules

1. **Shading, not flat fills.** Props use the hue-shifted ramps in `src/game/palette.ts` (shadows toward purple-red, highlights toward yellow), one light source at the window (upper left), outlines in the darkest tone of the object's own ramp, bevels on wood and cabinets, contact shadows on floor and wall, and texture (grain, weave, speckle). Curves get a one-pixel anti-aliased rim (`aaEllipse`, `shadedRing`). Flat single-colour shapes read as MS Paint; avoid them.
2. **Pixel integrity.** Scenes render at logical resolution and are scaled by whole device pixels (`imageSmoothingEnabled = false`, `image-rendering: pixelated`). Lighting is posterised (stepped rings, flat tints), never smooth gradients. Narrow screens show a slice of the room that follows Daisy and can be dragged.
3. **UI palette** (tokens in `src/app/globals.css`): night `#1d1420` around the scene; wood `#3b2418` / `#6b4026` / `#9a6038` / `#c98f5a` / `#e8c08a`; paper `#fbf1dc` / `#f3e2bf`, ink `#2b1a16`, ink-soft `#5c4436`; honey `#f2b53a` for the one main action; berry for errors, leaf for success. Emotion colours live only in `src/game/emotionMeta.ts`.
4. **Type.** Tiny5 for titles, labels and numbers; VT323 for dialogue and body (20 px minimum). Both have the Vietnamese subset; Press Start 2P and Silkscreen do not, so they were dropped. Avoid stacked uppercase diacritics (Ồ, Ế) in VT323 lines; they render offset.
5. **Voice.** Vietnamese, short, Daisy speaking in first person ("mình"), a slightly greedy hamster who takes guarding the house seriously. No wellness clichés ("hành trình", "bình yên", "chữa lành"), no emoji in UI text. All copy is in `src/game/copy.ts` and `src/lib/auth-messages.ts`.
6. **Accessibility.** Every scene object is a real button with a Vietnamese label; the bottom bar duplicates them. Focus ring: blue `#2f5fb3` on paper, honey on dark. Dialogs use `<dialog>` (focus trap, Escape, focus return). `prefers-reduced-motion` stops walking, particles, typewriter and button animation. Emotion is never shown by colour alone.
7. **Data honesty.** HUD numbers are real: cheese = number of logs, streak = consecutive days with a log (alive through today if yesterday had one).

## Assets

- `public/game/daisy.png`: 40x54 frames (idle, blink, munch x4, happy), built from the 3x-upscaled source sprites by `scripts/build-daisy-sprites.py`. `public/game/daisy-face.png`: portrait.
- `art/room.aseprite`, `art/outside.aseprite`: the static scene art, one layer per area (wall, floor, kitchen, window, decor, bed; far, ground, house, garden). They are the source of truth: edit them in Aseprite, then run `npm run art` (set `ASEPRITE` to the executable, e.g. `D:/Utilities/Aseprite/Aseprite.v1.3.14.2/Aseprite.exe`) to export `public/game/room.png`, `outside.png` and every `*-front` layer as its own PNG (drawn over Daisy). Keep window glass and the sky transparent; the code draws the sky behind them. Commit the exported PNGs so builds do not need Aseprite.
- Code draws only what changes: sky, clock hands, calendar date and week, jars, wheel, bowl, Daisy, particles, lighting (`src/game/room.ts`, `src/game/outside.ts`).
- Palette reduction with Aseprite's indexed mode was tried and rejected: it breaks the semi-transparent contact shadows on the layers.
- `public/pixel-assets/*.png`: food sprites used large in windows (one per core emotion).
- `?hour=0..23` on the URL previews another time of day without changing the clock.
