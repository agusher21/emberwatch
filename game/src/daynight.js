// The clock on the island: a four-minute day that starts at first light, runs to a long dusk, and then
// hands the world to the dark. One number — the phase — decides the light, the sky, who is out, and
// whether the fire matters yet.

import { DAY_SECONDS } from './config.js';

export const PHASE_DAWN = 'dawn';
export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';

/** The day's shape, as fractions of one cycle: dawn, daylight, dusk, then night until it starts over. */
export const DAWN_END = 0.07;
export const LIGHT_FALLS = 0.56;
export const DUSK_END = 0.68;

/** The fraction of the cycle that has passed, 0 at first light. */
export function dayPhase(time) {
  return (time % DAY_SECONDS) / DAY_SECONDS;
}

export function phaseOf(phase) {
  if (phase < DAWN_END) return PHASE_DAWN;
  if (phase < LIGHT_FALLS) return PHASE_DAY;
  if (phase < DUSK_END) return PHASE_DUSK;
  return PHASE_NIGHT;
}

/** Daylight 0 (deep night) to 1 (full day), with a warm ramp at each end. */
export function daylight(phase) {
  if (phase < DAWN_END) return 0.06 + (phase / DAWN_END) * 0.94;
  if (phase < LIGHT_FALLS) return 1;
  if (phase < DUSK_END) return 1 - (phase - LIGHT_FALLS) / (DUSK_END - LIGHT_FALLS);
  return 0;
}

/** True while the wolves are out: dusk's last third through the night, to the first light. */
export function isNight(phase) {
  return phase >= LIGHT_FALLS + 0.05 || phase < 0.02;
}

/** The tint the dark takes: cold blue at midnight, ember at dusk, pale at dawn. */
export function skyTint(phase) {
  if (phase < DAWN_END) return { r: 90, g: 70, b: 96, a: 0.5 };
  if (phase < LIGHT_FALLS) return { r: 255, g: 236, b: 196, a: 0.05 };
  if (phase < DUSK_END) {
    const turn = (phase - LIGHT_FALLS) / (DUSK_END - LIGHT_FALLS);
    return { r: 255 - turn * 120, g: 150 - turn * 90, b: 120 + turn * 40, a: 0.1 + turn * 0.5 };
  }
  return { r: 20, g: 30, b: 62, a: 0.72 };
}

/** The hour hand the HUD draws. */
export function clockOf(phase) {
  return { angle: phase * Math.PI * 2 - Math.PI / 2, light: daylight(phase) };
}

/** Weather drifts on its own timer: rain darkens the island and makes the fire worth more. */
export function tickWeather(world, dt, random) {
  world.weatherTimer -= dt;
  if (world.weatherTimer > 0) return;
  world.weatherTimer = 70 + random() * 90;
  const roll = random();
  if (world.weather === 'clear') world.weather = roll < 0.45 ? 'rain' : roll < 0.6 ? 'fog' : 'clear';
  else if (world.weather === 'rain') world.weather = roll < 0.5 ? 'fog' : 'clear';
  else world.weather = roll < 0.55 ? 'clear' : 'rain';
}

/** How much the weather dims the island, 0..1. */
export function weatherVeil(world) {
  if (world.weather === 'rain') return 0.22;
  if (world.weather === 'fog') return 0.26;
  return 0;
}
