// VELA SURVEY — the simulation. One job: the ship, the sector, the scans and the log.
// Screens: 'title' | 'play' | 'complete' | 'stranded'. step() moves the world one fixed step
// and returns event flags the main loop turns into sound and banners.
import { WORLD, SHIP, STATION, SITES, ASTEROID_COUNT, STAR_COUNT, GRAVITY, GRAVITY_CAP, GRAVITY_RANGE, GRAVITY_BODY } from './config.js';
import { mulberry32, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1;
export const EVENT_COMPLETE = 2;
export const EVENT_STRANDED = 4;
export const EVENT_BOUNCE = 8;

export const STEP = 1 / 60;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    const random = mulberry32(this.seed);
    this.screen = 'title';
    this.time = 0;
    this.samples = 0;
    this.credits = 0;
    this.score = 0;
    this.banner = null;
    this.log = [{ t: 0, head: 'Launch from Meridian Station.', sub: 'Survey all 6 sites — window 10:00.' }];
    this.particles = [];
    this.ship = {
      x: STATION.x + 90, y: STATION.y, vx: 0, vy: 0, angle: 0,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax,
    };
    this.thrusting = false;
    this.docked = false;
    this.invulnerable = 0;
    this.scanTarget = null;
    this.scanProgress = 0;
    this.camera = { x: 0, y: 0 };
    this.stars = [];
    for (let layer = 0; layer < 3; layer += 1) {
      const count = Math.floor(STAR_COUNT / 3);
      for (let i = 0; i < count; i += 1) {
        this.stars.push({
          x: random() * WORLD.width, y: random() * WORLD.height,
          layer, size: range(random, 0.6, 1.8 + layer * 0.5),
          twinkle: range(random, 0, Math.PI * 2),
        });
      }
    }
    this.nebulae = [];
    for (let i = 0; i < 5; i += 1) {
      this.nebulae.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        r: range(random, 260, 520),
        color: ['#7b5cff', '#2fbf9b', '#ff7a9e', '#3d7bfd', '#e8632c'][i % 5],
      });
    }
    this.asteroids = [];
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      let x = range(random, 60, WORLD.width - 60);
      let y = range(random, 60, WORLD.height - 60);
      // Keep the launch lane and the sites clear.
      if (dist(x, y, STATION.x, STATION.y) < 260) { x += 420; y += 120; }
      for (const site of SITES) {
        if (dist(x, y, site.x, site.y) < site.radius + 140) { x += 260; y -= 160; }
      }
      const verts = [];
      const n = 7 + Math.floor(random() * 4);
      for (let v = 0; v < n; v += 1) verts.push(range(random, 0.7, 1.15));
      this.asteroids.push({
        x, y, vx: range(random, -12, 12), vy: range(random, -8, 8),
        r: range(random, 10, 26), rot: range(random, 0, Math.PI * 2),
        vr: range(random, -0.25, 0.25), verts,
      });
    }
    this.sites = SITES.map((site) => ({ ...site, surveyed: false }));
  }

  get surveyedCount() {
    return this.sites.filter((s) => s.surveyed).length;
  }

  nearestUnsurveyed() {
    let best = null;
    let bestD = Infinity;
    for (const site of this.sites) {
      if (site.surveyed) continue;
      const d = dist(this.ship.x, this.ship.y, site.x, site.y);
      if (d < bestD) { bestD = d; best = site; }
    }
    return best;
  }

  /** The site the pointer is over, if any (for click-to-scan). */
  siteAt(wx, wy) {
    for (const site of this.sites) {
      if (dist(wx, wy, site.x, site.y) < site.radius + 30) return site;
    }
    return null;
  }

  _burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 1.5 + Math.random() * 2,
      });
    }
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  _log(head, sub = '') {
    this.log.push({ t: this.time, head, sub });
    if (this.log.length > 8) this.log.shift();
  }

  step(dt, input) {
    let events = EVENT_NONE;
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0) this.banner = null;
    }
    if (this.invulnerable > 0) this.invulnerable -= dt;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    if (this.screen === 'title') {
      this._driftCamera(dt);
      return events;
    }
    if (this.screen === 'complete' || this.screen === 'stranded') {
      this._driftCamera(dt);
      return events;
    }

    // --- play ---
    this.time += dt;
    const ship = this.ship;

    // Thrust: 8-way, with inertia and drag.
    const mag = Math.hypot(input.tx, input.ty);
    this.thrusting = mag > 0 && ship.fuel > 0;
    if (this.thrusting) {
      const nx = input.tx / (mag || 1);
      const ny = input.ty / (mag || 1);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * dt);
      ship.angle = Math.atan2(ny, nx);
      const bx = ship.x - Math.cos(ship.angle) * (SHIP.radius + 4);
      const by = ship.y - Math.sin(ship.angle) * (SHIP.radius + 4);
      this.particles.push({
        x: bx, y: by,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 30,
        life: 0.35, maxLife: 0.35, color: '#ffb347', size: 2.2,
      });
    }
    if (mag > 0 && Math.hypot(ship.vx, ship.vy) > 1) {
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }

    // The ringed giant pulls ships that come close.
    const giant = this.sites.find((s) => s.id === GRAVITY_BODY);
    if (giant) {
      const d = dist(ship.x, ship.y, giant.x, giant.y);
      if (d < GRAVITY_RANGE && d > giant.radius) {
        const pull = Math.min(GRAVITY_CAP, GRAVITY / d);
        ship.vx += ((giant.x - ship.x) / d) * pull * dt;
        ship.vy += ((giant.y - ship.y) / d) * pull * dt;
      }
    }

    // Drag and speed cap.
    const damp = Math.exp(-SHIP.drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - SHIP.radius) { ship.x = WORLD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - SHIP.radius) { ship.y = WORLD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Asteroids drift, wrap, and hurt.
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vr * dt;
      if (a.x < -40) a.x = WORLD.width + 40;
      if (a.x > WORLD.width + 40) a.x = -40;
      if (a.y < -40) a.y = WORLD.height + 40;
      if (a.y > WORLD.height + 40) a.y = -40;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.r + SHIP.radius && this.invulnerable <= 0) {
        const nx = (ship.x - a.x) / (d || 1);
        const ny = (ship.y - a.y) / (d || 1);
        ship.x = a.x + nx * (a.r + SHIP.radius + 1);
        ship.y = a.y + ny * (a.r + SHIP.radius + 1);
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) {
          ship.vx -= 1.6 * dot * nx;
          ship.vy -= 1.6 * dot * ny;
        }
        ship.hull = Math.max(0, ship.hull - 8);
        this.invulnerable = 0.8;
        this._burst(ship.x, ship.y, '#ffb347', 10, 160);
        events |= EVENT_BOUNCE;
      }
    }

    // Sites are solid: slide along them.
    for (const site of this.sites) {
      const d = dist(ship.x, ship.y, site.x, site.y);
      const min = site.radius + SHIP.radius;
      if (d < min && d > 0) {
        const nx = (ship.x - site.x) / d;
        const ny = (ship.y - site.y) / d;
        ship.x = site.x + nx * min;
        ship.y = site.y + ny * min;
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) {
          ship.vx -= dot * nx;
          ship.vy -= dot * ny;
        }
      }
    }

    // Docking at Meridian Station refuels and repairs.
    const dockD = dist(ship.x, ship.y, STATION.x, STATION.y);
    this.docked = dockD < STATION.dockRadius;
    if (this.docked) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 12 * dt);
    }

    // Scanning: hold near an unsurveyed site to survey it.
    let target = null;
    let targetD = Infinity;
    for (const site of this.sites) {
      if (site.surveyed) continue;
      const d = dist(ship.x, ship.y, site.x, site.y) - site.radius;
      if (d < SHIP.scanRange && d < targetD) { target = site; targetD = d; }
    }
    this.scanTarget = target;
    if (target && input.scan && ship.fuel > 0) {
      this.scanProgress += dt / SHIP.scanTime;
      if (Math.random() < dt * 20) {
        this.particles.push({
          x: ship.x + (Math.random() - 0.5) * 30, y: ship.y + (Math.random() - 0.5) * 30,
          vx: (target.x - ship.x) * 0.4, vy: (target.y - ship.y) * 0.4,
          life: 0.4, maxLife: 0.4, color: '#7fe7c4', size: 1.6,
        });
      }
      if (this.scanProgress >= 1) {
        target.surveyed = true;
        this.samples += 1;
        this.credits += target.value;
        this.score = this.samples * 1000;
        ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
        this.scanProgress = 0;
        this._log(
          `${target.name} · +${target.value} cr`,
          `SIGNAL ${this.surveyedCount}/6 — “${target.signal}”`,
        );
        this.banner = { title: `SURVEYED: ${target.name}`, sub: `${target.blurb}  ·  +${target.value} cr`, t: 3.5 };
        this._burst(target.x, target.y, '#7fe7c4', 22, 200);
        events |= EVENT_SCANNED;
      }
    } else {
      this.scanProgress = Math.max(0, this.scanProgress - (dt / SHIP.scanTime) * 2);
    }

    // Win and loss.
    if (this.surveyedCount === this.sites.length) {
      const timeBonus = Math.max(0, 600 - this.time) * 5;
      const fuelBonus = Math.round(ship.fuel) * 10;
      this.score = this.samples * 1000 + Math.round(timeBonus) + fuelBonus;
      this.screen = 'complete';
      this.banner = null;
      this._log(`Sector surveyed. Score ${this.score}.`, `Credits banked ${this.credits} · signal decoded.`);
      events |= EVENT_COMPLETE;
    } else if (ship.hull <= 0) {
      this.screen = 'stranded';
      this.banner = null;
      events |= EVENT_STRANDED;
    }

    this._driftCamera(dt);
    return events;
  }

  _driftCamera(dt) {
    const tx = Math.max(0, Math.min(WORLD.width - 1280, this.ship.x - 1280 / 2));
    const ty = Math.max(0, Math.min(WORLD.height - 720, this.ship.y - 720 / 2));
    const k = 1 - Math.exp(-6 * dt);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
  }
}
