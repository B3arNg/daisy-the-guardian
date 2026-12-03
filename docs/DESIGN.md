---
version: 3.2
name: Daisy's Room — Daisy the Guardian design system
description: "The app is a small pixel game: a hamster's room at real local time, with the app's functions as objects in it. Wood frames, paper panels, honey for the main action, Vietnamese copy in Daisy's voice."
---

# Daisy's Room

Replaced the boxed "Pixel Hearth" dashboard on 2026-11-23 (plan: `docs/exec-plans/completed/daisy-room-redesign.md`). The old dashboard read as a generic template; the rule now is that every feature lives in the scene or in a window opened from it.

## Structure

- **Outside (signed out).** Daisy peeks from the round window at the front of her house. The sign-in form sits in a wooden window to the right on desktop and below the scene on mobile.
- **Room (signed in).** The 256×144 room follows local time. The clock and window sky change through the day. Daisy wanders, runs inside the open wheel and sleeps in the basket from 23:00 until 06:00. Saving an entry in the kitchen serves her a treat. [Room scene](../src/components/room/RoomScene.tsx)
- **Shelf and calendar.** The two planks display the ten newest entries, five jars per row. The shelf window can show the full history and filter by date range or emotion. The wall calendar marks the past seven days. Its window groups entries by local day over the past seven and thirty days. Each day's colour reflects its most frequent core emotion. [Shelf](../src/components/room/ShelfPanel.tsx) · [Calendar](../src/components/room/CalendarPanel.tsx)
- **Room controls.** The nameplate and counters align with the painting. Below it, Daisy speaks from a small portrait on a paper slip. Reserve room for her complete line as it types. The three object icons share a single wooden ledge. On a phone, the ledge sits below the dialogue.
- **Windows.** A thin wooden binding, a paper sheet and an illustrated title identify each native dialog. The kitchen shows a three-ingredient recipe whose filled steps reopen their choices. Dated, ruled rows hold the jars and their notes. The calendar has a seven-day strip with food icons and a Monday-first grid covering the last thirty days. Print each date in its grid cell and mark today. A saved feeling outside the six-colour palette keeps its original label and a neutral mark in the month grid.

## Room interactions

| Object | Gesture and visible response |
| --- | --- |
| Standing lamp | Tap to toggle power. Before the first tap of a visit it follows local time, lighting at dusk and at night. Drag the shade sideways and the soft reflection above its rim, the lower beam and the pool of light on the floor follow the tilt. Release and the shade settles upright. Switching it off removes both beams and the floor light. The unlit fabric picks up the room colour. |
| Dust in the light | A fixed, seeded field drifts slowly in room space. The lower cone picks out individual flecks as the shade turns. Its soft edges let each one brighten and fade. Switching off the lamp removes its contribution on the next paint. The window catches a few flecks near the glass during the day, with weaker light at dawn and dusk. |
| Wheel | Drag or flick the rim in either direction. A fast release lets it coast. Holding the rim still brakes it. When Daisy runs inside, each stride pushes the wheel. It coasts as she leaves. |
| Trailing plant above the fridge | Tap a leaf for a small nudge, brush it with the mouse, or swipe the hanging vines. The leaves bend with the stroke. A quick sweep carries farther. The longest tips follow the stem with a slight delay, swing back past rest and settle. The clay pot and its cords stay put. |
| Potted plant beside the kitchen | The same gestures bend its shorter leaves around the stem at the mouth of the pot. They spring back sooner. Each plant can settle while the other one is being touched. |
| Daisy | Tap for a reaction. Stroke her ear or cheek and the fur shifts with the direction of the stroke, then settles when released. |
| Jar shelf | Brush across the glass and each jar you touch rocks on its own base. Empty slots have nothing to knock. Tap the shelf to open its history. |
| Food dish | Tap or brush the dish and it rocks on its foot. Touching the treat scatters crumbs at the point of contact. Bites shed crumbs at Daisy's mouth. An empty dish still rocks. |

On narrow screens the camera follows Daisy. Drag bare floor or an empty stretch of shelf to look around. Dragging a prop keeps the view steady. The plant touch areas follow the painted leaves, including the tips in front of the fridge. Enter or Space gives the focused plant a nudge. With reduced motion the leaves hold one bent pose briefly, then return directly to the painting. [Gesture handling](../src/components/room/RoomScene.tsx) · [Motion](../src/game/roomMotion.ts)

## Rules

1. **Painted pixel clusters.** Keep the chunky pixels, soft organic edges and hue-shifted light of the painted room. Preserve the painted contours when moving a prop. Anchor the motion where the object is supported, such as the wheel's axle or a jar's base.
2. **Pixel integrity.** Render at logical resolution and scale by whole device pixels with image smoothing disabled. The window sky uses stepped bands. The lamp combines painted surface colours and a soft radial glow on the same pixel grid before the room is enlarged.
3. **UI palette.** Use night `#1d1420` around the scene, wood from `#3b2418` through `#6b4026`, `#9a6038` and `#c98f5a` to `#e8c08a`, paper `#fbf1dc` and `#f3e2bf`, ink `#2b1a16` and soft ink `#5c4436`. Honey `#f2b53a` marks the main action, berry marks errors and leaf marks success. [UI tokens](../src/app/globals.css) · [Emotion colours](../src/game/emotionMeta.ts)
4. **Type.** Tiny5 is for titles, labels and numbers. VT323 is for body copy (22 px base) and dialogue (24 px). Both fonts include Vietnamese. Avoid stacked uppercase diacritics (Ồ, Ế) in VT323 lines because they render offset.
5. **Voice.** Daisy speaks short Vietnamese lines in the first person ("mình"). She is a slightly greedy hamster who takes guarding the house seriously. Avoid wellness clichés ("hành trình", "bình yên", "chữa lành") and emoji in UI text. Her dialogue lives in `src/game/copy.ts`, authentication messages in `src/lib/auth-messages.ts`, and panel labels beside their controls.
6. **Accessibility.** Each interactive room object has a keyboard-focusable button with a Vietnamese label. Enter or Space activates it. With the wheel focused, the left and right arrows nudge it. On the shelf they rock the previous or next occupied jar. Use a blue focus ring (`#2f5fb3`) on paper and honey on dark. Dialogs contain focus, close on Escape and return focus to the opener. Pair emotion colours with text or accessible labels.
7. **Reduced motion.** Show dialogue immediately. Suppress wandering, fur deformation, jar and dish rocking, airborne dust and interaction particles. Direct lamp and wheel drags still work. On release the shade returns upright immediately and the wheel stops coasting.
8. **Counts.** The cheese counter shows all saved entries. The streak counts consecutive local days with an entry and stays active if yesterday has one and today does not yet.

## Assets

- The room and exterior paintings are both 256×144 logical pixels. The room layout allows up to 16 rows of plain wall to be cropped at the top. The exterior extends its sky above the painting to fit taller screens.
- The room and the house are AI-painted pixel art, made with Antigravity's `image-generator` subagent from the style reference `art/source/style-reference.png` (raw results in `art/source/`), turned into real pixel art by `scripts/pixelize.py` (exact grid, 64 colours, no dithering), then edited by hand: wallpaper and chair rail, floor planks, clock face without hands.
- Edit the paintings in `art/room.aseprite` and `art/outside.aseprite`. Run `npm run art` with Aseprite on the path or `ASEPRITE` set to its executable. The exporter writes the base PNG and separate `*-front`, `*-mask`, `*-light`, `*-shade`, `wheel-turn` and `bowl-body` layers. Commit the exported PNGs so builds can use them directly. [Export rules](../scripts/export-art.lua)
- The room's `joinery-and-linen` layer sits above the base. It carries the shelf grain, brass pulls and folded flour cloth, worn window sash, gathered curtains and tucked basket cushion. Matching willow highlights on `bed-front` cross in front of Daisy when she sleeps.
- `trailing-leaves` and `upright-leaves` contain the two plants' original painted silhouettes. The pot rims, hanging cords, wallpaper, trim and fridge behind them are painted into the base. The renderer bends the foliage at logical resolution around (24.5, 25) and (111, 94). Each visible pixel takes its colour directly from the exported PNG. The room light tints both plants and Daisy passes in front of them. [Foliage renderer](../src/game/plants.ts)
- In the room, `bed-front` covers the sleeping hamster and `glass-mask` confines the changing sky to the window. The clock hands, date, week marks and occupied jars are drawn over the painting. The renderer also lays `public/game/room-evening-floor.png` over the base at dusk and at night. Outside, `window-front` frames Daisy and `sky-mask` clips the sky effects. Re-measure the overlay positions when these paintings change. [Room artwork](../src/game/room.ts) · [Exterior artwork](../src/game/outside.ts)
- The standing lamp's pole and repaired wallpaper belong to the room base. The `lamp-shade` and `lamp-shade-light` layers contain the fabric and pull chain in each power state. The hidden hinge is at room pixel (208, 46). `src/game/lamp.ts` turns the `lamp-spill-mask` with the upper rim so reflected light fades into the wallpaper. The `lamp-light` layer supplies each surface's colour to that reflection, the lower cone and its footprint on the floor. Switching the lamp off leaves the fabric in the room's ambient light.
- The open wheel keeps its painted hoop and fixed stand. Rotate the `wheel-turn` layer about (33, 119) and place `wheel-front` over the spokes. The near lip crosses Daisy's paws as she enters. The glazed dish in `bowl-body` pivots at (175, 108), above its floor shadow. A jar's base stays on the plank while the cork and glass move together. Only occupied slots have a jar.
- `public/game/daisy.png` contains 32×43 frames for idle, blink, four bites, happy and four running strides, built by `scripts/build-daisy-sprites.py`. Petting bends the pixels around the point of contact in the current frame. The running poses keep her face and replace the biscuit with a cream bib and reaching paws. `public/pixel-assets/*.png` supplies the large food illustrations in the windows.
- Add `?hour=14` to preview the daytime room with Daisy awake, or `?hour=23` for the night lighting and her sleeping pose. The override accepts hours 0–23 and changes the in-game hour for that view.
