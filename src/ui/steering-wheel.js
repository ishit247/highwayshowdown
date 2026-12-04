// The driver's arms, hands and steering wheel in the cockpit view. One wheel per car: car.cabin.wheel and car.cabin.hands.
import { S, car } from '../state.js';
import { D2R, ang, rr, disc, label, lit, fillTexture } from './draw.js';

const HAND = 72*D2R;                                                     // hands sit this far round the rim from the top
const FLAT_TOP = .37, FLAT_BOTTOM = .62;                                  // half angles of the straight parts of a rim that is not round

function rimPath(c,R,shape){
  const down = Math.PI/2;
  c.beginPath();
  if (shape==='round') c.arc(0,0,R,0,7);
  else if (shape==='flat'){ c.arc(0,0,R,down+FLAT_BOTTOM,down-FLAT_BOTTOM+2*Math.PI); c.closePath(); }
  else { c.arc(0,0,R,-down+FLAT_TOP,down-FLAT_BOTTOM); c.arc(0,0,R,down+FLAT_BOTTOM,3*down-FLAT_TOP); c.closePath(); }
}

// A bar from the hub to the rim, w0 wide at the hub and w1 at the rim.
function spoke(c,a,R,w0,w1){
  c.save(); c.rotate(a*D2R); c.beginPath(); c.moveTo(-w0/2,0); c.lineTo(-w1/2,-R); c.lineTo(w1/2,-R); c.lineTo(w0/2,0); c.closePath(); c.fill(); c.restore();
}
function inlay(c,a,r0,r1,w){                                             // a thin strip along a spoke, from radius r0 to r1
  c.save(); c.rotate(a*D2R); rr(c,-w/2,-r1,w,r1-r0,Math.min(w,r1-r0)*.3); c.fill(); c.restore();
}
function buttons(c,H,R,color){                                           // cruise and volume buttons on the side spokes
  c.fillStyle=color;
  for (const sd of [-1,1]) for (let i=0;i<2;i++){ rr(c,sd*R*.6-H*.022,-H*.018+i*H*.026,H*.044,H*.019,H*.006); c.fill(); }
}

// Each entry draws the spokes and the hub, in a frame that turns with the wheel.
const SPOKES = {
  three(c,H,R,cab){
    c.fillStyle=lit('#22252a'); spoke(c,-92,R,H*.1,H*.06); spoke(c,92,R,H*.1,H*.06); spoke(c,180,R,H*.09,H*.065);
    c.fillStyle=lit(cab.metal); for (const a of [-92,92,180]) inlay(c,a,R*.78,R*.88,H*.012);
    buttons(c,H,R,lit('#454a52'));
    disc(c,0,0,R*.36); c.fillStyle=lit('#2b2f35'); c.fill(); c.strokeStyle=lit(cab.accent); c.lineWidth=H*.004; c.stroke();
    label(c,cab.wheel.badge,0,0,H*.022,lit('#d5d9df'));
  },
  four(c,H,R,cab){
    c.fillStyle=lit(cab.wheel.rim); for (const a of [-84,84,-142,142]) spoke(c,a,R,H*.1,H*.05);
    c.fillStyle=lit(cab.metal); for (const a of [-84,84]) inlay(c,a,R*.42,R*.88,H*.006);
    buttons(c,H,R,lit('#6b5440'));
    rr(c,-R*.44,-R*.25,R*.88,R*.62,R*.2); c.fillStyle=lit('#4a3728'); c.fill();
    c.strokeStyle=lit(cab.stitch); c.lineWidth=H*.0025; c.setLineDash([H*.008,H*.005]); c.stroke(); c.setLineDash([]);
    label(c,cab.wheel.badge,0,R*.04,H*.02,lit(cab.metal));
  },
  drilled(c,H,R,cab){                                                    // bare metal spokes with round holes
    for (const a of [-90,90,180]){
      c.fillStyle=lit(cab.metal); spoke(c,a,R*.97,H*.062,H*.05);
      c.fillStyle=lit('#1a1b1d'); for (let i=0;i<4;i++){ const [x,y]=ang(a,R*(.42+i*.135)); disc(c,x,y,H*(.0155-i*.0018)); c.fill(); }
    }
    disc(c,0,0,R*.28); c.fillStyle=lit('#c3c8ce'); c.fill();
    disc(c,0,0,R*.235); c.fillStyle=lit('#141416'); c.fill();
    c.fillStyle=lit('#6d727a'); for (let i=0;i<6;i++){ const [x,y]=ang(i*60+30,R*.258); disc(c,x,y,H*.0035); c.fill(); }
    label(c,cab.wheel.badge,0,0,H*.036,lit('#e0392f'));
  },
  sport(c,H,R,cab){
    c.fillStyle=lit(cab.metal); for (const sd of [-1,1]){ rr(c,sd*R*.74-H*.016,-R*.42,H*.032,R*.36,H*.012); c.fill(); }      // shift paddles behind the spokes
    c.fillStyle=lit('#202126'); for (const a of [-88,88]) spoke(c,a,R,H*.08,H*.044); for (const a of [160,200]) spoke(c,a,R*.88,H*.05,H*.026);
    c.fillStyle=lit(cab.metal); for (const a of [-88,88]) inlay(c,a,R*.4,R*.9,H*.007);
    disc(c,R*.3,R*.34,H*.02); c.fillStyle=lit('#a8322a'); c.fill();                                                          // drive-mode knob
    disc(c,0,0,R*.27); c.fillStyle=lit('#26272c'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.005; c.stroke();
    label(c,cab.wheel.badge,0,0,H*.04,lit(cab.metal));
  },
  race(c,H,R,cab){                                                       // a wide carbon plate with coloured buttons
    c.beginPath(); c.moveTo(-R*.95,-R*.1); c.lineTo(-R*.4,-R*.22); c.lineTo(R*.4,-R*.22); c.lineTo(R*.95,-R*.1);
    c.lineTo(R*.92,R*.2); c.lineTo(R*.5,R*.42); c.lineTo(R*.42,R*.8); c.lineTo(-R*.42,R*.8); c.lineTo(-R*.5,R*.42); c.lineTo(-R*.92,R*.2); c.closePath();
    fillTexture(c,'carbon'); c.strokeStyle=lit('#59636f'); c.lineWidth=H*.003; c.stroke();
    ['#d8352b','#e2b21f','#2fa65a','#2f7fd0'].forEach((col,i)=>{
      disc(c,(i<2?-1:1)*R*.56,-R*.045+(i%2)*R*.2,H*.0155); c.fillStyle=lit(col); c.fill(); c.strokeStyle=lit('#0a0b0d'); c.lineWidth=H*.004; c.stroke(); });
    disc(c,0,R*.07,R*.2); c.fillStyle=lit('#1b2027'); c.fill(); c.strokeStyle=lit(cab.accent); c.lineWidth=H*.004; c.stroke();
    label(c,cab.wheel.badge,0,R*.075,H*.034,lit('#dfe8f1'));
  },
};

function shiftLights(c,H,y){                                             // green, yellow, red along the top of the rim as the engine nears the redline
  const on = Math.floor((S.rpm/1000/car.redline - .55)/.45*10);
  for (let i=0;i<10;i++){
    c.fillStyle = i<on ? (i<4 ? '#3dff72' : i<7 ? '#ffd23a' : '#ff3b2a') : '#2a3038';
    rr(c,(i-4.5)*H*.02-H*.007,y-H*.005,H*.014,H*.01,H*.003); c.fill();
  }
}

function drawRim(c,H,R,cab){
  const w = cab.wheel, top = w.shape==='squared' ? -R*Math.cos(FLAT_TOP) : -R;
  c.lineJoin='round'; c.lineCap='butt';
  c.lineWidth=H*.055; c.strokeStyle=lit(w.rim); rimPath(c,R,w.shape); c.stroke();
  if (w.spokes==='four'){                                                // polished wood on the upper part of the rim
    const up = -Math.PI/2, half = 40*D2R;
    c.lineWidth=H*.05; c.strokeStyle=lit('#74441f'); c.beginPath(); c.arc(0,0,R,up-half,up+half); c.stroke();
    c.lineWidth=H*.004; c.strokeStyle=lit(cab.metal); for (const a of [-40,40]){ const [x0,y0]=ang(a,R-H*.026), [x1,y1]=ang(a,R+H*.026); c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke(); }
  }
  c.lineWidth=H*.007; c.strokeStyle='rgba(255,255,255,.14)'; rimPath(c,R+H*.016,w.shape); c.stroke();
  c.lineWidth=H*.004; c.strokeStyle=lit(w.stitch); c.setLineDash([H*.01,H*.008]); rimPath(c,R-H*.016,w.shape); c.stroke(); c.setLineDash([]);
  if (w.spokes==='sport' || w.spokes==='drilled'){ c.fillStyle=lit(cab.stitch); c.fillRect(-H*.009,top-H*.0275,H*.018,H*.055); }   // straight-ahead mark
  if (w.spokes==='race') shiftLights(c,H,top);
}

function drawHand(c,H,a,glove){          // local frame: x = along rim, -y = outward
  const skin=lit(glove||'#c98e66'), alt=lit(glove||'#c28760');
  c.save(); c.rotate(a);
  c.fillStyle=skin; rr(c,-H*.04,-H*.075,H*.08,H*.085,H*.03); c.fill();           // back of hand
  c.fillStyle=glove?'rgba(255,255,255,.1)':'rgba(255,230,200,.18)'; rr(c,-H*.03,-H*.068,H*.05,H*.03,H*.015); c.fill();
  c.strokeStyle=glove?'rgba(0,0,0,.5)':'rgba(90,45,25,.6)'; c.lineWidth=1.5;
  for (let i=0;i<4;i++){                                                          // fingers wrapped round the rim
    const x=-H*.036+i*H*.0245;
    c.fillStyle=i%2?alt:skin; rr(c,x,-H*.012,H*.022,H*.088,H*.011); c.fill(); if (glove) c.stroke();
    c.beginPath(); c.moveTo(x+H*.002,H*.03); c.lineTo(x+H*.02,H*.03); c.stroke();
  }
  c.fillStyle=lit(glove||'#d6a07a'); c.beginPath(); c.ellipse(H*.052,-H*.03,H*.014,H*.032,.35,0,7); c.fill(); if (glove) c.stroke();   // thumb
  c.restore();
}

function drawArms(c,H,cx,cy,R,rot,hands){
  const sleeve = lit(hands.sleeve);
  c.lineCap='round';
  for (const sd of [-1,1]){
    const t = sd*HAND+rot, hx = cx+Math.sin(t)*R, hy = cy-Math.cos(t)*R, ex = cx+sd*H*.72, ey = H*1.15;
    const g = c.createLinearGradient(hx,hy,ex,ey);
    g.addColorStop(0,lit('#c98e66')); g.addColorStop(hands.cuff,lit('#b97d58')); g.addColorStop(hands.cuff+.02,sleeve); g.addColorStop(1,sleeve);
    c.strokeStyle=g; c.lineWidth=H*.1; c.beginPath(); c.moveTo(hx+sd*H*.01,hy+H*.02); c.lineTo(ex,ey); c.stroke();
  }
}

export function drawSteering(c,H,cx,cy){
  const cab = car.cabin, R = H*.30, rot = S.steer*1.45;
  drawArms(c,H,cx,cy,R,rot,cab.hands);
  c.save(); c.translate(cx,cy); c.rotate(rot);
  SPOKES[cab.wheel.spokes](c,H,R,cab);
  drawRim(c,H,R,cab);
  for (const sd of [-1,1]){ c.save(); c.translate(Math.sin(sd*HAND)*R,-Math.cos(sd*HAND)*R); drawHand(c,H,sd*HAND,cab.hands.glove); c.restore(); }
  c.restore();
}
