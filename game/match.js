// match.js — the match itself: the clock, the score, kick-offs after goals,
// and the full-time whistle that decides win, lose or draw.
import { resetBall, ballInGoal } from './ball.js';
import { createTeam } from './players.js';

export const MATCH_SECONDS = 120;

export function createMatch(pitch) {
  const home = createTeam('home', pitch);
  const away = createTeam('away', pitch);
  return {
    phase: 'title', // title | playing | goal | fulltime
    home,
    away,
    ball: null, // set by main.js (createBall) so this file stays about the match
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    celebrateTimer: 0,
    celebrateSide: null,
    bannerText: '',
    bannerTimer: 0,
    result: null, // 'win' | 'lose' | 'draw'
    goalCount: 0,
  };
}

export function resetPositions(match, pitch) {
  const home = createTeam('home', pitch);
  const away = createTeam('away', pitch);
  match.home.length = 0;
  match.home.push(...home);
  match.away.length = 0;
  match.away.push(...away);
  resetBall(match.ball);
}

export function startMatch(match, pitch) {
  match.phase = 'playing';
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.clock = MATCH_SECONDS;
  match.celebrateTimer = 0;
  match.goalCount = 0;
  match.result = null;
  resetPositions(match, pitch);
}

export function showBanner(match, text, seconds = 1.6) {
  match.bannerText = text;
  match.bannerTimer = seconds;
}

function onGoal(match, scoringTeam, events) {
  if (scoringTeam === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  match.goalCount += 1;
  match.phase = 'goal';
  match.celebrateTimer = 2.2;
  match.celebrateSide = scoringTeam;
  showBanner(match, scoringTeam === 'home' ? 'GOOOL! SENJA!' : 'GOAL — TELUK', 2.0);
  events.push({ type: 'goal', team: scoringTeam });
}

export function updateMatch(match, dt, events, pitch) {
  if (match.bannerTimer > 0) match.bannerTimer -= dt;
  if (match.phase === 'goal') {
    match.celebrateTimer -= dt;
    if (match.celebrateTimer <= 0) {
      resetPositions(match, pitch);
      match.phase = 'playing';
    }
    return;
  }
  if (match.phase !== 'playing') return;

  match.clock -= dt;
  const scorer = ballInGoal(match.ball, pitch);
  if (scorer) {
    onGoal(match, scorer, events);
    return;
  }
  if (match.clock <= 0) {
    match.clock = 0;
    match.phase = 'fulltime';
    match.result = match.scoreHome > match.scoreAway ? 'win' : match.scoreHome < match.scoreAway ? 'lose' : 'draw';
    events.push({ type: 'fulltime', result: match.result });
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function endLines(match) {
  const s = `${match.scoreHome} – ${match.scoreAway}`;
  if (match.result === 'win') {
    return {
      title: 'SENJA WIN THE CUP!',
      score: `Senja United ${s} Teluk Rovers`,
      note: 'The dusk crowd goes home happy — the cup stays in Senja. Play again and defend it.',
    };
  }
  if (match.result === 'lose') {
    return {
      title: 'TELUK TAKE IT',
      score: `Senja United ${s} Teluk Rovers`,
      note: 'Teluk Rovers lift the cup tonight. One more match — the rematch is yours to win.',
    };
  }
  return {
    title: 'DEAD LEVEL',
    score: `Senja United ${s} Teluk Rovers`,
    note: 'Nobody lifts the cup tonight. A draw under the floodlights — run it back for a winner.',
  };
}
