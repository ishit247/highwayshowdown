// The 2D cockpit: cabin shell, doors, mirrors, windscreen cracks and dashboard, in the materials and parts of car.cabin.
// Sizes are shares of the window height H. Controls are placed from the middle of the window (cx), so they stay together on any window shape.
import { S, car, look } from '../state.js';
import { D2R, ang, rr, disc, label, lit, fillTexture } from './draw.js';
import { drawGauge } from './gauges.js';
import { drawSteering } from './steering-wheel.js';

const DASH_Y = .52, SILL_Y = .47, DOOR = 1.25;       // dash top, window sill, length of a door
const bodyColor = () => '#'+car.color.toString(16).padStart(6,'0');

function fillTrim(c,cab){ if (cab.trim==='paint'){ c.fillStyle=lit(bodyColor()); c.fill(); } else fillTexture(c,cab.trim); }
function stitchLine(c,H,cab){                         // strokes the current path as a seam
  if (!cab.stitch) return;
  c.strokeStyle=lit(cab.stitch); c.lineWidth=H*.003; c.setLineDash([H*.011,H*.007]); c.stroke(); c.setLineDash([]);
}

/* ---- cabin shell (window openings stay transparent) ---- */
function drawDoor(c,H,cab){                           // local frame: x = 0 at the end of the dash, growing towards the back of the car
  const y = H*SILL_Y, L = H*DOOR;
  const band = (y0,y1) => { c.beginPath(); c.moveTo(0,y+H*y0); c.quadraticCurveTo(L*.5,y+H*(y0-.06),L,y+H*y0); c.lineTo(L,y+H*y1); c.quadraticCurveTo(L*.5,y+H*(y1-.06),0,y+H*y1); c.closePath(); };
  const g=c.createLinearGradient(0,y,0,y+H*.6); g.addColorStop(0,lit(cab.upper)); g.addColorStop(1,lit('#0b0b0d'));
  c.fillStyle=g; c.fillRect(0,y,L,6*H);
  band(.2,.46); c.fillStyle=lit(cab.lower); c.fill();
  band(.215,.445); stitchLine(c,H,cab);
  band(.14,.185); fillTrim(c,cab);
  c.strokeStyle='rgba(255,255,255,.16)'; c.lineWidth=2; c.beginPath(); c.moveTo(0,y); c.lineTo(L,y); c.stroke();
  c.fillStyle=lit(cab.metal); rr(c,H*.62,y+H*.04,H*.2,H*.03,H*.014); c.fill();                           // door handle
  c.fillStyle=lit(cab.console); rr(c,H*.14,y+H*.28,H*.98,H*.1,H*.04); c.fill();                          // armrest and window switches
  c.fillStyle=lit('#4a4d54'); for (let i=0;i<3;i++){ rr(c,H*(.2+i*.065),y+H*.3,H*.048,H*.035,H*.008); c.fill(); }
  disc(c,H*.34,y+H*.56,H*.08); c.fillStyle=lit('#16171a'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.005; c.stroke();   // speaker
}

function drawShell(c,W,H,cab){
  const far = 3*W, roof = H*cab.roofY, post = H*.07;
  for (const sd of [-1,1]){ c.save(); c.translate(sd<0?0:W,0); c.scale(sd,1); drawDoor(c,H,cab); c.restore(); }
  c.fillStyle=lit(cab.roof);
  c.fillRect(-far,-3*H,far*2+W,3*H+roof);                                                                // roof lining
  c.beginPath(); c.moveTo(0,0); c.lineTo(W*cab.pillar,0); c.lineTo(0,H*DASH_Y); c.fill();                // windscreen pillars
  c.beginPath(); c.moveTo(W,0); c.lineTo(W*(1-cab.pillar),0); c.lineTo(W,H*DASH_Y); c.fill();
  for (const x of [-H*DOOR, W+H*DOOR]) c.fillRect(x-post,-3*H,post*2,H*(3+SILL_Y));                      // pillars behind the doors
  c.fillStyle=lit('#0c0d0f');
  c.fillRect(-far,-3*H,far-H*DOOR-post,9*H); c.fillRect(W+H*DOOR+post,-3*H,far,9*H);
  for (const sd of [-1,1]){                                                                              // side mirrors, painted like the body
    const mx = sd<0 ? W*.012 : W*.988-H*.16;
    c.fillStyle=lit(bodyColor()); rr(c,mx,H*.46,H*.16,H*.095,H*.035); c.fill(); c.strokeStyle='rgba(0,0,0,.45)'; c.lineWidth=1.5; c.stroke();
    const g=c.createLinearGradient(mx,0,mx+H*.16,0); g.addColorStop(0,lit('#8895a3')); g.addColorStop(1,lit('#3a4450'));
    c.fillStyle=g; rr(c,mx+H*.012,H*.469,H*.136,H*.077,H*.028); c.fill();
  }
  const cx = W/2, my = roof-H*.005;                                                                      // rear-view mirror, hangs from the roof
  c.fillStyle=lit('#1a1c20'); rr(c,cx-W*.09,my,W*.18,H*.07,H*.012); c.fill();
  const g=c.createLinearGradient(0,my,0,my+H*.065); g.addColorStop(0,lit('#6b7480')); g.addColorStop(1,lit('#303640'));
  c.fillStyle=g; rr(c,cx-W*.085,my+H*.007,W*.17,H*.056,H*.01); c.fill();
}

function drawCracks(c,W,H,cab){
  const gx=W*cab.pillar, gw=W-2*gx, gy=H*.1, gh=H*DASH_Y-gy;
  c.lineCap='round'; c.lineJoin='round';
  for (const set of S.cracks) for (const ln of set){
    c.beginPath(); ln.forEach((p,i)=>{ const x=gx+p[0]*gw, y=gy+p[1]*gh; i?c.lineTo(x,y):c.moveTo(x,y); });
    c.strokeStyle='rgba(0,0,0,.35)'; c.lineWidth=3; c.stroke(); c.strokeStyle='rgba(235,245,255,.75)'; c.lineWidth=1.3; c.stroke();
  }
}

/* ---- dashboard ---- */
function drawDashBody(c,W,H,cab){
  const e = H*.05, wide = W+2*e, top = H*(DASH_Y+.03), ctrl = H*(DASH_Y-.03), [p0,p1] = cab.panel;       // e: the dash runs a little into the doors
  const edge = dy => { c.beginPath(); c.moveTo(-e,top+dy); c.lineTo(0,top+dy); c.quadraticCurveTo(W/2,ctrl+dy,W,top+dy); c.lineTo(W+e,top+dy); };
  const g=c.createLinearGradient(0,H*DASH_Y,0,H*p1); g.addColorStop(0,lit(cab.upper)); g.addColorStop(1,lit('#101113'));
  edge(0); c.lineTo(W+e,4*H); c.lineTo(-e,4*H); c.closePath(); c.fillStyle=g; c.fill();
  c.fillStyle=lit(cab.lower); c.fillRect(-e,H*p1,wide,3*H);
  const sh=c.createLinearGradient(0,H*p1,0,H); sh.addColorStop(0,'rgba(0,0,0,.15)'); sh.addColorStop(1,'rgba(0,0,0,.75)');
  c.fillStyle=sh; c.fillRect(-e,H*p1,wide,3*H);
  c.beginPath(); c.rect(-e,H*p0,wide,H*(p1-p0)); fillTrim(c,cab);                                        // trim strip, shaded towards the bottom
  const gl=c.createLinearGradient(0,H*p0,0,H*p1); gl.addColorStop(0,'rgba(255,255,255,.2)'); gl.addColorStop(.35,'rgba(255,255,255,0)'); gl.addColorStop(1,'rgba(0,0,0,.4)');
  c.fillStyle=gl; c.fill();
  c.fillStyle=lit(cab.metal); c.fillRect(-e,H*p1,wide,H*.004);
  edge(0); c.strokeStyle='rgba(255,255,255,.12)'; c.lineWidth=2; c.stroke();
  edge(H*.012); stitchLine(c,H,cab);
}

// Each entry draws one air vent centred on the origin, r = half its height.
const VENTS = {
  round(c,H,r,cab){
    disc(c,0,0,r); c.fillStyle=lit('#08080a'); c.fill(); c.strokeStyle=lit(cab.trim==='paint'?cab.accent:cab.metal); c.lineWidth=H*.008; c.stroke();
    c.strokeStyle=lit('#34373d'); c.lineWidth=H*.0035; for (let i=-2;i<=2;i++){ const y=i*r*.32, x=Math.sqrt(r*r*.8-y*y); c.beginPath(); c.moveTo(-x,y); c.lineTo(x,y); c.stroke(); }
    disc(c,0,0,r*.16); c.fillStyle=lit('#5a5e66'); c.fill();
  },
  slats(c,H,r,cab){
    rr(c,-r*1.9,-r*.8,r*3.8,r*1.6,r*.22); c.fillStyle=lit('#0b0908'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.004; c.stroke();
    c.fillStyle=lit('#4a3d31'); for (let i=0;i<4;i++) c.fillRect(-r*1.78,-r*.56+i*r*.34,r*3.56,r*.1);
    c.fillStyle=lit(cab.metal); c.fillRect(-r*.1,-r*.62,r*.2,r*1.24);
  },
  turbine(c,H,r,cab){
    disc(c,0,0,r); c.fillStyle=lit('#0a0a0b'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.006; c.stroke();
    c.strokeStyle=lit('#4a4d54'); c.lineWidth=H*.004; for (let i=0;i<12;i++){ const [x0,y0]=ang(i*30,r*.3), [x1,y1]=ang(i*30+22,r*.88); c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke(); }
    disc(c,0,0,r*.28); c.fillStyle=lit(cab.metal); c.fill();
  },
  hex(c,H,r,cab){
    c.lineJoin='round';
    for (let k=0;k<3;k++){
      const q=r*(1.05-k*.32); c.beginPath(); for (let i=0;i<6;i++){ const [x,y]=ang(i*60+30,q); c.lineTo(x*1.25,y); } c.closePath();
      if (k===0){ c.fillStyle=lit('#07080a'); c.fill(); }
      c.strokeStyle = k ? lit('#39424d') : cab.accent; c.lineWidth=H*.0035; c.stroke();
    }
  },
};
function drawVents(c,H,cx,cab){
  for (const sd of [-1,1]){
    const x = cx+sd*H*(cab.vents==='slats'?.45:.48), y = H*.605, r = H*.043;
    c.save(); c.translate(x,y); VENTS[cab.vents](c,H,r,cab); c.restore();
    if (S.ac){                                        // moving air
      c.strokeStyle='rgba(140,220,255,.32)'; c.lineWidth=2;
      for (let i=0;i<3;i++){ const o=(S.t*40+i*18)%50, ax=x+(i-1)*r*.5, ay=y-r-o*.25; c.beginPath(); c.moveTo(ax,ay); c.lineTo(ax+r*.05,ay-H*.014); c.stroke(); }
    }
  }
}

function equalizer(c,x,y,w,h,n,cab){                  // bars stand on y
  for (let i=0;i<n;i++){
    const hh = h*(.25+.75*Math.abs(Math.sin(S.t*2.2+i*1.3)))*(.5+Math.min(1,S.rpm/7000)*.5);
    c.fillStyle = i>n*.72 ? '#ff6a3c' : cab.accent; c.fillRect(x+i*w/n, y-hh, w/n*.66, hh);
  }
}
function glass(c,H,x,y,w,h,r,frame){ rr(c,x,y,w,h,r); c.fillStyle='#050608'; c.fill(); c.strokeStyle=frame; c.lineWidth=H*.004; c.stroke(); }
function musicScreen(c,H,x,y,w,h,cab,frame){
  glass(c,H,x,y,w,h,H*.012,frame);
  label(c,'NOW PLAYING: HIGHWAY MIX',x+H*.014,y+H*.02,H*.0165,'#dfe6ee','left',false);
  equalizer(c,x+H*.016,y+h-H*.01,w-H*.028,h-H*.045,12,cab);
}
function dialFace(c,H,x,y,r,marks,from,step,metal){
  disc(c,x,y,r); c.fillStyle=lit(metal); c.fill(); disc(c,x,y,r*.88); c.fillStyle=lit('#0d0d0e'); c.fill();
  c.strokeStyle='#f4ead8'; c.lineWidth=H*.002; for (let i=0;i<marks;i++){ const [x0,y0]=ang(from+i*step,r*.8), [x1,y1]=ang(from+i*step,r*.62); c.beginPath(); c.moveTo(x+x0,y+y0); c.lineTo(x+x1,y+y1); c.stroke(); }
}
function hand(c,H,x,y,a,r,color){ const [hx,hy]=ang(a,r); c.strokeStyle=color; c.lineWidth=H*.0035; c.beginPath(); c.moveTo(x,y); c.lineTo(x+hx,y+hy); c.stroke(); }
function smallDial(c,H,x,y,name,k){                   // k = 0..1
  const r = H*.043;
  dialFace(c,H,x,y,r,7,-120,40,'#d4d8dd'); label(c,name,x,y+r*.52,r*.3,'#f4ead8'); hand(c,H,x,y,-120+240*k,r*.7,'#ff4a22');
}

// Each entry draws what stands at the top of the centre stack.
const SCREENS = {
  tablet(c,H,cx,cab){ const x=cx+H*.585; c.fillStyle=lit('#15171a'); rr(c,x-H*.008,H*.558,H*.296,H*.118,H*.018); c.fill(); musicScreen(c,H,x,H*.566,H*.28,H*.102,cab,lit('#2c3036')); },
  wide(c,H,cx,cab){ musicScreen(c,H,cx+H*.565,H*.56,H*.31,H*.085,cab,lit(cab.metal)); },
  angled(c,H,cx,cab){                                 // turned towards the driver, with a stopwatch of the run on top of the dash
    c.save(); c.translate(cx+H*.58,H*.572); c.transform(1,-.05,0,1,0,0); musicScreen(c,H,0,0,H*.29,H*.092,cab,lit('#3a3a40')); c.restore();
    const x=cx+H*.48, y=H*.505, r=H*.034;
    c.fillStyle=lit('#1a1a1d'); rr(c,x-r*1.2,y,r*2.4,r*1.4,r*.3); c.fill();
    dialFace(c,H,x,y,r,12,0,30,cab.metal); hand(c,H,x,y,S.t%60*6,r*.7,cab.accent);
  },
  gauges(c,H,cx,cab){                                 // three dials over an old-style radio
    smallDial(c,H,cx+H*.625,H*.605,'OIL',Math.min(1,.25+S.rpm/1000/car.redline*.6));
    smallDial(c,H,cx+H*.725,H*.605,'TEMP',.45+(100-S.health)/100*.55);
    smallDial(c,H,cx+H*.825,H*.605,'VOLTS',.62-(S.ac?.06:0)-(S.lights?.06:0));
    glass(c,H,cx+H*.58,H*.657,H*.29,H*.038,H*.006,lit(cab.metal));
    label(c,'HIGHWAY MIX  98.5',cx+H*.592,H*.677,H*.0175,cab.accent,'left'); equalizer(c,cx+H*.77,H*.69,H*.088,H*.026,8,cab);
  },
  portrait(c,H,cx,cab){                               // one tall screen: music, gear and air conditioning
    const x=cx+H*.585, w=H*.275, dim='#7f93a6'; glass(c,H,x,H*.562,w,H*.306,H*.018,lit('#4a5562'));
    label(c,'NOW PLAYING: HIGHWAY MIX',x+H*.014,H*.582,H*.0155,'#dfe6ee','left',false); equalizer(c,x+H*.016,H*.668,w-H*.028,H*.07,14,cab);
    c.fillStyle='#1c2732'; c.fillRect(x+H*.014,H*.682,w-H*.028,H*.002); c.fillRect(x+H*.014,H*.777,w-H*.028,H*.002);
    label(c,'GEAR',x+H*.016,H*.701,H*.015,dim,'left'); label(c,S.rev?'R':S.neutral?'N':String(S.gear+1),x+H*.016,H*.742,H*.05,'#ffffff','left');
    label(c,'ENGINE',x+w*.5,H*.701,H*.015,dim,'left'); label(c,Math.round(S.health)+'%',x+w*.5,H*.742,H*.034,S.health<50?'#ff8a3c':'#ffffff','left');
    label(c,'CLIMATE (N)',x+H*.016,H*.796,H*.015,dim,'left'); label(c,S.ac?'AC ON  21°C':'AC OFF',x+H*.016,H*.834,H*.03,S.ac?'#59e0ff':'#66727e','left');
  },
};

function knob(c,x,y,r,metal){ const g=c.createLinearGradient(x-r,y-r,x+r,y+r); g.addColorStop(0,lit(metal)); g.addColorStop(1,lit('#3a3d42')); disc(c,x,y,r); c.fillStyle=g; c.fill(); }
const acText = () => S.ac ? 'AC ON  21°C' : 'AC OFF  (N)';
const CLIMATE = {
  dials(c,H,cx){                                      // three big turning knobs, the middle one is the air conditioning
    [-50,S.ac?40:-120,70].forEach((a,i)=>{
      const x=cx+H*(.615+i*.11), y=H*.75; knob(c,x,y,H*.042,'#8b9199'); disc(c,x,y,H*.031); c.fillStyle=lit('#1d2025'); c.fill();
      const [x0,y0]=ang(a,H*.04), [x1,y1]=ang(a,H*.024); c.strokeStyle=lit('#ffffff'); c.lineWidth=H*.005; c.beginPath(); c.moveTo(x+x0,y+y0); c.lineTo(x+x1,y+y1); c.stroke();
    });
    label(c,'A/C',cx+H*.725,H*.75,H*.018,S.ac?'#59e0ff':'#8a9098');
    label(c,acText(),cx+H*.725,H*.815,H*.018,S.ac?'#59e0ff':lit('#b4bac2'));
  },
  panel(c,H,cx,cab){
    const x=cx+H*.568, y=H*.718; rr(c,x,y,H*.31,H*.108,H*.016); c.fillStyle=lit('#0b0c0e'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.002; c.stroke();
    rr(c,x+H*.055,y+H*.012,H*.2,H*.044,H*.007); c.fillStyle = S.ac ? '#06242c' : '#050505'; c.fill();
    label(c,acText(),x+H*.155,y+H*.035,H*.023,S.ac?'#59e0ff':'#6a717a');
    knob(c,x+H*.029,y+H*.036,H*.019,cab.metal); knob(c,x+H*.281,y+H*.036,H*.019,cab.metal);
    c.fillStyle=lit('#2a2c31'); for (let i=0;i<6;i++){ rr(c,x+H*(.014+i*.048),y+H*.068,H*.042,H*.028,H*.005); c.fill(); }
    if (S.ac){ c.fillStyle='#59e0ff'; c.fillRect(x+H*.024,y+H*.074,H*.022,H*.004); }
  },
  toggles(c,H,cx,cab){                                // a row of metal flip switches, the first is the air conditioning
    [['A/C',S.ac],['FAN',true],['AUX',false],['FUEL',true]].forEach(([name,up],i)=>{
      const x=cx+H*(.61+i*.077), y=H*.76;
      disc(c,x,y,H*.017); c.fillStyle=lit('#565a60'); c.fill(); c.strokeStyle=lit('#0a0a0b'); c.lineWidth=H*.003; c.stroke();
      c.strokeStyle=lit(cab.metal); c.lineWidth=H*.011; c.lineCap='round'; c.beginPath(); c.moveTo(x,y); c.lineTo(x,y+(up?-1:1)*H*.026); c.stroke(); c.lineCap='butt';
      label(c,name,x,H*.807,H*.0145,lit('#c8ccd2'));
    });
    label(c,acText(),cx+H*.725,H*.834,H*.0165,S.ac?'#59e0ff':lit('#9a9fa6'));
  },
};

// Lever heads, drawn at the top of the stick (origin).
const KNOBS = {
  boot(c,H,cab){ disc(c,0,0,H*.031); c.fillStyle=lit('#24272c'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.005; c.stroke(); label(c,'1 3 5',0,-H*.008,H*.0135,lit('#e6e9ed')); label(c,'2 4 R',0,H*.009,H*.0135,lit('#e6e9ed')); },
  selector(c,H,cab){ rr(c,-H*.028,-H*.042,H*.056,H*.08,H*.022); c.fillStyle=lit('#3b2a1e'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.005; c.stroke(); rr(c,-H*.016,-H*.032,H*.032,H*.018,H*.006); fillTexture(c,'wood'); },
  ball(c,H){ const g=c.createRadialGradient(-H*.01,-H*.012,1,0,0,H*.034); g.addColorStop(0,lit('#ffffff')); g.addColorStop(.6,lit('#e4e0d6')); g.addColorStop(1,lit('#8f8a80')); disc(c,0,0,H*.033); c.fillStyle=g; c.fill(); label(c,'8',0,H*.002,H*.03,lit('#1a1a1c')); },
  short(c,H,cab){ rr(c,-H*.026,-H*.028,H*.052,H*.054,H*.016); c.fillStyle=lit('#1b1b1e'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.003; c.stroke(); c.fillStyle=lit(cab.metal); rr(c,-H*.022,-H*.032,H*.044,H*.018,H*.007); c.fill(); },
};
const gearIndex = () => S.rev ? 1 : S.neutral ? 2 : 3;                   // which of the four letters is lit
const gearLetter = i => i<3 ? 'PRN'[i] : S.auto ? 'D' : 'M';
function drawLever(c,H,cx,cab){
  const x = cx+H*.725, y = H*.94, kick = S.shAnim*H*.02*(S.gear>(S.lastGear||0)?-1:1);
  rr(c,x-H*.1,y-H*.045,H*.2,H*.16,H*.02); fillTrim(c,cab); c.fillStyle='rgba(0,0,0,.35)'; c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.003; c.stroke();
  rr(c,x-H*.09,y-H*.037,H*.18,H*.028,H*.006); c.fillStyle='#08080a'; c.fill();
  for (let i=0;i<4;i++) label(c,gearLetter(i),x+H*[-.073,-.031,.031,.073][i],y-H*.0225,H*.019,i===gearIndex()?'#ffa32b':'#69707a');
  const chrome = cab.shifter==='ball';
  if (!chrome){ c.beginPath(); c.moveTo(x-H*.05,y+H*.07); c.lineTo(x-H*.012,y-H*.015); c.lineTo(x+H*.012,y-H*.015); c.lineTo(x+H*.05,y+H*.07); c.closePath(); c.fillStyle=lit('#1c1e22'); c.fill(); }   // leather boot
  c.strokeStyle=lit(chrome?cab.metal:'#050505'); c.lineWidth=H*(chrome?.012:.022);
  c.lineCap='round'; c.beginPath(); c.moveTo(x,y+H*.02); c.lineTo(x+kick*.5,y-H*.045+kick); c.stroke(); c.lineCap='butt';
  c.save(); c.translate(x+kick*.5,y-H*.068+kick); KNOBS[cab.shifter](c,H,cab); c.restore();
}
function drawGearButtons(c,H,cx,cab){                 // no lever: push buttons here, paddles on the wheel
  for (let i=0;i<4;i++){
    const on = i===gearIndex(), x = cx+H*(.588+i*.07);
    rr(c,x,H*.888,H*.06,H*.044,H*.01); c.fillStyle=lit('#1a2028'); c.fill(); c.strokeStyle = on ? cab.accent : lit('#39424d'); c.lineWidth=H*.003; c.stroke();
    label(c,gearLetter(i),x+H*.03,H*.911,H*.025,on?cab.accent:'#74808c');
  }
  disc(c,cx+H*.725,H*.967,H*.026); c.fillStyle=lit('#b3241d'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.005; c.stroke(); label(c,'START',cx+H*.725,H*.968,H*.0125,lit('#ffffff'));
}

function drawConsole(c,H,cx,cab){                     // the block the centre controls sit on
  const y = H*(cab.panel[1]+.004);
  c.beginPath(); c.moveTo(cx+H*.55,y); c.lineTo(cx+H*.9,y); c.lineTo(cx+H*.93,H*1.4); c.lineTo(cx+H*.5,H*1.4); c.closePath();
  c.fillStyle=lit(cab.console); c.fill(); c.strokeStyle='rgba(255,255,255,.1)'; c.lineWidth=2; c.stroke();
  c.beginPath(); c.moveTo(cx+H*.558,y+H*.01); c.lineTo(cx+H*.51,H*1.4); stitchLine(c,H,cab);
}
function drawAmbient(c,W,H,cx,cab){                   // a line of light under the trim strip, stronger at night
  c.globalAlpha=.55+.45*S.dark; c.strokeStyle=cab.accent; c.lineWidth=H*.004; c.shadowColor=cab.accent; c.shadowBlur=H*.02*S.dark;
  for (const sd of [-1,1]){ c.beginPath(); c.moveTo(cx+sd*H*.17,H*.737); c.lineTo(cx+sd*H*.25,H*.712); c.lineTo(sd<0?0:W,H*.712); c.stroke(); }
  c.shadowBlur=0; c.globalAlpha=1;
}

export function drawCockpit(c,W,H){
  const cab = car.cabin, cx = W/2, f = (H/2)/Math.tan(36*D2R), gr = H*.075, gy = H*.645;
  c.save(); c.translate(-f*Math.tan(look.yaw), f*Math.tan(look.pitch));                                  // mouse look slides the whole cabin
  drawShell(c,W,H,cab);
  drawCracks(c,W,H,cab);
  drawDashBody(c,W,H,cab);
  drawConsole(c,H,cx,cab);
  if (cab.ambient) drawAmbient(c,W,H,cx,cab);
  rr(c,cx-gr*1.65,gy-gr*1.3,gr*3.3,gr*2.6,gr*.5); c.fillStyle=lit('#0a0a0c'); c.fill(); c.strokeStyle=lit(cab.metal); c.lineWidth=H*.0025; c.stroke();   // instrument cluster
  drawGauge(c,cx,gy,gr);
  drawVents(c,H,cx,cab);
  SCREENS[cab.screen](c,H,cx,cab);
  if (cab.climate) CLIMATE[cab.climate](c,H,cx,cab);
  (cab.shifter==='buttons' ? drawGearButtons : drawLever)(c,H,cx,cab);
  drawSteering(c,H,cx,H*.82);
  c.restore();
}
