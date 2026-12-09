import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraTarget, HoverGate, RoomCamera, DAISY_MARGIN, HOVER_DWELL, HOVER_GRACE } from '../src/game/roomCamera.ts';

const ROOM_W = 256;
const CLOCK = { x: 61, y: 16, w: 23, h: 23 };
const RIGHT_CURTAIN = { x: 139, y: 18, w: 30, h: 65 };
const rects = { clock: CLOCK, rightCurtain: RIGHT_CURTAIN };

function reversals(xs) {
  let dir = 0, count = 0;
  for (let i = 1; i < xs.length; i++) {
    const d = Math.sign(xs[i] - xs[i - 1]);
    if (!d) continue;
    if (dir && d !== dir) count++;
    dir = d;
  }
  return count;
}

// The camera before this fix: the hovered object's centre replaced Daisy as the target.
function legacyStep(state, { dt, daisyX, viewW, hovered }) {
  const maxX = ROOM_W - viewW;
  const target = Math.max(0, Math.min(maxX, (hovered ? hovered.x + hovered.w / 2 : daisyX) - viewW / 2));
  state.x += (target - state.x) * (1 - Math.exp(-dt * 4));
  return state.x;
}

// Closed loop as in the browser: the hotspot buttons move with the rounded camera, so whether the
// resting cursor is over the object depends on where the camera has gone. Daisy walks away.
function simulate(step, { viewW, rect, startCam, cursorRoomX, daisyFrom, daisyTo, seconds = 4, fps = 60 }) {
  const pointerX = cursorRoomX - startCam; // cursor x inside the view never moves
  const dt = 1 / fps;
  let daisyX = daisyFrom, cam = startCam;
  const xs = [], hovers = [];
  for (let i = 0; i < seconds * fps; i++) {
    daisyX += Math.sign(daisyTo - daisyX) * Math.min(Math.abs(daisyTo - daisyX), 30 * dt);
    const roomX = pointerX + Math.round(cam);
    const over = roomX >= rect.x && roomX < rect.x + rect.w;
    hovers.push(over);
    cam = step({ dt, daisyX, viewW, over, pointerX });
    xs.push(Math.round(cam));
  }
  let flips = 0;
  for (let i = 1; i < hovers.length; i++) if (hovers[i] !== hovers[i - 1]) flips++;
  return { reversals: reversals(xs), flips, xs };
}

const scenario = { viewW: 205, rect: CLOCK, id: 'clock', startCam: 44, cursorRoomX: 63, daisyFrom: 151, daisyTo: 164 };

test('the old hover target oscillates when Daisy walks away from a hovered object (regression model)', () => {
  const state = { x: scenario.startCam };
  const r = simulate(({ dt, daisyX, viewW, over }) => legacyStep(state, { dt, daisyX, viewW, hovered: over ? CLOCK : null }), scenario);
  assert.ok(r.reversals > 10, `expected the legacy camera to oscillate, got ${r.reversals} reversals`);
});

test('the composed camera does not oscillate in the same closed loop', () => {
  const cam = new RoomCamera(scenario.startCam);
  const r = simulate(({ dt, daisyX, viewW, over, pointerX }) => cam.step({ dt, daisyX, viewW, roomW: ROOM_W,
    hover: over ? { id: 'clock', keyboard: false, pointerX } : null, rectOf: id => rects[id], held: false, reduced: false }), scenario);
  assert.ok(r.reversals <= 1, `camera reversed ${r.reversals} times`);
  assert.ok(r.flips <= 1, `hover flipped ${r.flips} times`);
});

test('revealing a cut-off object at the edge cannot slide it out from under the cursor', () => {
  // Phone width. The right curtain is cut off and the cursor rests 4 px from the view edge.
  for (const reduced of [false, true]) {
    const cam = new RoomCamera(39);
    const r = simulate(({ dt, daisyX, viewW, over, pointerX }) => cam.step({ dt, daisyX, viewW, roomW: ROOM_W,
      hover: over ? { id: 'rightCurtain', keyboard: false, pointerX } : null, rectOf: id => rects[id], held: false, reduced }),
    { viewW: 122, rect: RIGHT_CURTAIN, id: 'rightCurtain', startCam: 39, cursorRoomX: 157, daisyFrom: 100, daisyTo: 70 });
    assert.ok(r.reversals <= 1, `reduced=${reduced}: camera reversed ${r.reversals} times`);
    assert.ok(r.flips === 0, `reduced=${reduced}: hover flipped ${r.flips} times`);
  }
});

test('without hover the camera follows Daisy, centred and clamped to the room', () => {
  assert.equal(cameraTarget({ daisyX: 150, viewW: 120, roomW: ROOM_W, focus: null }), 90);
  assert.equal(cameraTarget({ daisyX: 20, viewW: 120, roomW: ROOM_W, focus: null }), 0);
  assert.equal(cameraTarget({ daisyX: 250, viewW: 120, roomW: ROOM_W, focus: null }), 136);
  assert.equal(cameraTarget({ daisyX: 250, viewW: 256, roomW: ROOM_W, focus: { rect: CLOCK, keyboard: true } }), 0);
});

test('hovering a fully visible object leaves the camera on Daisy', () => {
  const follow = cameraTarget({ daisyX: 120, viewW: 160, roomW: ROOM_W, focus: null });
  assert.equal(cameraTarget({ daisyX: 120, viewW: 160, roomW: ROOM_W, focus: { rect: CLOCK, keyboard: false, pointerX: 30 } }), follow);
});

test('hover reveals a cut-off object but keeps Daisy in view', () => {
  const viewW = 122;
  // Daisy at 100: the view is 39..161 and the right curtain (139..169) is cut off.
  const t = cameraTarget({ daisyX: 100, viewW, roomW: ROOM_W, focus: { rect: RIGHT_CURTAIN, keyboard: false } });
  assert.ok(t > 39 && RIGHT_CURTAIN.x + RIGHT_CURTAIN.w <= t + viewW, `target ${t} should reveal the curtain`);
  // Daisy far to the left: she stays at least DAISY_MARGIN inside the view.
  const far = cameraTarget({ daisyX: 70, viewW, roomW: ROOM_W, focus: { rect: { x: 230, y: 20, w: 20, h: 20 }, keyboard: false } });
  assert.ok(70 - far >= DAISY_MARGIN, `Daisy at ${70 - far} px from the left edge`);
});

test('keyboard focus still centres the focused object', () => {
  assert.equal(cameraTarget({ daisyX: 200, viewW: 120, roomW: ROOM_W, focus: { rect: CLOCK, keyboard: true } }), 12.5);
});

test('the hover gate ignores quick passes and holds through brief exits', () => {
  const g = new HoverGate();
  const dt = 1 / 60;
  let t = 0;
  // A 100 ms pass over an object does not steer.
  for (; t < 0.1; t += dt) assert.equal(g.step('clock', dt), null);
  for (let i = 0; i < 30; i++) g.step(null, dt);
  // Resting longer than the dwell adopts it.
  for (t = 0; t < HOVER_DWELL + 2 * dt; t += dt) g.step('clock', dt);
  assert.equal(g.active, 'clock');
  // Toggling on and off every 120 ms never drops it.
  for (let i = 0; i < 20; i++) for (let j = 0; j < 7; j++) assert.equal(g.step(i % 2 ? 'clock' : null, dt), 'clock');
  // Leaving for longer than the grace drops it.
  for (t = 0; t < HOVER_GRACE + 2 * dt; t += dt) g.step(null, dt);
  assert.equal(g.active, null);
  // Keyboard focus is immediate.
  assert.equal(g.step('lamp', dt, true), 'lamp');
});

test('camera motion is frame-rate independent', () => {
  const run = fps => {
    const cam = new RoomCamera(0);
    for (let i = 0; i < fps; i++) cam.step({ dt: 1 / fps, daisyX: 200, viewW: 120, roomW: ROOM_W, hover: null, rectOf: () => CLOCK, held: false, reduced: false });
    return cam.x;
  };
  const at30 = run(30), at144 = run(144), at60 = run(60);
  assert.ok(Math.abs(at30 - at144) < 1e-6 && Math.abs(at60 - at144) < 1e-6, `${at30} ${at60} ${at144}`);
});

test('the camera never overshoots when Daisy stops walking, and holds still while held', () => {
  const cam = new RoomCamera(0);
  const step = (daisyX, held = false) => cam.step({ dt: 1 / 60, daisyX, viewW: 120, roomW: ROOM_W, hover: null, rectOf: () => CLOCK, held, reduced: false });
  let daisyX = 60;
  for (let i = 0; i < 180; i++) step(daisyX += 0.5);
  const stopTarget = daisyX - 60;
  for (let i = 0; i < 240; i++) assert.ok(step(daisyX) <= stopTarget + 1e-9);
  const x = cam.x;
  for (let i = 0; i < 30; i++) assert.equal(step(20, true), x);
});
