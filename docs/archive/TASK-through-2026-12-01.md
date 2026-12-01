# Standing lamp in Daisy's room

## Earlier fixed-beam handoff

- Room lamp: the unlit Aseprite base preserves wallpaper and planks. The lamp-light layer restores both cones, shade highlights and floor pool before the time-of-day tint. The switch still follows dusk/night until manually toggled for the visit. Local verification uses an isolated RoomScene fixture.

## Draggable shade decision

- Standing lamp interaction in progress from `2297883`. Extract the painted shade, repair the wallpaper and hinge, and project both beams and a floor pool onto the stationary painted surfaces. One Canvas 2D angle drives the shade, glow and damped return. Keep the existing button for power and reserve captured lamp gestures for the object. The fixed-pivot and texture examples informed this choice. [Matter.js constraints](https://github.com/liabru/matter-js/blob/master/examples/constraints.js) · [PixiJS mesh plane](https://pixijs.com/8.x/examples/basic/mesh-plane/) · [MDN pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture)

## Verification and handoff

The Aseprite export reproduced all four authored RGBA layers. Compositing the unlit shade at rest over the repaired background reproduced the previous unlit room pixel for pixel. Unit tests cover continuous movement, the angle limits, re-grabbing, the damped return and reduced motion.

The Windows acceptance report and screenshots live under `D:/Code/daisy-the-guardian/temp-artifact/drag-lampshade/acceptance/`. The report records the exact revision, browser, observed gestures and limitations. The local fixture mounts the integrated `RoomScene` with empty logs and has its own loopback server. The app's session gate is at `http://localhost:3000/`.
