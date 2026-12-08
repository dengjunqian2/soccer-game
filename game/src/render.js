// Grand Soccer — canvas renderer. Draws the stadium, the striped pitch,
// the players and the ball, plus weather, floodlights and confetti.
// Pure drawing: it reads match state and never mutates it.

import { PITCH_W, PITCH_H, GOAL_HALF, GOAL_DEPTH, HALF_W, HALF_H, BALL_R } from './engine.js';
import { makeRng } from './rng.js';

const CW = 1280, CH = 800;
// Uniform scale: the pitch fits with stands around it.
const S = 0.94;
const OX = CW / 2, OY = 420;

function X(wx) { return OX + wx * S; }
function Y(wy) { return OY + wy * S; }

const CROWD_COLORS = ['#e8e8e8', '#ffd75e', '#ff8a7a', '#7ab8ff', '#9dff9d', '#e0aaff', '#ffb347', '#c8c8c8', '#ff6b6b', '#6bffb8'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let crowd = [];
  let rain = [];
  let confetti = [];
  let weather = { rain: false, night: false };
  let crowdSeed = 1;

  function buildCrowd(seed, home, away) {
    const rng = makeRng(seed * 7919 + 13);
    crowd = [];
    const palette = [...CROWD_COLORS, home.primary, away.primary, home.secondary, away.secondary];
    for (let i = 0; i < 1500; i++) {
      // Dots in the stands band around the pitch.
      const side = rng.int(0, 3);
      let x, y;
      if (side === 0) { x = rng.range(-640, 640); y = rng.range(-400, -HALF_H - 26); }
      else if (side === 1) { x = rng.range(-640, 640); y = rng.range(HALF_H + 26, 400); }
      else if (side === 2) { x = rng.range(-640, -HALF_W - 26); y = rng.range(-HALF_H, HALF_H); }
      else { x = rng.range(HALF_W + 26, 640); y = rng.range(-HALF_H, HALF_H); }
      crowd.push({ x, y, c: rng.pick(palette), ph: rng.range(0, Math.PI * 2), s: rng.range(0.8, 1.5) });
    }
    rain = [];
    for (let i = 0; i < 260; i++) {
      rain.push({ x: rng.range(0, CW), y: rng.range(0, CH), l: rng.range(10, 22), v: rng.range(420, 700) });
    }
  }

  function burstConfetti(n = 260) {
    const rng = makeRng((Math.random() * 1e9) | 0);
    const cols = ['#ffd75e', '#ff5fa2', '#7ab8ff', '#9dff9d', '#ffffff', '#ff8a7a'];
    for (let i = 0; i < n; i++) {
      confetti.push({
        x: rng.range(0, CW), y: rng.range(-40, -4), vx: rng.range(-40, 40), vy: rng.range(60, 190),
        c: rng.pick(cols), w: rng.range(5, 9), h: rng.range(7, 13), rot: rng.range(0, 6.28), vr: rng.range(-4, 4),
      });
    }
  }

  function drawStands(time) {
    // Stands band.
    ctx.fillStyle = '#101c26';
    ctx.fillRect(28, 26, CW - 56, CH - 56);
    ctx.fillStyle = '#0b1520';
    ctx.fillRect(44, 42, CW - 88, CH - 88);
    // Crowd dots.
    for (const d of crowd) {
      const bob = Math.sin(time * 2.2 + d.ph) * 1.6;
      ctx.fillStyle = d.c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(X(d.x), Y(d.y) + bob, 2.1 * d.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Advertising boards around the pitch.
    const boards = ['GRAND SOCCER', 'MAKE.FUN', 'GOLDEN BOOT COLA', 'FALCON AIR', 'STADIUM+'];
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < boards.length; i++) {
      const bx = 150 + i * 245;
      ctx.fillStyle = i % 2 === 0 ? '#123a6b' : '#7a0d1d';
      ctx.fillRect(bx, Y(-HALF_H - 22), 220, 20);
      ctx.fillStyle = '#fff';
      ctx.fillText(boards[i], bx + 110, Y(-HALF_H - 12));
      ctx.fillStyle = i % 2 === 0 ? '#7a0d1d' : '#123a6b';
      ctx.fillRect(bx, Y(HALF_H + 2), 220, 20);
      ctx.fillStyle = '#fff';
      ctx.fillText(boards[i], bx + 110, Y(HALF_H + 12));
    }
  }

  function drawPitch(time) {
    const x0 = X(-HALF_W), y0 = Y(-HALF_H), w = PITCH_W * S, h = PITCH_H * S;
    // Stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(x0 + (w / 10) * i, y0, w / 10 + 1, h);
    }
    // Mowing sheen.
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(x0, y0, w, h / 2);
    // Lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x0, y0, w, h);
    ctx.beginPath();
    ctx.moveTo(OX, y0); ctx.lineTo(OX, y0 + h);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(OX, OY, 92 * S, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(OX, OY, 3.5, 0, Math.PI * 2); ctx.fill();
    for (const sgn of [-1, 1]) {
      const gx = X(sgn * HALF_W);
      // Penalty box.
      ctx.strokeRect(sgn < 0 ? gx : gx - 165 * S, Y(-198), 165 * S, 396 * S);
      // Six-yard box.
      ctx.strokeRect(sgn < 0 ? gx : gx - 55 * S, Y(-92), 55 * S, 184 * S);
      // Penalty spot + arc.
      ctx.beginPath(); ctx.arc(X(sgn * (HALF_W - 105)), OY, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.arc(X(sgn * (HALF_W - 105)), OY, 92 * S, sgn < 0 ? -0.93 : Math.PI - 0.93, sgn < 0 ? 0.93 : Math.PI + 0.93);
      ctx.stroke();
      // Corner arcs.
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(X(sgn * HALF_W), Y(sy * HALF_H), 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoal(sgn, time, ripple) {
    const gx = X(sgn * HALF_W);
    const gy0 = Y(-GOAL_HALF), gy1 = Y(GOAL_HALF);
    const depth = GOAL_DEPTH * S * (sgn > 0 ? 1 : 1);
    const xOuter = gx + sgn * depth;
    // Net: translucent white grid.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, xOuter), gy0, Math.abs(xOuter - gx), gy1 - gy0);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const yy = gy0 + ((gy1 - gy0) / 6) * i;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(xOuter, yy); ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const xx = gx + ((xOuter - gx) / 4) * i;
      ctx.beginPath(); ctx.moveTo(xx, gy0); ctx.lineTo(xx, gy1); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(gx, gy0); ctx.lineTo(gx, gy1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, gy0); ctx.lineTo(xOuter, gy0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, gy1); ctx.lineTo(xOuter, gy1); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(gx, gy0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, gy1, 4, 0, Math.PI * 2); ctx.fill();
  }

  function drawPlayer(p, team, time, isControlled) {
    const jump = p.celebrate > 0 ? Math.abs(Math.sin(time * 9 + p.id)) * 10 : 0;
    const px = X(p.x), py = Y(p.y) - jump;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(X(p.x), Y(p.y) + 10, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Controlled ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffd75e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 19, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      ctx.moveTo(px, py - 26); ctx.lineTo(px - 6, py - 36); ctx.lineTo(px + 6, py - 36); ctx.closePath(); ctx.fill();
    }
    // Body.
    const jersey = p.isGk ? '#ffe14d' : team.primary;
    ctx.fillStyle = jersey;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Direction tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(p.face) * 15, py + Math.sin(p.face) * 15);
    ctx.stroke();
    // Number.
    ctx.fillStyle = p.isGk ? '#111' : '#fff';
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), px, py + 0.5);
  }

  function drawBall(b, time) {
    const shadowScale = Math.max(0.4, 1 - b.z / 220);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
    ctx.beginPath(); ctx.ellipse(X(b.x), Y(b.y) + 4, 8 * shadowScale + 2, 3.5 * shadowScale + 1, 0, 0, Math.PI * 2); ctx.fill();
    const px = X(b.x), py = Y(b.y) - b.z * S * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(px - 2, py - 1, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 3.5, py + 2.5, 1.6, 0, Math.PI * 2); ctx.fill();
  }

  function drawWeather(dt) {
    if (weather.night) {
      // Floodlight glow from the four corners.
      for (const [fx, fy] of [[60, 50], [CW - 60, 50], [60, CH - 50], [CW - 60, CH - 50]]) {
        const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 520);
        g.addColorStop(0, 'rgba(255,244,190,0.20)');
        g.addColorStop(1, 'rgba(255,244,190,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, CW, CH);
      }
      ctx.fillStyle = 'rgba(6,12,28,0.22)';
      ctx.fillRect(0, 0, CW, CH);
      // Light towers.
      ctx.fillStyle = '#dfe8ff';
      for (const [fx, fy] of [[60, 50], [CW - 60, 50], [60, CH - 50], [CW - 60, CH - 50]]) {
        ctx.beginPath(); ctx.arc(fx, fy, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (weather.rain) {
      ctx.strokeStyle = 'rgba(190,215,255,0.5)';
      ctx.lineWidth = 1;
      for (const r of rain) {
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 4, r.y + r.l);
        ctx.stroke();
        r.y += r.v * dt;
        r.x -= 40 * dt;
        if (r.y > CH) { r.y = -20; r.x = Math.random() * CW; }
      }
    }
  }

  function drawConfetti(dt) {
    for (const c of confetti) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.c;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    confetti = confetti.filter((c) => c.y < CH + 20);
  }

  return {
    setWeather(w) { weather = w; },
    setCrowd(seed, home, away) { crowdSeed = seed; buildCrowd(seed, home, away); },
    burstConfetti,
    get confettiCount() { return confetti.length; },
    draw(view, dt) {
      const { match, time } = view;
      ctx.clearRect(0, 0, CW, CH);
      ctx.fillStyle = '#07130c';
      ctx.fillRect(0, 0, CW, CH);
      drawStands(time);
      drawPitch(time);
      drawGoal(-1, time);
      drawGoal(1, time);
      if (match) {
        const teams = [match.config.home, match.config.away];
        // Players: away first so the home team draws on top.
        for (let t = 1; t >= 0; t--) {
          for (const p of match.players[t]) {
            drawPlayer(p, teams[t], time, !match.m.autoHome && t === 0 && match.controlled === p);
          }
        }
        drawBall(match.ball, time);
      }
      drawWeather(dt);
      drawConfetti(dt);
    },
  };
}
