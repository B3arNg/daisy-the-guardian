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

1. **Painted pixel clusters, not lines.** The scenes follow the style reference: chunky pixels, colour clusters with soft organic edges, hue-shifted light, few hard lines. Code-drawn primitives (1 px outlines, perfect ellipses) read as MS Paint next to them; keep code drawing to small live overlays.
2. **Pixel integrity.** Scenes render at logical resolution and are scaled by whole device pixels (`imageSmoothingEnabled = false`, `image-rendering: pixelated`). Lighting is posterised (stepped rings, flat tints), never smooth gradients. Narrow screens show a slice of the room that follows Daisy and can be dragged.
3. **UI palette** (tokens in `src/app/globals.css`): night `#1d1420` around the scene; wood `#3b2418` / `#6b4026` / `#9a6038` / `#c98f5a` / `#e8c08a`; paper `#fbf1dc` / `#f3e2bf`, ink `#2b1a16`, ink-soft `#5c4436`; honey `#f2b53a` for the one main action; berry for errors, leaf for success. Emotion colours live only in `src/game/emotionMeta.ts`.
4. **Type.** Tiny5 for titles, labels and numbers; VT323 for dialogue and body (20 px minimum). Both have the Vietnamese subset; Press Start 2P and Silkscreen do not, so they were dropped. Avoid stacked uppercase diacritics (Ồ, Ế) in VT323 lines; they render offset.
5. **Voice.** Vietnamese, short, Daisy speaking in first person ("mình"), a slightly greedy hamster who takes guarding the house seriously. No wellness clichés ("hành trình", "bình yên", "chữa lành"), no emoji in UI text. All copy is in `src/game/copy.ts` and `src/lib/auth-messages.ts`.
6. **Accessibility.** Every scene object is a real button with a Vietnamese label; the bottom bar duplicates them. Focus ring: blue `#2f5fb3` on paper, honey on dark. Dialogs use `<dialog>` (focus trap, Escape, focus return). `prefers-reduced-motion` stops walking, particles, typewriter and button animation. Emotion is never shown by colour alone.
7. **Data honesty.** HUD numbers are real: cheese = number of logs, streak = consecutive days with a log (alive through today if yesterday had one).

## Assets

- Scenes are 256x144 logical pixels (Daisy 32x43), scaled by whole device pixels. Up to 16 rows of plain wall at the top may be cropped to reach a bigger scale.
- The room and the house are AI-painted pixel art, made with Antigravity's `image-generator` subagent from the style reference `art/source/style-reference.png` (raw results in `art/source/`), turned into real pixel art by `scripts/pixelize.py` (exact grid, 64 colours, no dithering), then edited by hand: wallpaper and chair rail, floor planks, clock face without hands.
- `art/room.aseprite` (layers `base`, `bed-front`, `glass-mask`) and `art/outside.aseprite` (`base`, `window-front`, `sky-mask`) are the source of truth. Edit them in Aseprite and run `npm run art` (set `ASEPRITE`, e.g. `D:/Utilities/Aseprite/Aseprite.v1.3.14.2/Aseprite.exe`). Layers named `*-front` are exported alone and drawn over Daisy; `*-mask` layers are exported alone and mark where code may paint (the night sky behind the window, stars over the outside sky). Commit the exported PNGs so builds do not need Aseprite.
- Code draws only what changes (`src/game/room.ts`, `src/game/outside.ts`): clock hands, calendar date and week, jars on the shelves (10 slots), the treat in the painted bowl, the dawn/dusk/night sky through the glass, Daisy, particles, tint and lamp light. Positions of these overlays are constants in those files; re-measure them if the painting changes.
- The standing lamp's pole and repaired wallpaper belong to the room base. The `lamp-shade` and `lamp-shade-light` layers contain the fabric and pull chain in each power state. The hidden hinge is at room pixel (208, 46). `src/game/lamp.ts` turns the `lamp-spill-mask` with the upper rim so reflected light fades into the wallpaper. The `lamp-light` layer supplies each surface's colour to that reflection, the lower cone and its footprint on the floor. Switching the lamp off leaves the fabric in the room's ambient light.
- The open wheel keeps its painted hoop and fixed stand. Rotate the `wheel-turn` layer about (33, 119) and place `wheel-front` over the spokes. The near lip crosses Daisy's paws as she enters. The glazed dish in `bowl-body` pivots at (175, 108), above its floor shadow. A jar's base stays on the plank while the cork and glass move together. Only occupied slots have a jar.
- `public/game/daisy.png` contains 32×43 frames for idle, blink, four bites, happy and four running strides, built by `scripts/build-daisy-sprites.py`. Petting bends the pixels around the point of contact in the current frame. The running poses keep her face and replace the biscuit with a cream bib and reaching paws. `public/pixel-assets/*.png` supplies the large food illustrations in the windows.
- `?hour=0..23` on the URL previews another time of day without changing the clock.
