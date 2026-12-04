// The 2D overlay canvas: cockpit or corner gauge, score or race clock, damage bar, gearbox and lights status,
// indicator arrows, hints and the screen at the end of a run.
import { S, car } from '../state.js';
import { MODES, gateS, legTime, timeLeft } from '../sim/modes.js';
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
function clock(t){
  const cs = Math.floor(t*100), sec = Math.floor(cs/100);
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}

const LOW_TIME = 5;                                          // seconds left at which the clock turns red
// top left: what this mode is about, large, and the details under it
function drawProgress(){
  const m = MODES[S.mode];
  let head, detail, low = false;
  if (!m.gates){ head = 'Score '+S.score; detail = km(S.dist)+' · overtakes '+S.overtakes; }
  else {
    const next = Math.min(S.gate+1, m.gates), ahead = km(Math.max(0, gateS(next)-S.s));
    if (m.limited){ const left = timeLeft(); low = left<LOW_TIME; head = 'Time left '+clock(left); detail = `checkpoint ${next} of ${m.gates} in ${ahead}`; }
    else { head = 'Time '+clock(S.raceT); detail = 'finish in '+ahead; }
  }
  hud.textBaseline='top'; hud.textAlign='left'; hud.fillStyle = low ? '#ff5a46' : '#fff'; hud.shadowColor='rgba(0,0,0,.7)'; hud.shadowBlur=4;
  hud.font=`bold 22px ${FONT}`; hud.fillText(head, 18, 14);
  hud.font=`14px ${FONT}`; hud.fillStyle='#dfe8f5'; hud.fillText(detail+' · '+car.name, 18, 42);
  if (S.gateNote>0){                                         // under the clock it adds to, clear of the gantry overhead
    hud.globalAlpha = Math.min(1,S.gateNote); hud.fillStyle='#7dffb0'; hud.font=`bold 22px ${FONT}`;
    hud.fillText(`Checkpoint ${S.gate}  +${legTime().toFixed(1)} s`, 18, 66); hud.globalAlpha = 1;
  }
}

const ENDINGS = {wrecked:['WRECKED','#ff4a36'], finished:['FINISHED','#43d17a'], timeup:['OUT OF TIME','#ffb300']};
function resultText(){
  const m = MODES[S.mode];
  if (!m.gates) return 'Score '+S.score+'  ·  '+km(S.dist);
  if (S.over==='finished') return `${clock(S.raceT)}  ·  average ${Math.round(m.gates*m.spacing/S.raceT*3.6)} km/h`;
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
    const [title, color] = ENDINGS[S.over];
    hud.fillStyle='rgba(0,0,0,.6)'; hud.fillRect(0,0,Wd,Hd); hud.textAlign='center'; hud.textBaseline='middle'; hud.fillStyle=color;
    hud.font=`bold 64px ${FONT}`; hud.fillText(title, Wd/2, Hd*.38);
    hud.fillStyle='#fff'; hud.font=`24px ${FONT}`; hud.fillText(resultText(), Wd/2, Hd*.38+60);
    hud.font=`18px ${FONT}`; hud.fillStyle='#cfd8e6'; hud.fillText('R — restart     M — change car or mode', Wd/2, Hd*.38+100);
  }
}
