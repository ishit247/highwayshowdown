// The score of a run: points for distance, overtakes, close passes and police hits, times a multiplier that clean
// driving builds up (one step per close pass and per CLEAN_STEP seconds on the move without a hit) and any hit resets.
// Escape bonuses (sim/police.js) are added as paid, outside the multiplier, so the HUD's "+500" is what the score gains.
import { S, car } from '../state.js';
import { contactLength } from './collisions.js';
import { feedback } from './feedback.js';

const OVERTAKE_SCORE = 50, COP_HIT_SCORE = 100;            // a police car hit is worth two overtakes
const CLOSE_SCORE = 100;                                    // a close pass is worth two overtakes, before the multiplier
const CLOSE_GAP = 1;                                        // metres of air between the two bodies, at most, while alongside
const CLOSE_SPEED = 80/3.6;                                 // m/s the player must be doing as the car drops behind
const MULT_MAX = 5;
const CLEAN_STEP = 20;                                      // seconds of clean driving per multiplier step
const CLEAN_MIN_V = 10;                                     // m/s below which the clean clock stops, so waiting earns nothing
export const CLOSE_NOTE_TIME = 1.5;                         // seconds the close-pass message stays

function raise(){ S.mult = Math.min(MULT_MAX, S.mult+1); }

// Called every frame for each traffic car: measures the narrowest gap while alongside, and once the car drops behind
// counts the overtake (if it was not hit) and the close pass.
export function watchPass(t){
  if (t.passed) return;
  const behind = S.s-contactLength(t);
  if (t.s >= behind){
    if (t.s < S.s+contactLength(t)) t.gap = Math.min(t.gap, Math.abs(t.d-S.d)-(car.wid+t.sp.wid)/2);
    return;
  }
  t.passed = true;
  if (t.hit) return;
  S.overtakes++;
  if (t.gap <= CLOSE_GAP && S.v >= CLOSE_SPEED){
    S.closePasses++; raise(); S.closeNote = CLOSE_NOTE_TIME; S.closePay = CLOSE_SCORE*S.mult; feedback.chime('close');
  }
}

// health0 is the health at the start of the frame: any damage this frame, or touching the rail, was a hit,
// and the multiplier and the clean clock start again
export function updateScore(dt, live, health0){
  S.closeNote = Math.max(0, S.closeNote-dt);
  if (!live) return;                                        // a wreck still rolls on, but no longer scores
  if (S.health < health0 || S.scrapeT > 0){ S.mult = 1; S.cleanT = 0; }
  else if (S.v > CLEAN_MIN_V && (S.cleanT += dt) >= CLEAN_STEP){ S.cleanT -= CLEAN_STEP; raise(); }
  const earned = Math.floor(S.dist/10) + S.overtakes*OVERTAKE_SCORE + S.closePasses*CLOSE_SCORE + S.copHits*COP_HIT_SCORE;
  S.points += (earned-S.earned)*S.mult; S.earned = earned;
  S.score = S.points + S.bonus;
}
