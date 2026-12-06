// The one owner of the game state S and the car being driven. Other modules read and write S's fields;
// only newRun() replaces S itself.
import { CARS } from './cars/specs.js';
import { START_S } from './config.js';

function freshState() {
  return {
    s:START_S, d:0, psi:0, v:0, steer:0, throttle:0, brake:0, hand:0,
    gear:0, rpm:900, shiftT:0, health:100, pullBias:0, cracks:[],
    dist:0, overtakes:0, score:0, flash:0, shake:0, needle:0,
    ac:false, auto:true, neutral:false, rev:false, shAnim:0, lastGear:0,
    popQ:[], flameI:0, sigL:false, sigR:false, sigSteer:0, lights:0, sky:'day', dark:0, clock:0, weather:'clear', rain:0, mist:0, roofed:0, hoodA:0, hoodOpen:false, cam:'fp', started:false, scrapeT:0, slip:0, skid:0, cool:0, t:0, hint:12,
    over:'',                                           // how the run ended: 'wrecked', 'finished', 'timeup', 'busted' or 'evaded' (wrecked in a police chase); empty while it goes on
    newBest:false,                                     // this run's result went into the leaderboard (scores.js)
    mode:'endless', raceT:0, gate:0, gateNote:0,       // see sim/modes.js: seconds on the clock, gates passed, seconds left of the checkpoint message
    place:0,                                           // the player's place over the finish line in a race (1 = won)
    stars:0, chaseT:0, copHits:0, bust:0, evade:0, spotted:false, // see sim/police.js: wanted level (0 = no chase), seconds chased, police cars the player hit, 0..1 towards busted and towards evaded, in a helicopter's light
    bonus:0, escapePay:0, escapeNote:0,                // score from escapes, what the last one paid, seconds left of its message
    mult:1, cleanT:0, closePasses:0, closePay:0, closeNote:0, earned:0, points:0,   // see sim/scoring.js: multiplier, seconds towards its next step,
                                                       // close passes, what the last paid, seconds left of its message, points before and after multiplying
    coins:0, recorded:false                            // coins this run paid into the wallet, and whether recordRun has taken this run (scores.js)
  };
}

export let S = freshState(), car = CARS[0];
export function newRun(c) { car = c; S = freshState(); }

export const keys = {};                                // held keys, by lower-case e.key
export const W = {x:0,y:0,z:0,H:0,fx:0,fz:1};          // player world pose, written by the renderer each frame (sparks and smoke start here)
export const free = {rel:0, pitch:.35, dist:9};        // free orbit camera (mouse): rel = angle around the car, any value = full 360 degrees
export const look = {yaw:0, pitch:0, drag:false};      // mouse look (hold left button and move)
