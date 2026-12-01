// Boot, the loop, and the rules of a run: gather by hand, craft by the fire, keep the night out. The world
// advances in fixed sixtieths, the player acts once per frame, and every screen — title, play, pause,
// death — is painted by the same renderer and HUD.

import { BOAR, DAY_SECONDS, PLAYER, RECIPES, WOLF } from './config.js';
import { createStructures, litFires, place, canPlaceAt, tickStructures, wallBlockers } from './building.js';
import { createCreatures, loot, spawnBoars, spawnWolves, swingAtAnimals, tickCreatures, wolvesForNight } from './creatures.js';
import { daylight, isNight, tickWeather } from './daynight.js';
import { createHud } from './hud.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, ACTION_TOGGLE_PANEL, createInput, mouseToWorld } from './input.js';
import { canAfford, createPlayer, eat, give, note, spend, swingPower, tickNotes, tickPlayer, hurt, yieldLabel } from './player.js';
import { createRandom } from './random.js';
import { createRenderer, VIEW_HEIGHT, VIEW_WIDTH } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const STEP = 1 / 60;
const BEST_KEY = 'emberwatch.best';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const hudLayer = document.createElement('canvas');
hudLayer.width = VIEW_WIDTH;
hudLayer.height = VIEW_HEIGHT;
const hud = createHud(hudLayer);
const overlay = createHud(canvas);

const state = {
  mode: 'title',
  scene: null,
  panel: false,
  nightActive: false,
  pausedFrom: 'playing',
  days: 0,
};

function freshRun() {
  const world = createWorld(seed);
  const spawn = world.findSpawn();
  const player = createPlayer(spawn.x, spawn.y);
  const structures = createStructures();
  const creatures = createCreatures();
  spawnBoars(creatures, world, player, 7);
  return { world, player, structures, creatures, particles: [], time: 0 };
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // storage can be off; the best then lasts one visit
  }
}

/** The frame the screenshots use: a built scene, painted twice, then marked ready. */
function runShot(name) {
  const scene = stageShot(name, seed);
  state.scene = scene;
  state.mode = 'shot';
  state.panel = scene.panel;
  let painted = 0;
  function paint() {
    paintFrame(scene, 1);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Draw one frame: the world through the renderer, the HUD on top. */
function paintFrame(scene, dt) {
  const phase = renderer.draw(scene, dt);
  const light = daylight(phase);
  if (state.mode !== 'title') {
    const context = hudLayer.getContext('2d');
    context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    hud.drawVitals(scene.player, scene.world, phase, light);
    hud.drawClock(phase, scene.world, light);
    hud.drawPack(scene.player);
    if (state.panel) hud.drawCrafting(scene.player, (cost) => canAfford(scene.player, cost));
    else hud.drawPrompt(promptFor(scene));
    canvas.getContext('2d').drawImage(hudLayer, 0, 0);
  } else {
    overlay.drawTitle(readBest());
  }
}

/** What the hand can do where the survivor stands. */
function promptFor(scene) {
  const node = scene.world.nodeNear(scene.player.x, scene.player.y, PLAYER.reach);
  if (node) return `CLICK  gather ${node.kind}`;
  if (scene.player.inventory.cooked + scene.player.inventory.berry + scene.player.inventory.meat > 0) return 'E  eat     TAB  craft';
  return 'TAB  craft';
}

/** A run in progress. */
function play() {
  const scene = state.scene;
  const { world, player } = scene;
  const input = state.input;
  const actions = input.drain();
  for (const action of actions) {
    if (action === ACTION_TOGGLE_PANEL) state.panel = !state.panel;
    else if (action === ACTION_EAT && !state.panel) {
      const ate = eat(player);
      if (ate) note(player, `ate ${ate}`);
    } else if (action === ACTION_PAUSE) state.mode = 'paused';
    else if (action === ACTION_CONFIRM && state.mode === 'dead') restart();
    else if (action.startsWith('craft:')) craft(Number(action.split(':')[1]));
  }

  if (state.panel) {
    player.walking = 0;
    return;
  }

  const axis = input.axis();
  const sprint = input.sprinting() && player.stamina > 2 && (axis.x !== 0 || axis.y !== 0);
  const speed = sprint ? PLAYER.sprint : PLAYER.speed;
  world.blockers = wallBlockers(scene.structures);
  world.moveCircle(player, axis.x * speed * STEP, axis.y * speed * STEP);
  player.walking = axis.x || axis.y ? 1 : 0;

  const aim = mouseToWorld(input.mouse, renderer.camera);
  player.facing = Math.atan2(aim.y - player.y, aim.x - player.x);

  if (input.takeClick()) strike(scene, aim);

  tickPlayer(player, STEP, sprint);
  tickNotes(player, STEP);
  tickStructures(scene.structures, STEP);
  tickWeather(world, STEP, Math.random);
  world.time += STEP;

  const phase = (world.time % DAY_SECONDS) / DAY_SECONDS;
  if (phase < 0.02 && !state.woke) {
    state.woke = true;
    scene.world.day += 1;
    state.days = scene.world.day;
    clearWolves(scene);
  } else if (phase > 0.05) {
    state.woke = false;
  }

  const nightNow = isNight(phase);
  if (nightNow && !state.nightActive) {
    state.nightActive = true;
    spawnWolves(scene.creatures, world, player, wolvesForNight(world.day));
    note(player, 'wolves in the trees');
  } else if (!nightNow && state.nightActive) {
    state.nightActive = false;
    clearWolves(scene);
  }

  tickCreatures(scene.creatures, STEP, player, world, litFires(scene.structures), nightNow, {
    hurtPlayer(amount) {
      hurt(player, amount);
      blood(scene, player.x, player.y, 6);
    },
  });

  if (Math.random() < 0.12) embersAt(scene, scene.structures.list.filter((item) => item.kind === 'campfire' && item.lit));
  tickParticles(scene, STEP);

  if (!player.alive) {
    state.mode = 'dead';
    state.days = world.day;
    saveBest(Math.max(readBest(), world.day));
    status.textContent = `You survived ${world.day} day${world.day === 1 ? '' : 's'}. Press Enter to play again.`;
  }
}

/** A swing: at a node in reach first, else at whatever animal is in front. */
function strike(scene, aim) {
  const { world, player, creatures } = scene;
  const node = world.nodeNear(player.x, player.y, PLAYER.reach);
  player.swing = 1;
  if (node) {
    const gain = world.hitNode(node, swingPower(player, node));
    chips(scene, node.x, node.y - 14, node.kind === 'rock' ? 'stone' : 'wood', 5);
    if (gain) {
      const taken = give(player, gain.item, gain.amount);
      note(player, yieldLabel(gain.item, taken));
    }
    return;
  }
  const swing = swingAtAnimals(creatures, player, player.tools.spear ? 14 : 7);
  for (const animal of swing.killed) {
    const drop = loot(animal);
    give(player, drop.item, drop.amount);
    note(player, yieldLabel(drop.item, drop.amount));
    blood(scene, animal.x, animal.y, 8);
  }
  void aim;
}

/** Craft one recipe by index: spend, then apply what it makes. */
function craft(index) {
  const recipe = RECIPES[index];
  const scene = state.scene;
  if (!recipe || !scene) return;
  const { player, structures, world } = scene;
  if (!spend(player, recipe.cost)) {
    note(player, 'not enough');
    return;
  }
  if (recipe.id === 'campfire' || recipe.id === 'wall') {
    const x = player.x + Math.cos(player.facing) * 58;
    const y = player.y + Math.sin(player.facing) * 58;
    if (!canPlaceAt(structures, world, x, y)) {
      give(player, 'wood', recipe.cost.wood ?? 0);
      if (recipe.cost.stone) give(player, 'stone', recipe.cost.stone);
      note(player, 'no room here');
      return;
    }
    place(structures, recipe.id, x, y, world.time);
    note(player, recipe.id === 'campfire' ? 'fire lit' : 'wall raised');
  } else if (recipe.id === 'spear') {
    player.tools.spear = true;
    note(player, 'spear in hand');
  } else if (recipe.id === 'torch') {
    player.tools.torch = true;
    note(player, 'torch lit');
  } else if (recipe.id === 'cook') {
    player.inventory.cooked += 1;
    note(player, 'meat cooked');
  }
  state.panel = false;
}

function clearWolves(scene) {
  scene.creatures.list = scene.creatures.list.filter((animal) => animal.kind !== 'wolf');
}

function restart() {
  state.scene = freshRun();
  state.mode = 'playing';
  state.panel = false;
  state.nightActive = false;
  state.days = 1;
  state.scene.world.day = 1;
  status.textContent = 'You land on the island. Gather wood and stone before dark.';
}

// ---- particles ----
function chips(scene, x, y, kind, count) {
  for (let index = 0; index < count; index += 1) {
    scene.particles.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 16,
      life: 0.5 + Math.random() * 0.5,
      max: 1,
      size: 1.4 + Math.random() * 1.6,
      colour: kind === 'stone' ? 'rgba(154, 163, 173, 0.9)' : 'rgba(169, 113, 63, 0.9)',
    });
  }
}

function blood(scene, x, y, count) {
  for (let index = 0; index < count; index += 1) {
    scene.particles.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      life: 0.4 + Math.random() * 0.4,
      max: 0.8,
      size: 1.6 + Math.random() * 1.6,
      colour: 'rgba(190, 50, 50, 0.9)',
    });
  }
}

function embersAt(scene, fires) {
  for (const fire of fires) {
    scene.particles.push({
      x: fire.x + (Math.random() - 0.5) * 22,
      y: fire.y - 8,
      life: 1 + Math.random() * 1.2,
      max: 2.2,
      size: 1 + Math.random() * 1.4,
      colour: 'rgba(255, 175, 95, 0.85)',
    });
  }
}

function tickParticles(scene, dt) {
  for (const particle of scene.particles) {
    particle.life -= dt;
    particle.y -= dt * 12;
  }
  scene.particles = scene.particles.filter((particle) => particle.life > 0);
}

// ---- the loop ----
let accumulator = 0;
let last = performance.now();

function frame(now) {
  const delta = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (state.mode === 'shot') {
    requestAnimationFrame(frame);
    return;
  }
  if (state.mode === 'playing') {
    accumulator += delta;
    let steps = 0;
    while (accumulator >= STEP && steps < 6) {
      play();
      accumulator -= STEP;
      steps += 1;
    }
    paintFrame(state.scene, delta);
  } else if (state.mode === 'paused') {
    paintFrame(state.scene, 0);
    pauseCard();
  } else if (state.mode === 'dead') {
    paintFrame(state.scene, 0);
    overlay.drawDeath(state.days);
  } else {
    paintFrame(state.scene, delta);
  }
  requestAnimationFrame(frame);
}

function pauseCard() {
  const context = canvas.getContext('2d');
  context.save();
  context.fillStyle = 'rgba(8, 12, 18, 0.7)';
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.fillStyle = '#f1e7d2';
  context.font = '700 34px ui-monospace, monospace';
  context.textAlign = 'center';
  context.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 6);
  context.font = '500 13px ui-monospace, monospace';
  context.fillStyle = 'rgba(241, 231, 210, 0.6)';
  context.fillText('ESC to keep going', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 30);
  context.textAlign = 'left';
  context.restore();
}

function start() {
  state.input = createInput(canvas);
  if (shotName) {
    runShot(shotName);
  } else {
    state.scene = freshRun();
    state.mode = 'title';
    paintFrame(state.scene, 0);
    status.textContent = 'Emberwatch. Press Enter to land on the island.';
  }
  requestAnimationFrame(frame);
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    if (state.mode === 'title' || state.mode === 'dead') restart();
    else if (state.mode === 'paused') state.mode = 'playing';
  });
}

start();
