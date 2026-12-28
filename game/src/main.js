// Button Harbor Curling Club — match flow, input and the game loop.
// You skip Coral against Marlowe's Teal over four ends; hammer throws last.

import {
  DIFFICULTIES, ENDS_IN_MATCH, HOUSE, SHEET, STONES_PER_END, TEAMS, VIEW,
  otherTeam, throwSpeedForPower,
} from './config.js';
import {
  makeStone, markOutOfPlay, scoreEnd, simulatePath, stepAllStones, stoneSpeed,
} from './physics.js';
import { chooseAiShot, namePlayerShot } from './ai.js';
import { createSoundBank } from './audio.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = createSoundBank();
const query = new URLSearchParams(window.location.search);
const shotMode = query.get('shot');

const state = {
  phase: 'title',
  returnPhase: 'aim',
  time: 0,
  end: 1,
  hammer: 'coral',
  turnTeam: 'coral',
  turnIndex: 0,
  stones: [],
  readyStone: null,
  activeStone: null,
  counting: [],
  scores: { coral: 0, teal: 0 },
  endScores: [],
  stonesLeft: { coral: STONES_PER_END, teal: STONES_PER_END },
  aim: { angle: 0, power: 0, spin: 0.5, charging: false },
  preview: null,
  sweep: { active: false, stone: null },
  trail: [],
  commentary: 'Welcome to Button Harbor.',
  hint: 'Mouse aim · Q/E curl · hold Space for weight · sweep while it slides',
  difficultyIndex: 1,
  difficultyName: DIFFICULTIES[1].name,
  overlayTitle: '',
  overlayLines: [],
  overlayFooter: '',
  aiTimer: 0,
  wiggle: 0,
  lastMouseX: null,
  sweepSoundTimer: 0,
};

const keysDown = new Set();
let mouseHeld = false;
let mousePoint = { x: HOUSE.x, y: HOUSE.y };

function teamName(id) {
  return TEAMS[id].name;
}

function setCommentary(text) {
  state.commentary = text;
}

function startMatch() {
  state.end = 1;
  state.scores = { coral: 0, teal: 0 };
  state.endScores = [];
  state.hammer = 'coral';
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.counting = [];
  state.trail = [];
  state.activeStone = null;
  state.stonesLeft = { coral: STONES_PER_END, teal: STONES_PER_END };
  state.turnIndex = 0;
  beginTurn();
  const hammerNote = state.hammer === 'coral'
    ? 'You hold the hammer — last stone is yours.'
    : 'Marlowe holds the hammer this end.';
  setCommentary(`End ${state.end}. ${hammerNote}`);
}

function turnTeamFor(index) {
  const first = otherTeam(state.hammer);
  return index % 2 === 0 ? first : state.hammer;
}

function beginTurn() {
  state.turnTeam = turnTeamFor(state.turnIndex);
  state.sweep.active = false;
  state.sweep.stone = null;
  if (state.turnTeam === 'coral') {
    state.phase = 'aim';
    state.readyStone = makeStone('coral', SHEET.hackX, SHEET.centreY);
    state.aim.power = 0;
    state.aim.charging = false;
    updateAimFromMouse();
    setCommentary(`Your throw, skip. ${state.stonesLeft.coral} Coral stones left this end.`);
  } else {
    state.phase = 'aiThink';
    state.readyStone = makeStone('teal', SHEET.hackX, SHEET.centreY);
    state.aiTimer = 1.0;
    setCommentary('Marlowe studies the house…');
  }
}

function updateAimFromMouse() {
  const raw = Math.atan2(mousePoint.y - SHEET.centreY, mousePoint.x - SHEET.hackX);
  state.aim.angle = Math.max(-0.34, Math.min(0.34, raw));
  refreshPreview();
}

function previewPower() {
  return state.aim.charging ? Math.max(0.05, state.aim.power) : 0.33;
}

function refreshPreview() {
  if (state.phase !== 'aim') return;
  state.preview = simulatePath(
    SHEET.hackX, SHEET.centreY, state.aim.angle,
    throwSpeedForPower(previewPower()), state.aim.spin, state.stones);
  if (state.readyStone) state.readyStone.angle = state.aim.spin * 0.7;
}

function throwStone(team, angle, speed, spin, callName) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.thrown = true;
  stone.moving = true;
  state.stones.push(stone);
  state.stonesLeft[team] -= 1;
  state.readyStone = null;
  state.activeStone = stone;
  state.phase = 'sliding';
  state.sweep.active = false;
  state.sweep.stone = stone;
  sound.throwStone();
  sound.startSlide();
  setCommentary(team === 'coral'
    ? `${callName}! Coral stone away — sweep to carry it further.`
    : `Marlowe calls ${callName.toLowerCase()} and lets it go.`);
}

function releasePlayerThrow() {
  const power = Math.max(0.04, state.aim.power);
  const call = namePlayerShot(power, SHEET.centreY + Math.tan(state.aim.angle) * 700, state.stones);
  state.aim.charging = false;
  throwStone('coral', state.aim.angle, throwSpeedForPower(power), state.aim.spin, call);
  state.aim.power = 0;
}

function aiThrow() {
  const difficulty = DIFFICULTIES[state.difficultyIndex];
  const shot = chooseAiShot(
    state.stones, 'teal', state.stonesLeft.teal,
    state.hammer === 'teal', difficulty.aiNoise, Math.random);
  state.aiCall = shot.call;
  throwStone('teal', shot.angle, shot.speed, shot.spin, shot.call);
}

function finishThrow() {
  sound.stopSlide();
  const removed = markOutOfPlay(state.stones);
  state.sweep.active = false;
  state.activeStone = null;
  state.turnIndex += 1;
  if (removed.length > 0) {
    setCommentary(`${removed.length} stone${removed.length > 1 ? 's' : ''} out of play.`);
  }
  if (state.turnIndex >= STONES_PER_END * 2) {
    finishEnd();
  } else {
    beginTurn();
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  const row = { coral: 0, teal: 0 };
  if (result.team) {
    row[result.team] = result.points;
    state.scores[result.team] += result.points;
    state.hammer = otherTeam(result.team);
    sound.scoreChime(result.points);
  } else {
    sound.blankEnd();
  }
  if (state.end <= ENDS_IN_MATCH) state.endScores[state.end - 1] = row;

  const matchDone = state.end >= ENDS_IN_MATCH && state.scores.coral !== state.scores.teal;
  if (matchDone) {
    const won = state.scores.coral > state.scores.teal;
    state.phase = 'matchOver';
    state.overlayTitle = won ? 'CORAL TAKES THE HARBOR CUP' : 'TEAL TAKES THE HARBOR CUP';
    state.overlayLines = [
      `Final score — Coral ${state.scores.coral} · Teal ${state.scores.teal}`,
      won ? 'Marlowe tips her broom. A skip well played.'
        : 'Marlowe keeps the cup this time. Run it back?',
      `Ends: ${state.endScores.map((r) => `${r.coral}-${r.teal}`).join('  ·  ')}`,
    ];
    state.overlayFooter = 'Press Space or R for a rematch';
    sound.matchBell();
    return;
  }

  state.phase = 'endScore';
  if (result.team) {
    state.overlayTitle = `END ${state.end} — ${teamName(result.team).toUpperCase()} SCORES ${result.points}`;
    state.overlayLines = [
      `Score — Coral ${state.scores.coral} · Teal ${state.scores.teal}`,
      'Gold-ringed stones are the counters.',
      `Hammer passes to ${teamName(state.hammer)} for end ${state.end + 1}.`,
    ];
  } else {
    state.overlayTitle = `END ${state.end} — BLANKED`;
    state.overlayLines = [
      `Score — Coral ${state.scores.coral} · Teal ${state.scores.teal}`,
      'No stone in the house. Nobody scores.',
      `${teamName(state.hammer)} keeps the hammer.`,
    ];
  }
  if (state.end >= ENDS_IN_MATCH) {
    state.overlayLines.push('All square — one extra end decides it.');
  }
  state.overlayFooter = 'Press Space for the next end';
}

function advanceFromOverlay() {
  if (state.phase === 'endScore') {
    state.end += 1;
    startEnd();
  } else if (state.phase === 'matchOver') {
    startMatch();
  }
}

// --- input ---------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(event);
  if (state.lastMouseX !== null) {
    state.wiggle = Math.min(90, state.wiggle + Math.abs(point.x - state.lastMouseX));
  }
  state.lastMouseX = point.x;
  mousePoint = point;
  if (state.phase === 'aim') updateAimFromMouse();
});

canvas.addEventListener('mousedown', (event) => {
  sound.unlock();
  mouseHeld = true;
  mousePoint = canvasPoint(event);
  pressAction();
});

window.addEventListener('mouseup', () => {
  mouseHeld = false;
  releaseAction();
});

function pressAction() {
  if (shotMode) return;
  if (state.phase === 'title') {
    startMatch();
  } else if (state.phase === 'aim' && !state.aim.charging) {
    state.aim.charging = true;
    state.aim.power = 0.04;
  } else if (state.phase === 'endScore' || state.phase === 'matchOver') {
    advanceFromOverlay();
  } else if (state.phase === 'help' || state.phase === 'paused') {
    state.phase = state.returnPhase;
  }
}

function releaseAction() {
  if (shotMode) return;
  if (state.phase === 'aim' && state.aim.charging) releasePlayerThrow();
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  keysDown.add(key);
  sound.unlock();
  if (shotMode) return;
  if (key === ' ') pressAction();
  else if (key === 'h') {
    if (state.phase === 'help') state.phase = state.returnPhase;
    else if (['aim', 'sliding', 'aiThink'].includes(state.phase)) {
      state.returnPhase = state.phase;
      state.phase = 'help';
    }
  } else if (key === 'p' || key === 'escape') {
    if (state.phase === 'paused') state.phase = state.returnPhase;
    else if (['aim', 'sliding', 'aiThink'].includes(state.phase)) {
      state.returnPhase = state.phase;
      state.phase = 'paused';
    }
  } else if (key === 'm') {
    setCommentary(sound.toggleMute() ? 'Sound off.' : 'Sound on.');
  } else if (key === 'r') {
    startMatch();
  } else if (['1', '2', '3'].includes(key)) {
    state.difficultyIndex = Number(key) - 1;
    state.difficultyName = DIFFICULTIES[state.difficultyIndex].name;
    setCommentary(`Marlowe now plays at ${state.difficultyName} strength.`);
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keysDown.delete(key);
  if (key === ' ') releaseAction();
});

// --- per-frame update ----------------------------------------------------

function updateAimKeys(dt) {
  let changed = false;
  if (keysDown.has('arrowup') || keysDown.has('arrowleft')) {
    state.aim.angle = Math.max(-0.34, state.aim.angle - dt * 0.16);
    changed = true;
  }
  if (keysDown.has('arrowdown') || keysDown.has('arrowright')) {
    state.aim.angle = Math.min(0.34, state.aim.angle + dt * 0.16);
    changed = true;
  }
  if (keysDown.has('q')) {
    state.aim.spin = Math.max(-1, state.aim.spin - dt * 1.4);
    changed = true;
  }
  if (keysDown.has('e')) {
    state.aim.spin = Math.min(1, state.aim.spin + dt * 1.4);
    changed = true;
  }
  if (state.aim.charging) {
    state.aim.power = Math.min(1, state.aim.power + dt * 0.5);
    changed = true;
    setCommentary(`${namePlayerShot(state.aim.power, mousePoint.y, state.stones)} — release to throw.`);
  }
  if (changed) refreshPreview();
}

function playerIsSweeping() {
  return keysDown.has(' ') || mouseHeld || state.wiggle > 26;
}

function updateSliding(dt) {
  const stone = state.activeStone;
  let sweeping = false;
  if (stone && stoneSpeed(stone) > 0) {
    if (stone.team === 'coral') sweeping = playerIsSweeping();
    else sweeping = (state.aiCall === 'Draw' || state.aiCall === 'Guard') &&
      stoneSpeed(stone) < 150 && stone.x < HOUSE.x - 130;
  }
  state.sweep.active = sweeping;
  state.sweep.stone = stone;
  if (sweeping && stone) {
    state.trail.push({
      x: stone.x + (stone.vx / (stoneSpeed(stone) || 1)) * 40,
      y: stone.y + (stone.vy / (stoneSpeed(stone) || 1)) * 40,
      angle: Math.atan2(stone.vy, stone.vx),
      width: 46,
      life: 1,
    });
    state.sweepSoundTimer -= dt;
    if (state.sweepSoundTimer <= 0) {
      sound.sweepSwish();
      state.sweepSoundTimer = 0.22;
    }
  }
  markOutOfPlay(state.stones);
  const subSteps = 3;
  let moving = false;
  for (let i = 0; i < subSteps; i++) {
    moving = stepAllStones(state.stones, dt / subSteps, sweeping ? stone : null,
      (strength) => sound.clack(strength));
  }
  if (stone) sound.slideLevel(stoneSpeed(stone));
  if (!moving) finishThrow();
}

function update(dt) {
  state.time += dt;
  state.wiggle = Math.max(0, state.wiggle - dt * 130);
  for (const mark of state.trail) mark.life -= dt * 0.16;
  state.trail = state.trail.filter((mark) => mark.life > 0);
  if (state.phase === 'aim') updateAimKeys(dt);
  else if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiThrow();
  } else if (state.phase === 'sliding') {
    updateSliding(dt);
  }
}

// --- deterministic demo scenes for screenshots (?shot=1|2|3) -------------

function placedStone(team, x, y, angle) {
  const stone = makeStone(team, x, y);
  stone.thrown = true;
  stone.angle = angle || 0;
  return stone;
}

function setupShotScene(which) {
  state.endScores = [{ coral: 3, teal: 0 }, { coral: 0, teal: 2 }];
  if (which === '1') {
    state.phase = 'sliding';
    state.end = 3;
    state.scores = { coral: 3, teal: 2 };
    state.hammer = 'coral';
    state.turnTeam = 'coral';
    state.stonesLeft = { coral: 1, teal: 2 };
    const sliding = placedStone('coral', 884, 356, 0.5);
    sliding.vx = 210;
    sliding.vy = 26;
    sliding.spin = 0.6;
    sliding.moving = true;
    state.stones = [
      placedStone('teal', 820, 322, -0.4),
      placedStone('coral', 744, 410, 0.3),
      placedStone('coral', 1004, 344, 0.8),
      placedStone('teal', 1058, 402, -0.7),
      placedStone('coral', 956, 424, 0.2),
      placedStone('teal', 1102, 312, 0.1),
      sliding,
    ];
    state.activeStone = sliding;
    state.sweep = { active: true, stone: sliding };
    for (let i = 0; i < 22; i++) {
      const t = i / 21;
      state.trail.push({
        x: 648 + t * 268,
        y: 330 + Math.sin(t * 2.4) * 26 + t * 22,
        angle: 0.12,
        width: 46,
        life: 0.35 + t * 0.65,
      });
    }
    setCommentary('Sweep! The Coral draw curls toward the button…');
  } else if (which === '2') {
    state.endScores = [{ coral: 2, teal: 0 }];
    state.phase = 'aim';
    state.end = 2;
    state.scores = { coral: 2, teal: 0 };
    state.hammer = 'teal';
    state.turnTeam = 'coral';
    state.stonesLeft = { coral: 2, teal: 2 };
    state.stones = [
      placedStone('teal', 1012, 356, -0.5),
      placedStone('coral', 1064, 414, 0.4),
      placedStone('teal', 812, 442, 0.2),
      placedStone('coral', 952, 300, -0.2),
    ];
    state.readyStone = makeStone('coral', SHEET.hackX, SHEET.centreY);
    state.aim.angle = Math.atan2(356 - SHEET.centreY, 1012 - SHEET.hackX);
    state.aim.spin = -0.6;
    state.aim.power = 0.58;
    state.aim.charging = true;
    refreshPreview();
    setCommentary('Take-out weight — release to throw.');
  } else {
    state.phase = 'endScore';
    state.end = 4;
    state.scores = { coral: 5, teal: 2 };
    state.endScores = [
      { coral: 2, teal: 0 }, { coral: 0, teal: 2 },
      { coral: 1, teal: 0 }, { coral: 2, teal: 0 },
    ];
    state.hammer = 'teal';
    state.turnTeam = 'coral';
    state.stonesLeft = { coral: 0, teal: 0 };
    const counterA = placedStone('coral', 1018, 362, 0.6);
    const counterB = placedStone('coral', 1072, 398, -0.3);
    state.stones = [
      placedStone('teal', 826, 338, 0.2),
      placedStone('coral', 958, 428, -0.6),
      counterA,
      counterB,
      placedStone('teal', 1120, 330, 0.4),
      placedStone('teal', 1106, 432, -0.1),
    ];
    state.counting = [counterA, counterB];
    state.overlayTitle = 'END 4 — CORAL SCORES 2';
    state.overlayLines = [
      'Score — Coral 5 · Teal 2',
      'Gold-ringed stones are the counters.',
      'Hammer passes to Teal.',
    ];
    state.overlayFooter = 'Press Space for the next end';
    setCommentary('Two counters on the button — Coral takes the end.');
  }
}

if (shotMode) setupShotScene(shotMode);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!shotMode) update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
