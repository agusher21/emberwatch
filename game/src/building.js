// What the survivor builds and what those things do: a campfire whose light wolves will not cross, a
// palisade that stops a charge, and a torch that carries the fire's safety in a hand.

import { TILE } from './config.js';

export function createStructures() {
  return { list: [], nextId: 1 };
}

/** A fire burns for this long on one load of wood, and its light reaches this far. */
export const FIRE_SECONDS = 150;
export const FIRE_RADIUS = 176;

/** One structure, placed in front of the survivor. */
export function place(structures, kind, x, y, tiles) {
  const structure = {
    id: structures.nextId,
    kind,
    x,
    y,
    lit: kind === 'campfire',
    fuel: kind === 'campfire' ? FIRE_SECONDS : 0,
    health: kind === 'wall' ? 70 : 0,
    radius: FIRE_RADIUS,
    flicker: Math.random() * Math.PI * 2,
    placed: tiles,
  };
  structures.nextId += 1;
  structures.list.push(structure);
  return structure;
}

/** Burn down, fade out, and clear the palisades that the dead have broken. */
export function tickStructures(structures, dt) {
  for (const structure of structures.list) {
    if (structure.kind !== 'campfire') continue;
    if (structure.lit) {
      structure.fuel -= dt;
      if (structure.fuel <= 0) {
        structure.fuel = 0;
        structure.lit = false;
      }
    }
  }
  structures.list = structures.list.filter((structure) => structure.kind !== 'wall' || structure.health > 0);
}

/** Feed a fire the wood in hand; returns true when it took. */
export function refuel(structure, wood) {
  if (structure.kind !== 'campfire') return false;
  const room = FIRE_SECONDS * 2 - structure.fuel;
  if (room <= 0) return false;
  structure.fuel = Math.min(FIRE_SECONDS * 2, structure.fuel + wood * 20);
  structure.lit = true;
  return true;
}

/** The lit fires: the creatures read these, and the renderer paints their light. */
export function litFires(structures) {
  return structures.list.filter((structure) => structure.kind === 'campfire' && structure.lit);
}

/** Where the survivor may put a structure: on open ground, in front of them, not on top of another. */
export function canPlaceAt(structures, world, x, y) {
  if (!world.walkable(x, y)) return false;
  for (const structure of structures.list) {
    if (Math.hypot(structure.x - x, structure.y - y) < TILE * 0.9) return false;
  }
  return true;
}

/** Walls are solid: this is the list world.moveCircle slides a body around. */
export function wallBlockers(structures) {
  return structures.list
    .filter((structure) => structure.kind === 'wall')
    .map((structure) => ({ x: structure.x, y: structure.y, radius: 14 }));
}
