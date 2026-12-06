// The repeatable behaviour checks from docs/architecture.md section 8. Each returns {name, ok, detail}.
// They read the game through window.__g (see installProbe in harness.mjs) and drive it with keys.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './harness.mjs';

const MUSCLE_GT = '3', COMPACT_HATCH = '1', SPORTS_COUPE = '4';

// back to the menu if a run is going, pick a car by its number key, start a run with a known random seed and the
// automatic gearbox (the game remembers the mode, so an earlier check may have left it on manual)
async function start(p, carKey, seed = 42) {
  if (await p.eval('document.getElementById("menu").style.display === "none"')) await p.press('m');
  await p.press(carKey);
  await p.eval(`__seed(${seed})`);
  await p.press('Enter');
  if (!await S(p, 'S.auto')) await p.press('t');
}
const S = (p, expr) => p.eval(`(S => (${expr}))(__g.S)`);

async function flames(p) {
  await start(p, MUSCLE_GT);
  await p.press('t');                                                    // manual gearbox, so nothing shifts on its own
  await p.eval(`(() => { let prev = 0; window.__bursts = 0;
    __watchers = [() => { const f = __g.S.flameI; if (f > prev + 1e-6) __bursts++; prev = f; }]; })()`);
  const bursts = async () => { const n = await p.eval('__bursts'); await p.eval('__bursts = 0'); return n; };
  await p.down('w'); await p.run(128); const hold = await bursts();     // 2 s of gas in 1st gear, at the limiter
  await p.press('e'); await p.run(64); const up = await bursts();       // upshift
  await p.up('w'); await p.down('s'); await p.run(64); await p.up('s'); await bursts();
  await p.press('q'); await p.run(64); const down = await bursts();     // downshift
  await p.eval('__watchers = []');
  return { name: 'flames: 2 bursts on upshift, 4 on downshift, 0 holding gas', ok: hold === 0 && up === 2 && down === 4,
           detail: `hold ${hold}, up ${up}, down ${down}` };
}

async function neutral(p) {
  await start(p, COMPACT_HATCH);
  await p.press('x');
  await p.down('w'); await p.run(128); await p.up('w');
  const { v, rpm, n } = await S(p, '({ v: S.v, rpm: S.rpm, n: S.neutral })');
  return { name: 'neutral: throttle gives no speed, rpm still rises', ok: n && v === 0 && rpm > 3000,
           detail: `speed ${v.toFixed(3)} m/s, ${Math.round(rpm)} rpm` };
}

async function camera(p) {
  await start(p, COMPACT_HATCH);
  const seen = [await S(p, 'S.cam')];
  for (let i = 0; i < 3; i++) { await p.press('v'); seen.push(await S(p, 'S.cam')); }
  return { name: 'V cycles cockpit, chase, free, cockpit', ok: seen.join() === 'fp,chase,free,fp', detail: seen.join(' > ') };
}

async function brakeLights(p) {
  await start(p, COMPACT_HATCH);
  const tail = () => p.eval('__g.playerMesh.userData.tail.color.getHex()');
  await p.down('w'); await p.run(64); const gas = await tail();
  await p.up('w'); await p.down('s'); await p.run(8); const braking = await tail();
  await p.up('s'); await p.run(8); const released = await tail();
  return { name: 'brake lamps: bright only while S is held', ok: braking === 0xff2a2a && gas === 0x8a1010 && released === 0x8a1010,
           detail: `gas ${gas.toString(16)}, brake ${braking.toString(16)}, released ${released.toString(16)}` };
}

async function reverse(p) {
  await start(p, COMPACT_HATCH);
  const s0 = await S(p, 'S.s');
  await p.down('s'); await p.run(128);
  const back = await S(p, '({ s: S.s, v: S.v, rev: S.rev })');
  const lamps = await p.eval('({ rev: __g.playerMesh.userData.reverseLamp.color.getHex(), tail: __g.playerMesh.userData.tail.color.getHex() })');
  await p.up('s'); await p.down('w'); await p.run(192); await p.up('w');
  const fwd = await S(p, '({ s: S.s, rev: S.rev })');
  const ok = back.rev && back.s < s0 - 2 && back.v > 1 && back.v <= 6.01 && lamps.rev === 0xfff6cc && lamps.tail === 0x8a1010 && !fwd.rev && fwd.s > back.s;
  return { name: 'reverse: S at a standstill backs up with white lamps; W stops then drives forward', ok,
           detail: `moved ${(back.s - s0).toFixed(1)} m at ${back.v.toFixed(1)} m/s, lamps ${lamps.rev.toString(16)}/${lamps.tail.toString(16)}, then forward ${(fwd.s - back.s).toFixed(1)} m, rev ${fwd.rev}` };
}

async function toggles(p) {
  await start(p, COMPACT_HATCH);
  const got = [];
  const after = async (key, expr) => { await p.press(key); got.push(key + '=' + JSON.stringify(await S(p, expr))); };
  await after('t', 'S.auto'); await after('t', 'S.auto');
  await after('x', 'S.neutral'); await after('x', 'S.neutral');
  await after('z', '[S.sigL, S.sigR]'); await after('c', '[S.sigL, S.sigR]'); await after('c', '[S.sigL, S.sigR]');
  await after('l', 'S.lights'); await after('l', 'S.lights'); await after('l', 'S.lights');
  await after('b', 'S.hoodOpen'); await after('b', 'S.hoodOpen');
  const want = 't=false t=true x=true x=false z=[true,false] c=[false,true] c=[false,false] l=1 l=2 l=0 b=true b=false';
  return { name: 'T, X, Z, C, L, B toggle what the menu says', ok: got.join(' ') === want, detail: got.join(' ') };
}

async function night(p) {
  await start(p, COMPACT_HATCH);
  const fog = () => p.eval('__g.scene.fog.color.getHex()');
  const day = await fog();
  await p.press('k'); await p.run(600);
  const dark = await fog(), on = await S(p, 'S.sky');
  await p.press('k'); await p.run(600);                     // automatic cycle, starts at noon
  const noon = await fog(), auto = await S(p, 'S.sky');
  await p.eval('__g.S.clock = .5'); await p.run(600);            // jump the clock to midnight
  const midnight = await fog();
  await p.press('k'); await p.run(600);
  const back = await fog();
  return { name: 'K cycles day, night, automatic (dark at midnight), day',
           ok: on === 'night' && dark !== day && auto === 'auto' && noon === day && midnight === dark && back === day,
           detail: `day ${day.toString(16)}, night ${dark.toString(16)}, auto noon ${noon.toString(16)}, auto midnight ${midnight.toString(16)}, back ${back.toString(16)}` };
}

async function weather(p) {
  await start(p, COMPACT_HATCH);
  const view = () => p.eval('[__g.scene.fog.far, __g.scene.fog.color.getHex()]');
  const [clearFar, clearColor] = await view();
  await p.press('j'); await p.run(900);
  const [rainFar, rainColor] = await view(), rainState = await S(p, 'S.weather');
  await p.press('j'); await p.run(900);
  const [fogFar] = await view(), fogState = await S(p, 'S.weather');
  await p.press('j'); await p.run(900);
  const [backFar] = await view();
  return { name: 'J cycles clear, rain, fog, clear (rain greys and shortens the view, fog shortens it most)',
           ok: rainState === 'rain' && fogState === 'fog' && rainFar < clearFar && fogFar < rainFar && rainColor !== clearColor && Math.abs(backFar - clearFar) < 3,   // the sky stops updating once it is within .4% of its target
           detail: `fog far: clear ${clearFar|0}, rain ${rainFar|0}, fog ${fogFar|0}, back ${backFar|0}` };
}

async function noFlamesOnPlainCars(p) {
  const seen = [];
  for (const [name, key] of [['hatch', COMPACT_HATCH], ['sedan', '2']]) {
    await start(p, key);
    await p.press('t');                                                  // manual gearbox
    await p.eval(`(() => { window.__bursts = 0; let prev = 0;
      __watchers = [() => { const f = __g.S.flameI; if (f > prev + 1e-6) __bursts++; prev = f; }]; })()`);
    await p.down('w'); await p.run(128); await p.press('e'); await p.run(64); await p.press('q'); await p.run(64); await p.up('w');
    seen.push(`${name}=${await p.eval('__bursts')}`);
    await p.eval('__watchers = []');
  }
  return { name: 'hatch and sedan: no exhaust bangs or flames on gear changes', ok: seen.join(' ') === 'hatch=0 sedan=0', detail: seen.join(' ') };
}

async function wetBraking(p) {
  const stop = async rain => {
    await start(p, COMPACT_HATCH);
    await p.eval(`(S => { S.weather = '${rain ? 'rain' : 'clear'}'; S.rain = ${rain}; S.v = 30; S.s0 = S.s; S.throttle = 0; })(__g.S)`);
    await p.down('s'); await p.run(48);                    // .75 s of braking from 30 m/s, still well above standstill
    const d = await S(p, 'S.s - S.s0'), v = await S(p, 'S.v');
    await p.up('s'); return { d, v };
  };
  const dry = await stop(0), wet = await stop(1);
  return { name: 'rain: braking from 30 m/s sheds less speed on a wet road than a dry one',
           ok: wet.v > dry.v + 1 && wet.d > dry.d,
           detail: `after .75 s: dry ${dry.v.toFixed(1)} m/s in ${dry.d.toFixed(1)} m, wet ${wet.v.toFixed(1)} m/s in ${wet.d.toFixed(1)} m` };
}

// Quads on the road after each kind of driving. Each case starts a new run, so it also needs the restart to clear the marks.
async function skidMarks(p) {
  const marks = () => p.eval('__g.scene.getObjectByName("skidMarks").geometry.drawRange.count / 6');
  const drive = async (car, v, keys) => {
    await start(p, car);
    const before = await marks();
    await p.eval(`(S => { S.v = ${v}; })(__g.S)`);
    for (const k of keys) await p.down(k);
    await p.run(48);
    for (const k of keys) await p.up(k);
    return [before, await marks()];
  };
  const got = { cruise: await drive(COMPACT_HATCH, 20, ['w']), hatchLaunch: await drive(COMPACT_HATCH, 0, ['w']), muscleLaunch: await drive(MUSCLE_GT, 0, ['w']),
                brake: await drive(COMPACT_HATCH, 30, ['s']), handbrake: await drive(COMPACT_HATCH, 25, [' ', 'a']) };
  const none = k => got[k][1] === 0, some = k => got[k][1] > 4;
  return { name: 'skid marks: from handbrake, hard braking and Muscle GT wheelspin, not from normal driving; a restart clears them',
           ok: none('cruise') && none('hatchLaunch') && some('muscleLaunch') && some('brake') && some('handbrake') && Object.values(got).every(([b]) => b === 0),
           detail: Object.entries(got).map(([k, [b, a]]) => `${k} ${b}>${a}`).join(', ') };
}

// A long drive that rams traffic (an autopilot steers at the nearest car ahead), then weaves into both rails.

// How deep the player's body is pushed in (metres) and how worn its paint gets, after each kind of driving.
async function dents(p) {
  const damage = expr => p.eval(`(() => { let deep = 0, worn = 0;
    const car = ${expr}; if (!car) return null;
    for (const m of car.children) if (m.isMesh && m.geometry.attributes.rest){
      const { position: P, rest: R, scuff: F } = m.geometry.attributes;      // direct children of the car that sit at its origin: car space
      if (m.position.lengthSq() || m.rotation.x || m.rotation.z) continue;
      for (let i = 0; i < P.count; i++){ deep = Math.max(deep, Math.hypot(P.getX(i)-R.getX(i), P.getY(i)-R.getY(i), P.getZ(i)-R.getZ(i))); worn = Math.max(worn, F.getX(i)); }
    } return { deep, worn }; })()`);
  const clean = async () => { await start(p, COMPACT_HATCH); return damage('__g.playerMesh'); };
  const ram = async v => {
    const before = await clean();
    await p.eval(`(S => { S.v = 25; })(__g.S)`); await p.run(64);
    await p.eval(`(S => { const t = __g.traffic[0]; t.s = S.s + 6; t.d = S.d; t.v = 5; t.cool = 0; S.psi = 0; S.v = 5 + ${v}; window.__hit = t; })(__g.S)`);
    await p.run(32);
    return { before, after: await damage('__g.playerMesh'), other: await p.eval('__hit.hit') };
  };
  const slow = await ram(8), fast = await ram(25);
  await clean();
  await p.eval(`(S => { S.d = __g.BARRIER; S.v = 20; S.psi = 0; })(__g.S)`); await p.run(48);
  const rail = await damage('__g.playerMesh'), restart = await clean();
  const none = r => r.deep === 0 && r.worn === 0;
  const f = r => `${(r.deep*100).toFixed(1)} cm/${r.worn.toFixed(2)}`;
  return { name: 'dents: deeper at higher speed, a rail scratches the paint, a restart repairs the car',
           ok: none(slow.before) && none(restart) && slow.other && fast.other && slow.after.deep > .02 && fast.after.deep > slow.after.deep*1.5 && fast.after.deep < .45 && rail.worn > .2,
           detail: `slow ${f(slow.after)}, fast ${f(fast.after)}, rail ${f(rail)}, restart ${f(restart)}` };
}
// Health is topped up every frame so the run never ends. In the time trial: Endless sets off police chases, which
// this check is not about and which slow it down a lot. Leaves the menu on endless.
async function contacts(p) {
  if (await p.eval('document.getElementById("menu").style.display === "none"')) await p.press('m');
  await p.eval(`document.querySelector('[data-mode=trial]').click()`);
  await start(p, SPORTS_COUPE, 7);
  await p.eval(`(() => {
    const R = window.__contacts = { npcHits: 0, railHits: 0, npc: -1e9, rail: -1e9, npcPairs: 0, frames: 0, chase: true };
    let steer = null;
    const steerTo = k => { if (k === steer) return; if (steer) __key(steer, false); if (k) __key(k, true); steer = k; };
    __watchers = [() => {
      const S = __g.S, car = __g.car, T = __g.traffic; R.frames++;
      let hitNpc = false;
      for (const t of T) {                       // player vs NPC, in the overlap box the game itself uses
        if (t.cool === 1) { R.npcHits++; hitNpc = true; }
        const hl = (car.len + t.sp.len) / 2 * .92, hw = (car.wid + t.sp.wid) / 2 * .9;
        const gs = hl - Math.abs(t.s - S.s), gd = hw - Math.abs(t.d - S.d);
        if (gs > -1 && gd > -1) R.npc = Math.max(R.npc, Math.min(gs, gd));
      }
      if (S.health < 100) { if (!hitNpc) R.railHits++; S.health = 100; }
      if (R.chase) {                             // head for the nearest car ahead (or the centre lane); D turns right (+d, psi falls)
        let near = null; for (const t of T) if (t.s > S.s && t.s - S.s < 300 && (!near || t.s < near.s)) near = t;
        const want = -Math.max(-.12, Math.min(.12, ((near ? near.d : 0) - S.d) * .06));
        steerTo(S.psi > want + .01 ? 'd' : S.psi < want - .01 ? 'a' : null);
      } else steerTo(null);
      const ext = (car.wid / 2 + .2) * Math.abs(Math.cos(S.psi)) + (car.len / 2 + .1) * Math.abs(Math.sin(S.psi));
      R.rail = Math.max(R.rail, Math.abs(S.d) + ext - (__g.BARRIER - .45));
      let pair = false;
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
        const a = T[i], b = T[j];
        if (Math.abs(a.s - b.s) < (a.sp.len + b.sp.len) / 2 && Math.abs(a.d - b.d) < (a.sp.wid + b.sp.wid) / 2 * .9) pair = true;
      }
      if (pair) R.npcPairs++;
    }];
  })()`);
  await p.down('w');
  await p.run(3840);                             // 60 s ramming traffic
  await p.eval('__contacts.chase = false');
  for (const k of ['d', 'a', 'd', 'a', 'd', 'a']) { await p.down(k); await p.run(128); await p.up(k); }   // 12 s rail to rail
  await p.up('w');
  const R = await p.eval('__watchers = [], __contacts');
  await p.press('m'); await p.eval(`document.querySelector('[data-mode=endless]').click()`);
  return [
    { name: 'player never overlaps an NPC car', ok: R.npc <= 1e-9 && R.npcHits >= 10, detail: `closest ${R.npc.toFixed(3)} m (negative = gap) over ${R.npcHits} NPC hits, ${R.frames} frames` },
    { name: 'player never ends up past the rail', ok: R.rail <= 1e-9 && R.railHits >= 3, detail: `max overshoot ${R.rail.toFixed(3)} m, ${R.railHits} rail hits` },
    { name: 'NPC cars never overlap each other', ok: R.npcPairs === 0, detail: `${R.npcPairs} frames with an overlap` },
  ];
}

async function offlineCache(p) {
  const src = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const cacheName = src.match(/const CACHE = '([^']+)'/)[1];
  const assets = JSON.parse(src.match(/const ASSETS = (\[[^\]]*\])/s)[1].replace(/'/g, '"'));
  const r = await p.eval(`(async () => {
    await navigator.serviceWorker.ready;
    const c = await caches.open(${JSON.stringify(cacheName)});
    return { names: await caches.keys(), urls: (await c.keys()).map(q => new URL(q.url).pathname) };
  })()`);
  const missing = assets.map(a => a.replace(/^\./, '')).filter(a => !r.urls.includes(a));
  return { name: 'service worker installs and caches every file in sw.js', ok: r.names.includes(cacheName) && missing.length === 0,
           detail: `${cacheName}: ${assets.length - missing.length}/${assets.length} files` + (missing.length ? ', missing ' + missing.join(' ') : '') };
}

// The settings controls in the start menu: they apply at once and are kept in browser storage.
async function settingsScreen(p) {
  if (await p.eval('document.getElementById("menu").style.display === "none"')) await p.press('m');
  const out = await p.eval(`(async () => {
    const sc = await import('/src/render/scene.js');
    const v = document.getElementById('volume'); v.value = 40; v.dispatchEvent(new Event('input'));
    document.querySelector('[data-quality=low]').click();
    const saved = JSON.parse(localStorage.getItem('highway-dash:v1:settings'));
    const low = sc.renderer.getPixelRatio();
    document.querySelector('[data-quality=high]').click();
    return { vol: saved.volume, q: saved.quality, low, high: sc.renderer.getPixelRatio(), keys: !!document.getElementById('keylist') };
  })()`);
  return { name: 'settings: volume and quality apply and are stored, key list present',
           ok: out.vol === 0.4 && out.q === 'low' && out.low === 1 && out.high >= 1 && out.keys, detail: JSON.stringify(out) };
}

// starts a run in a given mode
async function pickRun(p, mode, car) {
  if (await p.eval('document.getElementById("menu").style.display === "none"')) await p.press('m');
  await p.eval(`document.querySelector('[data-mode=${mode}]').click()`);
  await start(p, car);
}
// puts the car just before a gate and drives it over
async function toGate(p, s) {
  await p.eval(`(S => { S.s = ${s - 5}; S.d = 0; S.psi = 0; S.v = 30; S.health = 100; for (const t of __g.traffic) t.s = S.s - 100; })(__g.S)`);
  await p.run(16);
}

// Game modes. Leaves the menu on endless, as it found it.
async function modes(p) {
  const now = () => S(p, '({ over: S.over, gate: S.gate, t: S.raceT, s: S.s, v: S.v })');

  await pickRun(p, 'trial', SPORTS_COUPE);
  await p.run(64); const waiting = await now();                          // the clock waits for the car to pull away
  await p.down('w'); await p.run(64); await p.up('w'); const running = await now();
  await toGate(p, 5030); const done = await now();
  await p.run(64); const after = await now();                            // and stops at the finish

  await pickRun(p, 'checkpoint', COMPACT_HATCH);
  await p.down('w'); await p.run(64); await p.up('w');
  const gates = []; for (let k = 1; k <= 8; k++) { await toGate(p, 30 + 800*k); gates.push(await now()); }
  await p.press('r'); const again = await now();
  await p.down('w'); await p.run(64); await p.up('w'); await p.run(64*50); const late = await now();   // rolls to a stop: the first leg's time runs out

  await pickRun(p, 'endless', SPORTS_COUPE); await toGate(p, 6430); const endless = await now();
  await p.press('m');
  return [
    { name: 'time trial: the clock starts on pulling away and stops at 5 km',
      ok: waiting.t === 0 && running.t > .9 && running.t <= 1 && !running.over && done.over === 'finished' && after.t === done.t,
      detail: `waiting ${waiting.t}, after 1 s ${running.t.toFixed(2)}, end '${done.over}'` },
    { name: 'checkpoint race: 8 gates finish it, a restart clears it, an empty clock ends it',
      ok: gates.every((g, i) => g.gate === i + 1 && g.over === (i === 7 ? 'finished' : '')) && again.gate === 0 && again.t < .1 && !again.over && late.over === 'timeup' && late.gate === 0,
      detail: `gates ${gates.map(g => g.gate).join('')}, end '${gates[7].over}', idle run '${late.over}' at ${late.t.toFixed(1)} s` },
    { name: 'endless: no gates and no clock', ok: !endless.over && endless.gate === 0 && endless.t === 0, detail: `gate ${endless.gate}, clock ${endless.t}` },
  ];
}

// The leaderboard: only a better result replaces the best one, and only finished timed runs count.
async function leaderboard(p) {
  const stored = (mode, style) => p.eval(`JSON.parse(localStorage.getItem('highway-dash:v1:scores') || '{}').${mode}?.${style} ?? null`);
  const menuRow = () => p.eval('document.getElementById("best").textContent');
  const finishTrial = async t => {
    await pickRun(p, 'trial', MUSCLE_GT);
    await p.eval(`__g.S.raceT = ${t}`); await toGate(p, 5030);
    return { over: await S(p, 'S.over'), newBest: await S(p, 'S.newBest'), best: Math.floor(await stored('trial', 'muscle')) };
  };
  await pickRun(p, 'trial', MUSCLE_GT);
  await p.down('w'); await p.run(64); await p.up('w'); await p.press('m');
  const unfinished = await stored('trial', 'muscle');
  const runs = [await finishTrial(100), await finishTrial(200), await finishTrial(90)];
  await p.press('m'); const trialRow = await menuRow();

  await pickRun(p, 'endless', MUSCLE_GT);
  await p.eval('__g.S.dist = 1e6'); await p.run(1);
  await p.press('m'); const left = await stored('endless', 'muscle'), endlessRow = await menuRow();   // leaving an endless run keeps its score
  await pickRun(p, 'endless', MUSCLE_GT);
  await p.eval('__g.S.over = "wrecked"; __g.S.dist = 9e6'); await p.run(2);
  const afterWreck = await S(p, 'S.score'); await p.press('m');

  // a second copy of the module reads storage as a new visit would; then the same with junk in storage
  const visit = await p.eval(`(async () => {
    const key = 'highway-dash:v1:scores', good = localStorage.getItem(key), muscle = { style: 'muscle' };
    const back = (await import('/src/scores.js?visit')).bestOf('endless', muscle);
    const junk = [];
    for (const [i, text] of ['{oops', 'null', '{"endless":{"muscle":"9"},"trial":5}'].entries()) {
      localStorage.setItem(key, text); junk.push((await import('/src/scores.js?junk' + i)).ranking('endless').length);
    }
    localStorage.setItem(key, good);
    return { back, junk: junk.join('') };
  })()`);
  return [
    { name: 'leaderboard: a time trial counts only when finished, and only a faster time replaces the best',
      ok: unfinished === null && runs.every(r => r.over === 'finished') && runs.map(r => r.best).join() === '100,100,90' && runs.map(r => r.newBest).join() === 'true,false,true' && trialRow.includes('Muscle GT 1:30.'),
      detail: `unfinished ${unfinished}, bests ${runs.map(r => r.best).join()}, menu '${trialRow}'` },
    { name: 'leaderboard: leaving an endless run keeps its score, and a wreck stops scoring',
      ok: left === 100000 && endlessRow.startsWith('1 Muscle GT 100000') && afterWreck < 100, detail: `stored ${left}, after a wreck ${afterWreck}, menu '${endlessRow}'` },
    { name: 'leaderboard: survives a new visit, and junk in storage gives an empty one', ok: visit.back === 100000 && visit.junk === '000', detail: JSON.stringify(visit) },
  ];
}

// Race against AI rivals. Leaves the menu on endless, as it found it.
async function race(p) {
  const rivals = () => p.eval('__g.rivals.map(t => ({ s: t.s, v: t.v, fin: t.finishT }))');
  const place = () => p.eval(`import('/src/sim/modes.js').then(m => m.place())`);

  await pickRun(p, 'race', SPORTS_COUPE);
  await p.run(64); const grid = await rivals(), gridS = await S(p, 'S.s'), gridPlace = await place();   // they wait for the player
  await p.down('w'); await p.run(64); await p.up('w'); const launched = await rivals();

  // the player crosses the line just after one rival has finished, with the other two behind
  await p.eval(`(S => { const R = __g.rivals; S.s = 5020; S.d = 0; S.psi = 0; S.v = 30; S.health = 100;
    for (const t of __g.traffic) t.s = S.s - 100;
    R[0].s = 5035; R[1].s = 4900; R[2].s = 4890; })(__g.S)`);
  await p.run(32); const end = await S(p, '({ over: S.over, place: S.place })');

  // rivals race through traffic: the player shadows the last of them on the hard shoulder, where nothing can touch it
  await pickRun(p, 'race', SPORTS_COUPE);
  await p.down('w'); await p.run(8); await p.up('w');
  await p.eval(`(() => { const R = window.__race = { pairs: 0, passes: 0 }, behind = new Map();   // traffic car -> which rivals are behind it
    __watchers = [() => { const S = __g.S, T = __g.traffic, Rv = __g.rivals;
      S.s = Math.min(...Rv.map(t => t.s)) - 30; S.d = 5.9; S.v = 0; S.psi = 0; S.health = 100;
      for (const o of T) { if (o.rival) continue; const now = Rv.map(r => r.s < o.s), was = behind.get(o);
        if (was) R.passes += was.filter((b, i) => b && !now[i]).length; behind.set(o, now); }
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j];
        if (Math.abs(a.s - b.s) < (a.sp.len + b.sp.len) / 2 && Math.abs(a.d - b.d) < (a.sp.wid + b.sp.wid) / 2 * .9) R.pairs++; }
    }]; })()`);
  await p.run(64*RACE_SECONDS);
  const field = await p.eval(`(__watchers = [], __race)`);
  await p.press('m'); await p.eval(`document.querySelector('[data-mode=endless]').click()`);
  return [
    { name: 'race: three rivals wait on the grid ahead of the player, who is 4th, and pull away with it',
      ok: grid.length === 3 && grid.every(t => t.v === 0 && t.s > gridS) && gridPlace === 4 && launched.every(t => t.v > 3),
      detail: `${grid.length} rivals, speeds ${grid.map(t => t.v).join('/')} then ${launched.map(t => t.v.toFixed(1)).join('/')} m/s, place ${gridPlace}` },
    { name: 'race: crossing the line after one rival ends the race in 2nd place',
      ok: end.over === 'finished' && end.place === 2, detail: `'${end.over}', place ${end.place}` },
    { name: `race: rivals overtake traffic (at least ${RACE_MIN_PASSES} passes in ${RACE_SECONDS} s) and never overlap another car`,
      ok: field.passes >= RACE_MIN_PASSES && field.pairs === 0,
      detail: `${field.passes} passes, ${field.pairs} frames with an overlap` },
  ];
}
const RACE_SECONDS = 60, RACE_MIN_PASSES = 10;

// Police in Endless: speed traps and the chase they start. Leaves the menu on endless, as it found it.
async function chase(p) {
  const now = () => S(p, '({ s: S.s, v: S.v, stars: S.stars, over: S.over, hits: S.copHits, bust: S.bust, evade: S.evade, spotted: S.spotted, t: S.chaseT, score: S.score, note: S.escapeNote })');
  const cops = () => p.eval('__g.cops.map(t => ({ s: t.s, d: t.d, v: t.v, kind: t.sp.kind, hit: t.hit, parked: t.parked }))');
  const helis = () => p.eval('__g.helis.map(h => ({ s: h.s, sight: h.sight }))');
  const pullAway = async () => { await p.down('w'); await p.run(16); await p.up('w'); };
  const clearRoad = 'for (const o of __g.traffic) if (!o.cop) o.s = S.s + 600;';
  const atTrap = (v) => `(S => { ${clearRoad} const c = __g.cops.find(t => t.parked); S.s = c.s - 20; S.d = 0; S.psi = 0; S.v = ${v}; })(__g.S)`;
  const newRun = async () => { await pickRun(p, 'endless', SPORTS_COUPE); await pullAway(); await p.eval('__g.S.s = 400'); await p.run(1); };   // the first trap is parked by now
  const goChase = async () => { await newRun(); await p.eval(atTrap(40)); await p.run(64); };                     // 144 km/h past a trap

  // a speed trap waits on the shoulder; passing it at 90 km/h does nothing; at 144 km/h it waits until the player is past, then gives chase
  await newRun();
  const parked = await cops();
  await p.eval(atTrap(25)); await p.run(64); const slow = await now(), slowCops = await cops();
  await p.eval(atTrap(40)); await p.run(8); const approaching = await now();
  await p.run(56); const caught = await now();
  await p.run(64*3); const chaser = (await cops())[0];

  // busted: stopped with a police car just behind; not after 2.5 s, but after 3
  await goChase();
  await p.eval(`(S => { S.v = 0; ${clearRoad} const c = __g.cops[0]; c.s = S.s - 7; c.d = S.d; c.lane = 1; c.v = 0; })(__g.S)`);
  await p.run(160); const early = await now();
  await p.run(48); const late = await now();

  // hits: the player runs into the back of a slower police car (counts), then one rams the player (does not)
  await goChase();
  await p.eval(`(S => { S.v = 25; S.d = 0; S.psi = 0; ${clearRoad} const c = __g.cops[0]; c.s = S.s + 12; c.d = 0; c.lane = 1; c.v = 10; })(__g.S)`);
  await p.run(64); const struck = await now();
  await p.eval(`(S => { const c = __g.cops[0]; c.s = S.s - 10; c.d = S.d; c.lane = 1; c.v = S.v + 12; c.cool = 0; c.hit = false; })(__g.S)`);
  await p.run(64); const rammed = await now(), rammedBy = (await cops())[0].hit;

  // stars: two hits make 2 stars; time free makes 4 (a helicopter), then 5 (two, a wider light, interceptor coupes)
  await goChase();
  await p.eval('__g.S.copHits = 2'); await p.run(1); const two = await now();
  await p.eval('__g.S.chaseT = 135'); await p.run(1); const four = await now(), fourHelis = await helis();
  await p.eval('__g.S.chaseT = 200'); await p.run(1); const five = await now(), fiveHelis = await helis();
  await p.eval(`(S => { S.s = 1700; S.v = 0; ${clearRoad} for (const c of __g.cops) c.s = S.s - 1000; for (const h of __g.helis) h.s = S.s; })(__g.S)`);   // the helicopters keep the player in sight, so the police send more
  await p.run(64*7); const interceptors = await cops();

  // the helicopter's light: finds the player in the open, not inside a tunnel (900-1500 m)
  await p.eval('(S => { S.v = 0; for (const h of __g.helis) { h.s = S.s; h.v = 0; } })(__g.S)'); await p.run(1); const open = await now();
  await p.eval('(S => { S.s = 1200; S.v = 0; for (const h of __g.helis) { h.s = S.s; h.v = 0; } })(__g.S)'); await p.run(1); const tunnel = await now();

  // evading: at 1 star with the police car lost far behind, nobody else comes, and 5 s out of sight ends the chase
  await goChase();
  await p.eval(`(S => { S.s = 1700; S.v = 0; ${clearRoad} __g.cops[0].s = S.s - 1000; })(__g.S)`);
  await p.run(288); const hiding = await now(), hidingCops = (await cops()).length;
  await p.run(48); const escaped = await now();

  // 20% damage in a chase: with the police right there, the escape bar fills in 1.5 s, the chase ends with its bonus, the run goes on
  await goChase();
  await p.eval(`(S => { S.health = 81; S.v = 25; S.d = 0; S.psi = 0; ${clearRoad} const c = __g.cops[0]; c.s = S.s + 12; c.d = 0; c.lane = 1; c.v = 5; })(__g.S)`);
  await p.run(64); const smashed = await now();
  await p.run(64*2); const smashedLater = await now();

  // the police close in from 150 m behind a player held at 25 m/s, through traffic, without overlapping it
  await goChase();
  await p.eval(`(() => { const R = window.__chase = { closest: 1e9, pairs: 0 }; __g.cops[0].s = __g.S.s - 150;
    __watchers = [() => { const S = __g.S, T = __g.traffic; S.v = 25; S.health = 100;
      for (const c of __g.cops) R.closest = Math.min(R.closest, Math.abs(S.s - c.s));
      for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j];
        if (Math.abs(a.s - b.s) < (a.sp.len + b.sp.len) / 2 && Math.abs(a.d - b.d) < (a.sp.wid + b.sp.wid) / 2 * .9) R.pairs++; }
    }]; })()`);
  await p.run(64*CHASE_SECONDS);
  const pursuit = await p.eval('(__watchers = [], __chase)');
  await p.press('m'); await p.eval(`document.querySelector('[data-mode=endless]').click()`);
  return [
    { name: 'police: a speed trap waits on the shoulder, lets 90 km/h pass, and chases 144 km/h out into the lane only once passed',
      ok: parked.length === 1 && parked[0].parked && parked[0].d > 5.4 && parked[0].v === 0 && slow.stars === 0 && slowCops[0].parked
          && approaching.stars === 0 && caught.stars === 1 && !chaser.parked && chaser.v > 5 && Math.abs(chaser.d - 3.6) < .5,
      detail: `${parked.length} trap at d ${parked[0]?.d.toFixed(1)}, slow pass ${slow.stars} stars, fast approach ${approaching.stars}, fast pass ${caught.stars}, then chaser at ${chaser?.v.toFixed(1)} m/s, d ${chaser?.d.toFixed(1)}` },
    { name: 'chase: stopped beside a police car for 3 s is busted, and not sooner',
      ok: early.over === '' && early.bust > .7 && late.over === 'busted', detail: `after 2.5 s '${early.over}' (meter ${early.bust.toFixed(2)}), after 3.25 s '${late.over}'` },
    { name: 'chase: running into a police car counts as a hit, being rammed by one does not',
      ok: struck.hits === 1 && rammedBy && rammed.hits === 1, detail: `hits ${struck.hits} then ${rammed.hits}, rammed ${rammedBy}` },
    { name: 'chase: stars rise with hits and time; 4 stars send a helicopter, 5 send two with a wider light and coupes',
      ok: two.stars === 2 && four.stars === 4 && fourHelis.length === 1 && five.stars === 5 && fiveHelis.length === 2 && fiveHelis[0].sight > fourHelis[0].sight
          && interceptors.length > 0 && interceptors.every(c => c.kind === 'coupe'),
      detail: `stars ${two.stars}/${four.stars}/${five.stars}, helicopters ${fourHelis.length}/${fiveHelis.length}, light ${fourHelis[0]?.sight}/${fiveHelis[0]?.sight} m, new police ${interceptors.map(c => c.kind).join(',')}` },
    { name: 'chase: the helicopter light finds the player in the open but not in a tunnel',
      ok: open.spotted && !tunnel.spotted, detail: `open ${open.spotted}, tunnel ${tunnel.spotted}` },
    { name: 'chase: out of sight of the police for 5 s at 1 star ends the chase with a 500 bonus, not sooner, and the run goes on',
      ok: hiding.stars === 1 && hiding.evade > .85 && hidingCops === 0 && escaped.stars === 0 && escaped.note > 0 && escaped.over === '' && escaped.score - hiding.score >= 500,
      detail: `after 4.5 s ${hiding.stars} star (meter ${hiding.evade.toFixed(2)}, ${hidingCops} police), after 5.25 s ${escaped.stars} stars, '${escaped.over}', score ${hiding.score} > ${escaped.score}` },
    { name: 'chase: 20% damage fills the escape bar in 1.5 s with police in sight, then the chase ends with a 500 bonus and the run goes on',
      ok: smashed.stars === 1 && smashed.evade > 0 && smashed.over === '' && smashedLater.stars === 0 && smashedLater.over === '' && smashedLater.score - smashed.score >= 500,
      detail: `after 1 s ${smashed.stars} star, bar ${smashed.evade.toFixed(2)}; after 3 s ${smashedLater.stars} stars, '${smashedLater.over}', score ${smashed.score} > ${smashedLater.score}` },
    { name: `chase: police close in from 150 m within ${CHASE_SECONDS} s and never overlap traffic`,
      ok: pursuit.closest < 12 && pursuit.pairs === 0, detail: `closest ${pursuit.closest.toFixed(1)} m, ${pursuit.pairs} frames with an overlap` },
  ];
}
const CHASE_SECONDS = 15;

// Close passes, the clean-driving multiplier and coins. Each scene holds the player's speed and line every frame and
// keeps the other traffic far ahead, so only the car under test can be passed or hit. Leaves the menu on endless.
async function scoring(p) {
  const now = () => S(p, '({ score: S.score, mult: S.mult, close: S.closePasses, overtakes: S.overtakes, over: S.over, coins: S.coins, health: S.health })');
  const wallet = () => p.eval(`JSON.parse(localStorage.getItem('highway-dash:v1:coins')) ?? 0`);
  const hold = (v, d, test = '') => p.eval(`__watchers = [() => { const S = __g.S; S.v = ${v}; S.d = ${d}; S.psi = 0;
    for (const o of __g.traffic) if (o !== window.__t) o.s = Math.max(o.s, S.s + 300); ${test} }]`);
  // one traffic car 30 m ahead at 10 m/s in the right lane; the player at v m/s with `gap` metres of air beside it
  const pass = async (gap, v) => {
    await pickRun(p, 'endless', SPORTS_COUPE); await p.run(1);
    await p.eval(`(() => { const S = __g.S, t = window.__t = __g.traffic.find(o => !o.cop); t.s = S.s + 30; t.d = 3.6; t.lane = 2; t.v = 10; })()`);
    const d = await p.eval(`3.6 - (__g.car.wid + __t.sp.wid)/2 - ${gap}`);
    await hold(v, d, 'window.__t.v = 10; window.__t.d = 3.6;');
    await p.run(64*5); await p.eval('__watchers = []; window.__t = null');
    return now();
  };
  const close = await pass(.5, 25), wide = await pass(1.5, 25), slow = await pass(.5, 18);

  // 20 s on the move without a hit raises the multiplier; points earned then count double; a rail scrape resets it
  await pickRun(p, 'endless', SPORTS_COUPE); await hold(25, 0);
  await p.run(64*19); const early = await now();
  await p.run(64*2); await p.eval('__watchers = []; __g.S.v = 0'); await p.run(1); const clean = await now();
  await p.eval('__g.S.dist += 1000'); await p.run(1); const doubled = await now();
  await p.eval('(S => { S.d = 99; S.v = 1; })(__g.S)'); await p.run(1); const scraped = await now();
  await p.press('m');                                                    // this run pays its coins before the wallet is read

  // coins: leaving an endless run pays score/100 once; a wreck pays once, not again on restart; junk in storage gives none
  const before = await wallet();
  await pickRun(p, 'endless', SPORTS_COUPE);
  await p.eval('__g.S.dist = 1e5'); await p.run(1); const left = await now();
  await p.press('m'); const afterLeave = await wallet(), menuText = await p.eval('document.getElementById("coins").textContent');
  await pickRun(p, 'endless', SPORTS_COUPE);
  await p.eval('(S => { S.dist = 5e4; S.health = 1; S.d = 99; S.v = 30; S.psi = .4; })(__g.S)'); await p.run(2); const wreck = await now();
  const afterWreck = await wallet(); await p.press('r'); const afterRestart = await wallet();
  const junk = await p.eval(`(async () => {
    const key = 'highway-dash:v1:coins', good = localStorage.getItem(key), got = [];
    for (const [i, text] of ['{oops', '"12"', '-5', '3.5'].entries()) { localStorage.setItem(key, text); got.push((await import('/src/wallet.js?junk' + i)).coins()); }
    localStorage.setItem(key, good); return got.join('');
  })()`);
  await p.press('m');
  return [
    { name: 'close pass: under 1 m beside a car above 80 km/h counts and raises the multiplier; 1.5 m or 65 km/h is a plain overtake',
      ok: close.overtakes === 1 && close.close === 1 && close.mult === 2 && wide.overtakes === 1 && wide.close === 0 && wide.mult === 1 && slow.overtakes === 1 && slow.close === 0,
      detail: `close ${close.close} (×${close.mult}), wide ${wide.close} (×${wide.mult}), slow ${slow.close}; overtakes ${close.overtakes}/${wide.overtakes}/${slow.overtakes}` },
    { name: 'multiplier: ×2 after 20 s without a hit, not before; points then count double; a rail scrape resets it',
      ok: early.mult === 1 && clean.mult === 2 && doubled.score - clean.score === 200 && scraped.mult === 1,
      detail: `at 19 s ×${early.mult}, at 21 s ×${clean.mult}, 100 points paid ${doubled.score - clean.score}, after the rail ×${scraped.mult}` },
    { name: 'coins: an endless run pays score/100 once, into storage and the menu; junk in storage gives none',
      ok: left.score === 10000 && afterLeave - before === 100 && menuText === 'Coins: '+afterLeave && wreck.over === 'wrecked' && afterWreck - afterLeave === wreck.coins && wreck.coins > 0 && afterRestart === afterWreck && junk === '0000',
      detail: `left with ${left.score} -> +${afterLeave - before}, menu '${menuText}', wreck '${wreck.over}' +${afterWreck - afterLeave} (${wreck.coins}), after R +${afterRestart - afterWreck}, junk ${junk}` },
  ];
}

export async function runChecks(p) {
  const results = [];
  for (const check of [offlineCache, flames, neutral, camera, brakeLights, reverse, toggles, night, weather, wetBraking, skidMarks, dents, noFlamesOnPlainCars, contacts, modes, race, chase, scoring, leaderboard, settingsScreen]) {
    console.error(`... ${check.name}`);                      // progress, so a check that hangs names itself
    results.push(...[await check(p)].flat());
  }
  results.push({ name: 'no errors in the console', ok: p.errors.length === 0, detail: p.errors.length ? p.errors.slice(0, 3).join(' | ') : 'clean' });
  return results;
}
