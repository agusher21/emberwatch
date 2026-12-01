// The painter: island, props, animals, the survivor, the light that falls and the dark that closes in.
// It draws in a fixed 1280x720 space and scales that to whatever window the game is served in, so a
// screenshot and a player's screen show the same frame.

import { MAP_PIXELS, NODES, PALETTE, PLAYER, TILE } from './config.js';
import { dayPhase, daylight, skyTint, weatherVeil } from './daynight.js';
import { KIND_FOREST, KIND_GRASS, KIND_ROCK, KIND_SAND, KIND_WATER } from './world.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };
  let scale = 1;

  /** Fit the fixed view into the window without distorting it. */
  function resize() {
    const ratio = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
    const pixelRatio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.floor(VIEW_WIDTH * pixelRatio);
    canvas.height = Math.floor(VIEW_HEIGHT * pixelRatio);
    canvas.style.width = `${Math.floor(VIEW_WIDTH * ratio)}px`;
    canvas.style.height = `${Math.floor(VIEW_HEIGHT * ratio)}px`;
    scale = pixelRatio;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.imageSmoothingEnabled = false;
  }
  resize();
  window.addEventListener('resize', resize);

  /** Centre on the survivor, and never show the sea beyond the island's edge. */
  function follow(player, dt) {
    const targetX = Math.min(Math.max(player.x - VIEW_WIDTH / 2, 0), MAP_PIXELS - VIEW_WIDTH);
    const targetY = Math.min(Math.max(player.y - VIEW_HEIGHT / 2, 0), MAP_PIXELS - VIEW_HEIGHT);
    const ease = Math.min(1, dt * 7);
    camera.x += (targetX - camera.x) * ease;
    camera.y += (targetY - camera.y) * ease;
  }

  /** One frame of the whole scene. */
  function draw(scene, dt) {
    const { world, player, creatures, structures, time } = scene;
    follow(player, dt);
    const phase = dayPhase(time);
    const light = daylight(phase);

    context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    drawTerrain(world, camera, time);
    drawShoreFoam(world, camera, time);
    drawNodes(world, camera, time);
    drawStructures(structures, camera, time);
    drawAnimals(creatures, camera, time);
    drawPlayer(player, camera, time, light);
    drawPickupLabels(player, camera);
    drawParticles(scene, camera, time);
    drawNight(scene, camera, phase, light);
    drawWeather(scene, camera, time);
    drawVignette(player);
    return phase;
  }

  // ---- terrain ----
  function drawTerrain(world, camera, time) {
    const startX = Math.max(0, Math.floor(camera.x / TILE));
    const startY = Math.max(0, Math.floor(camera.y / TILE));
    const endX = Math.min(128, Math.ceil((camera.x + VIEW_WIDTH) / TILE));
    const endY = Math.min(128, Math.ceil((camera.y + VIEW_HEIGHT) / TILE));
    for (let ty = startY; ty < endY; ty += 1) {
      for (let tx = startX; tx < endX; tx += 1) {
        const sx = tx * TILE - camera.x;
        const sy = ty * TILE - camera.y;
        const kind = world.tiles[ty * 128 + tx];
        const v = world.variation[ty * 128 + tx];
        let colour;
        if (kind === KIND_WATER) {
          const wave = Math.sin(time * 0.9 + tx * 0.6 + ty * 0.4) * 0.5 + 0.5;
          colour = v < 0.5 ? PALETTE.water[0] : wave > 0.5 ? PALETTE.water[1] : PALETTE.water[2];
        } else if (kind === KIND_SAND) colour = PALETTE.sand[v < 0.33 ? 0 : v < 0.66 ? 1 : 2];
        else if (kind === KIND_GRASS) colour = PALETTE.grass[v < 0.25 ? 0 : v < 0.5 ? 1 : v < 0.75 ? 2 : 3];
        else if (kind === KIND_FOREST) colour = PALETTE.forest[v < 0.5 ? 0 : v < 0.8 ? 1 : 2];
        else if (kind === KIND_ROCK) colour = PALETTE.rock[v < 0.4 ? 0 : v < 0.75 ? 1 : 2];
        else colour = PALETTE.grass[0];
        context.fillStyle = colour;
        context.fillRect(sx, sy, TILE + 1, TILE + 1);
        // Grass and sand get a few strokes so the ground is not a flat sheet.
        if (kind === KIND_GRASS || kind === KIND_FOREST) {
          if (v > 0.62) {
            context.fillStyle = 'rgba(20, 40, 26, 0.35)';
            context.fillRect(sx + 6 + v * 12, sy + 12 + v * 8, 2, 6);
            context.fillRect(sx + 18 + v * 4, sy + 6 + v * 14, 2, 5);
          }
        } else if (kind === KIND_SAND && v > 0.7) {
          context.fillStyle = 'rgba(255, 255, 255, 0.12)';
          context.fillRect(sx + 9, sy + 20, 3, 2);
        }
      }
    }
  }

  function drawShoreFoam(world, camera, time) {
    const startX = Math.max(0, Math.floor(camera.x / TILE) - 1);
    const endX = Math.min(128, Math.ceil((camera.x + VIEW_WIDTH) / TILE) + 1);
    for (let tx = startX; tx < endX; tx += 1) {
      for (let ty = Math.max(0, Math.floor(camera.y / TILE) - 1); ty < Math.min(128, Math.ceil((camera.y + VIEW_HEIGHT) / TILE) + 1); ty += 1) {
        if (world.tiles[ty * 128 + tx] !== KIND_WATER) continue;
        const nearLand =
          (tx > 0 && world.tiles[ty * 128 + tx - 1] !== KIND_WATER) ||
          (tx < 127 && world.tiles[ty * 128 + tx + 1] !== KIND_WATER) ||
          (ty > 0 && world.tiles[(ty - 1) * 128 + tx] !== KIND_WATER) ||
          (ty < 127 && world.tiles[(ty + 1) * 128 + tx] !== KIND_WATER);
        if (!nearLand) continue;
        const alpha = 0.16 + Math.sin(time * 1.6 + tx * 0.5 + ty * 0.3) * 0.1;
        context.fillStyle = `rgba(220, 240, 240, ${alpha.toFixed(3)})`;
        context.fillRect(tx * TILE - camera.x, ty * TILE - camera.y + TILE - 6, TILE, 6);
      }
    }
  }

  // ---- nodes ----
  function drawNodes(world, camera, time) {
    for (const node of world.nodes) {
      if (!node.alive) continue;
      const sx = node.x - camera.x;
      const sy = node.y - camera.y;
      if (sx < -60 || sy < -90 || sx > VIEW_WIDTH + 60 || sy > VIEW_HEIGHT + 60) continue;
      if (node.kind === 'tree') drawTree(sx, sy, node, time);
      else if (node.kind === 'rock') drawRock(sx, sy, node);
      else if (node.kind === 'bush') drawBush(sx, sy, node, time);
      else drawReed(sx, sy, node, time);
    }
  }

  function drawTree(sx, sy, node, time) {
    const sway = Math.sin(time * 1.1 + node.sway) * 2.2;
    shadowEllipse(sx, sy + 10, 22, 8);
    context.fillStyle = '#5a3a26';
    context.fillRect(sx - 4, sy - 22, 8, 26);
    context.fillStyle = '#6b462e';
    context.fillRect(sx - 4, sy - 22, 3, 26);
    const canopy = [
      [0, -44, 26],
      [-16, -34, 19],
      [16, -34, 19],
      [0, -58, 18],
    ];
    for (const [ox, oy, radius] of canopy) {
      context.fillStyle = '#274a34';
      circle(sx + ox + sway, sy + oy, radius);
    }
    for (const [ox, oy, radius] of canopy) {
      context.fillStyle = '#336044';
      circle(sx + ox + sway - 2, sy + oy - 3, radius - 4);
    }
    context.fillStyle = 'rgba(150, 200, 130, 0.35)';
    circle(sx + sway + 6, sy - 50, 6);
  }

  function drawRock(sx, sy, node) {
    shadowEllipse(sx, sy + 8, 20, 7);
    context.fillStyle = '#565b64';
    polygon([[sx - 18, sy + 8], [sx - 12, sy - 12], [sx + 2, sy - 18], [sx + 16, sy - 8], [sx + 18, sy + 8]]);
    context.fillStyle = '#6c727c';
    polygon([[sx - 12, sy + 6], [sx - 8, sy - 10], [sx + 4, sy - 14], [sx + 12, sy - 6], [sx + 12, sy + 6]]);
    context.fillStyle = 'rgba(255, 255, 255, 0.16)';
    polygon([[sx - 4, sy - 12], [sx + 4, sy - 14], [sx + 6, sy - 8], [sx - 2, sy - 6]]);
    void node;
  }

  function drawBush(sx, sy, node, time) {
    shadowEllipse(sx, sy + 6, 15, 5);
    context.fillStyle = '#2f5236';
    circle(sx, sy - 4, 13);
    context.fillStyle = '#3b6642';
    circle(sx - 3, sy - 7, 10);
    for (let index = 0; index < 4; index += 1) {
      const angle = node.sway + index * 1.7 + time * 0.4;
      context.fillStyle = '#d9556b';
      circle(sx + Math.cos(angle) * 8, sy - 4 + Math.sin(angle) * 6, 2.4);
    }
  }

  function drawReed(sx, sy, node, time) {
    const bend = Math.sin(time * 1.3 + node.sway) * 3;
    context.strokeStyle = '#b9a463';
    context.lineWidth = 2;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.moveTo(sx + index * 4, sy + 8);
      context.quadraticCurveTo(sx + index * 6 + bend, sy - 8, sx + index * 5 + bend * 1.6, sy - 22);
      context.stroke();
    }
  }

  // ---- structures ----
  function drawStructures(structures, camera, time) {
    for (const structure of structures.list) {
      const sx = structure.x - camera.x;
      const sy = structure.y - camera.y;
      if (sx < -80 || sy < -80 || sx > VIEW_WIDTH + 80 || sy > VIEW_HEIGHT + 80) continue;
      if (structure.kind === 'wall') drawWall(sx, sy);
      else drawFire(sx, sy, structure, time);
    }
  }

  function drawWall(sx, sy) {
    shadowEllipse(sx, sy + 10, 24, 8);
    for (let index = -3; index <= 3; index += 1) {
      const h = 30 + ((index + 3) % 2) * 6;
      context.fillStyle = index % 2 === 0 ? '#7b5232' : '#6b4629';
      context.fillRect(sx + index * 6 - 3, sy - h + 8, 7, h);
      context.fillStyle = 'rgba(255, 230, 190, 0.18)';
      context.fillRect(sx + index * 6 - 3, sy - h + 8, 2, h);
      context.fillStyle = '#4b3a2a';
      polygon([[sx + index * 6 - 3, sy - h + 8], [sx + index * 6 + 4, sy - h + 8], [sx + index * 6 + 0.5, sy - h - 2]]);
    }
  }

  function drawFire(sx, sy, structure, time) {
    // A ring of stones, logs, and a flame that breathes.
    shadowEllipse(sx, sy + 8, 26, 9);
    context.fillStyle = '#4a4f57';
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 9) * Math.PI * 2;
      circle(sx + Math.cos(angle) * 24, sy + Math.sin(angle) * 10 + 4, 4);
    }
    context.fillStyle = '#5a3a26';
    context.fillRect(sx - 16, sy - 2, 32, 5);
    context.fillRect(sx - 14, sy + 3, 28, 4);
    if (!structure.lit) {
      context.fillStyle = '#2c2c30';
      circle(sx, sy - 2, 6);
      return;
    }
    const flicker = 1 + Math.sin(time * 8 + structure.flicker) * 0.12;
    const glow = context.createRadialGradient(sx, sy - 8, 4, sx, sy - 8, 58 * flicker);
    glow.addColorStop(0, 'rgba(255, 190, 110, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 130, 50, 0.22)');
    glow.addColorStop(1, 'rgba(255, 90, 30, 0)');
    context.fillStyle = glow;
    circle(sx, sy - 8, 58 * flicker);
    context.fillStyle = PALETTE.ember;
    polygon([[sx - 9, sy + 2], [sx - 3, sy - 26 * flicker], [sx + 1, sy - 10], [sx + 6, sy - 22 * flicker], [sx + 9, sy + 2]]);
    context.fillStyle = PALETTE.fire;
    polygon([[sx - 5, sy + 1], [sx, sy - 16 * flicker], [sx + 5, sy + 1]]);
    context.fillStyle = '#fff1c4';
    polygon([[sx - 2, sy + 1], [sx + 0.5, sy - 8 * flicker], [sx + 3, sy + 1]]);
    for (let index = 0; index < 3; index += 1) {
      const rise = ((time * 26 + index * 40) % 80) / 80;
      context.fillStyle = `rgba(255, 170, 90, ${(1 - rise) * 0.5})`;
      circle(sx + Math.sin(time * 3 + index) * 6, sy - 14 - rise * 44, 1.6);
    }
  }

  // ---- animals ----
  function drawAnimals(creatures, camera, time) {
    for (const animal of creatures.list) {
      const sx = animal.x - camera.x;
      const sy = animal.y - camera.y;
      if (sx < -60 || sy < -60 || sx > VIEW_WIDTH + 60 || sy > VIEW_HEIGHT + 60) continue;
      if (animal.kind === 'wolf') drawWolf(sx, sy, animal, time);
      else drawBoar(sx, sy, animal, time);
    }
  }

  function drawWolf(sx, sy, animal, time) {
    const pounce = animal.state === 'stalk' || animal.state === 'bite' ? Math.sin(time * 8) * 1.6 : 0;
    shadowEllipse(sx, sy + 7, 15, 5);
    context.fillStyle = animal.hurtFlash > 0.5 ? '#c98a8a' : PALETTE.wolf;
    ellipse(sx, sy - 2 + pounce, 14, 7);
    circle(sx + 11, sy - 7 + pounce, 6);
    polygon([[sx + 7, sy - 12 + pounce], [sx + 9, sy - 20 + pounce], [sx + 12, sy - 12 + pounce]]);
    polygon([[sx + 13, sy - 12 + pounce], [sx + 16, sy - 19 + pounce], [sx + 17, sy - 11 + pounce]]);
    context.strokeStyle = '#3a3944';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(sx - 12, sy - 2 + pounce);
    context.quadraticCurveTo(sx - 22, sy - 8, sx - 20, sy - 14);
    context.stroke();
    context.fillStyle = animal.state === 'flee' ? '#c9c2b0' : '#f2d05a';
    circle(sx + 13.5, sy - 8 + pounce, 1.6);
  }

  function drawBoar(sx, sy, animal, time) {
    const step = animal.state === 'graze' ? Math.sin(time * 3) * 0.8 : Math.sin(time * 12) * 2;
    shadowEllipse(sx, sy + 8, 17, 6);
    context.fillStyle = animal.hurtFlash > 0.5 ? '#d59a8a' : PALETTE.boar;
    ellipse(sx, sy - 1 + step, 17, 9);
    circle(sx + 14, sy - 3 + step, 7);
    context.fillStyle = '#8a6f56';
    circle(sx + 18, sy + 1 + step, 3.4);
    context.fillStyle = '#e8e2d3';
    polygon([[sx + 18, sy + 2], [sx + 22, sy - 3], [sx + 21, sy + 3]]);
    context.fillStyle = '#3d2f25';
    circle(sx + 16, sy - 6 + step, 1.5);
  }

  // ---- the survivor ----
  function drawPlayer(player, camera, time, light) {
    const sx = player.x - camera.x;
    const sy = player.y - camera.y;
    if (!player.alive) return;
    shadowEllipse(sx, sy + 9, 13, 5);
    const bob = Math.sin(player.walking * 8) * (player.walking > 0.1 ? 1.6 : 0);
    const swing = player.swing;
    // legs
    context.fillStyle = '#2b3f52';
    context.fillRect(sx - 6, sy + 1, 4, 9 + bob);
    context.fillRect(sx + 2, sy + 1, 4, 9 - bob);
    // body: a weathered coat
    context.fillStyle = PALETTE.cloth;
    ellipse(sx, sy - 4, 9, 11);
    context.fillStyle = '#3d7896';
    ellipse(sx - 2, sy - 6, 5, 7);
    // pack
    context.fillStyle = '#7a5a3a';
    circle(sx - 7, sy - 6, 5);
    // head
    context.fillStyle = PALETTE.skin;
    circle(sx + 1, sy - 17, 6.5);
    context.fillStyle = '#3a2c22';
    circle(sx + 1, sy - 19, 6.6);
    context.fillStyle = PALETTE.skin;
    circle(sx + 2.5, sy - 15.5, 5.2);
    // eyes toward the facing
    context.fillStyle = '#20242c';
    circle(sx + 2 + Math.cos(player.facing) * 2.2, sy - 16 + Math.sin(player.facing) * 1.6, 1.2);
    // the hand and what it holds
    const handX = sx + Math.cos(player.facing) * 9;
    const handY = sy - 6 + Math.sin(player.facing) * 6;
    if (player.tools.spear) {
      context.strokeStyle = '#8a6a4a';
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(handX - Math.cos(player.facing) * 6, handY - Math.sin(player.facing) * 6);
      context.lineTo(handX + Math.cos(player.facing) * 20, handY + Math.sin(player.facing) * 20);
      context.stroke();
      context.fillStyle = '#cfd6dd';
      polygon([
        [handX + Math.cos(player.facing) * 26, handY + Math.sin(player.facing) * 26],
        [handX + Math.cos(player.facing + 0.28) * 19, handY + Math.sin(player.facing + 0.28) * 19],
        [handX + Math.cos(player.facing - 0.28) * 19, handY + Math.sin(player.facing - 0.28) * 19],
      ]);
    } else if (player.tools.torch) {
      context.strokeStyle = '#6b4a2f';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(handX, handY);
      context.lineTo(handX + Math.cos(player.facing) * 10, handY + Math.sin(player.facing) * 10 - 6);
      context.stroke();
      context.fillStyle = '#ffb347';
      circle(handX + Math.cos(player.facing) * 10, handY + Math.sin(player.facing) * 10 - 8, 4 + Math.sin(time * 10) * 0.7);
    }
    // swing arc
    if (swing > 0) {
      context.strokeStyle = `rgba(255, 245, 220, ${swing * 0.7})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(sx, sy - 6, 34, player.facing - 0.9 + (1 - swing) * 1.2, player.facing + 0.2 + (1 - swing) * 1.2);
      context.stroke();
    }
    void PLAYER;
    void light;
  }

  function drawPickupLabels(player, camera) {
    context.font = '600 13px ui-monospace, monospace';
    context.textAlign = 'center';
    for (const entry of player.gathered) {
      context.fillStyle = `rgba(255, 240, 205, ${Math.min(1, entry.life)})`;
      context.fillText(entry.text, entry.x - camera.x, entry.y - camera.y);
    }
    context.textAlign = 'left';
  }

  // ---- particles ----
  function drawParticles(scene, camera, time) {
    const { particles } = scene;
    for (const particle of particles) {
      const sx = particle.x - camera.x;
      const sy = particle.y - camera.y;
      context.fillStyle = particle.colour;
      context.globalAlpha = Math.max(0, particle.life / particle.max);
      circle(sx, sy, particle.size);
      context.globalAlpha = 1;
    }
    void time;
  }

  // ---- light and weather ----
  function drawNight(scene, camera, phase, light) {
    const { player, structures } = scene;
    const veil = weatherVeil(scene.world);
    const darkness = Math.min(0.86, (1 - light) * 0.88 + veil * 0.5);
    if (darkness <= 0.02) return;
    const tint = skyTint(phase);
    const layer = document.createElement('canvas');
    layer.width = VIEW_WIDTH;
    layer.height = VIEW_HEIGHT;
    const ctx = layer.getContext('2d');
    ctx.fillStyle = `rgba(${tint.r | 0}, ${tint.g | 0}, ${tint.b | 0}, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalCompositeOperation = 'destination-out';
    // the survivor carries a little light
    punch(ctx, player.x - camera.x, player.y - camera.y, 92, 0.75);
    if (player.tools.torch) punch(ctx, player.x - camera.x, player.y - camera.y, 150, 0.85);
    for (const structure of structures.list) {
      if (structure.kind === 'campfire' && structure.lit) {
        punch(ctx, structure.x - camera.x, structure.y - camera.y - 6, structure.radius, 0.95);
      }
    }
    context.drawImage(layer, 0, 0);
  }

  function punch(ctx, x, y, radius, strength) {
    const gradient = ctx.createRadialGradient(x, y, 8, x, y, radius);
    gradient.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    gradient.addColorStop(0.55, `rgba(0, 0, 0, ${strength * 0.55})`);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWeather(scene, camera, time) {
    const { world } = scene;
    if (world.weather === 'clear') return;
    if (world.weather === 'rain') {
      context.strokeStyle = 'rgba(190, 210, 235, 0.34)';
      context.lineWidth = 1;
      for (let index = 0; index < 90; index += 1) {
        const x = (index * 97 + time * 320) % (VIEW_WIDTH + 60) - 30;
        const y = (index * 53 + time * 700) % (VIEW_HEIGHT + 80) - 40;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 3, y + 14);
        context.stroke();
      }
    } else {
      for (let index = 0; index < 7; index += 1) {
        const x = ((index * 211 + time * 9) % (VIEW_WIDTH + 320)) - 160;
        const y = ((index * 137 + Math.sin(time * 0.3 + index) * 30) % VIEW_HEIGHT);
        const fog = context.createRadialGradient(x, y, 10, x, y, 170);
        fog.addColorStop(0, 'rgba(210, 220, 225, 0.10)');
        fog.addColorStop(1, 'rgba(210, 220, 225, 0)');
        context.fillStyle = fog;
        context.beginPath();
        context.arc(x, y, 170, 0, Math.PI * 2);
        context.fill();
      }
    }
    void camera;
  }

  function drawVignette(player) {
    const intensity = player.hurtFlash * 0.5 + (player.health < 30 ? 0.18 : 0);
    if (intensity <= 0.01) return;
    const gradient = context.createRadialGradient(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.3, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.75);
    gradient.addColorStop(0, 'rgba(120, 10, 10, 0)');
    gradient.addColorStop(1, `rgba(150, 20, 20, ${Math.min(0.55, intensity).toFixed(3)})`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  // ---- small drawing helpers ----
  function circle(x, y, radius) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }
  function polygon(points) {
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let index = 1; index < points.length; index += 1) context.lineTo(points[index][0], points[index][1]);
    context.closePath();
    context.fill();
  }
  function shadowEllipse(x, y, rx, ry) {
    context.fillStyle = 'rgba(8, 16, 12, 0.28)';
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  return { draw, resize, camera };
}
