// The player's car in road coordinates: pedals and steering from the held keys, speed, the grip-limited
// kinematic bicycle, and the guard-rail clamp.
import { S, car, keys, W } from '../state.js';
import { LIM, BARRIER } from '../config.js';
import { kappa } from '../world/road.js';
import { G_MAX, G_BOOST } from './gearbox.js';
import { crash } from './collisions.js';
import { feedback } from './feedback.js';

const REV_MAX = 6, REV_ENGAGE_V = .3;       // reverse top speed (m/s); below this speed the pedals may switch direction
export const WET_GRIP_LOSS = .3;                 // share of braking and cornering grip lost in full rain (S.rain = 1)

const BRAKE_SKID = .5, BRAKE_SKID_V = 12;   // hard braking above this speed (m/s) drags the tyres a little
const SPIN_SKID = .85, SPIN_ACCEL = 6;      // cars this strong (m/s²) spin their rear wheels when pulling away in first gear

// live: the run was going at the start of the frame; dmgf: damage share at the start of the frame
export function drive(dt, live, dmgf){
  S.t += dt;
  S.hint = Math.max(0, S.hint-dt);
  S.shake = Math.max(0, S.shake-dt*1.6); S.flash = Math.max(0, S.flash-dt*1.5); S.cool=Math.max(0,S.cool-dt);
  S.scrapeT = Math.max(0, S.scrapeT-dt);
  const fwdKey = live && (keys['w']||keys['arrowup']), backKey = live && (keys['s']||keys['arrowdown']);
  // S held at a standstill engages reverse; W held at a standstill goes back to forward. While reversing the pedals swap jobs.
  if (!S.rev && backKey && !fwdKey && !S.neutral && S.v < REV_ENGAGE_V) S.rev = true;
  else if (S.rev && fwdKey && S.v < REV_ENGAGE_V) S.rev = false;
  S.throttle = (S.rev ? backKey : fwdKey) ? 1 : 0;
  S.brake    = (S.rev ? fwdKey : backKey) ? 1 : 0;
  S.hand     = live && keys[' '] ? 1 : 0;
  const tgt = live ? ((keys['d']||keys['arrowright']?1:0) - (keys['a']||keys['arrowleft']?1:0)) : 0;
  S.steer += (tgt-S.steer)*Math.min(1, dt*(tgt?4.5:9));

  const gear = S.rev ? 0 : S.gear, vmax = S.rev ? REV_MAX*(1-.4*dmgf) : car.topKmh/3.6*(1-.4*dmgf);
  let v = S.v;
  let a = S.neutral ? 0 : car.accel*G_BOOST[gear]*S.throttle*(1-Math.pow(Math.max(0,v)/vmax,2.4));   // neutral: no drive to the wheels
  if (S.shiftT>0){ S.shiftT-=dt; a*=.15; }
  if (!S.auto && !S.rev){                          // manual box: rev limiter + lugging
    const r0 = v/(car.topKmh/3.6*G_MAX[S.gear]);
    if (r0>1) a*=.05; a*=Math.min(1,.3+r0*1.4);
  }
  a -= .12 + .0008*v*v;
  if (!S.throttle && !S.neutral) a -= .5;                                          // no engine braking in neutral
  const wetGrip = 1 - WET_GRIP_LOSS*S.rain;           // tyres on a wet road: longer stops, earlier understeer
  if (S.brake) a -= 10*(car.grip/10)*(1-.35*dmgf)*wetGrip;
  if (S.hand) a -= 5;
  if (S.over) a -= 14;
  if (v>vmax && S.throttle) a -= .3*(v-vmax);
  v = Math.max(0, v + a*dt);

  // steering: kinematic bicycle in road coordinates with a grip limit (understeer)
  const L = 2.7, delta = S.steer*.32/(1+Math.pow(v/12,1.5));
  let yaw = -v*Math.tan(delta)/L;
  let aMax = car.grip*(S.hand?.55:1)*wetGrip;
  const aLat = v*Math.abs(yaw); S.slip = 0;
  if (aLat>aMax){ yaw *= aMax/aLat; S.slip = Math.min(1,(aLat-aMax)/aMax+.35); }
  if (S.hand && v>8 && Math.abs(S.steer)>.1) S.slip = Math.max(S.slip,.6);
  const dir = S.rev ? -1 : 1;                         // v is a speed; dir says which way along the road it points
  yaw = yaw*dir + S.pullBias*dmgf*.05*Math.min(1,v/12);
  S.psi += (yaw - dir*v*kappa(S.s))*dt;
  S.psi = Math.max(-1.1,Math.min(1.1,S.psi));
  v -= v*Math.abs(Math.sin(S.psi))*1.6*dt;           // tyre scrub when sideways
  if (Math.abs(Math.sin(S.psi))>.18) S.slip = Math.max(S.slip, Math.abs(Math.sin(S.psi))*2);

  // how hard the tyres slide, 0..1: the screech, the skid marks and the tyre smoke all follow it
  S.skid = Math.min(1, S.slip*1.4 + (S.hand && v>8 ? .5 : 0));
  if (S.brake && !S.rev && v>BRAKE_SKID_V) S.skid = Math.max(S.skid, BRAKE_SKID);
  if (S.throttle && !S.rev && !S.neutral && S.gear===0 && car.accel>=SPIN_ACCEL && v<car.accel) S.skid = Math.max(S.skid, SPIN_SKID);

  S.d += -dir*v*Math.sin(S.psi)*dt;
  S.s += dir*v*Math.cos(S.psi)*dt;
  S.dist += v*dt;

  // guard rails
  // the rail face is at BARRIER-.45: stop the car body (width + length at its yaw angle), not just its centre
  const bodyExt = (car.wid/2+.2)*Math.abs(Math.cos(S.psi)) + (car.len/2+.1)*Math.abs(Math.sin(S.psi));
  const dLim = Math.min(LIM, BARRIER-.45-.05-bodyExt);
  if (Math.abs(S.d) >= dLim){
    const side = Math.sign(S.d), impact = v*Math.abs(Math.sin(S.psi))+v*.08;
    const lean = Math.max(-1, Math.min(1, -S.psi*side*10));    // +1 = front end against the rail, -1 = rear end
    S.d = side*dLim;
    if (S.cool<=0 && impact>2.5){
      const dmg = impact*impact*.02*Math.sqrt(1500/car.mass), end = lean<0 ? -1 : 1;
      feedback.dent(null, -side*car.wid/2, end*car.len*.42, side*.9, -end*.436, dmg);      // the corner that hit, pushed in and along the car
      crash(dmg, W.x, W.y+.5, W.z); S.cool=.5; S.psi = -side*Math.abs(S.psi)*.3 + (-side)*.08; v*=.85;
    }
    if (v>1) feedback.scrape(-side, lean, dt*Math.min(1, v/15)*1.2);
    S.scrapeT = .15; v -= 4*dt*(1+v/20);
    if (v>3) feedback.emit(1,W.x+(-Math.cos(W.H))*side*bodyExt,W.y+.3,W.z+Math.sin(W.H)*side*bodyExt,(Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4,.4,.25,0xffd070);
    S.psi *= (1-3*dt);
    v = Math.max(0,v);
  }
  S.v = v;
}

// an indicator cancels itself once you have steered into the turn and straightened up again
export function cancelIndicatorsAfterTurn(){
  const dir = S.sigR ? 1 : S.sigL ? -1 : 0;
  if (S.started && dir){ if (S.steer*dir>.45) S.sigSteer = 1; else if (S.sigSteer && S.steer*dir<.08){ S.sigL = S.sigR = false; S.sigSteer = 0; } }
  else S.sigSteer = 0;
}
