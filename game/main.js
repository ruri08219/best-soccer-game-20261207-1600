// main.js — Senja Cup: bootstrap, game loop, HUD, and the human's actions.
// A 5-a-side sunset match: Senja United (orange) vs Teluk Rovers (teal),
// two minutes on the clock, most goals when the whistle blows wins the cup.
import { PITCH, loadGrass, makeCrowd, drawPitch, makeConfetti, updateConfetti, drawConfetti } from './pitch.js';
import { createBall, updateBall, drawBall, kickBall } from './ball.js';
import { createTeam, updatePlayers, updateControlled, checkTrap, controlledPlayer, drawPlayers, PLAYER_R } from './players.js';
import { createMatch, startMatch, updateMatch, formatClock, endLines, showBanner } from './match.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';
import { kickSound, tapSound, passSound, cheerSound, whistleSound, clickSound, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const match = createMatch(PITCH);
match.ball = createBall();
const ball = match.ball;
const crowd = makeCrowd();
let confetti = [];
let shake = 0;
let time = 0;

const input = createInput(canvas);
const $ = (id) => document.getElementById(id);
const scoreEl = $('score');
const clockEl = $('clock');
const staminaEl = $('staminaBar');
const bannerEl = $('banner');
const titleEl = $('titleScreen');
const endEl = $('endScreen');

loadGrass();

let controlled = controlledPlayer(match.home, ball);

function bestPassTarget(p) {
  const dir = 1; // Senja always attack the right-hand goal.
  let best = null;
  let bestScore = -Infinity;
  for (const m of match.home) {
    if (m === p || m.role === 'gk') continue;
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

function humanActions(dt) {
  if (match.phase !== 'playing') return;
  updateControlled(controlled, input.state, dt, PITCH);

  // Tackle: win a loose ball off an opponent's feet by running into them.
  // One steal a second at most, so a tackle is a decision, not a magnet.
  // A fresh trap is shielded for a moment, so nobody is robbed on first touch.
  if (ball.owner && ball.owner.team === 'away' && ball.owner.shieldTimer <= 0 && controlled.tackleCooldown <= 0) {
    const d = Math.hypot(ball.x - controlled.x, ball.y - controlled.y);
    if (d < PLAYER_R + 10) {
      ball.owner = controlled;
      ball.lastTouch = 'home';
      controlled.tackleCooldown = 1.2;
      tapSound();
    }
  }

  if (input.consumePass() && ball.owner === controlled) {
    const target = bestPassTarget(controlled);
    if (target) {
      kickBall(ball, target.x, target.y, 0.45, 'home');
      passSound();
    }
  }
  if (input.consumeShoot() && ball.owner === controlled) {
    const aimX = input.state.shootAimX || PITCH.W;
    const aimY = input.state.shootAimY || PITCH.GOAL_Y + (Math.random() - 0.5) * 60;
    const dist = Math.hypot(aimX - ball.x, aimY - ball.y);
    kickBall(ball, aimX, aimY, Math.min(1, 0.55 + dist / 900), 'home');
    kickSound(0.9);
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'goal') {
      cheerSound();
      shake = 10;
      confetti = makeConfetti(e.team === 'home' ? 930 : 70, 300);
      if (e.team === 'home') showBanner(match, 'GOOOL! SENJA!', 2.0);
    } else if (e.type === 'shot') {
      kickSound(0.7);
    } else if (e.type === 'pass') {
      passSound();
    } else if (e.type === 'trap') {
      tapSound();
    } else if (e.type === 'fulltime') {
      whistleSound(true);
      const lines = endLines(match);
      $('endTitle').textContent = lines.title;
      $('endScore').textContent = lines.score;
      $('endNote').textContent = lines.note;
      $('trophyArt').style.display = match.result === 'win' ? '' : 'none';
      endEl.classList.remove('hidden');
    }
  }
}

function updateHUD() {
  scoreEl.textContent = `${match.scoreHome} – ${match.scoreAway}`;
  clockEl.textContent = formatClock(match.clock);
  staminaEl.style.width = `${Math.round(controlled.stamina)}%`;
  if (match.bannerTimer > 0 && match.bannerText) {
    bannerEl.textContent = match.bannerText;
    bannerEl.classList.remove('hidden');
  } else {
    bannerEl.classList.add('hidden');
  }
}

function render() {
  ctx.save();
  if (shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawPitch(ctx, crowd, match.celebrateTimer, time);
  drawPlayers(ctx, match.home, match.away, match.phase === 'playing' ? controlled : null, time);
  drawBall(ctx, ball);
  drawConfetti(ctx, confetti);
  ctx.restore();
}

function step(dt) {
  time += dt;
  const events = [];
  if (match.phase === 'playing') {
    humanActions(dt);
    updatePlayers(match.home, match.away, ball, dt, PITCH, controlled, events);
    updateBall(ball, dt, PITCH);
    checkTrap(match.home, match.away, ball, events);
    controlled = controlledPlayer(match.home, ball);
  }
  updateMatch(match, dt, events, PITCH);
  confetti = updateConfetti(confetti, dt);
  if (shake > 0) shake = Math.max(0, shake - dt * 22);
  handleEvents(events);
  updateHUD();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render();
  requestAnimationFrame(loop);
}

// ---- deterministic screenshot scenes (?shot=kickoff|play|goal|fulltime) ----
const shotName = params.get('shot');
if (shotName) {
  titleEl.classList.add('hidden');
  const scene = applyShot(match, ball, shotName, PITCH);
  if (scene.confettiAt) confetti = makeConfetti(scene.confettiAt[0], scene.confettiAt[1]);
  if (shotName === 'fulltime') {
    const lines = endLines(match);
    $('endTitle').textContent = lines.title;
    $('endScore').textContent = lines.score;
    $('endNote').textContent = lines.note;
    $('trophyArt').style.display = '';
    endEl.classList.remove('hidden');
  }
  updateHUD();
  render();
  document.title = `shot:${shotName}`;
} else if (params.get('test') === 'autoplay' || params.get('test') === 'autoplay-ai') {
  // ---- headless self-test: an AI plays both sides at full speed ----
  // autoplay-ai leaves the human's player standing, so the two AIs play
  // each other alone: it proves the AI shoots and scores on both sides.
  titleEl.classList.add('hidden');
  startMatch(match, PITCH);
  runAutoplayTest(params.get('test') === 'autoplay-ai');
  render();
} else {
  requestAnimationFrame(loop);
}

function runAutoplayTest(passiveDriver = false) {
  // Drive the human's player with the same instincts as the AI: chase the
  // ball, dribble up the pitch, shoot from range, pass when pressed.
  const dt = 1 / 60;
  let steps = 0;
  let goals = 0;
  let lastDriverPassStep = -1000;
  const counts = { shotHome: 0, shotAway: 0, saveHome: 0, saveAway: 0, passHome: 0, passAway: 0, tackleHome: 0, tackleAway: 0, driverKicks: 0, driverPasses: 0, driverTraps: 0, driverCarryFrames: 0, aiHomeCarryFrames: 0, aiAwayCarryFrames: 0, ballXSum: 0, ballXSamples: 0 };
  const maxSteps = 60 * 220;
  while (match.phase !== 'fulltime' && steps < maxSteps) {
    steps += 1;
    // Test driver for the controlled player (skipped entirely when passive).
    const p = controlled;
    if (!passiveDriver && ball.owner === p) {
      const distGoal = Math.hypot(PITCH.W - p.x, PITCH.GOAL_Y - p.y);
      // Pressed far from goal, a human lays it off instead of dribbling into trouble.
      const nearestFoe = match.away.reduce((best, f) => (Math.hypot(f.x - p.x, f.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? f : best));
      const foeDist = Math.hypot(nearestFoe.x - p.x, nearestFoe.y - p.y);
      if (foeDist < 55 && distGoal > 260 && steps - lastDriverPassStep > 90) {
        const target = bestPassTarget(p);
        if (target) {
          kickBall(ball, target.x, target.y, 0.4, 'home');
          counts.driverPasses += 1;
          lastDriverPassStep = steps;
        }
      } else if (distGoal < 175) {
        // Aim for a corner, not the keeper: alternate posts like a human would.
        const corner = (counts.driverKicks % 2 === 0 ? -1 : 1) * 44;
        kickBall(ball, PITCH.W, PITCH.GOAL_Y + corner, 0.85, 'home');
        counts.driverKicks += 1;
      } else {
        const tx = PITCH.W;
        const ty = PITCH.GOAL_Y + (p.y - PITCH.GOAL_Y) * 0.3;
        const len = Math.hypot(tx - p.x, ty - p.y) || 1;
        p.x += ((tx - p.x) / len) * p.speed * dt;
        p.y += ((ty - p.y) / len) * p.speed * dt;
      }
    } else if (!passiveDriver && (!ball.owner || ball.owner.team === 'away')) {
      const len = Math.hypot(ball.x - p.x, ball.y - p.y) || 1;
      p.x += ((ball.x - p.x) / len) * p.speed * dt;
      p.y += ((ball.y - p.y) / len) * p.speed * dt;
    }
    const events = [];
    // Passive driver: nobody is human-controlled, all ten players run on AI.
    updatePlayers(match.home, match.away, ball, dt, PITCH, passiveDriver ? null : controlled, events);
    updateBall(ball, dt, PITCH);
    const ownerBefore = ball.owner;
    checkTrap(match.home, match.away, ball, events);
    if (ball.owner && ball.owner !== ownerBefore && ball.owner === controlled) counts.driverTraps += 1;
    if (ball.owner) {
      if (ball.owner === controlled) counts.driverCarryFrames += 1;
      else if (ball.owner.team === 'home') counts.aiHomeCarryFrames += 1;
      else counts.aiAwayCarryFrames += 1;
    }
    counts.ballXSum += ball.x;
    counts.ballXSamples += 1;
    controlled = controlledPlayer(match.home, ball);
    for (const e of events) {
      if (e.type === 'shot') counts[e.team === 'home' ? 'shotHome' : 'shotAway'] += 1;
      if (e.type === 'save') counts[e.team === 'home' ? 'saveHome' : 'saveAway'] += 1;
      if (e.type === 'pass') counts[e.team === 'home' ? 'passHome' : 'passAway'] += 1;
      if (e.type === 'tackle') counts[e.team === 'home' ? 'tackleHome' : 'tackleAway'] += 1;
    }
    const before = match.goalCount;
    updateMatch(match, dt, events, PITCH);
    if (match.goalCount > before) goals += 1;
    confetti = updateConfetti(confetti, dt);
  }
  const result = {
    test: 'autoplay',
    steps,
    phase: match.phase,
    scoreHome: match.scoreHome,
    scoreAway: match.scoreAway,
    goals,
    clock: Math.round(match.clock),
    result: match.result,
    counts,
  };
  const text = JSON.stringify(result);
  document.getElementById('test-result').textContent = text;
  document.getElementById('test-result').classList.remove('hidden');
  document.title = `test:${text}`;
}

// ---- wiring: kick off, play again, Enter to start ----
function kickOff() {
  unlockAudio();
  clickSound();
  titleEl.classList.add('hidden');
  endEl.classList.add('hidden');
  whistleSound(false);
  startMatch(match, PITCH);
  controlled = controlledPlayer(match.home, ball);
}

$('kickoffBtn').addEventListener('click', kickOff);
$('againBtn').addEventListener('click', kickOff);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (!titleEl.classList.contains('hidden') || !endEl.classList.contains('hidden'))) {
    kickOff();
  }
});

// Test hooks for the headless play-test.
window.__senja = { match, ball, PITCH, startMatch, kickOff };
