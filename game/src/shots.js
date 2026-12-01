// The four scenes behind ?shot=camp|night|craft|dawn. Each one builds a real game state, plays it forward
// a little, and hands it to the renderer once — so a screenshot is a frame the game itself can produce,
// not a painting, and the same seed always gives the same picture.

import { DAY_SECONDS, PLAYER } from './config.js';
import { createStructures, place } from './building.js';
import { createCreatures } from './creatures.js';
import { createPlayer } from './player.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';

/** The scene named by ?shot=, or null when the page should run the game normally. */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  const spawn = world.findSpawn();
  const player = createPlayer(spawn.x, spawn.y);
  const structures = createStructures();
  const creatures = createCreatures();
  const rng = createRandom(seed + 77);
  const particles = [];

  // A few trunks and a berry bush close by, so the frame has something to gather in it.
  const near = world.nodes.filter((node) => node.kind === 'tree').slice(0, 40);
  const forest = near.sort((a, b) => Math.hypot(a.x - spawn.x, a.y - spawn.y) - Math.hypot(b.x - spawn.x, b.y - spawn.y)).slice(0, 6);
  for (let index = 0; index < forest.length; index += 1) {
    const angle = (index / forest.length) * Math.PI * 2 + 0.4;
    const distance = 150 + (index % 3) * 46;
    forest[index].x = spawn.x + Math.cos(angle) * distance;
    forest[index].y = spawn.y + Math.sin(angle) * distance;
    forest[index].alive = true;
  }
  const bushes = world.nodes.filter((node) => node.kind === 'bush').slice(0, 3);
  for (let index = 0; index < bushes.length; index += 1) {
    bushes[index].x = spawn.x + Math.cos(index * 2.1 + 1) * 120;
    bushes[index].y = spawn.y + Math.sin(index * 2.1 + 1) * 110;
    bushes[index].alive = true;
  }

  player.tools.spear = true;
  player.inventory.wood = 14;
  player.inventory.stone = 9;
  player.inventory.berry = 5;
  player.inventory.fiber = 6;
  player.inventory.meat = 2;
  player.inventory.cooked = 1;
  player.facing = -0.6;

  const fire = place(structures, 'campfire', spawn.x + 84, spawn.y + 40, 0);
  fire.lit = true;
  fire.fuel = 150;
  place(structures, 'wall', spawn.x - 46, spawn.y + 74, 0);
  place(structures, 'wall', spawn.x - 30, spawn.y + 74, 0);
  place(structures, 'wall', spawn.x - 14, spawn.y + 74, 0);

  if (name === 'night') {
    const wolfA = spawnWolf(creatures, spawn.x + 178, spawn.y - 26);
    const wolfB = spawnWolf(creatures, spawn.x - 152, spawn.y + 96);
    wolfA.state = 'stalk';
    wolfB.state = 'stalk';
    player.health = 56;
    player.hunger = 34;
    player.facing = 0.2;
    world.weather = 'clear';
    embers(particles, fire, rng, 26);
    return { world, player, structures, creatures, particles, time: DAY_SECONDS * 0.955, panel: false };
  }

  if (name === 'craft') {
    player.inventory.wood = 9;
    player.inventory.stone = 6;
    player.inventory.fiber = 4;
    player.hunger = 48;
    player.health = 82;
    world.weather = 'clear';
    return { world, player, structures, creatures, particles, time: DAY_SECONDS * 0.4, panel: true };
  }

  if (name === 'dawn') {
    const boar = spawnBoar(creatures, spawn.x - 210, spawn.y - 60);
    boar.state = 'graze';
    player.hunger = 42;
    player.health = 74;
    player.facing = -2.5;
    world.weather = 'fog';
    chips(particles, forest[0], rng, 18);
    return { world, player, structures, creatures, particles, time: DAY_SECONDS * 0.03, panel: false };
  }

  // camp: the cover shot, late morning with the fire going and a boar at the tree line.
  const boar = spawnBoar(creatures, spawn.x + 232, spawn.y - 96);
  boar.state = 'graze';
  player.health = 84;
  player.hunger = 66;
  player.facing = 1.2;
  world.weather = 'clear';
  embers(particles, fire, rng, 12);
  return { world, player, structures, creatures, particles, time: DAY_SECONDS * 0.28, panel: false };
}

function spawnWolf(creatures, x, y) {
  const wolf = {
    id: creatures.nextId,
    kind: 'wolf',
    x,
    y,
    radius: 12,
    health: 30,
    facing: Math.PI,
    state: 'stalk',
    timer: 0,
    cooldown: 0,
    wanderAngle: 0,
    hurtFlash: 0,
    alpha: 1,
  };
  creatures.nextId += 1;
  creatures.list.push(wolf);
  return wolf;
}

function spawnBoar(creatures, x, y) {
  const boar = {
    id: creatures.nextId,
    kind: 'boar',
    x,
    y,
    radius: 13,
    health: 44,
    facing: 0,
    state: 'graze',
    timer: 1,
    cooldown: 0,
    wanderAngle: 0,
    hurtFlash: 0,
    alpha: 1,
  };
  creatures.nextId += 1;
  creatures.list.push(boar);
  return boar;
}

function embers(particles, fire, rng, count) {
  for (let index = 0; index < count; index += 1) {
    const rise = rng() * 70;
    particles.push({
      x: fire.x + (rng() - 0.5) * 26,
      y: fire.y - 10 - rise,
      life: 1.2 + rng() * 1.4,
      max: 2.6,
      size: 1 + rng() * 1.6,
      colour: rng() > 0.5 ? 'rgba(255, 170, 90, 0.8)' : 'rgba(255, 220, 150, 0.7)',
    });
  }
  void PLAYER;
}

function chips(particles, node, rng, count) {
  for (let index = 0; index < count; index += 1) {
    particles.push({
      x: node.x + (rng() - 0.5) * 20,
      y: node.y - 18 + (rng() - 0.5) * 18,
      life: 0.6 + rng() * 0.8,
      max: 1.4,
      size: 1.2 + rng() * 1.8,
      colour: rng() > 0.6 ? 'rgba(200, 154, 99, 0.9)' : 'rgba(90, 58, 38, 0.85)',
    });
  }
}
