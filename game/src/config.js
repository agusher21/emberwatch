// Every number the game is tuned with, and the palette the whole screen is painted from: one place for
// the time of day, the hunger clock, the creatures' reach and the recipes a survivor can craft.

export const TILE = 32;
export const MAP_TILES = 128;
export const MAP_PIXELS = TILE * MAP_TILES;

/** One day lasts four minutes of play: dawn, a long day, a dusk, then the night. */
export const DAY_SECONDS = 240;

export const PLAYER = {
  speed: 132,
  sprint: 196,
  stamina_drain: 26,
  stamina_regen: 18,
  radius: 11,
  reach: 46,
  max_health: 100,
  max_hunger: 100,
  hunger_per_second: 0.62,
  hunger_sprint: 1.15,
  starve_damage: 1.4,
  regen_when_fed: 0.35,
  invulnerable: 0.7,
};

export const WOLF = {
  speed: 104,
  chase: 168,
  radius: 12,
  damage: 9,
  health: 30,
  bite_cooldown: 1.1,
  sense: 250,
  flee_fire: 150,
};

export const BOAR = {
  speed: 78,
  charge: 210,
  radius: 13,
  damage: 12,
  health: 44,
  sense: 170,
};

/** What a resource node gives, how long it takes to harvest and how it looks. */
export const NODES = {
  tree: { item: 'wood', amount: [3, 5], hp: 3, respawn: 150 },
  rock: { item: 'stone', amount: [2, 3], hp: 3, respawn: 180 },
  bush: { item: 'berry', amount: [2, 4], hp: 1, respawn: 90 },
  reed: { item: 'fiber', amount: [1, 3], hp: 2, respawn: 120 },
};

export const ITEMS = {
  wood: { name: 'Wood', color: '#a9713f' },
  stone: { name: 'Stone', color: '#9aa3ad' },
  berry: { name: 'Berries', color: '#d9556b' },
  fiber: { name: 'Fiber', color: '#c8b06a' },
  meat: { name: 'Raw meat', color: '#c96d6d' },
  cooked: { name: 'Cooked meat', color: '#b9803f' },
};

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 4 }, note: 'light, warmth, keeps wolves back' },
  { id: 'spear', name: 'Spear', cost: { wood: 3, fiber: 2 }, note: 'reach and damage against a wolf' },
  { id: 'torch', name: 'Torch', cost: { wood: 1, fiber: 1 }, note: 'a moving light for the night' },
  { id: 'wall', name: 'Palisade', cost: { wood: 6 }, note: 'a wall that stops a charge' },
  { id: 'cook', name: 'Cook meat', cost: { meat: 1 }, note: 'twice the hunger a raw cut gives' },
];

/** Tiles below these heights and moistures read as water, sand, forest floor and bare rock. */
export const TERRAIN = { water: 0.36, sand: 0.41, rock: 0.72 };

export const PALETTE = {
  night: '#0a1020',
  dusk: '#372a49',
  dawn: '#4a3a4f',
  day: '#f2d9a0',
  grass: ['#3f6b45', '#4a7a4c', '#557f52', '#3a5f42'],
  forest: ['#2c5140', '#24503c', '#335a45'],
  sand: ['#c8b483', '#d4c091', '#bfa97a'],
  rock: ['#5c6068', '#6a6f77', '#7b8088'],
  water: ['#21485c', '#26566a', '#2f6478'],
  fire: '#ffb347',
  ember: '#ff7a2f',
  wolf: '#4b4a55',
  boar: '#6b5344',
  skin: '#e0b48a',
  cloth: '#2f5f7a',
};
