// Police helicopters (`helis` in sim/police.js): a pool of meshes built once and placed over the road each frame, each
// with a searchlight cone and the pool of light it throws on the road. Visual only: sim/police.js decides whether the
// light has the player.
import * as THREE from '../three.js';
import { scene } from './scene.js';
import { trackAt, slopeAt, inTunnel } from '../world/road.js';
import { helis } from '../sim/police.js';
import { S } from '../state.js';

const HELI_POOL = 2;                     // the most helicopters a chase sends (five stars in sim/police.js)
const HEIGHT_M = 34;                     // flying height above the road
const ROTOR_RAD_S = 30, TAIL_ROTOR_RAD_S = 70;
const TILT_RAD = .14, TILT_SPEED = 60;   // nose down by up to 0.14 rad, fully at 60 m/s
const CONE_ALPHA = [.04, .16], SPOT_ALPHA = [.12, .42];   // [day, night] opacity of the beam and of its pool on the road

const navy = new THREE.MeshLambertMaterial({color:0x1d2a44}), white = new THREE.MeshLambertMaterial({color:0xe9edf2});
const dark = new THREE.MeshLambertMaterial({color:0x111216});
const glass = new THREE.MeshPhongMaterial({color:0x0f1a26, shininess:90, specular:0x223344});
const beacon = new THREE.MeshBasicMaterial({color:0xff2020});
const beam = () => new THREE.MeshBasicMaterial({color:0xfff1c4, transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending});
const coneMat = beam(), spotMat = beam();
coneMat.side = THREE.FrontSide;   // seen from outside only: a camera inside the beam would see its far wall wash over the whole view
spotMat.polygonOffset = true; spotMat.polygonOffsetFactor = -4; spotMat.polygonOffsetUnits = -4;   // drawn over the road it lies on

const G = {
  hull: new THREE.SphereGeometry(1, 18, 12),
  boom: new THREE.CylinderGeometry(.16, .34, 5, 10).rotateX(Math.PI/2),
  fin: new THREE.BoxGeometry(.08, 1.1, .7),
  blade: new THREE.BoxGeometry(10, .05, .26),
  tailBlade: new THREE.BoxGeometry(.04, 1.4, .12),
  mast: new THREE.CylinderGeometry(.08, .08, .5, 8),
  skid: new THREE.BoxGeometry(.08, .08, 3.2),
  strut: new THREE.BoxGeometry(.06, .7, .06),
  lamp: new THREE.BoxGeometry(.14, .14, .14),
  cone: new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -.5, 0),   // apex at the origin, a radius-1 base 1 below
  spot: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI/2),
};

function part(g, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1){ const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; }

// One helicopter: +z forward like a car. Navy body with a white belly band, glass nose, tail boom and fin, skids.
function buildHeli(){
  const g = new THREE.Group();
  part(g, G.hull, navy, 0, 0, 0, 1.25, 1.15, 2.4);
  part(g, G.hull, white, 0, -.35, -.1, 1.27, .6, 2.3);
  part(g, G.hull, glass, 0, .15, 1.15, 1.0, .9, 1.4);
  part(g, G.boom, navy, 0, .35, -3.7);
  part(g, G.fin, navy, 0, .85, -6.1);
  part(g, G.mast, dark, 0, 1.3, 0);
  part(g, G.lamp, beacon, 0, 1.45, -6.1);
  for (const sx of [-1, 1]){
    part(g, G.skid, dark, sx*.95, -1.55, .1);
    for (const z of [-.7, .9]) part(g, G.strut, dark, sx*.9, -1.2, z);
  }
  const rotor = new THREE.Group(); rotor.position.set(0, 1.55, 0); g.add(rotor);
  part(rotor, G.blade, dark, 0, 0, 0); part(rotor, G.blade, dark, 0, 0, 0).rotation.y = Math.PI/2;
  const tail = new THREE.Group(); tail.position.set(.14, .85, -6.1); g.add(tail);
  part(tail, G.tailBlade, dark, 0, 0, 0);
  const cone = new THREE.Mesh(G.cone, coneMat), spot = new THREE.Mesh(G.spot, spotMat);
  scene.add(g, cone, spot);
  return {g, rotor, tail, cone, spot};
}
const pool = Array.from({length:HELI_POOL}, buildHeli);

export function updateHelis(dt){
  coneMat.opacity = CONE_ALPHA[0] + (CONE_ALPHA[1]-CONE_ALPHA[0])*S.dark;
  spotMat.opacity = SPOT_ALPHA[0] + (SPOT_ALPHA[1]-SPOT_ALPHA[0])*S.dark;
  pool.forEach((m, i) => {
    const h = helis[i], on = !!h && S.started;
    m.g.visible = on;
    const lit = on && h.sight > 0 && !inTunnel(h.s, 10);   // no light through a tunnel roof
    m.cone.visible = m.spot.visible = lit;
    if (!on) return;
    const p = trackAt(h.s), x = p.x - Math.cos(p.H)*h.d, z = p.z + Math.sin(p.H)*h.d;
    m.g.position.set(x, p.y + HEIGHT_M, z);
    m.g.rotation.set(TILT_RAD*Math.min(1, h.v/TILT_SPEED), p.H, 0, 'YXZ');
    m.rotor.rotation.y += ROTOR_RAD_S*dt; m.tail.rotation.x += TAIL_ROTOR_RAD_S*dt;
    if (!lit) return;
    m.cone.position.set(x, p.y + HEIGHT_M - 1, z); m.cone.scale.set(h.sight, HEIGHT_M - 1, h.sight);
    m.spot.position.set(x, p.y + .08, z); m.spot.scale.set(h.sight, 1, h.sight);
    m.spot.rotation.set(-Math.atan(slopeAt(h.s)), p.H, 0, 'YXZ');          // lies on the hill as the road does
  });
}
