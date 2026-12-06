// Headlights (L: off -> wide beam -> focused beam -> off).
// Road and grass are unlit materials, so the beam is drawn as light cones and a glow pool on the road,
// plus real spot lights so traffic and scenery objects get lit.
import * as THREE from '../three.js';
import { scene } from './scene.js';
import { radTex } from './effects.js';
import { placeOn } from '../world/road.js';
import { S, W, car } from '../state.js';

const HL = (function(){
  const g = new THREE.Group(); scene.add(g);
  const geo = new THREE.ConeGeometry(1,1,28,1,true); geo.translate(0,-.5,0); geo.rotateX(-Math.PI/2);   // apex at origin, opens toward +z
  const pos = geo.attributes.position, col = new Float32Array(pos.count*3);
  for (let i=0;i<pos.count;i++){ const t = pos.getZ(i), ramp = Math.min(1,t/.18), v = Math.pow(1-t,1.8)*ramp*ramp*(3-2*ramp); col[i*3]=v; col[i*3+1]=v*.95; col[i*3+2]=v*.78; }
  geo.setAttribute('color', new THREE.BufferAttribute(col,3));
  const coneMat = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:.22, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide});
  const cones = [0,1,2,3,4,5].map(()=>{ const m = new THREE.Mesh(geo, coneMat); m.visible=false; m.frustumCulled=false; g.add(m); return m; });   // 3 layers per lamp
  const poolG = new THREE.Object3D(); scene.add(poolG);
  const poolMat = new THREE.MeshBasicMaterial({map:radTex('rgba(255,240,190,1)','rgba(255,240,190,0)'), transparent:true, opacity:.4, blending:THREE.AdditiveBlending, depthWrite:false});
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1,1), poolMat); pool.rotation.x = -Math.PI/2; pool.position.y = .06; pool.visible=false; poolG.add(pool);
  // On a wet road the beam also leaves long thin reflections stretched along the road; they fade out towards every edge
  // of the pool, so they only ever show inside the beam.
  const glintTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
    for (let i=0;i<26;i++){
      const sx = 8+Math.random()*112, w = 1.5+Math.random()*4, y0 = Math.random()*120, len = 90+Math.random()*130;
      const g = x.createLinearGradient(0,y0,0,y0+len); g.addColorStop(0,'rgba(255,236,190,0)'); g.addColorStop(.5,`rgba(255,236,190,${.25+Math.random()*.45})`); g.addColorStop(1,'rgba(255,236,190,0)');
      x.fillStyle = g; x.fillRect(sx-w/2, y0, w, len);
    }
    x.globalCompositeOperation = 'destination-in';
    const m = x.createRadialGradient(64,128,0,64,128,128); m.addColorStop(0,'#fff'); m.addColorStop(.6,'rgba(255,255,255,.6)'); m.addColorStop(1,'rgba(255,255,255,0)');
    x.setTransform(.5,0,0,1,32,0); x.fillStyle = m; x.fillRect(0,0,256,256);          // squashed to an ellipse that fits the 128 x 256 canvas
    const t = THREE.canvasTexture(c); return t;
  })();
  const glintMat = new THREE.MeshBasicMaterial({map:glintTex, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false});
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(1,1), glintMat); glint.rotation.x = -Math.PI/2; glint.position.y = .08; glint.visible = false; poolG.add(glint);
  const glowTex = radTex('rgba(255,246,210,1)','rgba(255,246,210,0)');
  const glows = [0,1].map(()=>{ const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, opacity:.8})); sp.visible=false; scene.add(sp); return sp; });
  const spots = [0,1].map(()=>{ const l = new THREE.SpotLight(0xfff0cc, 0, 60, .6, .6, 1); scene.add(l, l.target); return l; });
  return {cones, poolG, pool, poolMat, glint, glintMat, glows, spots};
})();
// Traffic headlights: no real lights (one spot light per car would cost too much), just a glow on each lamp and a
// soft pool on the road ahead, both children of the car's mesh and faded in with the dark. Shared by every car.
const NPC_GLOW_M = .9, NPC_POOL = {ahead:10, wid:6, len:18}, NPC_GLOW_A = .85, NPC_POOL_A = .28;
const npcGlowMat = new THREE.SpriteMaterial({map:radTex('rgba(255,246,210,1)','rgba(255,246,210,0)'), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false});
const npcPoolMat = new THREE.MeshBasicMaterial({map:radTex('rgba(255,240,190,1)','rgba(255,240,190,0)'), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false});
const npcPoolGeo = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
export function addNpcLamps(mesh, sp){
  const lamps = [-1, 1].map(sx => {
    const gl = new THREE.Sprite(npcGlowMat);
    gl.position.set(sx*(sp.wid/2-.34), sp.bodyH*.56+.22, sp.len/2+.15); gl.scale.setScalar(NPC_GLOW_M); return gl;
  });
  const pool = new THREE.Mesh(npcPoolGeo, npcPoolMat);
  pool.position.set(0, .06, sp.len/2+NPC_POOL.ahead); pool.scale.set(NPC_POOL.wid, 1, NPC_POOL.len);
  lamps.push(pool); mesh.add(...lamps); mesh.userData.npcLamps = lamps;
}
// lamps smashed in a crash (render/dents.js) stop glowing; the pool goes with the last one
export function showNpcLamps(mesh){
  const out = mesh.userData.lampOut, l = mesh.userData.npcLamps;
  if (!out) return;
  l[0].visible = !out[1]; l[1].visible = !out[0]; l[2].visible = !(out[0] && out[1]);   // l[0] sits on the -x (right) side
}
// Police light bar: a red and a blue glow over its two halves, flashed with them by render/frame.js (setBar). Their
// own materials, as each car flashes on its own; brighter in the dark, as the headlamp glows are.
const BAR_GLOW_M = 1.5, BAR_GLOW_DAY = .3, BAR_GLOW_NIGHT = 1;
const barTex = radTex('rgba(255,255,255,1)','rgba(255,255,255,0)');
function barGlow(lamp, color){
  const mat = new THREE.SpriteMaterial({map:barTex, color, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, opacity:0});
  const sp = new THREE.Sprite(mat); sp.scale.setScalar(BAR_GLOW_M); lamp.add(sp); return mat;
}
export function addBarGlow(mesh){ const b = mesh.userData.bar; b.glow = {red:barGlow(b.redLamp, 0xff2a2a), blue:barGlow(b.blueLamp, 0x3a6cff)}; }
export const barGlowStrength = () => BAR_GLOW_DAY + (BAR_GLOW_NIGHT-BAR_GLOW_DAY)*S.dark;

// the shared parts must outlive the car: taken off before its mesh is disposed (a sprite's quad is shared by all sprites)
export function dropNpcLamps(mesh){
  const u = mesh.userData; mesh.remove(...u.npcLamps);
  if (u.bar) for (const lamp of [u.bar.redLamp, u.bar.blueLamp]){ lamp.children[0].material.dispose(); lamp.clear(); }
}
export function updateNpcLamps(){
  const k = Math.max(0, (S.dark-.35)/.65);                              // on from dusk: none in daylight
  npcGlowMat.visible = npcPoolMat.visible = k > 0;
  npcGlowMat.opacity = NPC_GLOW_A*k; npcPoolMat.opacity = NPC_POOL_A*k;
}

const _hv = new THREE.Vector3();
// out: [left, right] lamps smashed in a crash (render/dents.js), or undefined while the car is whole
export function updateHeadlights(Hc, sl, out){
  const mode = S.started ? S.lights : 0, focus = mode===2, lit = [mode>0 && !out?.[0], mode>0 && !out?.[1]], on = lit[0] || lit[1];
  const fx = Math.sin(Hc), fz = Math.cos(Hc), rx = -Math.cos(Hc), rz = Math.sin(Hc);
  const P = focus ? {pitch:.03, len:115, rad:3.4, cone:.3,  spotA:.16, spotI:2.8, spotD:140, tgt:60, poolD:58, poolW:5, poolL:96, poolO:.62, glow:.55}
                  : {pitch:.10, len:30, rad:11,  cone:.15, spotA:.62, spotI:1.5, spotD:55,  tgt:20, poolD:22, poolW:13,  poolL:26, poolO:.32, glow:.42};
  const lamp = W.y + car.bodyH*.56 + .22;
  for (let i=0;i<2;i++){
    const sx = i ? 1 : -1, off = car.kind==='super' ? car.wid/2-.19 : car.wid/2-.34, fwd = car.len/2-.1;
    const lx = W.x + fx*fwd + rx*sx*off, lz = W.z + fz*fwd + rz*sx*off;
    const gl = HL.glows[i], sp = HL.spots[i], showFX = lit[i] && S.cam!=='fp';   // i = 0 is the left lamp (sx -1: rx points right)
    gl.visible = showFX;
    for (let j=0;j<3;j++){
      const c = HL.cones[i*3+j]; c.visible = showFX;
      if (!showFX) continue;
      const k = [1,.62,.32][j];
      c.position.set(lx,lamp,lz); _hv.set(lx+fx, lamp+sl-P.pitch, lz+fz); c.lookAt(_hv); c.scale.set(P.rad*k,P.rad*k,P.len);
    }
    HL.cones[0].material.opacity = P.cone;
    if (!lit[i]){ sp.intensity = 0; continue; }
    gl.position.set(lx+fx*.2,lamp,lz+fz*.2); gl.scale.setScalar(P.glow);
    sp.position.set(lx,lamp,lz); sp.target.position.set(lx+fx*P.tgt, lamp+(sl-P.pitch)*P.tgt, lz+fz*P.tgt);
    sp.angle = P.spotA; sp.intensity = P.spotI*Math.PI; sp.distance = P.spotD;
  }
  HL.pool.visible = on;
  const share = (lit[0] + lit[1])/2;                                                    // one lamp left lights half as much
  if (on){ placeOn(HL.poolG, S.s+P.poolD, S.d, S.psi); HL.pool.scale.set(P.poolW, P.poolL, 1); HL.poolMat.opacity = P.poolO*share; }
  const wet = S.rain*(1-S.mist)*S.dark;                                                // reflections need rain and a dark sky
  HL.glint.visible = on && wet > .02;
  if (HL.glint.visible){ HL.glint.scale.set(P.poolW*.9, P.poolL*1.25, 1); HL.glintMat.opacity = .75*wet*share; }
}
