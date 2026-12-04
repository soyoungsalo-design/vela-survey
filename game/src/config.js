// VELA SURVEY — world data and tuning. One job: the numbers and names the rest of the game reads.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

export const SHIP = {
  radius: 14,
  accel: 460, // px per second squared of thrust
  maxSpeed: 330,
  drag: 0.45, // velocity lost per second when coasting
  fuelMax: 100,
  thrustDrain: 5, // fuel per second of thrust
  scanCost: 4, // fuel spent to complete one scan
  hullMax: 100,
  scanTime: 1.6, // seconds holding a scan to survey a site
  scanRange: 130, // how far from a site's edge a scan reaches
};

// Mission window: 10 minutes of survey time, matching the score time bonus.
// Displayed as a countdown; it never ends the run, it only prices slow flying.
export const WINDOW_SECONDS = 600;

// The signal: each surveyed site hands over one fragment. All six together
// decode on the completion screen.
export const SIGNAL_DECODED = 'WE WERE NEVER ALONE OUT HERE — THE VEIL REMEMBERS EVERY SHIP';

export const STATION = { x: 240, y: 900, radius: 46, dockRadius: 120 };

export const SITES = [
  {
    id: 'ember', name: 'Pale Ember', x: 620, y: 480, radius: 58, kind: 'volcanic',
    color: '#e8632c', color2: '#ffb347', value: 120,
    blurb: 'Basalt plains, sulfur vents, rivers of cooling lava.',
    signal: 'the stones count heat',
  },
  {
    id: 'ring', name: 'The Shattered Ring', x: 1500, y: 380, radius: 96, kind: 'ringed',
    color: '#d9a05b', color2: '#f2d492', value: 260,
    blurb: 'A gas giant wearing a broken crown of ice and stone.',
    signal: 'the ring is a road',
  },
  {
    id: 'glass', name: 'Glassthorn', x: 2150, y: 620, radius: 64, kind: 'ice',
    color: '#9fd8ef', color2: '#eaf7ff', value: 180,
    blurb: 'Frozen methane seas under a sky of glass needles.',
    signal: 'a light answers back',
  },
  {
    id: 'derelict', name: 'The Derelict', x: 2050, y: 1350, radius: 40, kind: 'station',
    color: '#b8c4cc', color2: '#5d707e', value: 300,
    blurb: 'A silent station. Its log ends mid-sentence.',
    signal: 'the next page is yours',
  },
  {
    id: 'ruins', name: 'Threnody Ruins', x: 1150, y: 1480, radius: 62, kind: 'ruins',
    color: '#b48ce0', color2: '#e7d6ff', value: 340,
    blurb: 'Stones that hum in a key no instrument knows.',
    signal: 'the choir is a map',
  },
  {
    id: 'veil', name: 'Ember Veil', x: 560, y: 1420, radius: 84, kind: 'nebula',
    color: '#ff7a9e', color2: '#ffc46b', value: 400,
    blurb: 'A nebula that breathes light. Something nests inside.',
    signal: 'it has been waiting',
  },
];

export const ASTEROID_COUNT = 26;
export const STAR_COUNT = 340;
// The ringed giant's pull: acceleration toward it is GRAVITY / distance, capped, inside 800 px.
export const GRAVITY = 9000;
export const GRAVITY_CAP = 70;
export const GRAVITY_RANGE = 800;
export const GRAVITY_BODY = 'ring';
