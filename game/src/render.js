// VELA SURVEY — all drawing. One job: turn the world state into one readable 1280x720 frame:
// the sector, the ship, the HUD (fuel, samples, time, score), the discovery log and the minimap.
import { VIEW, WORLD, SHIP, STATION, WINDOW_SECONDS, SIGNAL_DECODED } from './config.js';

const FONT = (size, bold = false) => `${bold ? 'bold ' : ''}${size}px "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function render(ctx, world, screen, pointer) {
  const { width: W, height: H } = VIEW;
  const cam = world.camera;

  // --- deep space ---
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#04060f');
  bg.addColorStop(0.6, '#0a0f2a');
  bg.addColorStop(1, '#120a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Parallax starfield (screen space, three depths).
  for (const star of world.stars) {
    const f = 0.25 + star.layer * 0.25;
    const sx = (((star.x - cam.x * f) % WORLD.width) + WORLD.width) % WORLD.width;
    const sy = (((star.y - cam.y * f) % WORLD.height) + WORLD.height) % WORLD.height;
    const a = 0.45 + 0.4 * Math.sin(world.time * 1.5 + star.twinkle);
    ctx.fillStyle = `rgba(220, 230, 255, ${Math.max(0.1, a).toFixed(2)})`;
    ctx.fillRect(sx, sy, star.size, star.size);
  }

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Nebulae (world space, soft and dim).
  for (const neb of world.nebulae) {
    const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    g.addColorStop(0, neb.color + '33');
    g.addColorStop(1, neb.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStation(ctx, world);
  for (const site of world.sites) drawSite(ctx, world, site);
  for (const a of world.asteroids) drawAsteroid(ctx, a);
  drawParticles(ctx, world);
  drawShip(ctx, world);

  ctx.restore();

  // --- HUD (screen space) ---
  drawHud(ctx, world, screen);
  drawLog(ctx, world);
  drawMinimap(ctx, world);
  drawHint(ctx, world, screen, pointer);
  if (world.banner) drawBanner(ctx, world);
  if (screen === 'title') drawTitle(ctx, world);
  if (screen === 'complete') drawComplete(ctx, world);
  if (screen === 'stranded') drawStranded(ctx, world);
}

function drawStation(ctx, world) {
  const { x, y, radius } = STATION;
  // Dock ring.
  ctx.strokeStyle = 'rgba(127, 231, 196, 0.35)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, STATION.dockRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Hull ring.
  ctx.fillStyle = '#1d2b3a';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7fe7c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0e1622';
  ctx.beginPath();
  ctx.arc(x, y, radius - 14, 0, Math.PI * 2);
  ctx.fill();
  // Spokes and a blinking dock light.
  ctx.strokeStyle = 'rgba(127, 231, 196, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (radius - 14), y + Math.sin(a) * (radius - 14));
    ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(255, 210, 90, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(x, y - radius - 4, 4, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'MERIDIAN STATION', x, y - radius - 22, '#7fe7c4');
}

function drawSite(ctx, world, site) {
  const { x, y, radius: r } = site;
  // Soft glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
  glow.addColorStop(0, site.color + '30');
  glow.addColorStop(1, site.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'ringed') {
    // Tilted ring behind and in front of the sphere.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(242, 212, 146, 0.8)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  body.addColorStop(0, site.color2);
  body.addColorStop(0.55, site.color);
  body.addColorStop(1, '#101018');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'volcanic') {
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = 0.6 + i * 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r * (0.35 + i * 0.14), a, a + 1.5);
      ctx.stroke();
    }
  } else if (site.kind === 'ringed') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(242, 212, 146, 0.95)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(217, 160, 91, 0.5)';
    ctx.fillRect(x - r * 0.7, y - 4, r * 1.4, 8);
  } else if (site.kind === 'ice') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.55, r * 0.55, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(234, 247, 255, 0.7)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.6, y - r * 0.1 + i * 14);
      ctx.lineTo(x + r * 0.6, y - r * 0.25 + i * 14);
      ctx.stroke();
    }
  } else if (site.kind === 'station') {
    ctx.fillStyle = '#2c3a48';
    ctx.fillRect(x - r * 0.7, y - 8, r * 1.4, 16);
    ctx.fillRect(x - 6, y - r * 0.8, 12, r * 1.6);
    ctx.fillStyle = `rgba(255, 90, 90, ${0.4 + 0.6 * Math.abs(Math.sin(world.time * 3))})`;
    ctx.beginPath();
    ctx.arc(x + r * 0.5, y - r * 0.5, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'ruins') {
    ctx.fillStyle = 'rgba(231, 214, 255, 0.9)';
    for (let i = -1; i <= 1; i += 1) {
      ctx.fillRect(x + i * 18 - 4, y - r * 0.5 - i * 4, 8, r * 0.5);
    }
    ctx.fillStyle = 'rgba(180, 140, 224, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.35, 5, 0, Math.PI * 2);
    ctx.arc(x - r * 0.4, y + r * 0.2, 4, 0, Math.PI * 2);
    ctx.arc(x + r * 0.4, y + r * 0.25, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'nebula') {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 196, 107, 0.5)');
    g.addColorStop(0.6, 'rgba(255, 122, 158, 0.28)');
    g.addColorStop(1, 'rgba(255, 122, 158, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 196, 107, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, world.time * 0.2, world.time * 0.2 + 4.2);
    ctx.stroke();
  }

  // Name + state.
  label(ctx, site.name.toUpperCase(), x, y - r - 14, '#e8f0ff');
  if (site.surveyed) {
    ctx.fillStyle = '#7fe7c4';
    ctx.font = FONT(12, true);
    ctx.textAlign = 'center';
    ctx.fillText('✓ SURVEYED', x, y + r + 20);
  } else if (world.scanTarget === site) {
    // Scan ring with progress.
    ctx.strokeStyle = 'rgba(127, 231, 196, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 16, -Math.PI / 2, -Math.PI / 2 + world.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 231, 196, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 16, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.fillStyle = '#5a6470';
  ctx.strokeStyle = '#7d8896';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < a.verts.length; i += 1) {
    const ang = (i / a.verts.length) * Math.PI * 2;
    const rr = a.r * a.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(30, 36, 46, 0.8)';
  ctx.beginPath();
  ctx.arc(-a.r * 0.25, a.r * 0.15, a.r * 0.2, 0, Math.PI * 2);
  ctx.arc(a.r * 0.3, -a.r * 0.3, a.r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, world) {
  const ship = world.ship;
  const blink = world.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (world.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flick, 0);
    flame.addColorStop(0, 'rgba(255, 210, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 2, -5);
    ctx.lineTo(-SHIP.radius - flick, 0);
    ctx.lineTo(-SHIP.radius + 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  if (!blink) {
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(SHIP.radius + 6, 0);
    ctx.lineTo(-SHIP.radius, -9);
    ctx.lineTo(-SHIP.radius + 5, 0);
    ctx.lineTo(-SHIP.radius, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2fbf9b';
    ctx.beginPath();
    ctx.arc(2, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(-SHIP.radius - 2, -12, 5, 4);
    ctx.fillRect(-SHIP.radius - 2, 8, 5, 4);
  }
  ctx.restore();
}

function label(ctx, text, x, y, color) {
  ctx.fillStyle = color;
  ctx.font = FONT(11, true);
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function drawHud(ctx, world, screen) {
  const ship = world.ship;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  roundRect(ctx, 12, 12, 960, 54, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 231, 196, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(15, true);
  ctx.fillText('VELA SURVEY', 26, 34);
  ctx.fillStyle = 'rgba(232, 240, 255, 0.75)';
  ctx.font = FONT(11);
  ctx.fillText('SECTOR 7 · THE UNMAPPED REACHES', 26, 52);

  // Fuel gauge.
  const fx = 240;
  ctx.fillStyle = 'rgba(232, 240, 255, 0.85)';
  ctx.font = FONT(11, true);
  ctx.fillText('FUEL', fx, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, fx, 36, 120, 10, 5);
  ctx.fill();
  const fuelFrac = ship.fuel / 100;
  ctx.fillStyle = fuelFrac > 0.25 ? '#7fe7c4' : '#ff6b6b';
  roundRect(ctx, fx, 36, Math.max(4, 120 * fuelFrac), 10, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 240, 255, 0.9)';
  ctx.font = FONT(11);
  ctx.fillText(`${Math.ceil(ship.fuel)}`, fx + 128, 45);

  // Samples, credits, mission window, score.
  const windowLeft = Math.max(0, WINDOW_SECONDS - world.time);
  const stats = [
    [`SAMPLES ${world.samples}/6`, '#ffd25a'],
    [`CREDITS ${world.credits}`, '#ffd25a'],
    [`WINDOW ${fmtTime(windowLeft)}`, windowLeft < 60 ? '#ff6b6b' : '#e8f0ff'],
    [`SCORE ${world.score}`, '#e8f0ff'],
  ];
  let sx = 400;
  for (const [text, color] of stats) {
    ctx.fillStyle = color;
    ctx.font = FONT(12, true);
    ctx.fillText(text, sx, 40);
    sx += ctx.measureText(text).width + 16;
  }

  // Hull (only when damaged).
  if (ship.hull < 100) {
    ctx.fillStyle = 'rgba(232, 240, 255, 0.85)';
    ctx.font = FONT(11, true);
    ctx.fillText('HULL', 240, 62);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, 280, 54, 120, 8, 4);
    ctx.fill();
    ctx.fillStyle = ship.hull > 30 ? '#ffd25a' : '#ff6b6b';
    roundRect(ctx, 280, 54, Math.max(4, 120 * (ship.hull / 100)), 8, 4);
    ctx.fill();
  }
}

function drawLog(ctx, world) {
  const x = VIEW.width - 300;
  const y = 12;
  const w = 288;
  const entries = world.log.slice(-4);
  const h = 32 + entries.length * 38;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 231, 196, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(11, true);
  ctx.fillText('DISCOVERY LOG', x + 12, y + 19);
  entries.forEach((entry, i) => {
    const alpha = 0.5 + 0.5 * ((i + 1) / entries.length);
    const y0 = y + 40 + i * 38;
    const head = `T+${fmtTime(entry.t)}  ${entry.head}`;
    ctx.fillStyle = `rgba(232, 240, 255, ${alpha.toFixed(2)})`;
    ctx.font = FONT(11, true);
    ctx.fillText(head.length > 40 ? head.slice(0, 39) + '…' : head, x + 12, y0);
    if (entry.sub) {
      ctx.fillStyle = `rgba(127, 231, 196, ${(alpha * 0.85).toFixed(2)})`;
      ctx.font = FONT(10);
      const sub = entry.sub.length > 44 ? entry.sub.slice(0, 43) + '…' : entry.sub;
      ctx.fillText(sub, x + 12, y0 + 16);
    }
  });
}

function drawMinimap(ctx, world) {
  const w = 200;
  const h = 140;
  const x = VIEW.width - w - 12;
  const y = VIEW.height - h - 12;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 231, 196, 0.25)';
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(10, true);
  ctx.fillText('SECTOR MAP', x + 10, y + 16);
  const sx = (wx) => x + 10 + (wx / WORLD.width) * (w - 20);
  const sy = (wy) => y + 24 + (wy / WORLD.height) * (h - 34);
  ctx.fillStyle = '#7fe7c4';
  ctx.beginPath();
  ctx.arc(sx(STATION.x), sy(STATION.y), 3, 0, Math.PI * 2);
  ctx.fill();
  for (const site of world.sites) {
    ctx.fillStyle = site.surveyed ? '#7fe7c4' : site.color;
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.surveyed ? 3.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx(world.ship.x), sy(world.ship.y), 5.5, 0, Math.PI * 2);
  ctx.stroke();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(232, 240, 255, 0.25)';
  ctx.strokeRect(
    sx(world.camera.x), sy(world.camera.y),
    (VIEW.width / WORLD.width) * (w - 20), (VIEW.height / WORLD.height) * (h - 34),
  );
}

function drawHint(ctx, world, screen, pointer) {
  if (screen !== 'play') return;
  let hint = 'WASD / ARROWS thrust · SPACE hold to scan · dock at Meridian Station to refuel';
  if (world.docked) hint = 'DOCKED — refuelling and repairing. Launch when ready.';
  else if (world.scanTarget) hint = `HOLD SPACE to scan ${world.scanTarget.name} — ${Math.round(world.scanProgress * 100)}%`;
  else if (world.ship.fuel < 25) hint = 'FUEL LOW — return to Meridian Station (green ring) to refuel.';
  else {
    const next = world.nearestUnsurveyed();
    if (next) {
      const d = Math.round(Math.hypot(next.x - world.ship.x, next.y - world.ship.y));
      hint = `Next site: ${next.name} · ${d}u away — follow the sector map, bottom right.`;
    }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
  const tw = ctx.measureText(hint).width;
  roundRect(ctx, VIEW.width / 2 - tw / 2 - 14, VIEW.height - 34, tw + 28, 24, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 240, 255, 0.92)';
  ctx.font = FONT(12);
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 17);
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const alpha = Math.min(1, b.t / 0.5);
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
  const w = 560;
  roundRect(ctx, VIEW.width / 2 - w / 2, 84, w, 64, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 231, 196, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(18, true);
  ctx.fillText(`◆ ${b.title}`, VIEW.width / 2, 110);
  ctx.fillStyle = 'rgba(232, 240, 255, 0.92)';
  ctx.font = FONT(12);
  ctx.fillText(b.sub, VIEW.width / 2, 132);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(13, true);
  ctx.fillText('M A K E F U N   ·   S P A C E   E X P L O R A T I O N', VIEW.width / 2, 168);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = FONT(64, true);
  ctx.fillText('VELA SURVEY', VIEW.width / 2, 238);
  ctx.fillStyle = '#ffd25a';
  ctx.font = FONT(17);
  ctx.fillText('Chart the Unmapped Reaches', VIEW.width / 2, 272);
  ctx.fillStyle = 'rgba(232, 240, 255, 0.92)';
  ctx.font = FONT(14);
  ctx.fillText('Six sites wait in the dark — each one carries a fragment of a signal.', VIEW.width / 2, 322);
  ctx.fillText('Fly the survey ship SSV Kestrel, scan them all, and bring the log home.', VIEW.width / 2, 346);
  ctx.fillStyle = 'rgba(232, 240, 255, 0.75)';
  ctx.font = FONT(13);
  ctx.fillText('WASD / ARROWS — thrust      SPACE (hold) — scan a site      Click a site — scan it', VIEW.width / 2, 402);
  ctx.fillText('Dock at Meridian Station — refuel & repair      R — restart      M — mute', VIEW.width / 2, 426);
  const blink = 0.55 + 0.45 * Math.sin(world.time * 4);
  ctx.fillStyle = `rgba(127, 231, 196, ${blink.toFixed(2)})`;
  ctx.font = FONT(18, true);
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', VIEW.width / 2, 492);
  ctx.fillStyle = 'rgba(232, 240, 255, 0.55)';
  ctx.font = FONT(11);
  ctx.fillText('An original game. No network. Best played with keyboard and mouse.', VIEW.width / 2, 540);
}

function drawComplete(ctx, world) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(40, true);
  ctx.fillText('◆ SECTOR SURVEYED ◆', VIEW.width / 2, 250);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = FONT(17);
  ctx.fillText('All six sites logged. The Vela Reaches are on the map now.', VIEW.width / 2, 292);
  ctx.fillStyle = '#7fe7c4';
  ctx.font = FONT(13, true);
  ctx.fillText(`SIGNAL DECODED — “${SIGNAL_DECODED}”`, VIEW.width / 2, 318);
  const rows = [
    ['SAMPLES', `${world.samples} / 6`],
    ['CREDITS', `${world.credits}`],
    ['TIME', fmtTime(world.time)],
    ['FUEL LEFT', `${Math.round(world.ship.fuel)}`],
    ['FINAL SCORE', `${world.score}`],
  ];
  ctx.font = FONT(16, true);
  rows.forEach(([k, v], i) => {
    const y = 360 + i * 34;
    ctx.fillStyle = 'rgba(232, 240, 255, 0.75)';
    ctx.textAlign = 'right';
    ctx.fillText(k, VIEW.width / 2 - 20, y);
    ctx.fillStyle = '#ffd25a';
    ctx.textAlign = 'left';
    ctx.fillText(v, VIEW.width / 2 + 20, y);
  });
  ctx.fillStyle = 'rgba(232, 240, 255, 0.85)';
  ctx.font = FONT(14);
  ctx.textAlign = 'center';
  ctx.fillText('Press R to fly the sector again.', VIEW.width / 2, 560);
}

function drawStranded(ctx, world) {
  ctx.fillStyle = 'rgba(12, 3, 8, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b6b';
  ctx.font = FONT(40, true);
  ctx.fillText('STRANDED IN THE DARK', VIEW.width / 2, 300);
  ctx.fillStyle = 'rgba(232, 240, 255, 0.9)';
  ctx.font = FONT(15);
  ctx.fillText('The hull gave out among the rocks. The Kestrel will not fly again — this run.', VIEW.width / 2, 342);
  ctx.fillText('Press R to launch a fresh survey.', VIEW.width / 2, 372);
}
