// What shares the island: boars that root in the grass by day, and wolves that come out of the trees
// at dusk. One decision each — graze, charge, stalk, bite, flee the fire — and the night is a threat.

import { BOAR, WOLF } from './config.js';

const STATE_GRAZE = 'graze';
const STATE_STALK = 'stalk';
const STATE_CHARGE = 'charge';
const STATE_BITE = 'bite';
const STATE_FLEE = 'flee';
const STATE_DEAD = 'dead';

/** The pack of creatures, filled by spawnDaylight and spawnNight. */
export function createCreatures() {
  return { list: [], nextId: 1, nightWolves: 0 };
}

function makeAnimal(kind, x, y) {
  const spec = kind === 'wolf' ? WOLF : BOAR;
  return {
    id: 0,
    kind,
    x,
    y,
    radius: spec.radius,
    health: spec.health,
    facing: 0,
    state: STATE_GRAZE,
    timer: 0,
    cooldown: 0,
    wanderAngle: Math.random() * Math.PI * 2,
    hurtFlash: 0,
    alpha: 1,
  };
}

/** Boars live on the grass in daylight: a walking larder that fights back when it is poked. */
export function spawnBoars(creatures, world, player, count = 6) {
  for (let index = 0; index < count; index += 1) {
    for (let tries = 0; tries < 60; tries += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 220 + Math.random() * 520;
      const x = player.x + Math.cos(angle) * distance;
      const y = player.y + Math.sin(angle) * distance;
      if (!world.walkable(x, y)) continue;
      const boar = makeAnimal('boar', x, y);
      boar.id = creatures.nextId;
      creatures.list.push(boar);
      creatures.nextId += 1;
      break;
    }
  }
}

/** Wolves arrive with the dark, from the tree line, a little way off. */
export function spawnWolves(creatures, world, player, count) {
  for (let index = 0; index < count; index += 1) {
    for (let tries = 0; tries < 80; tries += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 420 + Math.random() * 480;
      const x = player.x + Math.cos(angle) * distance;
      const y = player.y + Math.sin(angle) * distance;
      if (!world.walkable(x, y)) continue;
      const wolf = makeAnimal('wolf', x, y);
      wolf.id = creatures.nextId;
      wolf.state = STATE_STALK;
      creatures.list.push(wolf);
      creatures.nextId += 1;
      creatures.nightWolves += 1;
      break;
    }
  }
}

/** Distance squared between an animal and a point. */
function distanceTo(animal, x, y) {
  const dx = animal.x - x;
  const dy = animal.y - y;
  return Math.hypot(dx, dy);
}

/** The nearest burning campfire within reach of a point, or null: the one thing wolves will not cross. */
function nearestFire(fires, x, y, reach) {
  let best = null;
  let bestDistance = reach;
  for (const fire of fires) {
    if (!fire.lit) continue;
    const distance = Math.hypot(fire.x - x, fire.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = fire;
    }
  }
  return best;
}

/**
 * Advance every animal one step. `hooks` carries what the creatures act on: hurtPlayer(amount),
 * hitAnimal(animal, amount) for the survivor's swing, and the fire list that keeps wolves back.
 */
export function tickCreatures(creatures, dt, player, world, fires, night, hooks) {
  for (const animal of creatures.list) {
    if (animal.state === STATE_DEAD) continue;
    animal.cooldown = Math.max(0, animal.cooldown - dt);
    animal.hurtFlash = Math.max(0, animal.hurtFlash - dt * 3);
    const spec = animal.kind === 'wolf' ? WOLF : BOAR;
    const toPlayer = distanceTo(animal, player.x, player.y);
    const fire = nearestFire(fires, animal.x, animal.y, animal.kind === 'wolf' ? WOLF.flee_fire : 60);

    if (animal.kind === 'wolf') {
      if (fire && toPlayer < 200) {
        animal.state = STATE_FLEE;
      } else if (toPlayer < spec.sense) {
        animal.state = toPlayer < animal.radius + player.radius + 26 ? STATE_BITE : STATE_STALK;
      } else if (animal.state !== STATE_GRAZE) {
        animal.state = STATE_STALK;
      }
    } else if (toPlayer < 60 && animal.state === STATE_GRAZE && Math.random() < 0.002) {
      animal.state = STATE_CHARGE;
      animal.timer = 0.9;
    }

    let stepX = 0;
    let stepY = 0;
    switch (animal.state) {
      case STATE_FLEE: {
        const angle = Math.atan2(animal.y - (fire ? fire.y : player.y), animal.x - (fire ? fire.x : player.x));
        stepX = Math.cos(angle);
        stepY = Math.sin(angle);
        animal.facing = angle;
        break;
      }
      case STATE_STALK: {
        const angle = Math.atan2(player.y - animal.y, player.x - animal.x);
        stepX = Math.cos(angle);
        stepY = Math.sin(angle);
        animal.facing = angle;
        break;
      }
      case STATE_BITE: {
        const angle = Math.atan2(player.y - animal.y, player.x - animal.x);
        animal.facing = angle;
        if (animal.cooldown === 0) {
          animal.cooldown = WOLF.bite_cooldown;
          hooks.hurtPlayer(WOLF.damage);
        }
        break;
      }
      case STATE_CHARGE: {
        animal.timer -= dt;
        if (animal.timer <= 0) animal.state = STATE_GRAZE;
        const angle = Math.atan2(player.y - animal.y, player.x - animal.x);
        animal.facing = angle;
        stepX = Math.cos(angle);
        stepY = Math.sin(angle);
        if (toPlayer < animal.radius + player.radius + 8 && animal.cooldown === 0) {
          animal.cooldown = 1.4;
          hooks.hurtPlayer(BOAR.damage);
        }
        break;
      }
      default: {
        animal.timer -= dt;
        if (animal.timer <= 0) {
          animal.timer = 1.4 + Math.random() * 3;
          animal.wanderAngle += (Math.random() - 0.5) * 1.8;
        }
        stepX = Math.cos(animal.wanderAngle) * 0.35;
        stepY = Math.sin(animal.wanderAngle) * 0.35;
        animal.facing = animal.wanderAngle;
      }
    }

    const speed = animal.state === STATE_CHARGE ? BOAR.charge : animal.state === STATE_STALK ? WOLF.chase : animal.state === STATE_FLEE ? WOLF.speed * 1.15 : spec.speed * 0.55;
    if (stepX !== 0 || stepY !== 0) {
      const length = Math.hypot(stepX, stepY) || 1;
      world.moveCircle(animal, (stepX / length) * speed * dt, (stepY / length) * speed * dt);
    }

    // A wolf that reaches the fire's ring will not step into it.
    if (animal.kind === 'wolf' && fire && Math.hypot(animal.x - fire.x, animal.y - fire.y) < fire.radius * 0.8) {
      const angle = Math.atan2(animal.y - fire.y, animal.x - fire.x);
      world.moveCircle(animal, Math.cos(angle) * speed * dt * 2, Math.sin(angle) * speed * dt * 2);
    }
  }
  creatures.list = creatures.list.filter((animal) => animal.state !== STATE_DEAD);
}

/** The survivor's swing lands on the nearest animal inside its arc. Returns true when it connected. */
export function swingAtAnimals(creatures, player, damage) {
  let hit = false;
  const killed = [];
  for (const animal of creatures.list) {
    if (animal.state === STATE_DEAD) continue;
    const distance = distanceTo(animal, player.x, player.y);
    if (distance > 62 + animal.radius) continue;
    const angle = Math.atan2(animal.y - player.y, animal.x - player.x);
    let delta = Math.abs(angle - player.facing);
    if (delta > Math.PI) delta = Math.PI * 2 - delta;
    if (delta > 0.9) continue;
    animal.health -= damage;
    animal.hurtFlash = 1;
    hit = true;
    if (animal.health <= 0) {
      animal.state = STATE_DEAD;
      killed.push(animal);
    } else if (animal.kind === 'wolf') animal.state = STATE_STALK;
    else {
      animal.state = STATE_CHARGE;
      animal.timer = 1.2;
    }
  }
  return { hit, killed };
}

/** How many wolves the night sends: more each day, capped so a long game stays playable. */
export function wolvesForNight(day) {
  return Math.min(7, 1 + Math.floor(day * 0.9));
}

/** What an animal leaves behind when it falls. */
export function loot(animal) {
  return animal.kind === 'boar' ? { item: 'meat', amount: 2 } : { item: 'fiber', amount: 1 };
}
