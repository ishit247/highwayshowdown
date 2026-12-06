// Game modes: what a run is for, its gates along the road, its clock, and how it ends (other than by a wreck).
import { S, car } from '../state.js';
import { START_S } from '../config.js';
import { feedback } from './feedback.js';
import { rivals } from './traffic.js';

// gates = how many gates end the run (0 = it never ends), spacing = metres between them, limited = the clock runs out,
// rivals = how many AI cars race the player (sim/traffic.js puts them on the grid), police = speed traps and police chases on the road (sim/police.js).
// Tunnels repeat every 2400 m, so gates 800 m apart (and one at 5 km) never stand in a tunnel or under a bridge.
export const MODES = {
  endless:    {name:'Endless',         goal:'Drive as far as you can. Distance and overtakes score, and every 100 points earn a coin. Close passes (under 1 m from a car, above 80 km/h) and every 20 s without a hit raise the score multiplier, up to ×5; any hit or rail scrape resets it. Police wait on the hard shoulder: pass one above 100 km/h (62 mph) and they give chase, with more police, helicopters and interceptors the longer it lasts. Lose them for 5-10 s, or take 20% damage, and you evade for a bonus; stopped beside them for 3 s, you are busted.', gates:0, police:true},
  trial:      {name:'Time trial',      goal:'5 km as fast as you can. The clock starts when you pull away.', gates:1, spacing:5000, limited:false},
  checkpoint: {name:'Checkpoint race', goal:'8 checkpoints in 6.4 km. Reach each one before the time runs out; it gives you more.', gates:8, spacing:800, limited:true},
  race:       {name:'Race',            goal:'5 km against three rivals in the same car. You start last; traffic is in everyone\'s way.', gates:1, spacing:5000, limited:false, rivals:3},
};
const PULL_AWAY_TIME = 6;                // extra seconds on the first leg, which starts from a standstill
const PACE_BASE = 18, PACE_SHARE = .25;  // average speed (m/s) a leg's time allows for: a base plus a share of top speed, as curves and traffic hold fast cars back most
const GATE_NOTE_TIME = 2.5;              // seconds the "checkpoint" message stays up

export const gateS = k => START_S + k*MODES[S.mode].spacing;                         // road position of gate k (the first is 1)
export const legTime = () => MODES[S.mode].spacing / (PACE_BASE + PACE_SHARE*car.topKmh/3.6);     // seconds each checkpoint is worth in this car
export const timeLeft = () => Math.max(0, PULL_AWAY_TIME + legTime()*(S.gate+1) - S.raceT);

// the player's place in a race: 1 + the rivals already over the line or ahead on the road
export function place(){
  let n = 1;
  for (const t of rivals) if (t.finishT || t.s > S.s) n++;
  return n;
}

export function updateMode(dt){
  const m = MODES[S.mode];
  if (S.over || !m.gates) return;
  S.gateNote = Math.max(0, S.gateNote-dt);
  if (S.raceT>0 || S.v>0) S.raceT += dt;
  for (const t of rivals) if (!t.finishT && t.s >= gateS(m.gates)) t.finishT = S.raceT;
  if (S.s >= gateS(S.gate+1)){
    S.gate++;
    if (S.gate===m.gates){ S.over = 'finished'; S.place = place(); feedback.chime('finish'); }
    else { S.gateNote = GATE_NOTE_TIME; feedback.chime('gate'); }
  } else if (m.limited && timeLeft()===0){ S.over = 'timeup'; feedback.chime('timeup'); }
}
