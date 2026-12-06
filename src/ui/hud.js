// The 2D overlay canvas: cockpit or corner gauge, score or race clock, damage bar, gearbox and lights status,
// indicator arrows, hints and the screen at the end of a run.
import { S, car } from '../state.js';
import { MODES, gateS, legTime, timeLeft, place } from '../sim/modes.js';
import { evadeLeft, trapAhead, TRAP_LIMIT_KMH } from '../sim/police.js';
import { CLOSE_NOTE_TIME } from '../sim/scoring.js';
import { bestOf, clock, resultLabel } from '../scores.js';
import { drawCockpit } from './dashboard.js';
import { drawGauge } from './gauges.js';
import { FONT, setCabinLight } from './draw.js';
import { sigPh } from '../render/frame.js';

const hudc = document.getElementById('hud');
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  hudc.width = innerWidth * dpr; hudc.height = innerHeight * dpr;
}
addEventListener('resize', resize); resize();
const hud = hudc.getContext('2d');

const km = m => (m/1000).toFixed(2)+' km';

const LOW_TIME = 5;                                          // seconds left at which the clock turns red
const MULT_GOLD = '#ffd24a';
// top left: what this mode is about, large, and the details under it
function drawProgress(){
  const m = MODES[S.mode];
  let head, detail, low = false;
  if (!m.gates){ head = 'Score '+S.score; detail = km(S.dist)+' · overtakes '+S.overtakes+(S.closePasses ? ' · close passes '+S.closePasses : '')+(S.copHits ? ' · police hit '+S.copHits : ''); }
  else {
    const next = Math.min(S.gate+1, m.gates), ahead = km(Math.max(0, gateS(next)-S.s));
    if (m.rivals){ head = `Position ${place()} of ${m.rivals+1}`; detail = clock(S.raceT)+' · finish in '+ahead; }
    else if (m.limited){ const left = timeLeft(); low = left<LOW_TIME; head = 'Time left '+clock(left); detail = `checkpoint ${next} of ${m.gates} in ${ahead}`; }
    else { head = 'Time '+clock(S.raceT); detail = 'finish in '+ahead; }
  }
  hud.textBaseline='top'; hud.textAlign='left'; hud.fillStyle = low ? '#ff5a46' : '#fff'; hud.shadowColor='rgba(0,0,0,.7)'; hud.shadowBlur=4;
  hud.font=`bold 22px ${FONT}`; hud.fillText(head, 18, 14);
  if (!m.gates && S.mult>1){ hud.fillStyle=MULT_GOLD; hud.fillText('×'+S.mult, 18+hud.measureText(head).width+10, 14); }
  hud.font=`14px ${FONT}`; hud.fillStyle='#dfe8f5'; hud.fillText(detail+' · '+car.name, 18, 42);
  if (m.police) drawPolice();
  if (S.closeNote>0 && !S.over){                             // centred, under where the police meters show
    hud.globalAlpha = Math.min(1, S.closeNote/CLOSE_NOTE_TIME*2); hud.textAlign='center'; hud.fillStyle='#6fe3ff'; hud.font=`bold 24px ${FONT}`;
    hud.fillText(`CLOSE PASS  +${S.closePay}  ·  ×${S.mult}`, innerWidth/2, innerHeight*.2+30); hud.textAlign='left'; hud.globalAlpha = 1;
  }
  if (S.gateNote>0){                                         // under the clock it adds to, clear of the gantry overhead
    hud.globalAlpha = Math.min(1,S.gateNote); hud.fillStyle='#7dffb0'; hud.font=`bold 22px ${FONT}`;
    hud.fillText(`Checkpoint ${S.gate}  +${legTime().toFixed(1)} s`, 18, 66); hud.globalAlpha = 1;
  }
}

// police, under the score: a speed trap ahead, or in a chase the wanted stars; in the middle, the busted or evading meter
// and the escape once made
const TRAP_AMBER = '#ffb300', KM_PER_MILE = 1.609344;
const limitText = () => car.gauge.unit==='mph' ? Math.round(TRAP_LIMIT_KMH/KM_PER_MILE)+' mph' : TRAP_LIMIT_KMH+' km/h';   // in the unit the car's speedometer reads
function drawPolice(){
  if (S.stars) drawWanted();
  else { const ahead = trapAhead(); if (ahead){ hud.fillStyle = TRAP_AMBER; hud.font=`bold 15px ${FONT}`; hud.fillText(`POLICE AHEAD ${Math.round(ahead)} m · limit ${limitText()}`, 18, 66); } }
  if (S.escapeNote>0 && !S.over){
    hud.globalAlpha = Math.min(1, S.escapeNote); hud.textAlign='center'; hud.fillStyle='#43d17a'; hud.font=`bold 30px ${FONT}`;
    hud.fillText(`EVADED  +${S.escapePay}`, innerWidth/2, innerHeight*.2-30); hud.textAlign='left'; hud.globalAlpha = 1;
  }
}
const STAR_GOLD = '#ffd24a', STAR_EMPTY = 'rgba(255,255,255,.22)', STAR_R = 11;
function star(cx, cy, r){
  hud.beginPath();
  for (let i=0;i<10;i++){ const a = -Math.PI/2 + i*Math.PI/5, q = i%2 ? r*.45 : r; hud.lineTo(cx+Math.cos(a)*q, cy+Math.sin(a)*q); }
  hud.closePath(); hud.fill();
}
function drawWanted(){
  for (let i=0;i<5;i++){ hud.fillStyle = i<S.stars ? STAR_GOLD : STAR_EMPTY; star(18+STAR_R+i*(STAR_R*2+4), 64+STAR_R, STAR_R); }
  if (S.spotted){ hud.fillStyle='#9fd4ff'; hud.font=`bold 13px ${FONT}`; hud.fillText('HELICOPTER HAS YOU', 18, 92); }
  if (S.bust>0 && !S.over){
    const Wd = innerWidth, bw = 220, bx = Wd/2-bw/2, by = innerHeight*.2;
    hud.textAlign='center'; hud.fillStyle='#fff'; hud.font=`bold 18px ${FONT}`; hud.fillText('POLICE! GET MOVING', Wd/2, by-26);
    hud.fillStyle='rgba(0,0,0,.55)'; hud.fillRect(bx, by, bw, 10);
    hud.fillStyle='#4f8dff'; hud.fillRect(bx, by, bw*S.bust, 10); hud.textAlign='left';
  } else if (S.evade>0 && !S.over){                                           // out of sight: the escape fills up
    const Wd = innerWidth, bw = 220, bx = Wd/2-bw/2, by = innerHeight*.2;
    hud.textAlign='center'; hud.fillStyle='#7dffb0'; hud.font=`bold 18px ${FONT}`; hud.fillText(`EVADING · ${evadeLeft().toFixed(1)} s`, Wd/2, by-26);
    hud.fillStyle='rgba(0,0,0,.55)'; hud.fillRect(bx, by, bw, 10);
    hud.fillStyle='#43d17a'; hud.fillRect(bx, by, bw*S.evade, 10); hud.textAlign='left';
  }
}

const ENDINGS = {wrecked:['WRECKED','#ff4a36'], finished:['FINISHED','#43d17a'], timeup:['OUT OF TIME','#ffb300'], busted:['BUSTED','#4f8dff'], evaded:['EVADED','#43d17a']};
const PLACES = ['', '1st', '2nd', '3rd', '4th'];
function ending(){
  if (S.over==='finished' && MODES[S.mode].rivals) return S.place===1 ? ['YOU WIN','#43d17a'] : [PLACES[S.place].toUpperCase()+' PLACE','#ffb300'];
  return ENDINGS[S.over];
}
function resultText(){
  const m = MODES[S.mode];
  if (!m.gates) return 'Score '+S.score+'  ·  '+km(S.dist)+(S.over==='busted' || S.over==='evaded' ? '  ·  '+S.stars+(S.stars===1 ? ' star' : ' stars') : '')+'  ·  +'+S.coins+(S.coins===1 ? ' coin' : ' coins');
  if (S.over==='finished') return (m.rivals ? `${PLACES[S.place]} of ${m.rivals+1}  ·  ` : '')+`${clock(S.raceT)}  ·  average ${Math.round(m.gates*m.spacing/S.raceT*3.6)} km/h`;
  return m.limited ? `${S.gate} of ${m.gates} checkpoints` : km(gateS(m.gates)-S.s)+' short of the finish';
}

export function drawHUD(){
  const dpr = hudc.width/innerWidth, Wd = innerWidth, Hd = innerHeight;
  hud.setTransform(dpr,0,0,dpr,0,0); hud.clearRect(0,0,Wd,Hd);
  setCabinLight(S.dark);
  if (S.cam==='fp') drawCockpit(hud,Wd,Hd);
  else { const r = Math.min(Hd*.15,120); drawGauge(hud, Wd-r*1.9, Hd-r*1.5, r); }
  // damage flash
  if (S.flash>0){ const g=hud.createRadialGradient(Wd/2,Hd/2,Hd*.3,Wd/2,Hd/2,Hd*.85); g.addColorStop(0,'rgba(255,0,0,0)'); g.addColorStop(1,`rgba(255,20,0,${S.flash})`); hud.fillStyle=g; hud.fillRect(0,0,Wd,Hd); }
  // top info
  drawProgress();
  hud.textAlign='right'; hud.fillStyle='#fff'; hud.font=`bold 14px ${FONT}`; hud.fillText('DAMAGE', Wd-18, 14);
  hud.shadowBlur=0;
  const bw=170, bx=Wd-18-bw; hud.fillStyle='rgba(0,0,0,.55)'; hud.fillRect(bx,34,bw,10);
  const hp=S.health/100; hud.fillStyle = hp>.6?'#43d17a':hp>.3?'#ffb300':'#ff3d2e'; hud.fillRect(bx,34,bw*hp,10);
  hud.fillStyle='#cfd8e6'; hud.font=`12px ${FONT}`; hud.fillText(Math.round(S.health)+'% · '+(S.cam==='fp'?'V: chase cam':S.cam==='chase'?'V: free cam':'V: cockpit'), Wd-18, 50);
  hud.fillStyle = S.neutral ? '#6fe3ff' : S.auto ? '#cfd8e6' : '#ffd24a'; hud.font=`12px ${FONT}`; hud.fillText('Gearbox: '+(S.rev ? 'REVERSE' : S.neutral ? 'NEUTRAL' : S.auto ? 'AUTO' : 'MANUAL  Q/E shift')+' (T mode · X neutral)', Wd-18, 66);
  if (S.lights>0){ hud.fillStyle='#ffe9a8'; hud.font=`12px ${FONT}`; hud.fillText('Lights: '+(S.lights===1?'WIDE':'FOCUS')+' (L)', Wd-18, 82); }
  if (S.sigL || S.sigR){                                                      // indicator arrows on the dash
    const on = sigPh===1, col = on ? '#3cff6a' : 'rgba(60,255,106,.14)', cx = Wd/2, cy = 38;
    hud.shadowColor = on ? '#3cff6a' : 'transparent'; hud.shadowBlur = on ? 10 : 0; hud.fillStyle = col;
    const arrow = d => { hud.beginPath(); hud.moveTo(cx+d*70,cy); hud.lineTo(cx+d*48,cy-15); hud.lineTo(cx+d*48,cy-6); hud.lineTo(cx+d*26,cy-6); hud.lineTo(cx+d*26,cy+6); hud.lineTo(cx+d*48,cy+6); hud.lineTo(cx+d*48,cy+15); hud.closePath(); hud.fill(); };
    if (S.sigL) arrow(-1);
    if (S.sigR) arrow(1);
    hud.shadowBlur = 0;
  }
  if (S.cam==='free'){
    hud.textAlign='center'; hud.fillStyle='rgba(255,255,255,.8)'; hud.font=`13px ${FONT}`; hud.shadowColor='rgba(0,0,0,.7)'; hud.shadowBlur=4;
    hud.fillText('FREE CAM  ·  hold left mouse button and drag to orbit 360°  ·  mouse wheel to zoom', Wd/2, Hd-26); hud.shadowBlur=0; hud.textAlign='right';
  }
  if (S.hint>0 && S.started && !S.over){
    hud.textAlign='center'; hud.globalAlpha=Math.min(1,S.hint/2); hud.fillStyle='#fff'; hud.shadowColor='#000'; hud.shadowBlur=6; hud.font=`16px ${FONT}`;
    hud.fillText('W gas · S brake/reverse · A/D steer · Space handbrake · V camera · Z/C indicators · L lights · T gearbox (manual: Q/E) · X neutral · N A/C', Wd/2, Hd*.12); hud.globalAlpha=1; hud.shadowBlur=0;
  }
  if (S.over){
    const [title, color] = ending();
    hud.fillStyle='rgba(0,0,0,.6)'; hud.fillRect(0,0,Wd,Hd); hud.textAlign='center'; hud.textBaseline='middle'; hud.fillStyle=color;
    hud.font=`bold 64px ${FONT}`; hud.fillText(title, Wd/2, Hd*.38);
    if (S.over==='evaded'){                                                 // wrecked in a chase: the getaway fills in above the title
      const bw = 260, bx = Wd/2-bw/2, by = Hd*.38-54, left = evadeLeft();
      hud.font=`bold 16px ${FONT}`; hud.fillText(left > 0 ? `Getting away · ${left.toFixed(1)} s` : `Got away  +${S.escapePay}`, Wd/2, by-14);
      hud.fillStyle='rgba(255,255,255,.18)'; hud.fillRect(bx, by, bw, 8); hud.fillStyle=color; hud.fillRect(bx, by, bw*S.evade, 8);
    }
    hud.fillStyle='#fff'; hud.font=`24px ${FONT}`; hud.fillText(resultText(), Wd/2, Hd*.38+60);
    const best = bestOf(S.mode, car);
    if (best!==undefined){
      hud.font=`bold 18px ${FONT}`; hud.fillStyle = S.newBest ? '#ffd24a' : '#9fb0c8';
      hud.fillText(S.newBest ? `New best for the ${car.name}!` : `Best for the ${car.name}: ${resultLabel(S.mode, best)}`, Wd/2, Hd*.38+94);
    }
    hud.font=`18px ${FONT}`; hud.fillStyle='#cfd8e6'; hud.fillText('R — restart     M — change car or mode', Wd/2, Hd*.38+132);
  }
}
