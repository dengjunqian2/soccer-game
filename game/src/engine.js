// Grand Soccer — match engine. Fixed-timestep (60 Hz) simulation, all
// randomness from a seeded RNG, so the same seed + the same inputs give
// the same match. No DOM here: the UI calls step() and drains events.

import { makeRng } from './rng.js';
import { FORMATIONS, FIRST_NAMES, LAST_NAMES, DIFFICULTIES } from './data.js';

export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_HALF = 42;      // half the goal mouth, in pitch units
export const GOAL_DEPTH = 30;
export const HALF_W = PITCH_W / 2;
export const HALF_H = PITCH_H / 2;
export const BALL_R = 7;
const DT = 1 / 60;
const PLAYER_R = 13;
const CROSSBAR_Z = 26;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function buildPlayers(teamDef, formationName, side, rng) {
  const layout = FORMATIONS[formationName] || FORMATIONS['4-4-2'];
  const used = new Set();
  return layout.map(([role, fx, fy], i) => {
    let name = '';
    for (let tries = 0; tries < 12; tries++) {
      name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
      if (!used.has(name)) break;
    }
    used.add(name);
    const skill = clamp(Math.round(teamDef.rating + rng.range(-8, 8)), 58, 97);
    const baseSpeed = role === 'GK' ? 178 : role === 'DF' ? 208 : role === 'MF' ? 224 : 242;
    return {
      id: side * 100 + i, team: side, num: i + 1, name, role,
      x: 0, y: 0, hx: fx, hy: fy, vx: 0, vy: 0, face: side === 0 ? 0 : Math.PI,
      speed: baseSpeed * (0.9 + skill / 900), skill,
      stamina: 100, kickCd: 0, decideT: rng.range(0, 0.4),
      tx: 0, ty: 0, celebrate: 0, isGk: role === 'GK',
    };
  });
}

export function createMatch(config) {
  const rng = makeRng(config.seed >>> 0);
  const diff = DIFFICULTIES[config.difficulty] || DIFFICULTIES.pro;
  const lengthSec = config.lengthSec || 240;
  const weather = config.weather || { ballSlow: 1 };
  const m = {
    config, rng, diff, lengthSec, weather,
    home: config.home, away: config.away,
    players: [
      buildPlayers(config.home, config.formationH || '4-4-2', 0, rng),
      buildPlayers(config.away, config.formationA || '4-4-2', 1, rng),
    ],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    state: 'kickoff', phase: 'first', elapsed: 0,
    score: [0, 0], scorers: [],
    stats: [
      { possession: 0, shots: 0, onTarget: 0, corners: 0, fouls: 0, passes: 0, tackles: 0 },
      { possession: 0, shots: 0, onTarget: 0, corners: 0, fouls: 0, passes: 0, tackles: 0 },
    ],
    playerStats: new Map(),
    events: [],
    controlled: null,
    stateT: 0.8,
    kickTeam: 0,
    goalInfo: null,
    shootout: null,
    extraTime: false,
    over: false,
    winner: null,
    autoHome: !!config.autoHome,
  };

  // Attack direction: +1 means attacking the +x goal.
  const dir = (team) => {
    const flip = m.phase === 'first' ? 1 : -1;
    return team === 0 ? flip : -flip;
  };
  const goalX = (team) => dir(team) * HALF_W; // the goal this team attacks
  const ownGoalX = (team) => -dir(team) * HALF_W;

  function pstat(p) {
    let s = m.playerStats.get(p.id);
    if (!s) { s = { goals: 0, assists: 0, shots: 0, saves: 0, tackles: 0, player: p }; m.playerStats.set(p.id, s); }
    return s;
  }

  function placeKickoff(kickTeam) {
    m.kickTeam = kickTeam;
    for (let t = 0; t < 2; t++) {
      for (const p of m.players[t]) {
        const d = dir(t);
        p.x = p.hx * PITCH_W * d;
        p.y = p.hy * PITCH_H;
        // Everyone but the kickoff takers starts in their own half.
        if (kickTeam === t && p.role === 'FW' && p.num === 10) { p.x = -14 * d; p.y = -8; }
        else if (kickTeam === t && p.role === 'FW' && p.num === 11) { p.x = -14 * d; p.y = 8; }
        else if (d > 0) p.x = Math.min(p.x, -24);
        else p.x = Math.max(p.x, 24);
        p.x = clamp(p.x, -HALF_W + 30, HALF_W - 30);
        p.y = clamp(p.y, -HALF_H + 30, HALF_H - 30);
        p.vx = 0; p.vy = 0; p.face = d > 0 ? 0 : Math.PI;
      }
    }
    m.ball.x = 0; m.ball.y = 0; m.ball.z = 0;
    m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
    const taker = m.players[kickTeam].find((p) => p.role === 'FW' && p.num === 10) || m.players[kickTeam][9];
    m.ball.owner = taker;
    m.ball.lastTouch = kickTeam;
    m.state = 'kickoff';
    m.stateT = 0.9;
  }

  function emit(type, data) { m.events.push({ type, ...data }); }

  function gameMinute() {
    return (m.elapsed / m.lengthSec) * 90;
  }
  function clockText() {
    const total = m.extraTime ? 30 : 90;
    const remaining = Math.max(0, total - (m.extraTime ? (m.elapsed - m.lengthSec) / 60 * 30 : gameMinute()));
    const mm = Math.floor(remaining);
    const ss = Math.floor((remaining - mm) * 60);
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  function halfLabel() {
    if (m.extraTime) return 'Extra Time';
    return m.phase === 'first' ? '1st Half' : '2nd Half';
  }

  function nearestPlayer(team, x, y, excludeGk) {
    let best = null, bd = Infinity;
    for (const p of m.players[team]) {
      if (excludeGk && p.isGk) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function autoSwitch() {
    if (m.autoHome || m.state !== 'play') return;
    const b = m.ball;
    const near = nearestPlayer(0, b.x, b.y, false);
    if (near && near !== m.controlled) m.controlled = near;
  }

  // ---- actions -------------------------------------------------------------
  function shoot(p) {
    if (!p || m.ball.owner !== p || p.kickCd > 0 || m.state !== 'play') return false;
    const gx = goalX(p.team);
    const err = p.team === 0 && !m.autoHome && m.controlled === p
      ? rng.gauss() * 14
      : rng.gauss() * diff.aiError * 90;
    const aimY = clamp(rng.gauss() * 10 + err, -GOAL_HALF + 6, GOAL_HALF - 6);
    const d = dist(p.x, p.y, gx, aimY);
    const power = clamp(480 + d * 0.55, 500, 820) * diff.shotPower * weather.ballSlow;
    const ang = Math.atan2(aimY - p.y, gx - p.x);
    m.ball.vx = Math.cos(ang) * power;
    m.ball.vy = Math.sin(ang) * power;
    m.ball.vz = 70 + rng.range(0, 150);
    m.ball.owner = null;
    m.ball.lastTouch = p.team;
    p.kickCd = 0.5;
    pstat(p).shots++;
    m.stats[p.team].shots++;
    if (Math.abs(aimY) < GOAL_HALF) m.stats[p.team].onTarget++;
    emit('kick', { team: p.team, power });
    return true;
  }

  function pass(p) {
    if (!p || m.ball.owner !== p || p.kickCd > 0 || m.state !== 'play') return false;
    const d = dir(p.team);
    let best = null, bestScore = -Infinity;
    for (const q of m.players[p.team]) {
      if (q === p || q.isGk) continue;
      const fwd = (q.x - p.x) * d;
      const opp = nearestPlayer(1 - p.team, q.x, q.y, false);
      const open = opp ? dist(q.x, q.y, opp.x, opp.y) : 120;
      const dd = dist(p.x, p.y, q.x, q.y);
      const score = fwd * 0.9 + open * 1.4 - dd * 0.55 + (q.role === 'FW' ? 26 : 0);
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return false;
    const lead = 0.35;
    const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
    const dd = dist(p.x, p.y, tx, ty);
    const speed = clamp(300 + dd * 0.8, 320, 560);
    const ang = Math.atan2(ty - p.y, tx - p.x);
    m.ball.vx = Math.cos(ang) * speed;
    m.ball.vy = Math.sin(ang) * speed;
    m.ball.vz = 18;
    m.ball.owner = null;
    m.ball.lastTouch = p.team;
    p.kickCd = 0.35;
    m.stats[p.team].passes++;
    m.passTarget = best;
    emit('kick', { team: p.team, power: 0.5 });
    return true;
  }

  function tackle(p) {
    if (!p || m.state !== 'play' || p.kickCd > 0) return false;
    const carrier = m.ball.owner;
    if (!carrier || carrier.team === p.team) return false;
    if (dist(p.x, p.y, carrier.x, carrier.y) > 30) return false;
    p.kickCd = 0.6;
    const skillEdge = (p.skill - carrier.skill) / 200;
    if (rng.chance(0.58 + skillEdge)) {
      m.ball.owner = p;
      m.ball.lastTouch = p.team;
      pstat(p).tackles++;
      m.stats[p.team].tackles++;
      emit('tackle', { team: p.team, success: true });
      return true;
    }
    if (rng.chance(0.16)) {
      m.stats[p.team].fouls++;
      emit('foul', { team: p.team, by: p.name });
      freeKick(1 - p.team, carrier.x, carrier.y);
      return true;
    }
    emit('tackle', { team: p.team, success: false });
    return false;
  }

  function freeKick(team, x, y) {
    m.ball.x = clamp(x, -HALF_W + 40, HALF_W - 40);
    m.ball.y = clamp(y, -HALF_H + 40, HALF_H - 40);
    m.ball.z = 0; m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
    const taker = nearestPlayer(team, m.ball.x, m.ball.y, true);
    if (taker) { taker.x = m.ball.x - dir(team) * 16; taker.y = m.ball.y; m.ball.owner = taker; }
    m.ball.lastTouch = team;
    m.state = 'restart'; m.stateT = 1.0;
    emit('restart', { kind: 'Free kick', team });
  }

  function restart(kind, team, x, y) {
    m.ball.x = clamp(x, -HALF_W + 20, HALF_W - 20);
    m.ball.y = clamp(y, -HALF_H + 20, HALF_H - 20);
    m.ball.z = 0; m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
    const taker = nearestPlayer(team, m.ball.x, m.ball.y, kind !== 'Goal kick');
    if (taker) {
      taker.x = m.ball.x - dir(team) * 18;
      taker.y = clamp(m.ball.y + (taker.y > m.ball.y ? 6 : -6), -HALF_H + 20, HALF_H - 20);
      m.ball.owner = taker;
    }
    // Push opponents back from the ball.
    for (const p of m.players[1 - team]) {
      const dd = dist(p.x, p.y, m.ball.x, m.ball.y);
      if (dd < 60) {
        const a = Math.atan2(p.y - m.ball.y, p.x - m.ball.x);
        p.x = clamp(m.ball.x + Math.cos(a) * 70, -HALF_W + 20, HALF_W - 20);
        p.y = clamp(m.ball.y + Math.sin(a) * 70, -HALF_H + 20, HALF_H - 20);
      }
    }
    m.ball.lastTouch = team;
    m.state = 'restart'; m.stateT = 1.0;
    emit('restart', { kind, team });
  }

  function doGoal(team, scorer) {
    m.score[team]++;
    const minute = Math.max(1, Math.round(m.extraTime ? 90 + (m.elapsed - m.lengthSec) / 60 * 30 : gameMinute()));
    m.scorers.push({ team, player: scorer.name, num: scorer.num, minute });
    pstat(scorer).goals++;
    m.goalInfo = { team, scorer, minute };
    m.state = 'goal'; m.stateT = 3.2;
    m.ball.vx = 0; m.ball.vy = 0; m.ball.vz = 0;
    m.ball.z = 0;
    m.ball.x = goalX(team) - dir(team) * 12;
    m.ball.y = clamp(m.ball.y, -GOAL_HALF + 8, GOAL_HALF - 8);
    m.ball.owner = null;
    for (const p of m.players[team]) p.celebrate = 3.0;
    emit('goal', { team, scorer: scorer.name, minute, score: [...m.score] });
  }

  function checkBallOut() {
    const b = m.ball;
    if (b.owner) return;
    // Goal?
    if (Math.abs(b.x) > HALF_W && Math.abs(b.y) < GOAL_HALF && b.z < CROSSBAR_Z) {
      const attacking = b.x > 0 ? (dir(0) > 0 ? 0 : 1) : (dir(0) < 0 ? 0 : 1);
      const scorer = nearestPlayer(attacking, b.x - dir(attacking) * 60, b.y, true)
        || m.players[attacking][9];
      doGoal(attacking, scorer);
      return;
    }
    // Crossbar / post bounce.
    if (Math.abs(b.x) > HALF_W - 4 && Math.abs(b.y) < GOAL_HALF + 6 && b.z >= CROSSBAR_Z && b.z < CROSSBAR_Z + 14) {
      b.vx = -b.vx * 0.45; b.x = Math.sign(b.x) * (HALF_W - 6); b.vz = Math.abs(b.vz) * 0.4 + 40;
      emit('woodwork', {});
      return;
    }
    for (const py of [-GOAL_HALF, GOAL_HALF]) {
      for (const px of [-HALF_W, HALF_W]) {
        if (dist(b.x, b.y, px, py) < 12 && b.z < CROSSBAR_Z) {
          const a = Math.atan2(b.y - py, b.x - px);
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(a) * sp * 0.55; b.vy = Math.sin(a) * sp * 0.55;
          b.x = px + Math.cos(a) * 13; b.y = py + Math.sin(a) * 13;
          emit('woodwork', {});
          return;
        }
      }
    }
    // Out of play.
    if (Math.abs(b.x) > HALF_W + 26 || Math.abs(b.y) > HALF_H + 26) {
      const last = b.lastTouch;
      if (Math.abs(b.x) > HALF_W) {
        // Over the goal line.
        const defending = b.x > 0 ? (dir(0) > 0 ? 1 : 0) : (dir(0) < 0 ? 1 : 0);
        if (last === defending) {
          m.stats[1 - defending].corners++;
          restart('Corner', 1 - defending, Math.sign(b.x) * (HALF_W - 24), Math.sign(b.y || 1) * (HALF_H - 24));
        } else {
          restart('Goal kick', defending, -dir(defending) * (HALF_W - 90), b.y > 0 ? 40 : -40);
        }
      } else {
        restart('Throw-in', 1 - last, b.x, Math.sign(b.y) * (HALF_H - 16));
      }
    }
  }

  // ---- AI ------------------------------------------------------------------
  function aiMove(p, tx, ty, dt, sprint) {
    const dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const sp = p.speed * (sprint ? 1.32 : 0.92) * diff.aiSpeed * (0.85 + 0.15 * (p.stamina / 100));
    const want = Math.min(sp, d * 6);
    p.vx += ((dx / d) * want - p.vx) * Math.min(1, 10 * dt);
    p.vy += ((dy / d) * want - p.vy) * Math.min(1, 10 * dt);
    p.face = Math.atan2(p.vy, p.vx);
    if (sprint) p.stamina = Math.max(0, p.stamina - 11 * dt);
    else p.stamina = Math.min(100, p.stamina + 6 * dt);
  }

  function updateAI(p, dt) {
    const b = m.ball;
    const d = dir(p.team);
    const hasBall = b.owner === p;
    const teamHas = b.owner && b.owner.team === p.team;
    const oppHas = b.owner && b.owner.team !== p.team;
    p.decideT -= dt;
    if (p.isGk) {
      const gx = ownGoalX(p.team);
      // Stay on the line between ball and goal centre, step out when the ball is close.
      const closeness = clamp(1 - dist(b.x, b.y, gx, 0) / 500, 0, 1);
      const tx = gx + d * (10 + closeness * 46);
      let ty = clamp(b.y * 0.42, -GOAL_HALF - 6, GOAL_HALF + 6);
      // Dive at a fast incoming shot.
      const incoming = b.owner === null && Math.sign(b.vx) === -d && Math.hypot(b.vx, b.vy) > 380
        && Math.abs(b.x - gx) < 260 && Math.abs(b.y) < 130;
      if (incoming) { ty = clamp(b.y, -GOAL_HALF - 10, GOAL_HALF + 10); aiMove(p, tx, ty, dt, true); return; }
      aiMove(p, tx, ty, dt, false);
      return;
    }
    if (hasBall) {
      const gx = goalX(p.team);
      const gd = dist(p.x, p.y, gx, 0);
      const nearestOpp = nearestPlayer(1 - p.team, p.x, p.y, false);
      const press = nearestOpp ? dist(p.x, p.y, nearestOpp.x, nearestOpp.y) : 999;
      if (p.decideT <= 0) {
        p.decideT = diff.reaction + rng.range(0, 0.25);
        if (gd < 300 && rng.chance(0.75)) { shoot(p); return; }
        if (press < 46 && rng.chance(0.85)) { pass(p); return; }
        if (gd < 210 && rng.chance(0.5)) { shoot(p); return; }
      }
      // Dribble toward goal, veering away from the nearest opponent.
      let tx = p.x + d * 120;
      let ty = p.y * 0.82 + (p.role === 'FW' ? 0 : rng.range(-20, 20));
      if (nearestOpp && press < 70) ty += (p.y < nearestOpp.y ? -46 : 46);
      ty = clamp(ty, -HALF_H + 24, HALF_H - 24);
      aiMove(p, tx, ty, dt, gd < 420);
      return;
    }
    if (teamHas) {
      // Support: hold shape shifted toward the ball, forwards make runs.
      let tx = p.hx * PITCH_W * d + b.x * 0.22;
      let ty = p.hy * PITCH_H + b.y * 0.28;
      if (p.role === 'FW') { tx += d * 90; ty += (p.id % 2 === 0 ? -30 : 30); }
      if (p.role === 'MF') tx += d * 40;
      aiMove(p, clamp(tx, -HALF_W + 20, HALF_W - 20), clamp(ty, -HALF_H + 20, HALF_H - 20), dt, false);
      return;
    }
    if (oppHas) {
      const carrier = b.owner;
      const distToBall = dist(p.x, p.y, b.x, b.y);
      const closest = nearestPlayer(p.team, b.x, b.y, true);
      const second = [...m.players[p.team]].filter((q) => !q.isGk && q !== closest)
        .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y))[0];
      if (p === closest) { aiMove(p, b.x, b.y, dt, true); return; }
      if (p === second && distToBall < 260) {
        aiMove(p, b.x - d * 30, b.y + (p.y < b.y ? -30 : 30), dt, true); return;
      }
      // Hold shape, drop toward own goal.
      const tx = p.hx * PITCH_W * d * 0.9 + b.x * 0.12;
      const ty = p.hy * PITCH_H + b.y * 0.15;
      aiMove(p, clamp(tx, -HALF_W + 20, HALF_W - 20), clamp(ty, -HALF_H + 20, HALF_H - 20), dt, false);
      return;
    }
    // Loose ball: nearest chases, others hold.
    const closest = nearestPlayer(p.team, b.x, b.y, false);
    if (p === closest) aiMove(p, b.x, b.y, dt, true);
    else {
      const tx = p.hx * PITCH_W * d + b.x * 0.2;
      const ty = p.hy * PITCH_H + b.y * 0.25;
      aiMove(p, clamp(tx, -HALF_W + 20, HALF_W - 20), clamp(ty, -HALF_H + 20, HALF_H - 20), dt, false);
    }
  }

  function updateControlled(p, input, dt) {
    if (!p || m.state !== 'play') return;
    const b = m.ball;
    let mx = input.mx || 0, my = input.my || 0;
    if (input.clickX !== null && input.clickX !== undefined) {
      const dx = input.clickX - p.x, dy = input.clickY - p.y;
      const dd = Math.hypot(dx, dy);
      if (dd > 14) { mx = dx / dd; my = dy / dd; } else { input.clickX = null; }
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const sprint = !!input.sprint && p.stamina > 4;
    const sp = p.speed * (sprint ? 1.38 : 1.0) * (0.85 + 0.15 * (p.stamina / 100));
    p.vx += (mx * sp - p.vx) * Math.min(1, 12 * dt);
    p.vy += (my * sp - p.vy) * Math.min(1, 12 * dt);
    if (len > 0.1) p.face = Math.atan2(my, mx);
    if (sprint && len > 0.1) p.stamina = Math.max(0, p.stamina - 12 * dt);
    else p.stamina = Math.min(100, p.stamina + 6 * dt);
    // Auto-tackle nudge: running into the carrier steals a loose touch.
    if (b.owner && b.owner.team !== p.team && dist(p.x, p.y, b.owner.x, b.owner.y) < 20 && rng.chance(0.25)) {
      tackle(p);
    }
  }

  function updateBall(dt) {
    const b = m.ball;
    if (b.owner) {
      const o = b.owner;
      const fx = Math.cos(o.face), fy = Math.sin(o.face);
      b.x = o.x + fx * 17;
      b.y = o.y + fy * 17;
      b.z = 0;
      b.vx = o.vx; b.vy = o.vy; b.vz = 0;
      return;
    }
    const rolling = b.z <= 0.5;
    const k = rolling ? 0.85 : 0.12;
    const damp = Math.exp(-k * dt);
    b.vx *= damp; b.vy *= damp;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz !== 0) {
      b.vz -= 880 * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        if (Math.abs(b.vz) > 70) { b.vz = -b.vz * 0.45; }
        else b.vz = 0;
      }
    }
    // Keep the ball inside the arena walls (it leaves through goals / out checks instead).
    b.y = clamp(b.y, -HALF_H - 60, HALF_H + 60);
    b.x = clamp(b.x, -HALF_W - 60, HALF_W + 60);
  }

  function pickupChecks() {
    const b = m.ball;
    if (b.owner || m.state !== 'play') return;
    const speed = Math.hypot(b.vx, b.vy);
    for (let t = 0; t < 2; t++) {
      for (const p of m.players[t]) {
        if (p.kickCd > 0.1) continue;
        if (dist(p.x, p.y, b.x, b.y) < PLAYER_R + BALL_R + 3 && b.z < 24) {
          if (speed > 340) {
            // A hard ball: trap it if skilled, else it deflects off the player.
            if (p.isGk) {
              if (rng.chance(diff.gkSave)) {
                const a = Math.atan2(b.y - p.y, b.x - p.x) + rng.range(-0.6, 0.6);
                b.vx = Math.cos(a) * 380; b.vy = Math.sin(a) * 380; b.vz = 120;
                b.lastTouch = t;
                pstat(p).saves++;
                emit('save', { team: t, keeper: p.name });
                return;
              }
            } else if (rng.chance(0.35 + p.skill / 220)) {
              b.owner = p; b.lastTouch = t; b.vx = 0; b.vy = 0; b.vz = 0;
              return;
            } else {
              const a = Math.atan2(b.y - p.y, b.x - p.x);
              b.vx = Math.cos(a) * speed * 0.35; b.vy = Math.sin(a) * speed * 0.35;
              b.lastTouch = t;
              return;
            }
          }
          b.owner = p; b.lastTouch = t; b.vx = 0; b.vy = 0; b.vz = 0;
          if (m.passTarget === p) m.passTarget = null;
          return;
        }
      }
    }
  }

  function step(input) {
    m.events.length = 0;
    if (m.state === 'kickoff') {
      m.stateT -= DT;
      if (m.stateT <= 0) { m.state = 'play'; emit('whistle', { kind: 'kickoff' }); }
      return m.events;
    }
    if (m.state === 'goal') {
      m.stateT -= DT;
      if (m.stateT <= 0) placeKickoff(1 - m.goalInfo.team);
      return m.events;
    }
    if (m.state === 'restart') {
      m.stateT -= DT;
      if (m.stateT <= 0) { m.state = 'play'; emit('whistle', { kind: 'restart' }); }
      return m.events;
    }
    if (m.state !== 'play') return m.events;
    m.elapsed += DT;
    // Possession clock.
    if (m.ball.lastTouch === 0) m.stats[0].possession += DT;
    else m.stats[1].possession += DT;
    for (let t = 0; t < 2; t++) {
      for (const p of m.players[t]) {
        p.kickCd = Math.max(0, p.kickCd - DT);
        p.celebrate = Math.max(0, p.celebrate - DT);
        const isControlled = !m.autoHome && t === 0 && m.controlled === p;
        if (isControlled) updateControlled(p, input || {}, DT);
        else updateAI(p, DT);
        p.x += p.vx * DT;
        p.y += p.vy * DT;
        p.x = clamp(p.x, -HALF_W - 8, HALF_W + 8);
        p.y = clamp(p.y, -HALF_H - 8, HALF_H + 8);
      }
    }
    updateBall(DT);
    pickupChecks();
    checkBallOut();
    // Controlled player drift: keep the closest home player in control.
    if (!m.autoHome && m.state === 'play') {
      if (!m.controlled || m.controlled.team !== 0) autoSwitch();
      else if (m.ball.owner && m.ball.owner.team === 1) {
        const near = nearestPlayer(0, m.ball.x, m.ball.y, false);
        if (near && dist(near.x, near.y, m.ball.x, m.ball.y) < dist(m.controlled.x, m.controlled.y, m.ball.x, m.ball.y) - 90) m.controlled = near;
      }
    }
    // Clock transitions.
    if (!m.extraTime && m.phase === 'first' && m.elapsed >= m.lengthSec / 2) {
      m.state = 'halftime';
      emit('halftime', { score: [...m.score] });
      emit('whistle', { kind: 'halftime' });
      return m.events;
    }
    if (!m.extraTime && m.elapsed >= m.lengthSec) {
      endRegulation();
      return m.events;
    }
    if (m.extraTime && m.elapsed >= m.lengthSec + 60) {
      endExtraTime();
      return m.events;
    }
    return m.events;
  }

  function endRegulation() {
    if (m.config.knockout && m.score[0] === m.score[1]) {
      m.extraTime = true;
      m.phase = 'extratime';
      m.state = 'kickoff';
      m.stateT = 0.9;
      placeKickoff(0);
      emit('extratime', { score: [...m.score] });
      return;
    }
    m.state = 'fulltime';
    m.over = true;
    m.winner = m.score[0] > m.score[1] ? 0 : m.score[0] < m.score[1] ? 1 : null;
    emit('fulltime', { score: [...m.score] });
    emit('whistle', { kind: 'fulltime' });
  }

  function endExtraTime() {
    if (m.score[0] !== m.score[1]) {
      m.state = 'fulltime';
      m.over = true;
      m.winner = m.score[0] > m.score[1] ? 0 : 1;
      emit('fulltime', { score: [...m.score] });
      emit('whistle', { kind: 'fulltime' });
      return;
    }
    startShootout();
  }

  function startSecondHalf() {
    m.phase = 'second';
    placeKickoff(1);
    emit('whistle', { kind: 'second' });
  }

  // ---- shootout ------------------------------------------------------------
  function startShootout() {
    m.shootout = { h: [], a: [], round: 1, turn: 0, over: false, winner: null };
    m.state = 'shootout';
    emit('shootout', { text: 'It goes to penalties!' });
  }

  /** Resolve one kick. aim/dive are 'left' | 'center' | 'right'. Returns the outcome. */
  function shootoutKick(aim, dive) {
    const so = m.shootout;
    if (!so || so.over) return null;
    const isHomeKick = so.turn === 0;
    let goal = false;
    let text = '';
    if (aim === dive) {
      goal = !rng.chance(0.78);
      text = goal ? 'The keeper got a hand to it — but it still goes in!' : 'SAVED! The keeper guessed right!';
    } else {
      goal = !rng.chance(0.08);
      text = goal ? 'Into the corner! No chance for the keeper!' : 'Blazed over the bar!';
    }
    (isHomeKick ? so.h : so.a).push(goal ? 'goal' : 'miss');
    if (goal) {
      if (isHomeKick) m.score[0]++;
      else m.score[1]++;
    }
    emit('shootout-kick', { team: isHomeKick ? 0 : 1, goal, aim, dive, text });
    // Advance.
    if (so.turn === 0) so.turn = 1;
    else { so.turn = 0; so.round++; }
    const hs = so.h.filter((x) => x === 'goal').length;
    const as = so.a.filter((x) => x === 'goal').length;
    const hr = so.h.length, ar = so.a.length;
    if (hr >= 5 && ar >= 5) {
      // Five each (or sudden death): over as soon as the round is level and the scores differ.
      if (hr === ar && hs !== as) { so.over = true; so.winner = hs > as ? 0 : 1; }
    } else {
      // Inside the first five: over when one side can no longer be caught.
      if (hs > as + (5 - ar)) { so.over = true; so.winner = 0; }
      else if (as > hs + (5 - hr)) { so.over = true; so.winner = 1; }
    }
    if (so.over) {
      m.state = 'fulltime';
      m.over = true;
      m.winner = so.winner;
      emit('fulltime', { score: [...m.score], shootout: true });
      emit('whistle', { kind: 'fulltime' });
    }
    return { goal, dive, aim, text, over: so.over, winner: so.winner };
  }

  // ---- results ---------------------------------------------------------------
  function manOfTheMatch() {
    let best = null, bestPts = -1;
    for (const s of m.playerStats.values()) {
      const pts = s.goals * 10 + s.assists * 6 + s.shots * 1 + s.saves * 3 + s.tackles * 1;
      if (pts > bestPts) { bestPts = pts; best = s; }
    }
    if (!best) {
      const p = m.players[0][9];
      return { name: p.name, team: 0, points: 0, detail: 'Solid all-round shift' };
    }
    const teamName = best.player.team === 0 ? m.home.name : m.away.name;
    const detail = best.goals > 0 ? `${best.goals} goal${best.goals > 1 ? 's' : ''}` : best.saves > 0 ? `${best.saves} saves` : 'ran the game';
    return { name: best.player.name, team: best.player.team, teamName, points: bestPts, detail };
  }

  function result() {
    const totalPoss = m.stats[0].possession + m.stats[1].possession || 1;
    return {
      home: m.home.name, away: m.away.name,
      homeShort: m.home.short, awayShort: m.away.short,
      score: [...m.score],
      scorers: [...m.scorers],
      stats: m.stats.map((s, i) => ({
        possession: Math.round((s.possession / totalPoss) * 100),
        shots: s.shots, onTarget: s.onTarget, corners: s.corners, fouls: s.fouls, passes: s.passes, tackles: s.tackles,
      })),
      motm: manOfTheMatch(),
      winner: m.winner,
      seed: config.seed,
      shootout: m.shootout ? { h: [...m.shootout.h], a: [...m.shootout.a] } : null,
    };
  }

  /** Run the whole match with AI on both sides, deterministically. */
  function simulateToEnd() {
    m.autoHome = true;
    let guard = 0;
    const maxSteps = (m.lengthSec + 120) * 60 + 40000;
    while (!m.over && guard++ < maxSteps) {
      step({});
      if (m.state === 'halftime') startSecondHalf();
      if (m.state === 'shootout') {
        while (!m.shootout.over) {
          const aim = rng.pick(['left', 'center', 'right']);
          const dive = rng.pick(['left', 'center', 'right']);
          shootoutKick(aim, dive);
        }
      }
    }
    if (!m.over) throw new Error('simulateToEnd: match did not finish');
    return result();
  }

  /** Force a goal (used by the screenshot staging). */
  function forceGoal(team) {
    const scorer = m.players[team].find((p) => p.role === 'FW') || m.players[team][9];
    m.ball.x = goalX(team) - dir(team) * 8;
    m.ball.y = 10;
    doGoal(team, scorer);
  }

  placeKickoff(0);
  m.controlled = nearestPlayer(0, 0, 0, false);

  return {
    m, dir, goalX, ownGoalX, placeKickoff, step, shoot, pass, tackle,
    startSecondHalf, startShootout, shootoutKick, result, simulateToEnd,
    forceGoal, gameMinute, clockText, halfLabel, nearestPlayer,
    get config() { return config; },
    get rng() { return rng; },
    get state() { return m.state; },
    get score() { return m.score; },
    get ball() { return m.ball; },
    get players() { return m.players; },
    get events() { return m.events; },
    get controlled() { return m.controlled; },
    set controlled(p) { m.controlled = p; },
    get shootout() { return m.shootout; },
    get elapsed() { return m.elapsed; },
    get scorers() { return m.scorers; },
    get stats() { return m.stats; },
  };
}
