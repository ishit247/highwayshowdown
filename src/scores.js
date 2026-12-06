// The local leaderboard: the best result of each car in each mode, kept in browser storage.
// A result is the score in a mode without gates (higher is better) and the time in seconds in the others (lower is better).
// Parsed once here; storage may be unavailable or hold junk, which must never stop the game.
import { S, car } from './state.js';
import { CARS } from './cars/specs.js';
import { MODES } from './sim/modes.js';
import { addCoins } from './wallet.js';

const KEY = 'highway-dash:v1:scores';

function load() {
  const all = {}; for (const mode in MODES) all[mode] = {};
  let o;
  try { o = JSON.parse(localStorage.getItem(KEY)); }
  catch (e) { return all; }                                // documented fallback: storage blocked or corrupt
  for (const mode in MODES) for (const { style } of CARS) {
    const v = o?.[mode]?.[style];
    if (Number.isFinite(v) && v > 0) all[mode][style] = v;
  }
  return all;
}

const best = load();                                       // best[mode][car style]
const better = (mode, a, b) => MODES[mode].gates ? a < b : a > b;

export const bestOf = (mode, c) => best[mode][c.style];    // undefined until the car has a result in this mode
export const ranking = mode => CARS.filter(c => bestOf(mode, c) !== undefined)
  .sort((a, b) => better(mode, bestOf(mode, a), bestOf(mode, b)) ? -1 : 1);

const COIN_POINTS = 100;                                   // endless score per coin

// Called when a run ends and when the player leaves one; it takes each run once. An endless run counts whenever it
// stops, and pays its coins into the wallet; a timed one counts only if finished.
export function recordRun() {
  if (S.recorded) return;
  S.recorded = true;
  const timed = MODES[S.mode].gates > 0;
  if (!timed){ S.coins = Math.floor(S.score/COIN_POINTS); if (S.coins) addCoins(S.coins); }
  if (timed ? S.over !== 'finished' : S.score === 0) return;
  const result = timed ? S.raceT : S.score, old = bestOf(S.mode, car);
  if (old !== undefined && !better(S.mode, result, old)) return;
  best[S.mode][car.style] = result; S.newBest = true;
  try { localStorage.setItem(KEY, JSON.stringify(best)); }
  catch (e) { /* documented fallback: storage blocked or full; the best lasts until the page closes */ }
}

export function clock(t) {
  const cs = Math.floor(t*100), sec = Math.floor(cs/100);
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
export const resultLabel = (mode, v) => MODES[mode].gates ? clock(v) : String(v);
