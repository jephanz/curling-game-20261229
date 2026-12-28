// Canvas rendering: the sheet from above, house rings, granite stones with
// coloured handles, brush trails, the scoreboard bar and every overlay.

import { ENDS_IN_MATCH, HOUSE, SHEET, STONE_RADIUS, TEAMS, VIEW, WEIGHT_ZONES } from './config.js';

let icePattern = null;

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

// Pebbled ice, pre-rendered once: pale blue-white with frost speckles and
// faint skate arcs, so the sheet reads as ice even shrunk to a thumbnail.
function buildIcePattern() {
  const tile = document.createElement('canvas');
  tile.width = VIEW.width;
  tile.height = VIEW.height;
  const g = tile.getContext('2d');
  g.beginPath();
  g.rect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  g.clip();
  const grad = g.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  grad.addColorStop(0, '#eaf4fb');
  grad.addColorStop(0.5, '#dceef9');
  grad.addColorStop(1, '#cfe6f5');
  g.fillStyle = grad;
  g.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  const rand = seededRandom(20261229);
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,220,0.35)';
    g.beginPath();
    g.arc(x, y, 0.8 + rand() * 1.7, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    g.beginPath();
    g.arc(x, y, 30 + rand() * 90, rand() * 3, rand() * 3 + 1.1);
    g.stroke();
  }
  return tile;
}

function drawSheet(ctx) {
  if (!icePattern) icePattern = buildIcePattern();
  // Harbour-night surround and wooden boards.
  ctx.fillStyle = '#0d2233';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(SHEET.left - 14, SHEET.top - 14,
    SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28);
  ctx.fillStyle = '#6f4f3a';
  ctx.fillRect(SHEET.left - 8, SHEET.top - 8,
    SHEET.right - SHEET.left + 16, SHEET.bottom - SHEET.top + 16);
  ctx.drawImage(icePattern, 0, 0);

  // House rings: navy twelve, white eight, coral four, white button.
  const ringColours = ['#2456a6', '#f4f9fc', '#e2483a', '#f4f9fc'];
  HOUSE.rings.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5c';
  ctx.fill();

  // Sheet lines: centre, tee, hog, back, and the hack.
  ctx.strokeStyle = 'rgba(30,80,130,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.centreY);
  ctx.lineTo(SHEET.right, SHEET.centreY);
  ctx.stroke();
  ctx.strokeStyle = '#c63d22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SHEET.hogLineX, SHEET.top);
  ctx.lineTo(SHEET.hogLineX, SHEET.bottom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,80,130,0.8)';
  ctx.lineWidth = 4;
  for (const x of [SHEET.teeLineX, SHEET.backLineX]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.top);
    ctx.lineTo(x, SHEET.bottom);
    ctx.stroke();
  }
  ctx.fillStyle = '#33475c';
  ctx.fillRect(SHEET.hackX - 26, SHEET.centreY - 34, 10, 68);
  ctx.fillRect(SHEET.hackX - 26, SHEET.centreY - 34, 34, 9);
  ctx.fillRect(SHEET.hackX - 26, SHEET.centreY + 25, 34, 9);

  ctx.font = '700 17px Georgia, serif';
  ctx.fillStyle = 'rgba(18,58,92,0.75)';
  ctx.fillText('HOG LINE', SHEET.hogLineX - 42, SHEET.top + 24);
  ctx.fillText('BACK LINE', SHEET.backLineX - 88, SHEET.top + 24);
  ctx.fillText('BUTTON HARBOR', SHEET.left + 18, SHEET.bottom - 16);
}

function drawBrushTrail(ctx, trail) {
  for (const mark of trail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(255,255,255,${0.34 * mark.life})`;
    ctx.fillRect(-26, -mark.width / 2, 52, mark.width);
    ctx.fillStyle = `rgba(170,215,245,${0.3 * mark.life})`;
    for (let i = -2; i <= 2; i++) ctx.fillRect(-26, i * 7 - 2, 52, 3.4);
    ctx.restore();
  }
}

function drawStone(ctx, stone, highlighted) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.beginPath();
  ctx.ellipse(4, 6, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,45,75,0.35)';
  ctx.fill();
  const body = ctx.createRadialGradient(-7, -8, 3, 0, 0, STONE_RADIUS + 2);
  body.addColorStop(0, '#fdfefe');
  body.addColorStop(0.55, '#c9d6e2');
  body.addColorStop(1, '#7e97ac');
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#4c657c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 5.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(76,101,124,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Coloured handle, turned by the stone's rotation.
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.handle;
  ctx.beginPath();
  ctx.roundRect(-15, -4.6, 30, 9.2, 4.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.roundRect(-13, -3.4, 20, 3, 1.5);
  ctx.fill();
  ctx.restore();
  if (highlighted) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBroom(ctx, x, y, angle, teamId) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-64, -52);
  ctx.stroke();
  ctx.fillStyle = TEAMS[teamId].handle;
  ctx.beginPath();
  ctx.roundRect(-30, -9, 60, 15, 5);
  ctx.fill();
  ctx.strokeStyle = '#f2d38a';
  ctx.lineWidth = 2.4;
  for (let i = -26; i <= 26; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 5);
    ctx.lineTo(i + 2, 15);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPreview(ctx, preview) {
  if (!preview) return;
  preview.points.forEach((point, i) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, point.hit ? 10 : 4.4, 0, Math.PI * 2);
    ctx.fillStyle = point.hit ? 'rgba(255,183,3,0.95)' : `rgba(18,58,92,${0.75 - i * 0.012})`;
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(preview.restX, preview.restY, STONE_RADIUS, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(18,58,92,0.8)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHammerIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-4, -4, 34, 9);
  ctx.fillStyle = '#d98e00';
  ctx.fillRect(22, -11, 13, 22);
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#0a1a29';
  ctx.fillRect(0, 0, VIEW.width, 96);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(0, 96, VIEW.width, 4);
  ctx.font = '800 31px Georgia, serif';
  ctx.fillStyle = '#f4f9fc';
  ctx.fillText('BUTTON HARBOR CURLING', 34, 42);
  ctx.font = '600 19px Georgia, serif';
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText(`End ${Math.min(state.end, ENDS_IN_MATCH)} of ${ENDS_IN_MATCH}  ·  ${state.difficultyName}`, 34, 72);

  // Team blocks with score, stones left as pips, and the hammer.
  const blocks = [
    { team: TEAMS.coral, x: 470 },
    { team: TEAMS.teal, x: 760 },
  ];
  for (const { team, x } of blocks) {
    const active = state.turnTeam === team.id &&
      (state.phase === 'aim' || state.phase === 'charging' || state.phase === 'sliding');
    ctx.fillStyle = active ? 'rgba(255,183,3,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x, 12, 262, 74, 10);
    ctx.fill();
    ctx.fillStyle = team.handle;
    ctx.beginPath();
    ctx.arc(x + 28, 38, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '800 25px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${team.name}  ${state.scores[team.id]}`, x + 50, 47);
    ctx.font = '600 16px Georgia, serif';
    ctx.fillStyle = team.ink;
    ctx.fillText(team.skip, x + 50, 72);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x + 150 + i * 26, 66, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < state.stonesLeft[team.id] ? team.handle : 'rgba(255,255,255,0.18)';
      ctx.fill();
    }
    if (state.hammer === team.id) {
      drawHammerIcon(ctx, x + 204, 38);
      ctx.font = '800 13px Georgia, serif';
      ctx.fillStyle = '#ffb703';
      ctx.fillText('HAMMER', x + 198, 58);
    }
  }

  // Per-end mini table.
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText('ENDS', 1072, 30);
  ctx.fillStyle = TEAMS.coral.handle;
  ctx.fillText('C', 1052, 59);
  ctx.fillStyle = TEAMS.teal.handle;
  ctx.fillText('T', 1052, 78);
  for (let i = 0; i < ENDS_IN_MATCH; i++) {
    const x = 1072 + i * 46;
    ctx.strokeStyle = 'rgba(159,195,221,0.5)';
    ctx.strokeRect(x, 40, 40, 42);
    const row = state.endScores[i];
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px Georgia, serif';
    if (row) {
      ctx.fillText(String(row.coral), x + 7, 59);
      ctx.fillText(String(row.teal), x + 7, 78);
    } else {
      ctx.fillText(String(i + 1), x + 14, 68);
    }
  }
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#0a1a29';
  ctx.fillRect(0, 640, VIEW.width, 80);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(0, 640, VIEW.width, 3);
  ctx.font = '700 21px Georgia, serif';
  ctx.fillStyle = '#f4f9fc';
  ctx.fillText(state.commentary, 34, 674);
  ctx.font = '600 16px Georgia, serif';
  ctx.fillStyle = '#9fc3dd';
  ctx.fillText(state.hint, 34, 700);

  // Weight meter with named zones, plus the curl dial.
  const meterX = 760;
  const meterW = 330;
  for (const zone of WEIGHT_ZONES) {
    const zx = meterX + zone.from * meterW;
    const zw = (zone.to - zone.from) * meterW;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(zx, 656, zw - 2, 22);
  }
  const power = state.aim.power;
  if (power > 0) {
    ctx.fillStyle = power > 0.72 ? '#e2483a' : power > 0.42 ? '#ffb703' : '#19b8a6';
    ctx.fillRect(meterX, 656, meterW * power, 22);
  }
  ctx.font = '800 14px Georgia, serif';
  for (const zone of WEIGHT_ZONES) {
    const zx = meterX + zone.from * meterW;
    ctx.fillStyle = zone.from + 0.04 < power ? '#0a1a29' : '#cfe6f5';
    ctx.fillText(zone.label, zx + 6, 672);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(meterX, 656, meterW, 22);
  ctx.font = '700 15px Georgia, serif';
  ctx.fillStyle = '#cfe6f5';
  const curlLabel = state.aim.spin === 0 ? 'no curl'
    : state.aim.spin > 0 ? `curl ↷ ${Math.round(state.aim.spin * 100)}%`
    : `curl ↶ ${Math.round(-state.aim.spin * 100)}%`;
  ctx.fillText(`WEIGHT ${Math.round(power * 100)}%   ·   ${curlLabel}`, meterX, 700);
  if (state.sweep.active) {
    ctx.font = '800 19px Georgia, serif';
    ctx.fillStyle = '#ffb703';
    ctx.fillText('SWEEP! SWEEP!', 1120, 674);
  }
}

function overlayPanel(ctx, title, lines, footer) {
  const height = 215 + lines.length * 38;
  const top = (VIEW.height - height) / 2;
  ctx.fillStyle = 'rgba(6,22,36,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0d2a42';
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(270, top, 740, height, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '800 42px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, VIEW.width / 2, top + 74);
  ctx.font = '600 22px Georgia, serif';
  ctx.fillStyle = '#cfe6f5';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, top + 128 + i * 38));
  ctx.font = '800 23px Georgia, serif';
  ctx.fillStyle = '#ffb703';
  ctx.fillText(footer, VIEW.width / 2, top + height - 34);
  ctx.textAlign = 'left';
}

export function drawScene(ctx, state) {
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail);
  if (state.phase === 'aim' || state.phase === 'charging') drawPreview(ctx, state.preview);
  for (const stone of state.stones) {
    if (!stone.out) drawStone(ctx, stone, state.counting.includes(stone));
  }
  if (state.readyStone) drawStone(ctx, state.readyStone, false);
  if (state.sweep.active && state.sweep.stone && !state.sweep.stone.out) {
    const s = state.sweep.stone;
    const speed = Math.hypot(s.vx, s.vy) || 1;
    const aheadX = s.x + (s.vx / speed) * 52;
    const aheadY = s.y + (s.vy / speed) * 52 + Math.sin(state.time * 22) * 16;
    drawBroom(ctx, aheadX, aheadY, Math.atan2(s.vy, s.vx), s.team);
  }
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);

  if (state.phase === 'title') {
    overlayPanel(ctx, 'BUTTON HARBOR CURLING', [
      'Four ends against Marlowe of the Teal rink.',
      'Aim with the mouse or arrow keys. Q / E sets the curl.',
      'Hold Space (or mouse) to charge weight, release to throw.',
      'While your stone slides, hold Space and wiggle to SWEEP:',
      'brooms cut the drag and straighten the line.',
      'Closest stone to the button scores. Hammer throws last.',
      'Keys 1-3 difficulty · H help · P pause · M mute · R restart',
    ], 'Click or press Space to step onto the ice');
  } else if (state.phase === 'help') {
    overlayPanel(ctx, 'HOW TO CURL', [
      'Mouse / ← → ↑ ↓ — aim the dotted line',
      'Q / E — curl handle (stone bends late as it slows)',
      'Hold Space / mouse — charge weight, release to throw',
      'Hold Space / mouse + wiggle — sweep your sliding stone',
      'Draw to the button, guard the centre, or take them out.',
      'Stones short of the hog line or past the back line are out.',
      'Win an end and the hammer passes to the other skip.',
    ], 'Press H or Space to return');
  } else if (state.phase === 'paused') {
    overlayPanel(ctx, 'PAUSED', ['The ice waits for no one — except now.'],
      'Press P or Space to resume');
  } else if (state.phase === 'endScore') {
    overlayPanel(ctx, state.overlayTitle, state.overlayLines, state.overlayFooter);
  } else if (state.phase === 'matchOver') {
    overlayPanel(ctx, state.overlayTitle, state.overlayLines, state.overlayFooter);
  }
}
