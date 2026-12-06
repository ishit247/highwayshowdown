// One simulation step. The phases run in this order because each reads what the previous one wrote.
import { S } from '../state.js';
import { drive } from './driving.js';
import { updateGearbox } from './gearbox.js';
import { updateTraffic } from './traffic.js';
import { updateChase } from './police.js';
import { updateMode } from './modes.js';
import { updateScore } from './scoring.js';
import { damageSmoke } from './collisions.js';

export function step(dt){
  const live = S.started && !S.over, health0 = S.health, dmgf = 1-health0/100;   // as they were at the start of the frame
  drive(dt, live, dmgf);
  updateGearbox(dt);
  updateTraffic(dt, live);
  updateChase(dt, live);
  updateMode(dt);
  updateScore(dt, live, health0);
  damageSmoke(dt, dmgf);
}
