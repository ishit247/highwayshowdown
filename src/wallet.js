// The player's coins, kept in browser storage: earned by endless runs (scores.js recordRun), to be spent on upgrades.
// Parsed once here; storage may be unavailable or hold junk, which must never stop the game.
const KEY = 'highway-dash:v1:coins';

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Number.isSafeInteger(v) && v > 0 ? v : 0;
  } catch (e) { return 0; }                                // documented fallback: storage blocked or corrupt
}

let balance = load();
export const coins = () => balance;

export function addCoins(n) {
  balance += n;
  try { localStorage.setItem(KEY, JSON.stringify(balance)); }
  catch (e) { /* documented fallback: storage blocked or full; the coins last until the page closes */ }
}
