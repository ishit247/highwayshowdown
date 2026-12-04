// Game modes: what a run is for, its gates along the road, its clock, and how it ends (other than by a wreck).
import { S, car } from '../state.js';
import { START_S } from '../config.js';
import { feedback } from './feedback.js';

// gates = how many gates end the run (0 = it never ends), spacing = metres between them, limited = the clock runs out.
// Tunnels repeat every 2400 m, so gates 800 m apart (and one at 5 km) never stand in a tunnel or under a bridge.
export const MODES = {
  endless:    {name:'Endless',         goal:'Drive as far as you can. Distance and overtakes score.', gates:0},
  trial:      {name:'Time trial',      goal:'5 km as fast as you can. The clock starts when you pull away.', gates:1, spacing:5000, limited:false},
  checkpoint: {name:'Checkpoint race', goal:'8 checkpoints in 6.4 km. Reach each one before the time runs out; it gives you more.', gates:8, spacing:800, limited:true},
};
const PULL_AWAY_TIME = 6;                // extra seconds on the first leg, which starts from a standstill
const PACE_BASE = 18, PACE_SHARE = .25;  // average speed (m/s) a leg's time allows for: a base plus a share of top speed, as curves and traffic hold fast cars back most
const GATE_NOTE_TIME = 2.5;              // seconds the "checkpoint" message stays up

export const gateS = k => START_S + k*MODES[S.mode].spacing;                         // road position of gate k (the first is 1)
export const legTime = () => MODES[S.mode].spacing / (PACE_BASE + PACE_SHARE*car.topKmh/3.6);     // seconds each checkpoint is worth in this car
export const timeLeft = () => Math.max(0, PULL_AWAY_TIME + legTime()*(S.gate+1) - S.raceT);

export function updateMode(dt){
  const m = MODES[S.mode];
  if (S.over || !m.gates) return;
  S.gateNote = Math.max(0, S.gateNote-dt);
  if (S.raceT>0 || S.v>0) S.raceT += dt;
  if (S.s >= gateS(S.gate+1)){
    S.gate++;
    if (S.gate===m.gates){ S.over = 'finished'; feedback.chime('finish'); }
    else { S.gateNote = GATE_NOTE_TIME; feedback.chime('gate'); }
  } else if (m.limited && timeLeft()===0){ S.over = 'timeup'; feedback.chime('timeup'); }
}
