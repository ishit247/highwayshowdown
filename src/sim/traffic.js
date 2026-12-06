// NPC cars: traffic (spawned ahead of the player, despawned behind), in a race the rivals (on the grid from the
// start, never despawned), and in a police chase the police cars (sent and given up by sim/police.js). One AI drives
// them all: keep a gap to the car ahead, overtake when the next lane is clear, never overlap. A rival differs only in
// the speed it aims for (rivalPace) and in treating the player as a car to pass; a police car in the speed it aims for
// (copPace), in the lane it wants (the player's) and in not keeping clear of the player, whom it rams.
import { S, car } from '../state.js';
import { LANES } from '../config.js';
import { STYLES } from '../cars/specs.js';
import { kappa } from '../world/road.js';
import { WET_GRIP_LOSS } from './driving.js';
import { npcContact, contactLength } from './collisions.js';
import { feedback } from './feedback.js';

export const traffic = [];                           // every NPC car, rivals included
export const rivals = [];                            // the rivals, also in traffic
export const cops = [];                              // the police cars, also in traffic
const TCOL = [0xffffff,0xc9ccd1,0x202226,0x1f4fa3,0xb71c1c,0x2e7d32,0xf5f5f5,0x5d4037,0x9e9e9e];
const PLAN_BRAKE = 6;                                // m/s² a car plans to slow down with for a slower car ahead (it can brake at 9)

function spawnTraffic(){
  const li = Math.floor(Math.random()*3), lane = LANES[li], s = S.s + 450 + Math.random()*400;
  if (traffic.some(t=>Math.abs(t.d-lane)<2.2 && Math.abs(t.s-s)<70)) return;
  const names = Object.keys(STYLES), st = STYLES[names[Math.floor(Math.random()*names.length)]];
  const color = TCOL[Math.floor(Math.random()*TCOL.length)];
  const v0 = 15+Math.random()*15;
  const t = {sp:st, color, s, d:lane, lane:li, v:v0, v0, psi:0, lcT:0, sig:0, sigT:0, cool:0, passed:false, hit:false};
  traffic.push(t); feedback.trafficAdded(t);
}
export function clearTraffic(){ traffic.forEach(t=>feedback.trafficRemoved(t)); traffic.length=0; rivals.length=0; cops.length=0; }

// --- police cars: sim/police.js decides how many, where they come in, how fast (pace, m/s) and how hard they ram ---
// pace = the top speed it may use; ram = how much faster than the player (m/s) it closes in once near.
// parked = waiting on the shoulder as a speed trap: it does not move until sim/police.js sends it after the player.
export function addCop(sp, color, s, lane, v, pace, ram){
  const t = {sp, color, s, d:LANES[lane], lane, v, pace, ram, cop:true, parked:false, react:.4, psi:0, lcT:0, sig:0, sigT:0, cool:0, hit:false};
  traffic.push(t); cops.push(t); feedback.trafficAdded(t);
  return t;
}
export function removeCop(t){ feedback.trafficRemoved(t); traffic.splice(traffic.indexOf(t), 1); cops.splice(cops.indexOf(t), 1); }
const COP_CLOSE = .25;      // m/s more per metre behind the player: far back it races in (220 m in about 13 s), near it eases to its ramming speed
const COP_BLOCK = .85;      // ahead of the player it drives at this share of the player's speed, to block and be caught up
const STEER_SLIP = .35;     // sideways speed of any traffic car as a share of its forward speed: about 19 degrees at most
const SIDE_ACCEL = 4;       // m/s² in which that sideways speed builds and fades
const COP_LANE_RANGE = 80; // metres from the player within which a police car moves into the player's lane
// The speed a police car aims for: faster than the player while behind (more the further back), slower while ahead,
// both capped by the curves ahead like a rival's (it uses all of its car's grip).
function copPace(t){
  if (!S.stars || S.over) return 0;                  // no chase, or the run has ended: it stops
  const behind = S.s - t.s;
  let v = behind > 0 ? Math.min(t.pace, S.v + t.ram + behind*COP_CLOSE) : S.v*COP_BLOCK;
  const aLat = t.sp.grip*(1-WET_GRIP_LOSS*S.rain);
  for (let a=0; a<=CURVE_LOOK; a+=CURVE_STEP){ const k = Math.abs(kappa(t.s+a)); if (k>1e-6) v = Math.min(v, Math.sqrt(aLat/k + 2*PLAN_BRAKE*a)); }
  return v;
}
// the lane nearest the player's position
function playerLane(){ let best = 0; for (let i=1;i<LANES.length;i++) if (Math.abs(LANES[i]-S.d) < Math.abs(LANES[best]-S.d)) best = i; return best; }

// --- race rivals: the player's own car in a bright paint, lined up ahead of the player ---
// They should drive like other people playing, not like a perfect machine: below the car's limits, a moment's
// hesitation before pulling out to pass, and a foot on the gas that is never perfectly steady.
const RIVAL_PAINT = [0xd32f2f, 0xf9c21b, 0x2e9d4a];  // red, yellow, green: none close to a playable car's own colour
const RIVAL_GRID = [[0, 9], [2, 9], [1, 18]];        // [lane, metres ahead of the player]: the player starts last
const RIVAL_SKILL = [.86, .80, .74];                 // share of top speed each rival aims for on a straight, clear road
const RIVAL_REACT = [.6, 1, 1.4];                    // seconds each rival sits behind a slower car before it pulls out to pass
const RIVAL_GRIP = .7;                               // share of the car's cornering grip a rival dares to use
const WANDER = .05, WANDER_RATE = .35;               // the pace drifts up to 5% below the aim, about once every 18 s
const RIVAL_SIDE = 3;                                // m/s sideways while changing lanes (traffic: 2.2)
const CURVE_LOOK = 300, CURVE_STEP = 20;             // how far ahead (m) a rival reads the road for curves, and how finely
const BAND_RANGE = 1500, BAND_SLOW = .12, BAND_FAST = .03;   // rubber band: 1500 m ahead of the player a rival aims 12% lower, behind up to 3% higher
export function addRivals(n){
  for (let i=0;i<n;i++){
    const [li, ahead] = RIVAL_GRID[i];
    const t = {sp:car, color:RIVAL_PAINT[i], s:S.s+ahead, d:LANES[li], lane:li, v:0, skill:RIVAL_SKILL[i], react:RIVAL_REACT[i], phase:i*2.1,
               rival:true, finishT:0, psi:0, lcT:0, sig:0, sigT:0, cool:0, hit:false};
    traffic.push(t); rivals.push(t); feedback.trafficAdded(t);
  }
}
// The speed a rival aims for: its skill, wandering a little, nudged by the rubber band, capped by every curve ahead it
// could still brake for. Nothing until the player pulls away (the race clock starts).
function rivalPace(t){
  if (!S.raceT) return 0;
  const top = t.sp.topKmh/3.6, band = Math.max(-BAND_SLOW, Math.min(BAND_FAST, (S.s-t.s)/BAND_RANGE*BAND_SLOW));
  const wander = WANDER*(.5+.5*Math.sin(t.phase+S.raceT*WANDER_RATE));
  const aLat = RIVAL_GRIP*t.sp.grip*(1-WET_GRIP_LOSS*S.rain);
  let v = top*(t.skill-wander+band);
  for (let a=0; a<=CURVE_LOOK; a+=CURVE_STEP){ const k = Math.abs(kappa(t.s+a)); if (k>1e-6) v = Math.min(v, Math.sqrt(aLat/k + 2*PLAN_BRAKE*a)); }
  return v;
}

// is lane position nd free for car t to move into? ahead = how far ahead it must be clear
function laneClear(t, nd, ahead){
  for (const o of traffic){
    if (o===t || Math.abs(o.d-nd)>=2.2) continue;
    const ds = o.s-t.s;
    if (ds > -(12+Math.max(o.v*.5, (o.v-t.v)*2.5)) && ds < ahead) return false;   // behind: room for a faster car coming up
  }
  return t.cop || !(Math.abs(S.d-nd)<2.2 && S.s-t.s > -20 && S.s-t.s < (t.rival ? ahead : 25));   // police do not keep clear of the player
}

// live: the run was going at the start of the frame
export function updateTraffic(dt, live){
  const want = 7 + Math.min(8, Math.floor(S.dist/1500));
  if (traffic.length-rivals.length-cops.length < want && S.started) spawnTraffic();
  for (let i=traffic.length-1;i>=0;i--){
    const t = traffic[i]; t.cool -= dt;
    if (t.parked){ t.braking = false; npcContact(t, live); continue; }   // a speed trap stands still; it can still be hit
    // the nearest car ahead in this lane (a rival also counts the player)
    let gap = 1e9, leadV = 0;
    for (const o of traffic){
      if (o===t || Math.abs(o.d-t.d) > 2.0) continue;
      const g = o.s-t.s-(o.sp.len+t.sp.len)/2;
      if (g > -1 && g < gap){ gap = g; leadV = o.v; }
    }
    if (t.rival && Math.abs(S.d-t.d) < 2.2){ const g = S.s-t.s-(car.len+t.sp.len)/2; if (g > -1 && g < gap){ gap = g; leadV = S.v; } }
    const cruise = t.rival ? rivalPace(t) : t.cop ? copPace(t) : t.v0, driven = t.rival || t.cop;   // driven: pulls, hesitates and changes lane like a person at the wheel
    const near = 8 + t.v*1.1, safe = near + Math.max(0, t.v-leadV)**2/(2*PLAN_BRAKE);   // following distance, plus room to slow down to the car ahead
    let vt = cruise;
    if (gap < safe){
      vt = Math.min(cruise, leadV*(.6+.4*Math.max(0,gap-3)/(safe-3)));
      if (gap < 3) vt = Math.min(vt, leadV*.6);
    }
    t.braking = vt < t.v - .5;                                  // lights the brake lamps (render/frame.js)
    const top = t.cop ? Math.max(t.pace, t.sp.topKmh/3.6) : t.sp.topKmh/3.6;            // a police car's pursuit tune may beat its badge
    const pull = driven ? t.sp.accel*Math.max(.1, 1-(t.v/top)**2.4) : 3;                // a rival or police car pulls like its car does
    t.v += Math.max(-9*dt, Math.min(pull*dt, vt - t.v));
    if (gap < 1.2){ t.s -= (1.2-gap); t.v = Math.min(t.v, leadV); }
    t.lcT -= dt;
    if (driven && gap >= safe) t.lcT = Math.max(t.lcT, t.react);   // the hesitation starts once it is held up
    const inLane = Math.abs(t.d-LANES[t.lane]) < .3;
    if (gap < safe && cruise > leadV+1.5 && t.lcT <= 0 && inLane){
      for (const dl of (Math.random()<.5 ? [-1,1] : [1,-1])){
        const nl = t.lane+dl; if (nl<0 || nl>2) continue;
        if (laneClear(t, LANES[nl], near+14)){ t.lane = nl; t.lcT = driven ? 1.5 : 4; t.sig = dl; t.sigT = 3; break; }
      }
      if (t.lcT <= 0) t.lcT = driven ? .3 : 1;
    } else if (t.cop && t.lcT <= 0 && inLane && Math.abs(S.s-t.s) < COP_LANE_RANGE){   // near the player: one lane at a time towards it
      const dl = Math.sign(playerLane()-t.lane);
      if (dl && laneClear(t, LANES[t.lane+dl], near)){ t.lane += dl; t.lcT = 1; t.sig = dl; t.sigT = 2; }
    }
    const side = driven ? RIVAL_SIDE : 2.2;
    // sideways speed: no more than the car's forward speed lets it steer (none at a standstill), eased in and out so
    // the car turns into a lane change and out of it, as a police car pulling off the shoulder does
    const reach = Math.min(side, t.v*STEER_SLIP), want = Math.max(-reach, Math.min(reach, (LANES[t.lane]-t.d)*2));
    t.lv = (t.lv || 0) + Math.max(-SIDE_ACCEL*dt, Math.min(SIDE_ACCEL*dt, want-(t.lv || 0)));
    t.d += t.lv*dt; t.psi = -Math.atan2(t.lv, Math.max(1, t.v));
    t.s += t.v*dt;
    npcContact(t, live);
    if (driven) continue;
    if (!t.passed && t.s < S.s-contactLength(t)){ t.passed=true; if(!t.hit) S.overtakes++; }
    if (t.s < S.s-140 || t.s > S.s+1200){ feedback.trafficRemoved(t); traffic.splice(i,1); }
  }
}
