// The survivor: where they stand, what they carry, how hungry and how hurt they are, and the one verb
// they use on the world — swing at what is in front of them, or eat what is in the pack.

import { ITEMS, NODES, PLAYER } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    radius: PLAYER.radius,
    facing: 0,
    health: PLAYER.max_health,
    hunger: PLAYER.max_hunger,
    stamina: 100,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cooked: 0 },
    /** Tools are kept apart from the pack: they are not spent, they are carried. */
    tools: { spear: false, torch: false },
    hotbar: ['wood', 'stone', 'berry', 'fiber', 'meat', 'cooked'],
    hurtFlash: 0,
    swing: 0,
    invulnerable: 0,
    gathering: null,
    gathered: [], // floating "+2 wood" labels for the renderer
    walking: 0,
    alive: true,
  };
}

/** Add `amount` of an item; the pack holds 99 of each. Returns what actually went in. */
export function give(player, item, amount) {
  const held = player.inventory[item] ?? 0;
  const room = Math.max(0, 99 - held);
  const taken = Math.min(room, amount);
  player.inventory[item] = held + taken;
  return taken;
}

/** Whether the pack covers a recipe's cost. */
export function canAfford(player, cost) {
  return Object.entries(cost).every(([item, amount]) => (player.inventory[item] ?? 0) >= amount);
}

/** Spend a recipe's cost, or nothing if it cannot be paid. */
export function spend(player, cost) {
  if (!canAfford(player, cost)) return false;
  for (const [item, amount] of Object.entries(cost)) player.inventory[item] -= amount;
  return true;
}

/** Hunger and stamina: moving fast costs food, food heals, an empty stomach eats health. */
export function tickPlayer(player, dt, sprinting) {
  const drain = (sprinting ? PLAYER.hunger_sprint : PLAYER.hunger_per_second) * dt;
  player.hunger = Math.max(0, player.hunger - drain);
  if (sprinting && player.stamina > 0) player.stamina = Math.max(0, player.stamina - PLAYER.stamina_drain * dt);
  else player.stamina = Math.min(100, player.stamina + PLAYER.stamina_regen * dt);

  if (player.hunger <= 0) player.health -= PLAYER.starve_damage * dt;
  else if (player.hunger > 55) player.health = Math.min(PLAYER.max_health, player.health + PLAYER.regen_when_fed * dt);

  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 1.6);
  player.swing = Math.max(0, player.swing - dt * 4);
  if (player.health <= 0) {
    player.health = 0;
    player.alive = false;
  }
}

/** A hit lands on the survivor: armour is the campfire's job, not theirs. */
export function hurt(player, amount) {
  if (player.invulnerable > 0) return 0;
  player.health = Math.max(0, player.health - amount);
  player.invulnerable = PLAYER.invulnerable;
  player.hurtFlash = 1;
  return amount;
}

/** Eat the best thing in the pack: cooked meat first, then berries. Returns what was eaten. */
export function eat(player) {
  if (player.inventory.cooked > 0) {
    player.inventory.cooked -= 1;
    player.hunger = Math.min(PLAYER.max_hunger, player.hunger + 38);
    return 'cooked';
  }
  if (player.inventory.berry > 0) {
    player.inventory.berry -= 1;
    player.hunger = Math.min(PLAYER.max_hunger, player.hunger + 16);
    return 'berry';
  }
  if (player.inventory.meat > 0) {
    player.inventory.meat -= 1;
    player.hunger = Math.min(PLAYER.max_hunger, player.hunger + 14);
    return 'meat';
  }
  return null;
}

/** The floating label the renderer lifts above the survivor when something is picked up. */
export function note(player, text) {
  player.gathered.push({ text, x: player.x, y: player.y - 26, life: 1.6 });
}

export function tickNotes(player, dt) {
  for (const entry of player.gathered) {
    entry.life -= dt;
    entry.y -= dt * 26;
  }
  player.gathered = player.gathered.filter((entry) => entry.life > 0);
}

/** How much a swing at a node takes off it: the spear chops wood faster, hands are slow. */
export function swingPower(player, node) {
  if (node.kind === 'bush') return 2;
  return player.tools.spear ? 2 : 1;
}

/** What the survivor is aiming at, from the facing angle and the reach of their arms. */
export function targetPoint(player) {
  return {
    x: player.x + Math.cos(player.facing) * PLAYER.reach * 0.8,
    y: player.y + Math.sin(player.facing) * PLAYER.reach * 0.8,
  };
}

/** The item names the pack can hold, in hotbar order. */
export const PACK_ITEMS = Object.keys(ITEMS);

/** Human-readable amount for a node's yield, used by the pickup label. */
export function yieldLabel(item, amount) {
  return `+${amount} ${ITEMS[item]?.name ?? item}`;
}

/** Whether a node can be harvested at all. */
export function harvestable(node) {
  return node.alive && NODES[node.kind] !== undefined;
}
