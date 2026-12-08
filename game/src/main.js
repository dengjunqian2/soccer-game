// Grand Soccer — bootstrap and app state machine.
// Wires UI, engine, renderer and audio; owns the tournament, the shootout
// flow, the menu demo match, and the ?shot= / ?sim= hooks used by the
// screenshot and determinism gates.

import { TEAMS, STADIUMS, WEATHERS, quickResult } from './data.js';
import { createMatch, HALF_W } from './engine.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { makeRng } from './rng.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('pitch');
const renderer = createRenderer(canvas);
const audio = createAudio();

const app = {
  audio,
  screen: 'menu',
  mode: 'quick',
  match: null,
  demo: null,
  tournament: null,
  settings: null,
  formation: '4-4-2',
  pickedHome: null,
  pickedAway: null,
  paused: false,
  rematches: 0,
  shotAnim: null,
  time: 0,
};

function baseConfig(home, away) {
  const s = app.settings;
  return {
    home, away,
    seed: s.seed,
    lengthSec: s.lengthSec,
    difficulty: s.difficulty,
    formationH: app.formation,
    formationA: '4-4-2',
    weather: WEATHERS[s.weather],
    weatherLabel: WEATHERS[s.weather].label,
    stadium: STADIUMS[s.stadium],
    stadiumName: STADIUMS[s.stadium].name,
    mode: app.mode,
    knockout: app.mode === 'tournament',
  };
}

function newDemo() {
  app.demo = createMatch(baseConfig(TEAMS[0], TEAMS[1]));
  app.demo.m.autoHome = true;
  renderer.setWeather(WEATHERS[app.settings.weather]);
  renderer.setCrowd(app.settings.seed, TEAMS[0], TEAMS[1]);
}

function startMatch(home, away) {
  const cfg = baseConfig(home, away);
  cfg.seed = app.settings.seed + app.rematches;
  const match = createMatch(cfg);
  app.match = match;
  renderer.setWeather(cfg.weather);
  renderer.setCrowd(cfg.seed, home, away);
  app.screen = 'play';
  app.paused = false;
  ui.showScreen(null);
  ui.updateHUD(match);
  audio.whistle(false);
  return match;
}

function handleEnd(match) {
  const res = match.result();
  if (app.mode === 'tournament' && app.tournament) {
    const t = app.tournament;
    const tie = currentUserTie(t);
    if (tie) {
      tie.homeScore = res.score[0];
      tie.awayScore = res.score[1];
      tie.played = true;
      tie.winner = res.winner === 0 ? tie.home : res.winner === 1 ? tie.away : null;
      simulateRoundOthers(t);
    }
    if (!tie || tie.winner !== t.userTeam) {
      ui.renderResult(res, { tournament: true, hasNext: false });
      app.screen = 'result';
      return;
    }
    if (t.stage === 'f') {
      t.over = true;
      renderer.burstConfetti(320);
      audio.cheer();
      ui.renderTrophy(t, res);
      app.screen = 'trophy';
      return;
    }
    ui.renderResult(res, { tournament: true, hasNext: true });
    app.screen = 'result';
    return;
  }
  ui.renderResult(res, {});
  app.screen = 'result';
}

function currentUserTie(t) {
  const round = t.stage === 'qf' ? t.qf : t.stage === 'sf' ? t.sf : t.f;
  return round.find((tie) => !tie.played && (tie.home === t.userTeam || tie.away === t.userTeam)) || null;
}

function simulateRoundOthers(t) {
  const round = t.stage === 'qf' ? t.qf : t.stage === 'sf' ? t.sf : t.f;
  const rng = makeRng(app.settings.seed + t.stage.length * 131 + 7);
  for (const tie of round) {
    if (tie.played) continue;
    const r = quickResult(tie.home, tie.away, rng);
    tie.homeScore = r.home; tie.awayScore = r.away; tie.played = true;
    tie.winner = r.home > r.away ? tie.home : r.home < r.away ? tie.away : (rng.chance(0.5) ? tie.home : tie.away);
  }
  // Build the next round from the winners.
  const winners = round.map((tie) => tie.winner);
  if (t.stage === 'qf') {
    t.sf = [{ home: winners[0], away: winners[1], played: false }, { home: winners[2], away: winners[3], played: false }];
    t.stage = 'sf';
  } else if (t.stage === 'sf') {
    t.f = [{ home: winners[0], away: winners[1], played: false }];
    t.stage = 'f';
  }
}

function buildTournament(userTeam) {
  const rng = makeRng(app.settings.seed + 4242);
  const pool = TEAMS.filter((t) => t !== userTeam);
  const others = [];
  while (others.length < 7) {
    const c = rng.pick(pool);
    if (!others.includes(c)) others.push(c);
  }
  const entrants = [userTeam, ...others];
  const qf = [];
  for (let i = 0; i < 4; i++) {
    qf.push({ home: entrants[i * 2], away: entrants[i * 2 + 1], played: false });
  }
  app.tournament = { userTeam, qf, sf: [null, null], f: [null], stage: 'qf', over: false };
  return app.tournament;
}

// ---- shootout ---------------------------------------------------------------
function positionForKick(match) {
  const so = match.shootout;
  const kickTeam = so.turn === 0 ? 0 : 1;
  const gx = HALF_W;
  const spotX = gx - 105;
  const kicker = match.players[kickTeam].find((p) => p.role === 'FW') || match.players[kickTeam][9];
  const gk = match.players[1 - kickTeam].find((p) => p.isGk);
  for (let t = 0; t < 2; t++) {
    match.players[t].forEach((p, i) => {
      if (p === kicker || p === gk) return;
      p.x = t === 0 ? -90 : 90;
      p.y = -220 + i * 44;
      p.vx = 0; p.vy = 0;
    });
  }
  kicker.x = spotX - 16; kicker.y = 0; kicker.vx = 0; kicker.vy = 0; kicker.face = 0;
  gk.x = gx - 12; gk.y = 0; gk.vx = 0; gk.vy = 0; gk.face = Math.PI;
  match.ball.x = spotX; match.ball.y = 0; match.ball.z = 0;
  match.ball.vx = 0; match.ball.vy = 0; match.ball.vz = 0;
  match.ball.owner = kicker; match.ball.lastTouch = kickTeam;
}

function startShootout(home, away) {
  const cfg = baseConfig(home, away);
  cfg.seed = app.settings.seed + app.rematches;
  const match = createMatch(cfg);
  app.match = match;
  renderer.setWeather(cfg.weather);
  renderer.setCrowd(cfg.seed, home, away);
  match.startShootout();
  positionForKick(match);
  app.screen = 'shootout';
  ui.renderShootout(match, `${home.name} to take the first kick. Pick a corner and shoot!`);
  audio.whistle(false);
}

function resolveShootoutKick() {
  const match = app.match;
  const so = match.shootout;
  if (!so || so.over || app.shotAnim) return;
  const isUserKick = so.turn === 0;
  const aim = ui.getAim();
  let dive;
  if (isUserKick) {
    dive = match.rng.pick(['left', 'center', 'right']);
  } else {
    dive = aim; // the user dives
    const aiAim = match.rng.pick(['left', 'center', 'right']);
    const out = match.shootoutKick(aiAim, dive);
    animateKick(match, aiAim, dive, out, 0);
    afterShootoutKick(match, out, false);
    return;
  }
  const out = match.shootoutKick(aim, dive);
  animateKick(match, aim, dive, out, 1);
  afterShootoutKick(match, out, true);
}

function animateKick(match, aim, dive, out, defendTeam) {
  const gx = HALF_W;
  const aimY = aim === 'left' ? -30 : aim === 'right' ? 30 : 0;
  const diveY = dive === 'left' ? -32 : dive === 'right' ? 32 : 0;
  const gk = match.players[defendTeam].find((p) => p.isGk);
  const target = out.goal
    ? { x: gx - 6, y: aimY, z: 0 }
    : out.text.includes('over') ? { x: gx - 30, y: aimY, z: 90 } : { x: gx - 16, y: diveY, z: 0 };
  app.shotAnim = {
    t: 0, dur: 0.7,
    from: { x: match.ball.x, y: match.ball.y, z: 0 },
    to: target,
    gk,
    gkFrom: gk ? gk.y : 0,
    gkTo: diveY,
  };
  match.ball.owner = null;
  if (out.goal) audio.cheer(); else audio.groan();
}

function afterShootoutKick(match, out, wasUserKick) {
  const so = match.shootout;
  setTimeout(() => {
    if (!match.shootout) return;
    if (so.over) {
      app.shotAnim = null;
      handleEnd(match);
      return;
    }
    positionForKick(match);
    const nextIsUser = so.turn === 0;
    ui.renderShootout(match, nextIsUser
      ? `${match.config.home.name} to kick. Pick a corner and shoot!`
      : `${match.config.away.name} to kick — pick a side to dive!`);
  }, 800);
}

// ---- UI callbacks ------------------------------------------------------------
const ui = createUI({
  audio,
  onMode(mode) {
    app.mode = mode;
    app.tournament = null;
    app.screen = 'teams';
    ui.renderTeamGrid(mode);
    ui.showScreen('teams');
  },
  onTeamsPicked(home, away) {
    app.pickedHome = home;
    app.pickedAway = away;
    if (app.mode === 'quick') {
      app.screen = 'lineup';
      ui.renderLineup(home, away, app.formation);
      const preview = createMatch(baseConfig(home, away));
      ui.renderLineupList(preview.players[0]);
      ui.showScreen('lineup');
    } else if (app.mode === 'shootout') {
      const opp = away || TEAMS.find((t) => t !== home && t.rating <= home.rating + 2) || TEAMS[1];
      startShootout(home, opp);
    } else {
      const t = buildTournament(home);
      app.screen = 'tournament';
      ui.renderBracket(t);
    }
  },
  onRandomTeams() {
    const a = TEAMS[Math.floor(Math.random() * TEAMS.length)];
    let b = TEAMS[Math.floor(Math.random() * TEAMS.length)];
    while (b === a) b = TEAMS[Math.floor(Math.random() * TEAMS.length)];
    if (app.mode === 'quick') app.onTeamsPicked(a, b);
    else app.onTeamsPicked(a, null);
  },
  onBackToMenu() { quitToMenu(); },
  onBackToTeams() {
    app.screen = 'teams';
    ui.renderTeamGrid(app.mode);
    ui.showScreen('teams');
  },
  onFormation(f) {
    app.formation = f;
    ui.renderLineup(app.pickedHome, app.pickedAway, f);
    const preview = createMatch(baseConfig(app.pickedHome, app.pickedAway));
    ui.renderLineupList(preview.players[0]);
  },
  onKickoff() {
    if (app.pickedHome && app.pickedAway) startMatch(app.pickedHome, app.pickedAway);
  },
  onResume() {
    app.paused = false;
    app.screen = 'play';
    ui.showScreen(null);
  },
  onSimRest() {
    const match = app.match;
    if (!match) return;
    app.paused = false;
    match.simulateToEnd();
    handleEnd(match);
  },
  onQuitToMenu() { quitToMenu(); },
  onSecondHalf() {
    app.match.startSecondHalf();
    app.screen = 'play';
    ui.showScreen(null);
    audio.whistle(false);
  },
  onRematch() {
    app.rematches++;
    if (app.mode === 'shootout') startShootout(app.pickedHome, app.pickedAway);
    else if (app.pickedHome && app.pickedAway) startMatch(app.pickedHome, app.pickedAway);
  },
  onNextRound() {
    app.screen = 'tournament';
    ui.renderBracket(app.tournament);
  },
  onPlayRound() {
    const t = app.tournament;
    if (!t) return;
    if (t.over) { ui.renderTrophy(t, app.match ? app.match.result() : { score: [0, 0], stats: [{}, {}] }); return; }
    const tie = currentUserTie(t);
    if (!tie) return;
    app.pickedHome = tie.home;
    app.pickedAway = tie.away;
    app.screen = 'lineup';
    ui.renderLineup(tie.home, tie.away, app.formation);
    const preview = createMatch(baseConfig(tie.home, tie.away));
    ui.renderLineupList(preview.players[0]);
    ui.showScreen('lineup');
  },
  onSpace() {
    audio.unlock();
    if (app.screen === 'shootout') { resolveShootoutKick(); return; }
    if (app.screen !== 'play' || !app.match || app.paused) return;
    const match = app.match;
    if (match.state === 'play' && match.controlled && match.ball.owner === match.controlled) {
      match.shoot(match.controlled);
    }
  },
  onPass() {
    if (app.screen !== 'play' || !app.match || app.paused) return;
    const match = app.match;
    if (match.state === 'play' && match.controlled) match.pass(match.controlled);
  },
  onTackle() {
    if (app.screen !== 'play' || !app.match || app.paused) return;
    const match = app.match;
    if (match.state === 'play' && match.controlled) match.tackle(match.controlled);
  },
  onSwitch() {
    if (app.screen !== 'play' || !app.match || app.paused) return;
    const match = app.match;
    if (match.state !== 'play') return;
    const b = match.ball;
    const cands = match.players[0].filter((p) => !p.isGk && p !== match.controlled)
      .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
    if (cands[0]) match.controlled = cands[0];
  },
  onPause() {
    if (app.screen === 'play' && app.match) {
      app.paused = true;
      app.screen = 'pause';
      $('pause-sub').textContent = `${app.match.config.home.name} ${app.match.score[0]} – ${app.match.score[1]} ${app.match.config.away.name} · ${app.match.clockText()} ${app.match.halfLabel()}`;
      ui.showScreen('pause');
    } else if (app.screen === 'pause') {
      app.onResume();
    }
  },
  onAim() { /* aim highlight refreshes on next renderShootout */ },
  onMute() {
    audio.setMuted(!audio.muted);
    ui.setSoundLabel(!audio.muted);
  },
});

function $(id) { return document.getElementById(id); }

function quitToMenu() {
  app.match = null;
  app.tournament = null;
  app.paused = false;
  app.shotAnim = null;
  app.screen = 'menu';
  newDemo();
  ui.showScreen('menu');
}

// Click-to-move: send the controlled player toward the clicked spot.
canvas.addEventListener('click', (e) => {
  if (app.screen !== 'play' || !app.match || app.paused) return;
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * 1280;
  const py = ((e.clientY - rect.top) / rect.height) * 800;
  app.clickTarget = { x: (px - 640) / 0.94, y: (py - 420) / 0.94 };
  audio.unlock();
});

// ---- events ------------------------------------------------------------------
function drainEvents(match) {
  for (const ev of match.events) {
    if (ev.type === 'goal') {
      audio.cheer();
      const cfg = match.config;
      ui.showBanner('GOAL!', `${ev.scorer} ${ev.minute}' — ${cfg.home.name} ${ev.score[0]}–${ev.score[1]} ${cfg.away.name}`);
    } else if (ev.type === 'kick') {
      audio.kick(ev.power);
    } else if (ev.type === 'whistle') {
      audio.whistle(ev.kind === 'fulltime' || ev.kind === 'halftime');
    } else if (ev.type === 'save') {
      ui.showToast(`What a save by ${ev.keeper}!`);
    } else if (ev.type === 'foul') {
      ui.showToast(`Foul by ${ev.by} — free kick.`);
    } else if (ev.type === 'restart') {
      ui.showToast(ev.kind);
    } else if (ev.type === 'woodwork') {
      ui.showToast('Off the woodwork!');
    } else if (ev.type === 'halftime') {
      app.screen = 'halftime';
      ui.renderHalftime(match);
    } else if (ev.type === 'fulltime') {
      handleEnd(match);
    } else if (ev.type === 'extratime') {
      ui.showBanner('EXTRA TIME', 'Golden goal — the next goal wins!');
      audio.whistle(true);
    } else if (ev.type === 'shootout') {
      app.screen = 'shootout';
      positionForKick(match);
      ui.renderShootout(match, `${match.config.home.name} to take the first kick. Pick a corner and shoot!`);
    }
  }
}

// ---- main loop -----------------------------------------------------------------
let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  app.time += dt;
  const active = app.screen === 'play' || app.screen === 'pause' ? app.match : app.demo;
  if (app.screen === 'play' && app.match && !app.paused) {
    const input = ui.moveInput();
    if (app.clickTarget) { input.clickX = app.clickTarget.x; input.clickY = app.clickTarget.y; }
    acc += dt;
    let n = 0;
    while (acc >= 1 / 60 && n < 5) {
      app.match.step(input);
      drainEvents(app.match);
      acc -= 1 / 60;
      n++;
      if (app.match.state === 'halftime' || app.match.state === 'fulltime' || app.match.state === 'shootout') break;
    }
    if (app.clickTarget && app.match.controlled) {
      const c = app.match.controlled;
      if (Math.hypot(c.x - app.clickTarget.x, c.y - app.clickTarget.y) < 16) app.clickTarget = null;
    }
    ui.updateHUD(app.match);
  } else if (app.demo && (app.screen === 'menu' || app.screen === 'teams' || app.screen === 'lineup' || app.screen === 'tournament')) {
    acc += dt;
    let n = 0;
    while (acc >= 1 / 60 && n < 3) {
      app.demo.step({});
      app.demo.events.length = 0;
      if (app.demo.state === 'halftime') app.demo.startSecondHalf();
      if (app.demo.state === 'fulltime') newDemo();
      acc -= 1 / 60;
      n++;
    }
  }
  // Shootout ball animation.
  if (app.shotAnim && app.match) {
    const a = app.shotAnim;
    a.t += dt;
    const k = Math.min(1, a.t / a.dur);
    const b = app.match.ball;
    b.x = a.from.x + (a.to.x - a.from.x) * k;
    b.y = a.from.y + (a.to.y - a.from.y) * k;
    b.z = a.from.z + (a.to.z - a.from.z) * k + Math.sin(k * Math.PI) * 26;
    if (a.gk) a.gk.y = a.gkFrom + (a.gkTo - a.gkFrom) * k;
    if (k >= 1) app.shotAnim = null;
  }
  renderer.draw({ match: active || null, time: app.time }, dt);
  requestAnimationFrame(loop);
}

// ---- boot ----------------------------------------------------------------------
app.settings = ui.settings();
ui.setSoundLabel(true);
newDemo();
ui.showScreen('menu');
requestAnimationFrame(loop);

// ---- hooks for the gates -------------------------------------------------------
window.__game = {
  app, ui, renderer, audio,
  simulate(seed, homeIdx = 0, awayIdx = 1, lengthSec = 240) {
    const cfg = {
      home: TEAMS[homeIdx], away: TEAMS[awayIdx], seed,
      lengthSec, difficulty: 'pro', formationH: '4-4-2', formationA: '4-4-2',
      weather: WEATHERS.clear, weatherLabel: 'Clear', stadium: STADIUMS[0], stadiumName: STADIUMS[0].name,
      mode: 'quick', knockout: false,
    };
    return createMatch(cfg).simulateToEnd();
  },
};

function stageShot(kind) {
  const seed = 7;
  if (kind === 'cover') {
    setTimeout(() => { window.__shotReady = true; }, 700);
    return;
  }
  if (kind === 'match') {
    const match = createMatch({
      home: TEAMS[0], away: TEAMS[1], seed, lengthSec: 240, difficulty: 'pro',
      formationH: '4-4-2', formationA: '4-4-2', weather: WEATHERS.clear,
      weatherLabel: 'Clear', stadium: STADIUMS[0], stadiumName: STADIUMS[0].name,
      mode: 'quick', knockout: false,
    });
    match.m.autoHome = true;
    for (let i = 0; i < 45 * 60; i++) {
      match.step({});
      if (match.state === 'halftime') match.startSecondHalf();
      if (match.state === 'fulltime') break;
    }
    // Stage an attack: home forward on the ball near the box.
    const fw = match.players[0].find((p) => p.role === 'FW');
    match.ball.owner = fw;
    fw.x = 380; fw.y = -40; fw.vx = 0; fw.vy = 0;
    app.match = match;
    app.demo = null;
    app.screen = 'play';
    ui.showScreen(null);
    ui.updateHUD(match);
    setTimeout(() => { window.__shotReady = true; }, 400);
    return;
  }
  if (kind === 'goal') {
    const match = createMatch({
      home: TEAMS[0], away: TEAMS[1], seed, lengthSec: 240, difficulty: 'pro',
      formationH: '4-4-2', formationA: '4-4-2', weather: WEATHERS.clear,
      weatherLabel: 'Clear', stadium: STADIUMS[0], stadiumName: STADIUMS[0].name,
      mode: 'quick', knockout: false,
    });
    match.forceGoal(0);
    app.match = match;
    app.demo = null;
    app.screen = 'play';
    ui.showScreen(null);
    ui.updateHUD(match);
    ui.showBanner('GOAL!', `${match.scorers[0].player} ${match.scorers[0].minute}' — Royal Falcons 1–0 Azure Sharks`, 60000);
    setTimeout(() => { window.__shotReady = true; }, 400);
    return;
  }
  if (kind === 'final') {
    // Simulate tournament finals until the home side lifts the cup.
    let res = null;
    for (let s = 7; s < 40; s++) {
      const cfg = {
        home: TEAMS[0], away: TEAMS[1], seed: s, lengthSec: 240, difficulty: 'pro',
        formationH: '4-4-2', formationA: '4-4-2', weather: WEATHERS.night,
        weatherLabel: 'Night · floodlights', stadium: STADIUMS[0], stadiumName: STADIUMS[0].name,
        mode: 'quick', knockout: true,
      };
      res = createMatch(cfg).simulateToEnd();
      if (res.winner === 0) break;
    }
    const t = { userTeam: TEAMS[0], qf: [], sf: [], f: [{ home: TEAMS[0], away: TEAMS[1] }], stage: 'f', over: true };
    app.mode = 'tournament';
    app.tournament = t;
    renderer.setWeather(WEATHERS.night);
    renderer.setCrowd(7, TEAMS[0], TEAMS[1]);
    renderer.burstConfetti(320);
    ui.renderTrophy(t, res);
    app.screen = 'trophy';
    setTimeout(() => { window.__shotReady = true; }, 900);
  }
}

if (params.get('sim') === '1') {
  const seed = Number(params.get('seed') || '7');
  const res = window.__game.simulate(seed);
  const el = document.getElementById('sim-result');
  el.textContent = JSON.stringify(res);
  window.__simResult = res;
  window.__simDone = true;
} else if (params.get('shot')) {
  stageShot(params.get('shot'));
}
