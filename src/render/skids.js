// Black marks the player's rear tyres leave on the road, and the smoke they give off. How hard the tyres slide is
// S.skid, decided in sim/driving.js. The marks are one mesh: a ring of quads in which new marks replace the oldest.
import * as THREE from '../three.js';
import { scene } from './scene.js';
import { emit } from './effects.js';
import { trackAt } from '../world/road.js';
import { S, W } from '../state.js';

const QUADS = 1200, STEP_M = .4, JUMP_M = 5, HALF_W_M = .11, LIFT_M = .012;   // a move longer than JUMP_M is a jump, not a slide
const SMOKE_FROM = .5, PUFFS_PER_S = 16;                                      // lighter slides leave marks but no smoke
const pos = new THREE.BufferAttribute(new Float32Array(QUADS*4*3), 3), col = new THREE.BufferAttribute(new Float32Array(QUADS*4*4), 4);
const geo = new THREE.BufferGeometry(), index = new Uint16Array(QUADS*6);
for (let q = 0; q < QUADS; q++) index.set([q*4, q*4+1, q*4+2, q*4+1, q*4+3, q*4+2], q*6);
geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.setAttribute('position', pos); geo.setAttribute('color', col);   // colours stay 0, 0, 0 (black even at night); only the opacity is written
const marks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide,
  polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4}));       // drawn just above the road without flickering into it
marks.name = 'skidMarks'; marks.frustumCulled = false; scene.add(marks);

let laid = 0;                                                                 // quads written since the run started
const trails = [0, 1].map(() => ({on:false, x:0, y:0, z:0, lx:0, lz:0, rx:0, rz:0, a:0}));   // per rear wheel: where its last quad ended
export function clearSkids(){ laid = 0; geo.setDrawRange(0, 0); for (const t of trails) t.on = false; }
clearSkids();

// Continue wheel trail t to (x, y, z) with opacity a. The first point of a slide only starts the trail.
function extend(t, x, y, z, a){
  const dx = x - t.x, dz = z - t.z, len = Math.hypot(dx, dz);
  if (t.on && len < STEP_M) return;
  const joined = t.on && len < JUMP_M;
  if (joined){
    const nx = -dz/len*HALF_W_M, nz = dx/len*HALF_W_M, v = (laid % QUADS)*4;
    if (!t.a){ t.lx = t.x + nx; t.lz = t.z + nz; t.rx = t.x - nx; t.rz = t.z - nz; }           // first quad: square to the slide, fading in
    pos.setXYZ(v, t.lx, t.y, t.lz); pos.setXYZ(v+1, t.rx, t.y, t.rz);
    t.lx = x + nx; t.lz = z + nz; t.rx = x - nx; t.rz = z - nz;
    pos.setXYZ(v+2, t.lx, y, t.lz); pos.setXYZ(v+3, t.rx, y, t.rz);
    col.setW(v, t.a); col.setW(v+1, t.a); col.setW(v+2, a); col.setW(v+3, a);
    pos.addUpdateRange(v*3, 12); col.addUpdateRange(v*4, 16); pos.needsUpdate = col.needsUpdate = true;
    laid++; geo.setDrawRange(0, Math.min(laid, QUADS)*6);
  }
  t.on = true; t.x = x; t.y = y; t.z = z; t.a = joined ? a : 0;
}

export function updateSkids(dt, wheels){
  const a = S.skid*.75*(1 - .7*S.rain), smoke = Math.max(0, S.skid - SMOKE_FROM)/(1 - SMOKE_FROM)*(1 - S.rain);   // a wet road hardly marks, and cools the tyres
  const cos = Math.cos(S.psi), sin = Math.sin(S.psi);
  let i = 0;
  for (const w of wheels){
    if (w.front) continue;
    const t = trails[i++];
    if (!S.skid){ t.on = false; continue; }
    const left = w.o.position.x, ahead = w.o.position.z, d = S.d - ahead*sin - left*cos, p = trackAt(S.s + ahead*cos - left*sin);
    const x = p.x - Math.cos(p.H)*d, z = p.z + Math.sin(p.H)*d;
    extend(t, x, p.y + LIFT_M, z, a);
    if (Math.random() < dt*PUFFS_PER_S*smoke){
      const grey = Math.round(225*(1 - .8*S.dark));                           // sprites ignore the lights, so night dims them here
      emit(0, x, p.y + .25, z, W.fx*S.v*.25 + (Math.random()-.5)*1.5, .5 + Math.random()*.7, W.fz*S.v*.25 + (Math.random()-.5)*1.5, .9 + Math.random()*.6, .6, grey*0x010101);
    }
  }
}
