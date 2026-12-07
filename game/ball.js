// ball.js — the ball: rolls with friction, rises on shots, bounces off posts.
export const BALL_R = 8;

export function createBall() {
  return {
    x: 500, y: 320, z: 0, vz: 0,
    vx: 0, vy: 0,
    lastTouch: null, // 'home' | 'away' | null
    owner: null, // player currently dribbling it, or null when loose
  };
}

export function resetBall(ball) {
  ball.x = 500;
  ball.y = 320;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = null;
}

// Kick the ball toward (tx, ty) with the given power (0..1). Strong kicks rise.
export function kickBall(ball, tx, ty, power, team) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 260 + 560 * power;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = power > 0.55 ? 260 * power : 60 * power;
  ball.owner = null;
  ball.lastTouch = team;
}

export function updateBall(ball, dt, pitch) {
  const { W, H, GOAL_Y, GOAL_HALF } = pitch;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 900 * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  // Rolling friction; a ball in the air keeps more of its speed.
  const friction = ball.z > 2 ? 0.35 : 1.15;
  const damp = Math.max(0, 1 - friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Top and bottom walls always bounce.
  if (ball.y < BALL_R) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy) * 0.7; }
  if (ball.y > H - BALL_R) { ball.y = H - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.7; }

  // Left / right walls bounce, except through the goal mouths.
  const inMouth = Math.abs(ball.y - GOAL_Y) < GOAL_HALF;
  if (ball.x < BALL_R && !inMouth) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx) * 0.7; }
  if (ball.x > W - BALL_R && !inMouth) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.7; }
}

// True while the ball is fully over a goal line inside the mouth.
export function ballInGoal(ball, pitch) {
  const { W, GOAL_Y, GOAL_HALF } = pitch;
  if (Math.abs(ball.y - GOAL_Y) >= GOAL_HALF) return null;
  if (ball.x <= 6) return 'away'; // ball crossed Senja's line: Teluk scores
  if (ball.x >= W - 6) return 'home'; // ball crossed Teluk's line: Senja scores
  return null;
}

export function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball lifts with its height.
  const lift = ball.z * 0.14;
  const shadowR = Math.max(3, BALL_R - ball.z * 0.012);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Classic pentagon patches, so the ball reads at speed.
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(bx, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
