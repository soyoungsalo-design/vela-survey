// VELA SURVEY — the game loop. One job: own the canvas, the screens and the frame.
// Interactive play runs a fixed-step loop; ?shot=name&seed=N stages one deterministic
// scene and draws a single frame, so screenshots are real renders of the game's own code.
import { VIEW } from './config.js';
import { World, STEP, EVENT_SCANNED, EVENT_COMPLETE, EVENT_STRANDED, EVENT_BOUNCE } from './world.js';
import { render } from './render.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = new World(seed);
const input = new Input(canvas);
const audio = new Audio();

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function draw() {
  render(ctx, world, world.screen, input.pointer);
}

function clickOnSite(inputState) {
  if (!inputState.click) return false;
  const wx = inputState.px + world.camera.x;
  const wy = inputState.py + world.camera.y;
  const site = world.siteAt(wx, wy);
  return site !== null && !site.surveyed;
}

function frame(inputState) {
  const events = world.step(STEP, inputState);
  if (events & EVENT_SCANNED) audio.scanDone();
  if (events & EVENT_COMPLETE) audio.complete();
  if (events & EVENT_STRANDED) audio.bounce();
  if (events & EVENT_BOUNCE) audio.bounce();
}

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, stop. No loop, no audio.
  const staged = stageShot(shotName, world);
  world.screen = staged.screen;
  draw();
  document.title = `VELA SURVEY — shot ${shotName}`;
  window.__shotReady = true;
} else {
  // Interactive mode.
  let last = performance.now();
  let acc = 0;
  let muted = false;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      const state = input.read();
      if (state.mute && !muted) {
        muted = true;
        audio.toggleMute();
      } else if (!state.mute) {
        muted = false;
      }
      if (world.screen === 'title' && (state.start || state.click)) {
        audio.ensure();
        audio.click();
        world.screen = 'play';
        setStatus('Surveying the Vela Reaches. Find and scan all six sites.');
      } else if ((world.screen === 'complete' || world.screen === 'stranded') && state.restart) {
        audio.ensure();
        audio.click();
        world.reset();
        world.screen = 'play';
      } else if (world.screen === 'play') {
        audio.ensure();
        // Clicking a site in scan range starts a scan, like holding Space.
        if (clickOnSite(state)) state.scan = true;
        frame(state);
      } else {
        world.step(STEP, state);
      }
      acc -= STEP;
      guard += 1;
    }
    draw();
  }
  setStatus('VELA SURVEY. Press Enter or click to launch.');
  requestAnimationFrame(loop);
}
