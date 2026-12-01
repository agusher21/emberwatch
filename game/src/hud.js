// The HUD, drawn in the same hand as the world: two bars for what keeps a survivor alive, a clock that
// turns the sun past the moon, a six-slot pack, and the crafting sheet that turns what was gathered
// into what keeps the night out.

import { ITEMS, PLAYER, RECIPES } from './config.js';
import { VIEW_HEIGHT, VIEW_WIDTH } from './render.js';

const INK = '#f1e7d2';
const INK_DIM = 'rgba(241, 231, 210, 0.55)';
const PANEL = 'rgba(14, 18, 26, 0.82)';
const PANEL_EDGE = 'rgba(240, 220, 180, 0.22)';

export function createHud(canvas) {
  const context = canvas.getContext('2d');

  function label(text, x, y, size = 13, colour = INK) {
    context.font = `600 ${size}px ui-monospace, "SF Mono", Menlo, monospace`;
    context.fillStyle = colour;
    context.fillText(text, x, y);
  }

  function panel(x, y, width, height, radius = 10) {
    context.fillStyle = PANEL;
    roundedRect(x, y, width, height, radius);
    context.fill();
    context.strokeStyle = PANEL_EDGE;
    context.lineWidth = 1;
    roundedRect(x, y, width, height, radius);
    context.stroke();
  }

  function roundedRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
  }

  function bar(x, y, width, height, value, max, colour, ghost) {
    context.fillStyle = 'rgba(10, 14, 20, 0.75)';
    roundedRect(x, y, width, height, height / 2);
    context.fill();
    const fill = Math.max(0, Math.min(1, value / max)) * (width - 2);
    context.fillStyle = ghost ?? colour;
    roundedRect(x + 1, y + 1, fill, height - 2, (height - 2) / 2);
    context.fill();
    context.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    context.lineWidth = 1;
    roundedRect(x, y, width, height, height / 2);
    context.stroke();
  }

  /** The survivor's vitals, top left: health, hunger, stamina, and the day's count. */
  function drawVitals(player, world, phase, light) {
    panel(18, 16, 286, 96, 12);
    // heart
    heart(36, 38, 8, '#d9455f');
    label('HEALTH', 54, 42, 11, INK_DIM);
    bar(112, 31, 176, 12, player.health, PLAYER.max_health, player.health < 30 ? '#d9455f' : '#b83a4e');
    label(`${Math.ceil(player.health)}`, 270, 42, 11, INK_DIM);
    // hunger
    meat(36, 66, '#c96d6d');
    label('HUNGER', 54, 70, 11, INK_DIM);
    bar(112, 59, 176, 12, player.hunger, PLAYER.max_hunger, player.hunger < 25 ? '#c9822f' : '#c8a24a');
    label(`${Math.ceil(player.hunger)}`, 270, 70, 11, INK_DIM);
    // stamina
    label('STAM', 36, 96, 10, INK_DIM);
    bar(80, 87, 208, 7, player.stamina, 100, '#5aa7c9');
    // day and light
    label(`DAY ${world.day}`, 220, 104, 10, INK_DIM);
    void phase;
    void light;
  }

  /** The clock, top right: the sun and the moon turn on one ring, with the weather under it. */
  function drawClock(phase, world, light) {
    const cx = VIEW_WIDTH - 74;
    const cy = 54;
    panel(VIEW_WIDTH - 156, 16, 138, 96, 12);
    context.fillStyle = 'rgba(10, 14, 20, 0.6)';
    context.beginPath();
    context.arc(cx, cy, 30, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(240, 220, 180, 0.3)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(cx, cy, 30, 0, Math.PI * 2);
    context.stroke();
    const angle = phase * Math.PI * 2 - Math.PI / 2;
    const bodyX = cx + Math.cos(angle) * 19;
    const bodyY = cy + Math.sin(angle) * 19;
    if (light > 0.4) {
      context.fillStyle = '#f2c96a';
      context.beginPath();
      context.arc(bodyX, bodyY, 6, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(242, 201, 106, 0.5)';
      for (let index = 0; index < 6; index += 1) {
        const ray = (index / 6) * Math.PI * 2;
        context.beginPath();
        context.moveTo(bodyX + Math.cos(ray) * 8, bodyY + Math.sin(ray) * 8);
        context.lineTo(bodyX + Math.cos(ray) * 11, bodyY + Math.sin(ray) * 11);
        context.stroke();
      }
    } else {
      context.fillStyle = '#cfd6e6';
      context.beginPath();
      context.arc(bodyX, bodyY, 6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(10, 14, 20, 0.9)';
      context.beginPath();
      context.arc(bodyX + 2.5, bodyY - 2, 5.2, 0, Math.PI * 2);
      context.fill();
    }
    label(light > 0.4 ? 'DAYLIGHT' : 'NIGHT', VIEW_WIDTH - 140, 96, 9, INK_DIM);
    const weather = world.weather === 'rain' ? 'RAIN' : world.weather === 'fog' ? 'FOG' : 'CLEAR';
    label(weather, VIEW_WIDTH - 92, 96, 9, INK_DIM);
  }

  /** The pack, bottom centre: six slots, the item's own colour and its count. */
  function drawPack(player) {
    const slot = 58;
    const gap = 8;
    const total = player.hotbar.length * slot + (player.hotbar.length - 1) * gap;
    const x0 = (VIEW_WIDTH - total) / 2;
    const y0 = VIEW_HEIGHT - slot - 20;
    for (let index = 0; index < player.hotbar.length; index += 1) {
      const item = player.hotbar[index];
      const x = x0 + index * (slot + gap);
      panel(x, y0, slot, slot, 8);
      const count = player.inventory[item] ?? 0;
      context.globalAlpha = count > 0 ? 1 : 0.32;
      drawItem(item, x + slot / 2, y0 + 24, 1);
      context.globalAlpha = 1;
      label(String(count), x + 8, y0 + 50, 12, count > 0 ? INK : INK_DIM);
      label(item.slice(0, 3).toUpperCase(), x + slot - 34, y0 + 50, 9, INK_DIM);
    }
    label('TAB  CRAFT', x0, y0 - 8, 9, INK_DIM);
  }

  function drawItem(item, x, y, scale) {
    if (item === 'wood') {
      context.fillStyle = ITEMS.wood.color;
      context.fillRect(x - 12 * scale, y - 4 * scale, 24 * scale, 8 * scale);
      context.fillStyle = '#c99a63';
      context.fillRect(x - 12 * scale, y - 4 * scale, 24 * scale, 3 * scale);
    } else if (item === 'stone') {
      context.fillStyle = ITEMS.stone.color;
      context.beginPath();
      context.moveTo(x - 10 * scale, y + 6 * scale);
      context.lineTo(x - 6 * scale, y - 8 * scale);
      context.lineTo(x + 6 * scale, y - 9 * scale);
      context.lineTo(x + 11 * scale, y + 3 * scale);
      context.lineTo(x + 3 * scale, y + 8 * scale);
      context.closePath();
      context.fill();
    } else if (item === 'berry') {
      context.fillStyle = ITEMS.berry.color;
      for (const [dx, dy] of [[-4, 0], [4, -2], [0, 4]]) {
        context.beginPath();
        context.arc(x + dx * scale, y + dy * scale, 3.4 * scale, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#3f6b45';
      context.fillRect(x - 1, y - 9 * scale, 2, 4);
    } else if (item === 'fiber') {
      context.strokeStyle = ITEMS.fiber.color;
      context.lineWidth = 2;
      for (let index = -1; index <= 1; index += 1) {
        context.beginPath();
        context.moveTo(x + index * 4, y + 7 * scale);
        context.quadraticCurveTo(x + index * 7, y, x + index * 3, y - 8 * scale);
        context.stroke();
      }
    } else {
      context.fillStyle = ITEMS[item]?.color ?? '#c96d6d';
      context.beginPath();
      context.ellipse(x, y, 9 * scale, 6 * scale, -0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#efe3d0';
      context.beginPath();
      context.arc(x + 8 * scale, y - 3 * scale, 2.4 * scale, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** The crafting sheet: one card per recipe, its cost in item colours, and whether it can be made. */
  function drawCrafting(player, canAfford) {
    const width = 620;
    const height = 74;
    const x = (VIEW_WIDTH - 760) / 2;
    const y = 150;
    panel(x, y, 760, RECIPES.length * (height + 10) + 64, 14);
    label('CRAFTING', x + 22, y + 32, 14, INK);
    label('press 1-5 or click', x + 560, y + 32, 10, INK_DIM);
    for (let index = 0; index < RECIPES.length; index += 1) {
      const recipe = RECIPES[index];
      const affordable = canAfford(recipe.cost);
      const cardY = y + 52 + index * (height + 10);
      context.fillStyle = affordable ? 'rgba(48, 74, 62, 0.55)' : 'rgba(22, 26, 34, 0.6)';
      roundedRect(x + 16, cardY, 728, height, 10);
      context.fill();
      context.strokeStyle = affordable ? 'rgba(120, 200, 160, 0.45)' : 'rgba(240, 220, 180, 0.12)';
      roundedRect(x + 16, cardY, 728, height, 10);
      context.stroke();
      label(`${index + 1}`, x + 34, cardY + 30, 13, affordable ? '#8fd6b0' : INK_DIM);
      label(recipe.name, x + 62, cardY + 30, 15, affordable ? INK : INK_DIM);
      label(recipe.note, x + 62, cardY + 52, 11, INK_DIM);
      let costX = x + 400;
      for (const [item, amount] of Object.entries(recipe.cost)) {
        drawItem(item, costX, cardY + 26, 0.8);
        label(`${amount}`, costX + 16, cardY + 31, 12, (player.inventory[item] ?? 0) >= amount ? INK : '#c46b6b');
        costX += 78;
      }
      label(affordable ? 'READY' : 'NEED MORE', x + 640, cardY + 58, 9, affordable ? '#8fd6b0' : INK_DIM);
    }
  }

  /** Small prompt over the survivor: what the hand can do right here. */
  function drawPrompt(text) {
    if (!text) return;
    context.font = '600 12px ui-monospace, monospace';
    const width = context.measureText(text).width + 24;
    panel((VIEW_WIDTH - width) / 2, VIEW_HEIGHT - 152, width, 28, 8);
    label(text, (VIEW_WIDTH - width) / 2 + 12, VIEW_HEIGHT - 133, 12, INK);
  }

  /** The title card: name, one line of premise, the controls, and the way in. */
  function drawTitle(best) {
    const gradient = context.createRadialGradient(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, 80, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_WIDTH * 0.7);
    gradient.addColorStop(0, 'rgba(6, 10, 16, 0.25)');
    gradient.addColorStop(1, 'rgba(6, 10, 16, 0.9)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    context.textAlign = 'center';
    context.font = '700 64px ui-monospace, "SF Mono", Menlo, monospace';
    context.fillStyle = '#f4e6c8';
    context.fillText('EMBERWATCH', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 40);
    context.font = '600 16px ui-monospace, monospace';
    context.fillStyle = '#f2b64b';
    context.fillText('keep the fire, outlast the dark', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 2);
    context.fillStyle = INK_DIM;
    context.font = '500 13px ui-monospace, monospace';
    context.fillText('WASD move   ·   SHIFT sprint   ·   MOUSE aim   ·   CLICK strike or gather', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 56);
    context.fillText('E eat   ·   TAB craft   ·   ESC pause', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 80);
    context.fillStyle = INK;
    context.font = '600 15px ui-monospace, monospace';
    context.fillText('press ENTER to land', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 132);
    if (best > 0) {
      context.fillStyle = INK_DIM;
      context.font = '500 12px ui-monospace, monospace';
      context.fillText(`best: ${best} day${best === 1 ? '' : 's'} survived`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 162);
    }
    context.textAlign = 'left';
  }

  function drawDeath(days) {
    context.fillStyle = 'rgba(8, 6, 10, 0.82)';
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    context.textAlign = 'center';
    context.font = '700 44px ui-monospace, monospace';
    context.fillStyle = '#d9455f';
    context.fillText('THE ISLAND KEPT YOU', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 20);
    context.font = '600 16px ui-monospace, monospace';
    context.fillStyle = INK;
    context.fillText(`you lasted ${days} day${days === 1 ? '' : 's'}`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 22);
    context.fillStyle = INK_DIM;
    context.font = '500 13px ui-monospace, monospace';
    context.fillText('press ENTER to try the night again', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 60);
    context.textAlign = 'left';
  }

  function heart(x, y, size, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.moveTo(x, y + size * 0.7);
    context.bezierCurveTo(x - size * 1.3, y - size * 0.3, x - size * 0.4, y - size * 1.1, x, y - size * 0.3);
    context.bezierCurveTo(x + size * 0.4, y - size * 1.1, x + size * 1.3, y - size * 0.3, x, y + size * 0.7);
    context.fill();
  }

  function meat(x, y, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x, y, 9, 6.5, -0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#efe3d0';
    context.beginPath();
    context.arc(x + 8, y - 3, 2.6, 0, Math.PI * 2);
    context.fill();
  }

  return { drawVitals, drawClock, drawPack, drawCrafting, drawPrompt, drawTitle, drawDeath };
}
