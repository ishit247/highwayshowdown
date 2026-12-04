// The gantries over the road that mark the gates of a run: the last one passed and the next one, so one is never
// taken away while it is still in view.
import * as THREE from '../three.js';
import { scene } from '../render/scene.js';
import { BARRIER } from '../config.js';
import { S } from '../state.js';
import { MODES, gateS } from '../sim/modes.js';
import { placeOn } from './road.js';

const POST_X = BARRIER + .5, POST_H = 7.2, BOARD_W = 2*BARRIER - .6, BOARD_H = 1.7, BOARD_Y = 6.2;
const SHOW_M = 540;                      // the road is drawn about 560 m ahead; a gate beyond its end would float

function boardMat(text, color, chequered){
  const c = document.createElement('canvas'); c.width = 1024; c.height = 120;
  const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0,0,1024,120);
  if (chequered) for (let i=0;i<34;i++) for (let j=0;j<4;j++) if (i<9 || i>24){ x.fillStyle = (i+j)%2 ? '#111' : '#f4f4f4'; x.fillRect(i*30.12,j*30,30.12,30); }
  x.fillStyle = '#fff'; x.font = 'bold 84px "Segoe UI",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text,512,62);
  return new THREE.MeshBasicMaterial({map:THREE.canvasTexture(c)});       // unlit, so the boards read at night like lit signs
}
const checkpointMat = boardMat('CHECKPOINT', '#0b6b3a', false), finishMat = boardMat('FINISH', '#b3191f', true);

const steel = new THREE.MeshLambertMaterial({color:0x777d85});
const postGeo = new THREE.BoxGeometry(.35,POST_H,.35), beamGeo = new THREE.BoxGeometry(2*POST_X,.3,.3), boardGeo = new THREE.PlaneGeometry(BOARD_W,BOARD_H);
function makeGantry(){
  const g = new THREE.Group();
  for (const side of [-1,1]){ const p = new THREE.Mesh(postGeo, steel); p.position.set(side*POST_X, POST_H/2, 0); g.add(p); }
  const beam = new THREE.Mesh(beamGeo, steel); beam.position.y = BOARD_Y; g.add(beam);
  const board = new THREE.Mesh(boardGeo, checkpointMat); board.position.set(0, BOARD_Y, -.2); board.rotation.y = Math.PI; g.add(board);   // faces the cars driving up to it
  g.visible = false; scene.add(g);
  return {g, board};
}
const gantries = [makeGantry(), makeGantry()];

export function placeGates(){
  const m = MODES[S.mode];
  for (let k=S.gate; k<=S.gate+1; k++){
    const {g, board} = gantries[k%2];
    g.visible = S.started && k>0 && k<=m.gates && gateS(k) < S.s+SHOW_M;
    if (!g.visible) continue;
    board.material = k===m.gates ? finishMat : checkpointMat;
    placeOn(g, gateS(k), 0, 0);
  }
}
