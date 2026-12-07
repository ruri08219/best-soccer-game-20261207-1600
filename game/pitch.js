// pitch.js — the ground the game is played on: mown grass, chalk lines,
// two goals, and a crowd that jumps when the ball crosses the line.
export const PITCH = { W: 1000, H: 640, GOAL_Y: 320, GOAL_HALF: 55 };

let grassPattern = null;
let grassImage = null;
let grassReady = false;

export function loadGrass() {
  grassImage = new Image();
  grassImage.onload = () => { grassReady = true; };
  grassImage.onerror = () => { grassReady = false; };
  grassImage.src = 'assets/grass-tile.jpg';
}

function drawGrass(ctx) {
  if (grassReady && grassImage) {
    if (!grassPattern) grassPattern = ctx.createPattern(grassImage, 'repeat');
    ctx.fillStyle = grassPattern;
    ctx.fillRect(0, 0, PITCH.W, PITCH.H);
  } else {
    // Fallback mowing stripes while the tile loads (or if it ever fails).
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f8f3a' : '#2a7d33';
      ctx.fillRect((i * PITCH.W) / 10, 0, PITCH.W / 10, PITCH.H);
    }
  }
  // Dusk tint over the grass so the kits and the ball pop.
  ctx.fillStyle = 'rgba(255, 150, 60, 0.05)';
  ctx.fillRect(0, 0, PITCH.W, PITCH.H);
}

function drawLines(ctx) {
  const { W, H, GOAL_Y, GOAL_HALF } = PITCH;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(14, 14, W - 28, H - 28);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(W / 2, 14);
  ctx.lineTo(W / 2, H - 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 14 : W - 14;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? 14 : W - 174, GOAL_Y - 120, 160, 240);
    ctx.strokeRect(side === 0 ? 14 : W - 74, GOAL_Y - 62, 60, 124);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 118, GOAL_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side, celebrate) {
  const { H, GOAL_Y, GOAL_HALF } = PITCH;
  const x = side === 'left' ? 2 : PITCH.W - 2;
  const depth = 22;
  const xIn = side === 'left' ? x + depth : x - depth;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  const top = GOAL_Y - GOAL_HALF;
  const bottom = GOAL_Y + GOAL_HALF;
  ctx.fillRect(Math.min(x, xIn), top, depth, bottom - top);
  for (let gx = Math.min(x, xIn); gx <= Math.max(x, xIn); gx += 6) {
    ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, bottom); ctx.stroke();
  }
  for (let gy = top; gy <= bottom; gy += 8) {
    ctx.beginPath(); ctx.moveTo(Math.min(x, xIn), gy); ctx.lineTo(Math.max(x, xIn), gy); ctx.stroke();
  }
  // Posts and crossbar, white and thick so the mouth reads at a glance.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, top); ctx.lineTo(x, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, top); ctx.lineTo(xIn, top);
  ctx.moveTo(x, bottom); ctx.lineTo(xIn, bottom);
  ctx.stroke();
}

// The crowd: rows of coloured dots behind each touchline that bounce on a goal.
export function makeCrowd() {
  const dots = [];
  for (let x = 30; x < PITCH.W - 20; x += 16) {
    dots.push({ x, y: 4, baseY: 4, color: pickCrowdColor(), phase: Math.random() * 6 });
    dots.push({ x, y: PITCH.H - 4, baseY: PITCH.H - 4, color: pickCrowdColor(), phase: Math.random() * 6 });
  }
  return dots;
}

const CROWD_COLORS = ['#ffd166', '#ff7a1a', '#19b8c4', '#f4f1e6', '#e63946', '#90be6d'];
function pickCrowdColor() {
  return CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)];
}

export function drawPitch(ctx, crowd, celebrateTimer, time) {
  drawGrass(ctx);
  drawLines(ctx);
  drawGoal(ctx, 'left', celebrateTimer > 0);
  drawGoal(ctx, 'right', celebrateTimer > 0);
  // Crowd dots, bouncing while a goal is celebrated.
  for (const d of crowd) {
    const jump = celebrateTimer > 0 ? Math.abs(Math.sin(time * 9 + d.phase)) * 7 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.baseY - jump, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Confetti pieces thrown on a goal: simple coloured rectangles that flutter down.
export function makeConfetti(x, y) {
  const pieces = [];
  const colors = ['#ffd166', '#ff7a1a', '#19b8c4', '#ffffff', '#e63946'];
  for (let i = 0; i < 90; i++) {
    pieces.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 220,
      vy: 40 + Math.random() * 160,
      w: 5 + Math.random() * 6,
      h: 3 + Math.random() * 5,
      color: colors[i % colors.length],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 10,
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const p of pieces) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.vy += 30 * dt;
  }
  return pieces.filter((p) => p.y < PITCH.H + 20);
}

export function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}
