// Stone physics: ice friction, late curl, sweeping, collisions, end scoring.
// Pure functions over plain stone objects so the AI can simulate candidate
// shots with exactly the same rules the live game uses.

import { HOUSE, PHYSICS, SHEET, STONE_RADIUS } from './config.js';

export function makeStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 (curls up-screen) .. 1 (curls down-screen)
    angle: 0, // handle rotation, for looks
    moving: false,
    out: false,
    thrown: false,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function isInHouse(stone) {
  return distanceToButton(stone) <= HOUSE.rings[0] + STONE_RADIUS * 0.6;
}

// Advance one stone by dt seconds. `sweeping` is true while brooms are down
// in front of this stone: drag drops and the curl straightens out.
export function stepStone(stone, dt, sweeping) {
  const speed = stoneSpeed(stone);
  if (speed <= 0) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Curl: a rotating stone bites sideways, harder as it slows — that late
  // bend is the whole game, so the factor rises as speed falls.
  const lateFactor = Math.max(0.3, Math.min(1.7, 1.75 - speed / 260));
  const curl = stone.spin * PHYSICS.curlStrength * lateFactor *
    (sweeping ? PHYSICS.sweepCurlFactor : 1);
  stone.vx += -uy * curl * dt;
  stone.vy += ux * curl * dt;

  const drag = PHYSICS.friction * (sweeping ? PHYSICS.sweepFrictionFactor : 1);
  const nextSpeed = Math.max(0, stoneSpeed(stone) - drag * dt);
  if (nextSpeed < PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const scale = nextSpeed / stoneSpeed(stone);
  stone.vx *= scale;
  stone.vy *= scale;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 1.6;
}

// Elastic-ish collision between equal granite stones, with a whisper of the
// thrower's spin handed to the struck stone.
export function collidePair(a, b, onClack) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = STONE_RADIUS * 2;
  if (dist === 0 || dist >= minDist) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;

  const relNormal = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relNormal >= 0) return true;
  const impulse = -(1 + PHYSICS.restitution) * relNormal / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  b.spin = Math.max(-1, Math.min(1, b.spin + a.spin * 0.25));
  a.moving = stoneSpeed(a) > 0;
  b.moving = stoneSpeed(b) > 0;
  if (onClack) onClack(Math.abs(relNormal));
  return true;
}

// Step every live stone, resolving collisions. Returns true while anything
// is still sliding.
export function stepAllStones(stones, dt, sweptStone, onClack) {
  let anyMoving = false;
  for (const stone of stones) {
    if (stone.out) continue;
    if (stoneSpeed(stone) > 0) {
      stepStone(stone, dt, stone === sweptStone);
      if (stoneSpeed(stone) > 0) anyMoving = true;
    }
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      if (!stones[i].out && !stones[j].out) {
        if (collidePair(stones[i], stones[j], onClack)) anyMoving = true;
      }
    }
  }
  return anyMoving;
}

// A stone is out of play past the back line, off either side line, or when
// it stops short of the hog line.
export function markOutOfPlay(stones) {
  const removed = [];
  for (const stone of stones) {
    if (stone.out || !stone.thrown) continue;
    const pastBack = stone.x - STONE_RADIUS > SHEET.backLineX;
    const offSide = stone.y < SHEET.top + 6 || stone.y > SHEET.bottom - 6;
    const shortOfHog = stoneSpeed(stone) === 0 && stone.x < SHEET.hogLineX;
    if (pastBack || offSide || shortOfHog) {
      stone.out = true;
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      removed.push(stone);
    }
  }
  return removed;
}

// Closest-stone scoring: the team holding shot stone counts every one of its
// stones in the house that beats the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out && isInHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const stone of inHouse) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { team: winner, points: counting.length, counting };
}

// How good a resting position is for `team`: shot stone and counters are
// gold, guards in front of the house are silver, opponent counters hurt.
export function evaluatePosition(stones, team) {
  const live = stones.filter((s) => !s.out);
  const result = scoreEnd(live);
  let value = 0;
  if (result.team === team) value += 3 + result.points * 2.2;
  else if (result.team) value -= 3 + result.points * 2.2;

  for (const stone of live) {
    const dist = distanceToButton(stone);
    const mine = stone.team === team;
    if (isInHouse(stone)) {
      value += (mine ? 1 : -1) * Math.max(0, 1.6 - dist / 130);
    } else if (stone.x > SHEET.hogLineX && stone.x < HOUSE.x - 90 &&
               Math.abs(stone.y - HOUSE.y) < 120) {
      value += mine ? 0.55 : -0.4; // a guard on the centre line
    }
  }
  return value;
}

// Dotted preview of a throw: integrate the same friction/curl until the
// stone would stop or first touch another stone.
export function simulatePath(startX, startY, angle, speed, spin, stones) {
  const ghost = makeStone('coral', startX, startY);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 14; step++) {
    stepStone(ghost, dt, false);
    if (step % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (stoneSpeed(ghost) === 0) break;
    const hit = stones.some((s) => !s.out &&
      Math.hypot(s.x - ghost.x, s.y - ghost.y) < STONE_RADIUS * 2);
    if (hit) {
      points.push({ x: ghost.x, y: ghost.y, hit: true });
      break;
    }
    if (ghost.x > SHEET.backLineX || ghost.y < SHEET.top || ghost.y > SHEET.bottom) break;
  }
  return { points, restX: ghost.x, restY: ghost.y };
}

// Run a whole throw on cloned stones; used by the AI to grade candidates.
export function simulateThrow(stones, team, angle, speed, spin) {
  const clones = stones.map((s) => ({ ...s }));
  const thrown = makeStone(team, SHEET.hackX, SHEET.centreY);
  thrown.vx = Math.cos(angle) * speed;
  thrown.vy = Math.sin(angle) * speed;
  thrown.spin = spin;
  thrown.thrown = true;
  thrown.moving = true;
  clones.push(thrown);
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 16; step++) {
    markOutOfPlay(clones);
    if (!stepAllStones(clones, dt, null, null)) break;
  }
  markOutOfPlay(clones);
  return clones;
}
