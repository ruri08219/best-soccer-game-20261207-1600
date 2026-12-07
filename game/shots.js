// shots.js — deterministic scenes for the entry's screenshots.
// Open the game with ?shot=kickoff, play, goal or fulltime and the match
// freezes in that exact moment, so every screenshot is a real render of
// the game's own code, taken the same way every time.
import { createBall } from './ball.js';

function placePlayers(match, spots) {
  for (const [team, positions] of Object.entries(spots)) {
    const players = team === 'home' ? match.home : match.away;
    positions.forEach((pos, i) => {
      if (players[i]) {
        players[i].x = pos[0];
        players[i].y = pos[1];
      }
    });
  }
}

export function applyShot(match, ball, name, pitch) {
  const P = pitch;
  if (name === 'kickoff') {
    match.phase = 'playing';
    match.scoreHome = 0;
    match.scoreAway = 0;
    match.clock = 120;
    match.ball.x = 500;
    match.ball.y = 320;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.owner = null;
    return { confettiAt: null };
  }
  if (name === 'play') {
    match.phase = 'playing';
    match.scoreHome = 1;
    match.scoreAway = 0;
    match.clock = 72;
    match.ball.x = 812;
    match.ball.y = 296;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.owner = match.home[4];
    match.home[4].x = 796;
    match.home[4].y = 292;
    placePlayers(match, {
      home: [[120, 320], [330, 150], [350, 500], [560, 210], [796, 292]],
      away: [[905, 320], [700, 180], [690, 470], [640, 330], [760, 380]],
    });
    return { confettiAt: null };
  }
  if (name === 'goal') {
    match.phase = 'goal';
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.clock = 41;
    match.celebrateTimer = 1.6;
    match.celebrateSide = 'home';
    match.bannerText = 'GOOOL! SENJA!';
    match.bannerTimer = 2;
    match.ball.x = 986;
    match.ball.y = 318;
    match.ball.z = 12;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.owner = null;
    placePlayers(match, {
      home: [[120, 320], [330, 150], [350, 500], [560, 210], [880, 300]],
      away: [[905, 320], [700, 180], [690, 470], [640, 330], [940, 380]],
    });
    return { confettiAt: [930, 300] };
  }
  if (name === 'fulltime') {
    match.phase = 'fulltime';
    match.scoreHome = 3;
    match.scoreAway = 2;
    match.clock = 0;
    match.result = 'win';
    match.ball.x = 500;
    match.ball.y = 320;
    match.ball.owner = null;
    placePlayers(match, {
      home: [[120, 320], [330, 150], [350, 500], [560, 210], [620, 300]],
      away: [[905, 320], [700, 180], [690, 470], [640, 330], [700, 380]],
    });
    return { confettiAt: [500, 300] };
  }
  return { confettiAt: null };
}
