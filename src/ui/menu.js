// The start menu: one card per car, the game mode with its leaderboard, and which of each is selected.
import { CARS } from '../cars/specs.js';
import { MODES } from '../sim/modes.js';
import { bestOf, ranking, resultLabel } from '../scores.js';
import { coins } from '../wallet.js';

const menu = document.getElementById('menu'), cardsEl = document.getElementById('cards');
import { settings, saveSettings } from '../settings.js';
import { AU } from '../audio/engine-sound.js';
import { resize } from '../render/scene.js';

export let sel = settings.car;
function bar(l,v){ return `<div class="lbl">${l}</div><div class="bar"><i style="width:${Math.round(v*100)}%"></i></div>`; }
function buildMenu(){
  cardsEl.innerHTML = '';
  CARS.forEach((c,i)=>{
    const d = document.createElement('div'); d.className='card'+(i===sel?' sel':'');
    const gtxt = c.gauge.type==='analog' ? 'Analog dial · '+c.gauge.unit : 'Digital cluster · '+c.gauge.unit;
    d.innerHTML = `<h3><span class="dot" style="background:#${c.color.toString(16).padStart(6,'0')}"></span>${c.name}</h3>
      <div class="d">${c.desc}</div><span class="tag">${gtxt}</span>
      ${bar('Top speed · '+c.topKmh+' km/h',c.topKmh/340)}${bar('Acceleration',c.accel/9.5)}${bar('Handling',c.grip/14)}`;
    d.onclick = ()=>select(i);
    cardsEl.appendChild(d);
  });
}
buildMenu();

// Game mode: one button per mode, with the goal of the chosen one and the best result of each car in it underneath.
const modesEl = document.getElementById('modes'), goalEl = document.getElementById('goal'), bestEl = document.getElementById('best'), modeNames = Object.keys(MODES);
const modeEls = modeNames.map(name=>{
  const b = document.createElement('button'); b.type='button'; b.className='opt'; b.dataset.mode=name; b.textContent=MODES[name].name;
  b.onclick = ()=>{ selectMode(name); b.blur(); };
  modesEl.appendChild(b); return b;
});
function showBest(){
  const mode = settings.mode, rows = ranking(mode).map((c,i)=>`<li><b>${i+1}</b> ${c.name} <span>${resultLabel(mode, bestOf(mode, c))}</span></li>`);
  bestEl.innerHTML = rows.join('') || '<li>No results in this mode yet</li>';
}
function showMode(){ modeEls.forEach(b=>b.classList.toggle('on', b.dataset.mode===settings.mode)); goalEl.textContent = MODES[settings.mode].goal; showBest(); }
function selectMode(name){ settings.mode = name; showMode(); saveSettings(); }
export function stepMode(by){ selectMode(modeNames[(modeNames.indexOf(settings.mode)+by+modeNames.length)%modeNames.length]); }   // wraps round at both ends
showMode();

// Volume and quality controls. They apply at once and are remembered.
const volumeEl = document.getElementById('volume'), volumeOut = document.getElementById('volumeOut');
const qualityEls = document.querySelectorAll('[data-quality]');
function showVolume(){ volumeEl.value = Math.round(settings.volume*100); volumeOut.textContent = volumeEl.value+'%'; }
function showQuality(){ qualityEls.forEach(b=>b.classList.toggle('on', b.dataset.quality===settings.quality)); }
volumeEl.oninput = ()=>{ settings.volume = volumeEl.value/100; showVolume(); AU.setVolume(settings.volume); saveSettings(); };
qualityEls.forEach(b=>{ b.onclick = ()=>{ settings.quality = b.dataset.quality; showQuality(); resize(); saveSettings(); b.blur(); }; });
showVolume(); showQuality();

export function select(i){ sel = (i+CARS.length)%CARS.length; settings.car = sel; saveSettings(); buildMenu(); }   // wraps round at both ends
export const menuOpen = () => menu.style.display!=='none';
const coinsEl = document.getElementById('coins');
function showCoins(){ coinsEl.textContent = 'Coins: '+coins(); }
showCoins();
export function showMenu(){ showBest(); showCoins(); menu.style.display='flex'; }
export function hideMenu(){ menu.style.display='none'; }
