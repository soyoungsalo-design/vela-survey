// VELA SURVEY — the screenshot scenes behind ?shot=flight|discovery|complete|title.
// Each one plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (thrust toward the nearest unsurveyed site, scan in range,
// refuel at the station when low), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP, EVENT_SCANNED, EVENT_COMPLETE } from './world.js';
import { STATION, SHIP } from './config.js';

const SAMPLE = STEP;
const FLIGHT_SECONDS = 3.5;
const COMPLETE_LIMIT_SECONDS = 600;
const DISCOVERY_LIMIT_SECONDS = 200;

/** Distance from the ship to a point. */
function distTo(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * The autopilot's input for one step: steer toward `target` (a site or the station),
 * hold scan when a site is in range, and head home to refuel when fuel runs low.
 */
function autopilot(world) {
  const ship = world.ship;
  const input = { tx: 0, ty: 0, scan: false, start: false, restart: false, mute: false, click: false, px: 0, py: 0 };
  if (ship.fuel < 22 && distTo(ship.x, ship.y, STATION.x, STATION.y) > STATION.dockRadius) {
    return steer(world, input, STATION.x, STATION.y, 240);
  }
  if (ship.fuel < 22) return input; // Wait at the dock until refuelled.
  const target = world.nearestUnsurveyed();
  if (!target) return input;
  const d = distTo(ship.x, ship.y, target.x, target.y) - target.radius;
  if (d < SHIP.scanRange) input.scan = true;
  return steer(world, input, target.x, target.y, 250);
}

/** Thrust so the ship's velocity points at the target, dodging rocks it is closing on. */
function steer(world, input, tx, ty, cruise) {
  const ship = world.ship;
  let dx = tx - ship.x;
  let dy = ty - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  // Wanted velocity: toward the target at cruise speed, slower when close.
  const want = Math.min(cruise, Math.max(90, d * 0.6));
  let ax = dx * want - ship.vx;
  let ay = dy * want - ship.vy;
  // Dodge: only rocks the ship is actually closing on, weighted by closeness.
  for (const a of world.asteroids) {
    const adx = a.x - ship.x;
    const ady = a.y - ship.y;
    const ad = Math.hypot(adx, ady) || 1;
    const closing = (ship.vx * adx + ship.vy * ady) / ad;
    if (ad < a.r + 130 && closing > 0) {
      const w = 260 * (1 - ad / (a.r + 130));
      ax -= (adx / ad) * w;
      ay -= (ady / ad) * w;
    }
  }
  const am = Math.hypot(ax, ay);
  // Coast when already on course: saves fuel and looks like real drift.
  if (am < 25) {
    input.tx = 0;
    input.ty = 0;
    return input;
  }
  // Keep the direction, cap the magnitude at full thrust.
  const scale = am > 1 ? 1 / am : 1;
  input.tx = ax * scale;
  input.ty = ay * scale;
  return input;
}

/**
 * Set `world` to the named scene (flight, discovery, complete; any other name is title)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'flight' || name === 'discovery' || name === 'complete') {
    // The sim only runs on the play screen: launch before stepping.
    world.screen = 'play';
  }
  if (name === 'flight') {
    // Cover frame: drop the ship beside the ringed giant so the hero planet,
    // the scan ring and the survey banner all land in one dense frame.
    const giant = world.sites.find((s) => s.id === 'ring');
    if (giant) {
      world.ship.x = giant.x - 380;
      world.ship.y = giant.y + 140;
      world.ship.vx = 0;
      world.ship.vy = 0;
      world.camera.x = Math.max(0, Math.min(2600 - 1280, world.ship.x - 1280 / 2));
      world.camera.y = Math.max(0, Math.min(1800 - 720, world.ship.y - 720 / 2));
    }
    for (let i = 0; i < FLIGHT_SECONDS / SAMPLE; i += 1) {
      world.step(SAMPLE, autopilot(world));
      if (world.screen !== 'play') break;
    }
    world.screen = 'play';
    return { screen: 'play' };
  }
  if (name === 'discovery') {
    let scanned = 0;
    for (let i = 0; i < DISCOVERY_LIMIT_SECONDS / SAMPLE; i += 1) {
      const events = world.step(SAMPLE, autopilot(world));
      if (events & EVENT_SCANNED) {
        scanned += 1;
        if (scanned >= 2) break; // Freeze just as the second banner lands.
      }
      if (world.screen !== 'play') break;
    }
    world.screen = 'play';
    return { screen: 'play' };
  }
  if (name === 'complete') {
    for (let i = 0; i < COMPLETE_LIMIT_SECONDS / SAMPLE; i += 1) {
      const events = world.step(SAMPLE, autopilot(world));
      if (events & EVENT_COMPLETE) break;
      if (world.screen !== 'play') break;
    }
    return { screen: world.screen };
  }
  // Title: let the sector drift for a few seconds behind the briefing.
  for (let i = 0; i < 3 / SAMPLE; i += 1) world.step(SAMPLE, { tx: 0, ty: 0, scan: false, start: false, restart: false, mute: false, click: false, px: 0, py: 0 });
  world.screen = 'title';
  return { screen: 'title' };
}
