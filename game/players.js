// players.js — the two teams: formation spots, chasing, passing, shooting,
// goalkeeping, and the sprint stamina that makes shaping a move matter.
import { BALL_R, kickBall } from './ball.js';

export const PLAYER_R = 13;
export const HOME_COLOR = '#ff7a1a';
export const AWAY_COLOR = '#19b8c4';

const FORMATIONS = {
  // Spots are fractions of the pitch width, 0 at Senja's goal, 1 at Teluk's.
  home: [
    { x: 0.07, y: 0.50, role: 'gk' },
    { x: 0.30, y: 0.20, role: 'df' },
    { x: 0.30, y: 0.80, role: 'df' },
    { x: 0.48, y: 0.38, role: 'mf' },
    { x: 0.48, y: 0.62, role: 'fw' },
  ],
  away: [
    { x: 0.93, y: 0.50, role: 'gk' },
    { x: 0.70, y: 0.20, role: 'df' },
    { x: 0.70, y: 0.80, role: 'df' },
    { x: 0.52, y: 0.38, role: 'mf' },
    { x: 0.52, y: 0.62, role: 'fw' },
  ],
};

export function createTeam(team, pitch) {
  const spots = FORMATIONS[team];
  return spots.map((spot, i) => {
    const x = spot.x * pitch.W;
    return {
      id: `${team}${i}`,
      team,
      role: spot.role,
      number: i + 1,
      homeX: x,
      homeY: spot.y * pitch.H,
      x,
      y: spot.y * pitch.H,
      vx: 0,
      vy: 0,
      speed: spot.role === 'gk' ? 200 : 185,
      stamina: 100,
      hasBall: false,
      kickCooldown: 0,
      tackleCooldown: 0,
      shieldTimer: 0, // fresh trap: a moment nobody can steal the ball
      diving: false, // mid-dive: the keeper has committed to one read of the shot
      diveError: 0,
      thinkTimer: Math.random() * 0.4,
    };
  });
}

function clampToPitch(p, pitch) {
  const m = PLAYER_R + 2;
  p.x = Math.max(m, Math.min(pitch.W - m, p.x));
  p.y = Math.max(m, Math.min(pitch.H - m, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const step = Math.min(len, speed * dt);
  p.x += (dx / len) * step;
  p.y += (dy / len) * step;
}

function nearestTeammateAhead(p, team, ball) {
  const mates = team.filter((m) => m !== p && m.role !== 'gk');
  if (!mates.length) return null;
  const dir = p.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - p.x) * dir;
    const dist = Math.hypot(m.x - p.x, m.y - p.y);
    const score = forward * 1.4 - dist * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function aiAct(p, ball, team, foes, pitch, dt, events) {
  p.thinkTimer -= dt;
  const goalX = p.team === 'home' ? pitch.W : 0;
  const distBall = Math.hypot(ball.x - p.x, ball.y - p.y);

  if (p.role === 'gk') {
    // A keeper who catches the ball distributes it upfield, like a goal kick.
    if (ball.owner === p) {
      if (p.thinkTimer <= 0) {
        const mates = team.filter((m) => m.role !== 'gk');
        const dir = p.team === 'home' ? 1 : -1;
        const target = mates.reduce((best, m) => (((m.x - p.x) * dir > (best.x - p.x) * dir) ? m : best));
        kickBall(ball, target.x, target.y, 0.5, p.team);
        p.kickCooldown = 1.0;
        p.thinkTimer = 0.6;
        events.push({ type: 'pass', team: p.team });
      }
      return;
    }
    // Guard the mouth: track the ball's height, rush out only on a close shot.
    const guardX = p.team === 'home' ? 34 : pitch.W - 34;
    const towardMe = p.team === 'home' ? ball.vx < -200 : ball.vx > 200;
    const distGoal = Math.abs(ball.x - guardX);
    if (!ball.owner && towardMe && distGoal < 300) {
      // Dive: rush to where the shot will cross the goal line and clear it.
      // The keeper reads the shot once and commits: the guess is often off,
      // and a wrong read is a goal.
      if (!p.diving) {
        p.diving = true;
        p.diveError = (Math.random() - 0.5) * 110;
      }
      const t = distGoal / Math.max(1, Math.abs(ball.vx));
      const interceptY = ball.y + ball.vy * t + p.diveError;
      moveToward(p, guardX + (p.team === 'home' ? 26 : -26), interceptY, 180, dt);
      // A keeper's reach is a box, not a point: smother anything close.
      if (Math.abs(ball.x - p.x) < 30 && Math.abs(ball.y - p.y) < 30 && p.kickCooldown <= 0) {
        kickBall(ball, p.team === 'home' ? pitch.W * 0.7 : pitch.W * 0.3, pitch.GOAL_Y + (Math.random() - 0.5) * 320, 0.6, p.team);
        p.kickCooldown = 1.0;
        p.diving = false;
        events.push({ type: 'save', team: p.team });
      }
      return;
    }
    p.diving = false;
    const targetY = pitch.GOAL_Y + (ball.y - pitch.GOAL_Y) * 0.35;
    moveToward(p, guardX, targetY, 210, dt);
    if (ball.owner && ball.owner.team !== p.team && Math.abs(ball.x - guardX) < 130 && p.kickCooldown <= 0) {
      kickBall(ball, p.team === 'home' ? pitch.W : 0, pitch.GOAL_Y + (Math.random() - 0.5) * 260, 0.55, p.team);
      p.kickCooldown = 0.9;
      events.push({ type: 'save', team: p.team });
    }
    return;
  }

  const mates = team;
  const closestMate = mates
    .filter((m) => m.role !== 'gk')
    .reduce((best, m) => (Math.hypot(ball.x - m.x, ball.y - m.y) < Math.hypot(ball.x - best.x, ball.y - best.y) ? m : best));

  if (ball.owner === p) {
    // Dribble up the pitch; shoot from range, pass when pressed.
    const distGoal = Math.hypot(goalX - p.x, pitch.GOAL_Y - p.y);
    const nearestFoe = foes.reduce((best, f) => (Math.hypot(f.x - p.x, f.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? f : best));
    const foeDist = Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y);
    if (distGoal < 175 || (distGoal < 260 && p.thinkTimer <= 0)) {
      kickBall(ball, goalX, pitch.GOAL_Y + (Math.random() - 0.5) * 96, Math.min(1, 0.6 + (380 - distGoal) / 500), p.team);
      p.kickCooldown = 0.8;
      events.push({ type: 'shot', team: p.team });
      p.thinkTimer = 0.5 + Math.random() * 0.5;
    } else if (foeDist < 46 && p.thinkTimer <= 0) {
      const mate = nearestTeammateAhead(p, mates, ball);
      if (mate) {
        kickBall(ball, mate.x, mate.y, 0.45, p.team);
        events.push({ type: 'pass', team: p.team });
      }
      p.thinkTimer = 0.4 + Math.random() * 0.4;
    } else {
      const wy = p.y + (Math.random() - 0.5) * 30;
      // A carrier with the ball is a step quicker than the chasers.
      moveToward(p, goalX, pitch.GOAL_Y * 0.9 + (wy - pitch.GOAL_Y) * 0.2, p.speed * 1.05, dt);
    }
    return;
  }

  if (closestMate === p && !ball.owner) {
    // Chase the loose ball.
    moveToward(p, ball.x, ball.y, p.speed, dt);
    return;
  }
  if (ball.owner && ball.owner.team !== p.team) {
    // Press the carrier when close, else hold the shape.
    if (distBall < 170) moveToward(p, ball.x, ball.y, p.speed * 0.98, dt);
    else moveToward(p, p.homeX + (ball.x - p.homeX) * 0.18, p.homeY + (ball.y - p.homeY) * 0.25, p.speed * 0.7, dt);
    return;
  }
  // Hold formation, shifted toward the ball.
  moveToward(p, p.homeX + (ball.x - p.homeX) * 0.22, p.homeY + (ball.y - p.homeY) * 0.3, p.speed * 0.75, dt);
}

// The human's player: WASD/arrows + sprint, with stamina that drains and refills.
export function updateControlled(p, input, dt, pitch) {
  const sprinting = input.sprint && p.stamina > 1 && (input.moveX !== 0 || input.moveY !== 0);
  const speed = p.speed * (sprinting ? 1.45 : 1);
  if (sprinting) p.stamina = Math.max(0, p.stamina - 34 * dt);
  else p.stamina = Math.min(100, p.stamina + 16 * dt);
  p.x += input.moveX * speed * dt;
  p.y += input.moveY * speed * dt;
  clampToPitch(p, pitch);
}

export function updatePlayers(home, away, ball, dt, pitch, controlled, events) {
  for (const p of [...home, ...away]) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
    if (p.shieldTimer > 0) p.shieldTimer -= dt;
    if (p === controlled) continue;
    const team = p.team === 'home' ? home : away;
    const foes = p.team === 'home' ? away : home;
    aiAct(p, ball, team, foes, pitch, dt, events);
    // Tackle: an outfielder who runs into the carrier wins the ball,
    // then needs a moment before they can steal again.
    if (p.role !== 'gk' && ball.owner && ball.owner.team !== p.team && ball.owner.shieldTimer <= 0 && p.tackleCooldown <= 0) {
      const d = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (d < PLAYER_R + 12) {
        ball.owner = p;
        ball.lastTouch = p.team;
        p.tackleCooldown = 1.2;
        events.push({ type: 'tackle', team: p.team });
      }
    }
    clampToPitch(p, pitch);
  }
  // The ball sticks to its carrier's feet while dribbling.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + (o.team === 'home' ? 16 : -16);
    ball.y = o.y + 4;
    ball.vx = 0;
    ball.vy = 0;
  }
}

// When the ball is loose and close to a player, they trap it.
export function checkTrap(home, away, ball, events) {
  if (ball.owner || ball.z > 26) return;
  if (Math.hypot(ball.vx, ball.vy) > 560) return; // a rocket cannot be trapped
  // Check in a shuffled order so neither team always wins a 50/50 first.
  const order = [...home, ...away].sort(() => Math.random() - 0.5);
  for (const p of order) {
    if (p.kickCooldown > 0) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < PLAYER_R + BALL_R + 4) {
      ball.owner = p;
      p.hasBall = true;
      p.shieldTimer = 0.8;
      ball.lastTouch = p.team;
      events.push({ type: 'trap', team: p.team });
      return;
    }
  }
}

export function controlledPlayer(home, ball) {
  // The human plays the Senja outfielder nearest the ball.
  let best = null;
  let bestD = Infinity;
  for (const p of home) {
    if (p.role === 'gk') continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function drawPlayers(ctx, home, away, controlled, time) {
  for (const p of [...away, ...home]) {
    const isControlled = p === controlled;
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit: coloured disc, white ring, number.
    ctx.fillStyle = p.team === 'home' ? HOME_COLOR : AWAY_COLOR;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // The human's ring pulses so the eye finds its player at once.
    if (isControlled) {
      const pulse = 3 + Math.sin(time * 5) * 1.5;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5 + pulse * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (p.role === 'gk') {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER_R - 9);
    }
  }
}
