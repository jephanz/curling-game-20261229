// Button Harbor Curling Club — rink geometry, teams and tuning in one place.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56,
  right: 1224,
  top: 118,
  bottom: 622,
  centreY: 370,
  hackX: 150,
  hogLineX: 548,
  teeLineX: 1024,
  backLineX: 1188,
};

export const HOUSE = {
  x: 1024,
  y: 370,
  rings: [152, 102, 56, 20], // twelve-foot, eight-foot, four-foot, button
};

export const STONE_RADIUS = 21;
export const STONES_PER_END = 4;
export const ENDS_IN_MATCH = 4;

export const TEAMS = {
  coral: {
    id: 'coral',
    name: 'Coral',
    skip: 'You',
    handle: '#ff6b4a',
    handleDark: '#c63d22',
    ink: '#ffd9cf',
  },
  teal: {
    id: 'teal',
    name: 'Teal',
    skip: 'Marlowe',
    handle: '#19b8a6',
    handleDark: '#0b7a6e',
    ink: '#c9f5ee',
  },
};

export const PHYSICS = {
  friction: 47, // px/s^2 of ice drag on an unswept stone
  sweepFrictionFactor: 0.6, // sweeping melts a film of water: less drag
  sweepCurlFactor: 0.42, // and the stone holds its line straighter
  curlStrength: 8.2, // lateral px/s^2 at full handle, grows as the stone slows
  restitution: 0.94, // granite on granite is lively
  stopSpeed: 5,
  minThrowSpeed: 150,
  maxThrowSpeed: 590,
};

export const DIFFICULTIES = [
  { name: 'Rookie', aiNoise: 0.055 },
  { name: 'Club', aiNoise: 0.028 },
  { name: 'Champion', aiNoise: 0.012 },
];

// Weight zones drawn on the power meter, as fractions of a full charge.
export const WEIGHT_ZONES = [
  { label: 'GUARD', from: 0.08, to: 0.24 },
  { label: 'DRAW', from: 0.24, to: 0.42 },
  { label: 'HIT', from: 0.42, to: 0.72 },
  { label: 'PEEL', from: 0.72, to: 1 },
];

export function otherTeam(teamId) {
  return teamId === 'coral' ? 'teal' : 'coral';
}

export function throwSpeedForPower(power) {
  const span = PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed;
  return PHYSICS.minThrowSpeed + span * Math.max(0, Math.min(1, power));
}

export function powerForSpeed(speed) {
  const span = PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed;
  return Math.max(0, Math.min(1, (speed - PHYSICS.minThrowSpeed) / span));
}
