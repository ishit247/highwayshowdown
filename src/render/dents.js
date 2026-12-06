// Dents and scratches on a car's body. A hit pushes every part near it inwards by the same smooth field, so lamps,
// grille, stripes and glass move with the panel behind them; only the wheels stay. Paint wear goes into the `scuff`
// attribute, which the body paint (cars/paint.js) draws as scratches.
// Coordinates are the car's own: +x left, +y up, +z forward, metres.
import * as THREE from '../three.js';

// longest triangle edge on a car that can dent: fine where panels bend, coarse on the hidden floor, as built on the roof
const EDGE = .2, FLOOR_EDGE = .5, FLOOR_Y = .3, ROOF_Y = 1.05;
const HIT_Y = .5;                                          // bumper and rail height
const DEPTH_PER_HIT = .06, MAX_DEPTH = .3;                 // dent depth grows with the square root of the damage, that is with impact speed
const REACH = {in:.9, along:1, up:.6};                     // how far a dent spreads from the contact point
const MAX_SCRAPE = .75;

// Triangles are split in flat buffers (a crash must not stall on garbage): 3 corners of position, normal, uv.
const CORNER = 8, TRI = 3*CORNER;
const todo = new Float32Array(TRI*64);                     // stack; splitting one triangle goes about 20 deep
let out = new Float32Array(TRI*8192);                      // grows when a part needs more
// How far over its limit the edge between corners a and b of the stack is (above 1 = split it). It depends on the
// edge alone, so both triangles that share it split it at its middle and no gaps open.
function excess(a, b){
  if (todo[a+1]>ROOF_Y && todo[b+1]>ROOF_Y) return 0;
  const most = todo[a+1]<FLOOR_Y && todo[b+1]<FLOOR_Y ? FLOOR_EDGE : EDGE;
  const x = todo[a]-todo[b], y = todo[a+1]-todo[b+1], z = todo[a+2]-todo[b+2];
  return (x*x+y*y+z*z)/(most*most);
}
// Splits a part's triangles until no edge is over its limit. Leaves the corners in `out` and returns how many there are.
function tessellate(P, N, UV){
  let n = 0;
  for (let i=0;i<P.count;i+=3){
    for (let c=0;c<3;c++){
      const o = c*CORNER, v = i+c;
      todo[o] = P.getX(v); todo[o+1] = P.getY(v); todo[o+2] = P.getZ(v);
      todo[o+3] = N.getX(v); todo[o+4] = N.getY(v); todo[o+5] = N.getZ(v);
      todo[o+6] = UV ? UV.getX(v) : 0; todo[o+7] = UV ? UV.getY(v) : 0;
    }
    let top = 1;                                           // triangles on the stack
    while (top){
      const t = (top-1)*TRI, a = t, b = t+CORNER, c = b+CORNER;
      const ab = excess(a,b), bc = excess(b,c), ca = excess(c,a), worst = Math.max(ab,bc,ca);
      if (worst <= 1){
        if ((n+3)*CORNER > out.length){ const more = new Float32Array(out.length*2); more.set(out); out = more; }
        for (let k=0;k<TRI;k++) out[n*CORNER+k] = todo[t+k];
        n += 3; top--; continue;
      }
      const p = worst===ab ? a : worst===bc ? b : c, q = p===c ? a : p+CORNER;    // p-q is the edge to split
      for (let k=0;k<TRI;k++) todo[t+TRI+k] = todo[t+k];
      for (let k=0;k<CORNER;k++) todo[q+k] = todo[p+TRI+k] = (todo[p+k]+todo[q+k])/2;    // one half keeps p, the other keeps q
      top++;
    }
  }
  return n;
}

// Replaces the car's geometries (all but the wheels) with finely divided ones; done once per car.
function makeDentable(car){
  const u = car.userData, wheels = new Set(u.wheels.map(w => w.o)), parts = [];
  const open = u.hood.rotation.x; u.hood.rotation.x = 0;   // measure with the bonnet shut; the renderer sets its angle every frame
  car.updateMatrixWorld(true);
  const toCar = new THREE.Matrix4().copy(car.matrixWorld).invert();
  (function visit(o){
    if (wheels.has(o) || u.flames.includes(o) || u.npcLamps?.includes(o)) return;   // the headlight pool is light, not metal
    if (o.isMesh) parts.push(dentablePart(o, new THREE.Matrix4().multiplyMatrices(toCar, o.matrixWorld), o.material===u.body));
    o.children.forEach(visit);
  })(car);
  u.hood.rotation.x = open;
  return parts;
}
function dentablePart(mesh, toCar, painted){
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  src.applyMatrix4(toCar);
  const UV = src.attributes.uv, count = tessellate(src.attributes.position, src.attributes.normal, UV);
  const pos = new Float32Array(count*3), nor = new Float32Array(count*3), uv = new Float32Array(UV ? count*2 : 0);
  for (let i=0;i<count;i++){
    const o = i*CORNER;
    for (let k=0;k<3;k++){ pos[i*3+k] = out[o+k]; nor[i*3+k] = out[o+3+k]; }
    if (UV){ uv[i*2] = out[o+6]; uv[i*2+1] = out[o+7]; }
  }
  const geo = new THREE.BufferGeometry(), toMesh = new THREE.Matrix4().copy(toCar).invert();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(),3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor.slice(),3));
  if (UV) geo.setAttribute('uv', new THREE.BufferAttribute(uv,2));
  geo.applyMatrix4(toMesh);                                // back to the mesh's own space; pos and nor stay in car space
  if (painted){
    geo.setAttribute('rest', new THREE.BufferAttribute(pos.slice(),3));
    geo.setAttribute('scuff', new THREE.BufferAttribute(new Float32Array(count),1));
  }
  mesh.geometry.dispose(); mesh.geometry = geo;
  return {geo, pos, nor, rest: painted ? geo.attributes.rest.array : pos.slice(), count, painted, toMesh, normalToMesh: new THREE.Matrix3().getNormalMatrix(toMesh)};
}
// The player's car is made ready when it is built, so its first crash does not wait; traffic cars on their first hit.
export const partsOf = car => car.userData.dentable ||= makeDentable(car);

const p = new THREE.Vector3(), nrm = new THREE.Vector3(), grad = new THREE.Vector3();
// The car was hit at (x, z) and pushed along the unit vector (ux, uz); dmg is the damage the hit did, in health points.
export function dent(car, x, z, ux, uz, dmg){
  const parts = partsOf(car), size = Math.min(1, DEPTH_PER_HIT*Math.sqrt(dmg)/MAX_DEPTH), spread = .6+.6*size;
  const rIn = REACH.in*spread, rAlong = REACH.along*spread, rUp = REACH.up*spread;
  // repeated hits on one spot stop at MAX_DEPTH: whatever is already pushed in there is taken off this dent
  let already = 0;
  for (const g of parts) if (g.painted) for (let i=0;i<g.count*3;i+=3){
    if (Math.abs(g.rest[i]-x)<rAlong*.6 && Math.abs(g.rest[i+2]-z)<rAlong*.6)
      already = Math.max(already, (g.pos[i]-g.rest[i])*ux + (g.pos[i+2]-g.rest[i+2])*uz);
  }
  const depth = Math.min(size*MAX_DEPTH, Math.max(0, MAX_DEPTH-already)), wear = .3+.6*size;
  const near = (px,py,pz) => {                             // 1 at the contact point, 0 at the edge of the dent
    const dx = px-x, dz = pz-z, a = (dx*ux+dz*uz)/rIn, b = (dx*uz-dz*ux)/rAlong, c = (py-HIT_Y)/rUp;
    return Math.max(0, 1-a*a-b*b-c*c);
  };
  const push = (px,py,pz) => {                             // how far a point moves; the sines crease the metal
    const k = near(px,py,pz), b = (px-x)*uz-(pz-z)*ux;
    return k && depth*k*k*(1+.3*Math.sin(b*11+x*5+z*3)*Math.sin(py*13+b*4));
  };
  breakLamps(car.userData, near, dmg);
  const E = .01;
  for (const g of parts){
    const P = g.geo.attributes.position, N = g.geo.attributes.normal; let moved = false;
    for (let i=0;i<g.count;i++){
      const j = i*3, px = g.pos[j], py = g.pos[j+1], pz = g.pos[j+2], k = near(px,py,pz);
      if (!k) continue;
      moved = true;
      const w = push(px,py,pz);
      // the point moves by u*w, so its normal turns by the inverse transpose of (I + u grad(w)), which has this closed form
      grad.set(push(px+E,py,pz)-w, push(px,py+E,pz)-w, push(px,py,pz+E)-w).divideScalar(E);
      nrm.fromArray(g.nor, j);
      nrm.addScaledVector(grad, -(nrm.x*ux+nrm.z*uz)/(1+grad.x*ux+grad.z*uz)).normalize().toArray(g.nor, j);
      p.set(px+ux*w, py, pz+uz*w).toArray(g.pos, j);
      p.applyMatrix4(g.toMesh); P.setXYZ(i, p.x, p.y, p.z);
      nrm.applyMatrix3(g.normalToMesh).normalize(); N.setXYZ(i, nrm.x, nrm.y, nrm.z);
      if (g.painted){ const s = g.geo.attributes.scuff.array; s[i] = Math.min(1, s[i]+wear*k*k); }
    }
    if (!moved) continue;
    P.needsUpdate = N.needsUpdate = true;
    if (g.painted) g.geo.attributes.scuff.needsUpdate = true;
  }
}

// Lamps break under hits near them: each takes the hit's damage weighted by how close it sat to the dent, and goes
// out past LAMP_BREAK. lampOut is [left, right] (+x side first); render/headlights.js reads it, both out darkens the glass.
const LAMP_BREAK = 10, LAMP_IN = .34, DEAD_GLASS = 0x2a2a26;   // health points; lamp centre this far in from the body side
function breakLamps(u, near, dmg){
  u.lampHit ||= [0, 0]; u.lampOut ||= [false, false];
  for (let s=0;s<2;s++){
    u.lampHit[s] += dmg*near((s ? -1 : 1)*(u.wid/2-LAMP_IN), HIT_Y, u.len/2);
    if (u.lampHit[s] >= LAMP_BREAK) u.lampOut[s] = true;
  }
  if (u.lampOut[0] && u.lampOut[1]) u.head.color.setHex(DEAD_GLASS);
  // the tail lamps share one material (one band across the back on some cars), so they go out together: tailOut,
  // read by render/frame.js, which then lights neither tail nor brake lamps
  u.tailHit = (u.tailHit || 0) + dmg*Math.max(near(u.wid/2-LAMP_IN, HIT_Y, -u.len/2), near(-(u.wid/2-LAMP_IN), HIT_Y, -u.len/2), near(0, HIT_Y, -u.len/2));
  if (u.tailHit >= LAMP_BREAK) u.tailOut = true;
}

// The car slides along a rail on one side (side: +1 left, -1 right). lean: +1 front end against it, -1 rear end, 0 flat along it.
export function scrape(car, side, lean, amount){
  const {wid, len} = car.userData;
  for (const g of partsOf(car)) if (g.painted){
    const s = g.geo.attributes.scuff; let worn = false;
    for (let i=0;i<g.count;i++){
      const x = g.rest[i*3]*side, h = Math.abs(g.rest[i*3+1]-HIT_Y)/.2;
      if (x<wid/2-.1 || h>=1 || s.array[i]>=MAX_SCRAPE) continue;
      const end = Math.max(0, Math.min(1, .6+lean*g.rest[i*3+2]/(len/2)));
      s.array[i] = Math.min(MAX_SCRAPE, s.array[i]+amount*(1-h*h)*end); worn = true;
    }
    if (worn) s.needsUpdate = true;
  }
}
