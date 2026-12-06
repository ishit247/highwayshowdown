// Police in Endless: speed traps, and the chase a speeding player sets off. A police car waits on the hard shoulder
// every so often; the player who passes it above the limit (or hits it) is wanted: it pulls out and gives chase.
// The wanted level (stars) climbs with every second the chase lasts and every police car the player hits, and each
// star sends more and faster police, then helicopters. Lose them long enough and the chase ends with a bonus; stop
// beside them and the run ends, busted. The police cars are NPC records driven by sim/traffic.js (copPace).
import { S, car } from '../state.js';
import { LANES } from '../config.js';
import { CARS } from '../cars/specs.js';
import { inTunnel } from '../world/road.js';
import { traffic, cops, addCop, removeCop } from './traffic.js';
import { MODES } from './modes.js';
import { feedback } from './feedback.js';

// Per star: police cars on the road and their style, their top speed as a share of the player's car's, how much
// faster than the player (m/s) they come in to ram, helicopters overhead and the radius (m) of a helicopter's light.
// The fifth star brings the Sports Coupe interceptors and a searchlight wide enough to hold a car swerving across all lanes.
const STARS = [
  {cops:1, style:'sedan', pace:.82, ram:2,   helis:0, sight:0},
  {cops:2, style:'sedan', pace:.88, ram:3,   helis:0, sight:0},
  {cops:3, style:'sedan', pace:.94, ram:4.5, helis:0, sight:0},
  {cops:4, style:'sedan', pace:.98, ram:6,   helis:1, sight:12},
  {cops:5, style:'coupe', pace:1.04, ram:8,  helis:2, sight:32},
];
export const STAR_HEAT = [0, 30, 75, 135, 210];       // heat at which each star is reached: 2 stars after 30 s chased, or sooner by hitting police
const HEAT_PER_S = 1, HEAT_PER_HIT = 15;              // heat for each second chased, and for each police car the player hits
const COP_PAINT = {sedan:0xf2f4f7, coupe:0x0f2350};   // white patrol sedans, dark blue interceptors
const carOf = style => CARS.find(c => c.style === style);   // a police car drives like the playable car of its style (speed, pull, grip)
// Speed traps: a patrol sedan parked on the right-hand shoulder, placed well ahead so it is there before it can be seen.
export const TRAP_LIMIT_KMH = 100;                   // passing a trap faster than this starts a chase
const TRAP_FIRST = 600, TRAP_EVERY = 1200;            // metres from the start to the first trap, and between them: half the tunnel spacing, so every trap falls between tunnels
const TRAP_AHEAD = 700;                               // metres ahead of the player a trap is parked
const TRAP_D = 6.3;                                   // on the shoulder: between the edge line (5.4) and the guard rail (7.6)
const TRAP_RADAR = 15;                                // metres past the trap within which it clocks the player: only once the player has passed it
const TRAP_GONE = 150;                                // metres behind the player a parked car is taken away
const TRAP_WARN = 400;                                // metres ahead at which the HUD warns of a trap
const COP_SPAWN_BEHIND = 220, COP_LOST = 450;         // metres behind the player a police car comes in, and gives up
const COP_SPAWN_CLEAR = 30;                           // metres of free lane a police car needs to come in
const COP_SPAWN_GAP = 3;                              // seconds between police cars coming in
const SPOTTED_PACE = 1.06;                            // police push 6% harder while a helicopter has the player in its light
const BUST_SPEED = 4, BUST_RANGE = 9, BUST_SIDE = 4;  // slower than 4 m/s with a police car within 9 m along and 4 m across
const BUST_TIME = 3, BUST_EASE = .5;                  // seconds held to be busted; the meter empties at half that rate once free
// Evading: out of sight = no police car within EVADE_RANGE and no helicopter light on the player. The police send more
// cars only while they can see the player, so a player who loses them escapes once out of sight long enough.
const EVADE_RANGE = 250;                              // metres along the road; beyond where police cars come in (220 m)
const EVADE_TIME = [5, 6.25, 7.5, 8.75, 10];          // seconds out of sight to escape, per star
const HURT_DAMAGE = 20, HURT_EVADE_TIME = 1.5;        // after 20% damage in a chase (80% health from full) the police let the player go: the escape fills in 1.5 s, seen or not
const EVADE_SCORE = 500;                             // points per star held when the player escapes: losing a 5-star chase pays most
const ESCAPE_NOTE_TIME = 3;                           // seconds the "evaded" message stays up
// Helicopters: fly over the road at a top speed a fast car can beat, coming in from behind; the light shines straight down.
const HELI_TOP = 70, HELI_ACCEL = 10, HELI_FOLLOW = 1.2, HELI_SPAWN_BEHIND = 300;   // m/s, m/s², 1/s, m
const HELI_SWAY_M = 4, HELI_SWAY_RATE = .4;           // it drifts across the road, so the light is not glued to the car

export const helis = [];                              // {s, d, v, sight, phase}: road position of a helicopter and its light
let copT = 0;                                         // seconds until the next police car may come in
let trapS = 0;                                        // road position of the next speed trap
let hits0 = 0;                                        // police cars hit before this chase began: only this chase's hits add heat
let health0 = 100;                                    // the player's health when this chase began
let wreckPaid = false;                               // the escape bonus for a wreck mid-chase has been paid

const level = () => STARS[S.stars-1];

// Every run starts without police; one with police has its first speed trap a little way up the road.
export function setUpPolice(){
  helis.length = 0; copT = COP_SPAWN_GAP; trapS = S.s + TRAP_FIRST; wreckPaid = false;
}

// Wrecked mid-chase (sim/collisions.js ends the run as 'evaded'): the bonus is paid once, and the end screen's bar
// fills over the escape time for the stars held.
function wreckEscape(dt){
  if (!wreckPaid){ wreckPaid = true; S.evade = 0; S.escapePay = S.stars*EVADE_SCORE; S.bonus += S.escapePay; feedback.chime('finish'); }
  S.evade = Math.min(1, S.evade + dt/EVADE_TIME[S.stars-1]);
}

function parkTrap(){
  if (!S.stars && !inTunnel(trapS, TRAP_RADAR)){             // none during a chase; none in a tunnel, which has no shoulder
    const t = addCop(carOf('sedan'), COP_PAINT.sedan, trapS, 2, 0, 0, 0);
    t.d = TRAP_D; t.parked = true;
  }
  trapS += TRAP_EVERY;
}

function startChase(t){
  t.parked = false;                                   // it pulls out into the right-hand lane (sim/traffic.js)
  S.stars = 1; S.chaseT = 0; hits0 = S.copHits; health0 = S.health; copT = COP_SPAWN_GAP;
  feedback.chime('star');
}

// The chase is over, the player got away: the police on the road give up (parked traps stay), the bonus is paid.
function escape(){
  S.escapePay = S.stars*EVADE_SCORE; S.bonus += S.escapePay; S.escapeNote = ESCAPE_NOTE_TIME;
  for (let i = cops.length-1; i >= 0; i--) if (!cops[i].parked) removeCop(cops[i]);
  helis.length = 0; S.stars = 0; S.chaseT = 0; S.evade = 0; S.bust = 0; S.spotted = false;
  feedback.chime('finish');
}

function sendCop(){
  const lv = level(), s = S.s-COP_SPAWN_BEHIND;
  if (s < 0) return;                                  // the road starts at 0: wait until there is road behind the player
  const lane = Math.floor(Math.random()*LANES.length);
  if (traffic.some(t => Math.abs(t.d-LANES[lane]) < 2.2 && Math.abs(t.s-s) < COP_SPAWN_CLEAR)) return;
  addCop(carOf(lv.style), COP_PAINT[lv.style], s, lane, Math.max(S.v, 20), 0, 0);
  copT = COP_SPAWN_GAP;
}

function flyHelis(dt){
  const lv = level();
  while (helis.length < lv.helis) helis.push({s:Math.max(0, S.s-HELI_SPAWN_BEHIND), d:0, v:S.v, sight:0, phase:helis.length*2.4});
  S.spotted = false;
  for (const h of helis){
    h.sight = lv.sight;
    const want = Math.max(0, Math.min(HELI_TOP, S.v + (S.s-h.s)*HELI_FOLLOW));
    h.v += Math.max(-HELI_ACCEL*dt, Math.min(HELI_ACCEL*dt, want-h.v));
    h.s += h.v*dt; h.d = HELI_SWAY_M*Math.sin(h.phase + S.chaseT*HELI_SWAY_RATE);
    if (Math.hypot(h.s-S.s, h.d-S.d) < h.sight && !inTunnel(S.s)) S.spotted = true;   // a tunnel roof hides the player
  }
}

function updateBust(dt){
  const near = S.v < BUST_SPEED && cops.some(t => !t.parked && Math.abs(t.s-S.s) < BUST_RANGE && Math.abs(t.d-S.d) < BUST_SIDE);
  S.bust = near ? Math.min(1, S.bust + dt/BUST_TIME) : Math.max(0, S.bust - dt*BUST_EASE/BUST_TIME);
  if (S.bust >= 1){ S.over = 'busted'; feedback.chime('busted'); }
}

// out of sight the meter fills; seen again, it starts over. Damaged enough, it fills fast whatever the police see.
const hurt = () => S.health <= health0-HURT_DAMAGE && !S.over;
const evadeTime = () => hurt() ? HURT_EVADE_TIME : EVADE_TIME[S.stars-1];
function updateEvade(dt, seen){
  S.evade = seen && !hurt() ? 0 : Math.min(1, S.evade + dt/evadeTime());
  if (S.evade >= 1) escape();
}
export const evadeLeft = () => (1-S.evade)*evadeTime();   // seconds still to go

// metres to the nearest speed trap ahead within warning range, or 0 (read by the HUD)
export function trapAhead(){
  let best = 0;
  for (const t of cops) if (t.parked && t.s > S.s && t.s-S.s < TRAP_WARN && (!best || t.s-S.s < best)) best = t.s-S.s;
  return best;
}

// live: the run was going at the start of the frame
export function updateChase(dt, live){
  if (!MODES[S.mode].police) return;
  if (S.over==='evaded'){ wreckEscape(dt); return; }
  S.escapeNote = Math.max(0, S.escapeNote-dt);
  if (S.s+TRAP_AHEAD >= trapS) parkTrap();
  for (let i = cops.length-1; i >= 0; i--){
    const t = cops[i];
    if (!t.parked) continue;
    if (S.s-t.s > TRAP_GONE) removeCop(t);
    else if (live && !S.stars && (t.hit || (S.s >= t.s && S.s-t.s < TRAP_RADAR && S.v*3.6 > TRAP_LIMIT_KMH))) startChase(t);
  }
  if (!S.stars) return;
  if (live) S.chaseT += dt;
  const heat = S.chaseT*HEAT_PER_S + (S.copHits-hits0)*HEAT_PER_HIT;
  let stars = 1; while (stars < STARS.length && heat >= STAR_HEAT[stars]) stars++;
  if (stars > S.stars && live){ S.stars = stars; feedback.chime('star'); }
  const lv = level(), pace = car.topKmh/3.6*lv.pace*(S.spotted ? SPOTTED_PACE : 1);
  let chasing = 0;
  for (let i = cops.length-1; i >= 0; i--){
    const t = cops[i];
    if (t.parked) continue;
    if (S.s-t.s > COP_LOST){ removeCop(t); continue; }          // too far behind to matter: it gives up, and a fresh one comes in
    t.pace = pace; t.ram = lv.ram; chasing++;
  }
  flyHelis(dt);
  const seen = S.spotted || cops.some(t => !t.parked && Math.abs(t.s-S.s) < EVADE_RANGE);
  copT -= dt;
  if (live && seen && chasing < lv.cops && copT <= 0) sendCop();
  if (live){ updateBust(dt); if (!S.over) updateEvade(dt, seen); }
}
