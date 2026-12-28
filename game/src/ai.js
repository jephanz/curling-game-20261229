// Marlowe, the Teal skip: she plans like a curler, not a dice roll. Every
// candidate call (draw, guard, freeze, take-out, peel) is thrown on cloned
// stones through the real physics, and the resting position is graded.

import { HOUSE, PHYSICS, SHEET } from './config.js';
import { distanceToButton, evaluatePosition, isInHouse, simulateThrow } from './physics.js';

// Speed whose unswept slide stops near a target x on the centre line.
function drawSpeedTo(targetX) {
  const distance = Math.max(60, targetX - SHEET.hackX);
  return Math.sqrt(2 * PHYSICS.friction * distance);
}

function angleTo(x, y) {
  return Math.atan2(y - SHEET.centreY, x - SHEET.hackX);
}

function candidateCalls(stones, team, stonesLeft, hasHammer) {
  const calls = [];
  const opponents = stones.filter((s) => !s.out && s.team !== team);
  const shotStone = opponents
    .filter((s) => isInHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];

  // Draws to spots around the button, both handles.
  for (const dy of [-64, -30, 0, 30, 64]) {
    for (const spin of [-0.8, 0.8]) {
      calls.push({
        call: 'Draw',
        angle: angleTo(HOUSE.x - 10, HOUSE.y + dy) - spin * 0.035,
        speed: drawSpeedTo(HOUSE.x - 10),
        spin,
      });
    }
  }
  // Guards on the centre line, worth more with hammer and stones in hand.
  for (const gx of [700, 780, 850]) {
    for (const spin of [-0.6, 0.6]) {
      calls.push({
        call: 'Guard',
        angle: angleTo(gx, HOUSE.y) - spin * 0.03,
        speed: drawSpeedTo(gx),
        spin,
        bonus: hasHammer ? 0.35 : 0.1,
      });
    }
  }
  // Take-outs on every opposing stone in or near the house, plus the peel
  // that clears a guard and rolls out.
  for (const target of opponents) {
    if (target.x < SHEET.hogLineX) continue;
    for (const weight of [1.35, 1.7, 2.1]) {
      calls.push({
        call: weight > 1.9 ? 'Peel' : 'Take-out',
        angle: angleTo(target.x, target.y),
        speed: Math.min(PHYSICS.maxThrowSpeed, drawSpeedTo(target.x) * weight),
        spin: target.y < HOUSE.y ? 0.5 : -0.5,
      });
    }
  }
  // Freeze onto shot stone when it sits deep.
  if (shotStone && stonesLeft > 1) {
    calls.push({
      call: 'Freeze',
      angle: angleTo(shotStone.x - 44, shotStone.y),
      speed: drawSpeedTo(shotStone.x - 40),
      spin: shotStone.y < HOUSE.y ? 0.7 : -0.7,
    });
  }
  return calls;
}

// Pick Marlowe's throw. `noise` (by difficulty) wobbles her release, so a
// Rookie game forgives and a Champion game punishes.
export function chooseAiShot(stones, team, stonesLeft, hasHammer, noise, random) {
  const before = evaluatePosition(stones, team);
  let best = null;
  for (const candidate of candidateCalls(stones, team, stonesLeft, hasHammer)) {
    const resting = simulateThrow(stones, team, candidate.angle, candidate.speed, candidate.spin);
    const value = evaluatePosition(resting, team) + (candidate.bonus || 0);
    if (!best || value > best.value) best = { ...candidate, value };
  }
  const wobble = () => (random() * 2 - 1) * noise;
  return {
    call: best.call,
    angle: best.angle + wobble() * 0.16,
    speed: Math.min(PHYSICS.maxThrowSpeed, best.speed * (1 + wobble())),
    spin: Math.max(-1, Math.min(1, best.spin + wobble() * 0.5)),
    improvesBy: best.value - before,
  };
}

// Name the shot the player is shaping, for the callout line.
export function namePlayerShot(power, aimY, stones) {
  const nearOpponent = stones.some((s) => !s.out && s.team === 'teal' &&
    Math.abs(s.y - aimY) < 46 && s.x > SHEET.hogLineX);
  if (power >= 0.72) return nearOpponent ? 'Peel weight' : 'Hack weight — through the house';
  if (power >= 0.42) return nearOpponent ? 'Take-out weight' : 'Hit weight';
  if (power >= 0.24) return 'Draw weight — for the button';
  return 'Guard weight — out front';
}
