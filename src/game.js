// Starting a run (menu button, Enter, R) and going back to the menu (M).
import { S, newRun } from './state.js';
import { CARS } from './cars/specs.js';
import { AU } from './audio/engine-sound.js';
import { clearTraffic, addRivals } from './sim/traffic.js';
import { MODES } from './sim/modes.js';
import { setUpPolice } from './sim/police.js';
import { camPos, rebuildPlayer } from './render/frame.js';
import { clearSkids } from './render/skids.js';
import { settings } from './settings.js';
import { recordRun } from './scores.js';
import { sel, showMenu, hideMenu } from './ui/menu.js';

export function startGame(){
  recordRun();                                             // R in the middle of a run: its result still counts
  AU.init(); const c = CARS[sel]; AU.setCar(c); clearTraffic(); newRun(c); S.started = true; S.auto = settings.auto; S.cam = settings.cam; S.mode = settings.mode;
  if (MODES[S.mode].rivals) addRivals(MODES[S.mode].rivals);
  setUpPolice();
  camPos.set(0,0,0); rebuildPlayer(); clearSkids(); hideMenu();
  document.activeElement && document.activeElement.blur();
}
export function openMenu(){ recordRun(); S.started=false; S.skid=0; showMenu(); }
