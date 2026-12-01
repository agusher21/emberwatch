// The island: a height-and-moisture map turned into grass, forest, sand, rock and water, then dressed
// with the things a survivor can cut, break or pick. It also owns collision, so nothing walks into a
// trunk, a boulder or the sea.

import { MAP_PIXELS, MAP_TILES, NODES, TERRAIN, TILE } from './config.js';
import { createNoise, createRandom, tileHash } from './random.js';

export const KIND_WATER = 0;
export const KIND_SAND = 1;
export const KIND_GRASS = 2;
export const KIND_FOREST = 3;
export const KIND_ROCK = 4;
export const KIND_NAMES = ['water', 'sand', 'grass', 'forest', 'rock'];

/** A growing world: terrain in one grid, harvestable nodes in a flat list, and a clock on top. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const noiseHeight = createNoise(rng, 256);
  const noiseMoist = createNoise(rng, 256);

  const tiles = new Uint8Array(MAP_TILES * MAP_TILES);
  const variation = new Float32Array(MAP_TILES * MAP_TILES);

  for (let y = 0; y < MAP_TILES; y += 1) {
    for (let x = 0; x < MAP_TILES; x += 1) {
      // An island: the height falls off toward the edge so the sea always surrounds the play.
      const dx = (x / MAP_TILES - 0.5) * 2;
      const dy = (y / MAP_TILES - 0.5) * 2;
      const edge = 1 - Math.min(1, Math.sqrt(dx * dx + dy * dy) * 0.92);
      const height = noiseHeight(x * 0.045, y * 0.045, 5) * 0.75 + edge * 0.35;
      const moist = noiseMoist(x * 0.07 + 40, y * 0.07 + 40, 4);
      let kind = KIND_GRASS;
      if (height < TERRAIN.water) kind = KIND_WATER;
      else if (height < TERRAIN.sand) kind = KIND_SAND;
      else if (height > TERRAIN.rock) kind = KIND_ROCK;
      else if (moist > 0.58) kind = KIND_FOREST;
      tiles[y * MAP_TILES + x] = kind;
      variation[y * MAP_TILES + x] = tileHash(x, y);
    }
  }

  const nodes = [];
  for (let y = 1; y < MAP_TILES - 1; y += 1) {
    for (let x = 1; x < MAP_TILES - 1; x += 1) {
      const kind = tiles[y * MAP_TILES + x];
      const roll = tileHash(x * 7 + 13, y * 11 + 5);
      if (kind === KIND_FOREST && roll < 0.34) addNode('tree', x, y);
      else if (kind === KIND_GRASS && roll < 0.05) addNode('tree', x, y);
      else if (kind === KIND_GRASS && roll > 0.9) addNode('bush', x, y);
      else if (kind === KIND_ROCK && roll < 0.22) addNode('rock', x, y);
      else if (kind === KIND_SAND && roll < 0.08) addNode('reed', x, y);
    }
  }

  function addNode(kind, tileX, tileY) {
    const spec = NODES[kind];
    nodes.push({
      id: nodes.length,
      kind,
      x: tileX * TILE + TILE * 0.5 + (tileHash(tileX, tileY) - 0.5) * 8,
      y: tileY * TILE + TILE * 0.5 + (tileHash(tileY, tileX) - 0.5) * 8,
      hp: spec.hp,
      respawn: 0,
      alive: true,
      sway: tileHash(tileX + 3, tileY + 9) * Math.PI * 2,
    });
  }

  const world = {
    seed,
    tiles,
    variation,
    nodes,
    time: 0,
    day: 1,
    weather: 'clear',
    weatherTimer: 90,
    /** The tile under a point, or water off the map. */
    tileAt(x, y) {
      const tileX = Math.floor(x / TILE);
      const tileY = Math.floor(y / TILE);
      if (tileX < 0 || tileY < 0 || tileX >= MAP_TILES || tileY >= MAP_TILES) return KIND_WATER;
      return tiles[tileY * MAP_TILES + tileX];
    },
    /** Tile variation 0..1, for the tiny colour differences inside one kind of ground. */
    variationAt(x, y) {
      const tileX = Math.floor(x / TILE);
      const tileY = Math.floor(y / TILE);
      if (tileX < 0 || tileY < 0 || tileX >= MAP_TILES || tileY >= MAP_TILES) return 0.5;
      return variation[tileY * MAP_TILES + tileX];
    },
    /** Water and bare rock are walls; everything else can be walked on. */
    walkable(x, y) {
      const kind = world.tileAt(x, y);
      return kind !== KIND_WATER && kind !== KIND_ROCK;
    },
    /** The living node nearest a point within `reach`, or null. */
    nodeNear(x, y, reach) {
      let best = null;
      let bestDistance = reach * reach;
      for (const node of nodes) {
        if (!node.alive) continue;
        const dx = node.x - x;
        const dy = node.y - y;
        const distance = dx * dx + dy * dy;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = node;
        }
      }
      return best;
    },
    /** Take one hit of a tool to a node; returns the item and amount when it falls. */
    hitNode(node, power) {
      node.hp -= power;
      if (node.hp > 0) return null;
      node.alive = false;
      node.respawn = world.time + NODES[node.kind].respawn;
      const [low, high] = NODES[node.kind].amount;
      return { item: NODES[node.kind].item, amount: low + Math.floor(tileHash(node.id, world.day) * (high - low + 1)) };
    },
    /** Move a circle, sliding along whatever it cannot pass. */
    moveCircle(body, dx, dy) {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
      const blockers = world.blockers ?? [];
      for (let step = 0; step < steps; step += 1) {
        const nextX = body.x + dx / steps;
        if (world.walkable(nextX, body.y) && !blockedByNode(nodes, nextX, body.y, body.radius) && !blockedByWall(blockers, nextX, body.y, body.radius)) body.x = nextX;
        const nextY = body.y + dy / steps;
        if (world.walkable(body.x, nextY) && !blockedByNode(nodes, body.x, nextY, body.radius) && !blockedByWall(blockers, body.x, nextY, body.radius)) body.y = nextY;
      }
      body.x = Math.min(MAP_PIXELS - 8, Math.max(8, body.x));
      body.y = Math.min(MAP_PIXELS - 8, Math.max(8, body.y));
    },
    /** Bring back the nodes whose time has come, so the island keeps feeding a long game. */
    regrow() {
      for (const node of nodes) {
        if (!node.alive && world.time >= node.respawn) {
          node.alive = true;
          node.hp = NODES[node.kind].hp;
        }
      }
    },
    /** A grassy, dry landing place near the middle of the island. */
    findSpawn() {
      const centre = MAP_PIXELS / 2;
      for (let ring = 0; ring < 60; ring += 1) {
        for (let angle = 0; angle < 12; angle += 1) {
          const radius = ring * TILE;
          const x = centre + Math.cos((angle / 12) * Math.PI * 2) * radius;
          const y = centre + Math.sin((angle / 12) * Math.PI * 2) * radius;
          if (world.walkable(x, y) && world.tileAt(x, y) === KIND_GRASS && !world.nodeNear(x, y, 40)) return { x, y };
        }
      }
      return { x: centre, y: centre };
    },
  };

  return world;
}

/** Whether a built palisade stands close enough to stop a body at this point. */
function blockedByWall(blockers, x, y, radius) {
  for (const wall of blockers) {
    const dx = wall.x - x;
    const dy = wall.y - y;
    if (dx * dx + dy * dy < (wall.radius + radius) * (wall.radius + radius)) return true;
  }
  return false;
}

/** Whether a trunk or boulder stands close enough to stop a body at this point. */
function blockedByNode(nodes, x, y, radius) {
  for (const node of nodes) {
    if (!node.alive || (node.kind !== 'tree' && node.kind !== 'rock')) continue;
    const solid = node.kind === 'tree' ? 13 : 15;
    const dx = node.x - x;
    const dy = node.y - y;
    if (dx * dx + dy * dy < (solid + radius) * (solid + radius)) return true;
  }
  return false;
}
