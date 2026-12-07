// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x480 playfield is scaled to fit the window and centred, the margin filled
// with the stadium backdrop. Flat shapes and canvas text for the pitch, the
// players, the HUD, the feed, the stamina bars and the panels.

import { AWAY, FIELD, FONT, HOME, PALETTE, PLAYER, STADIUM } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_H = 44;
const BOTTOM_Y = 424;
const STRIPES = 14;

/** Deterministic crowd dots: a hash of the index, so the stands never flicker. */
function crowdDots(count) {
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    let h = (i + 1) * 2654435761;
    h = (h ^ (h >>> 13)) >>> 0;
    const side = i % 2 === 0 ? 'left' : 'right';
    const x = side === 'left' ? 8 + (h % 40) : FIELD.width - 48 + (h % 40);
    const y = FIELD.pitchY + 8 + ((h >>> 8) % (FIELD.pitchH - 16));
    const shade = (h >>> 16) % 5;
    dots.push({ x, y, c: ['#c94f5e', '#e8c85a', '#5a8fd6', '#e8e8e8', '#7ac74f'][shade] });
  }
  return dots;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, cssScale: 1, cssX: 0, cssY: 0 };
  const dots = crowdDots(420);
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    view.cssScale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    view.cssX = (window.innerWidth - FIELD.width * view.cssScale) / 2;
    view.cssY = (window.innerHeight - FIELD.height * view.cssScale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function clockText(state) {
    const m = Math.min(90, Math.floor(state.elapsed) + 1);
    const s = Math.floor((state.elapsed % 1) * 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function drawStands() {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, HUD_H, FIELD.width, FIELD.pitchH + 8);
    for (const d of dots) {
      context.fillStyle = d.c;
      context.fillRect(d.x, d.y, 3, 3);
    }
    context.fillStyle = PALETTE.standDark;
    context.fillRect(0, HUD_H, FIELD.width, 6);
  }

  function drawPitch() {
    const { pitchX, pitchY, pitchW, pitchH } = FIELD;
    const stripeW = pitchW / STRIPES;
    for (let i = 0; i < STRIPES; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitch : PALETTE.pitchAlt;
      context.fillRect(pitchX + i * stripeW, pitchY, stripeW + 1, pitchH);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2;
    context.strokeRect(pitchX, pitchY, pitchW, pitchH);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(pitchX + pitchW / 2, pitchY);
    context.lineTo(pitchX + pitchW / 2, pitchY + pitchH);
    context.stroke();
    context.beginPath();
    context.arc(pitchX + pitchW / 2, pitchY + pitchH / 2, 52, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(pitchX + pitchW / 2, pitchY + pitchH / 2, 3, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes.
    context.strokeRect(pitchX, pitchY + pitchH / 2 - 92, 118, 184);
    context.strokeRect(pitchX + pitchW - 118, pitchY + pitchH / 2 - 92, 118, 184);
    context.strokeRect(pitchX, pitchY + pitchH / 2 - 48, 48, 96);
    context.strokeRect(pitchX + pitchW - 48, pitchY + pitchH / 2 - 48, 48, 96);
    // Penalty spots and corner arcs.
    context.beginPath();
    context.arc(pitchX + 82, pitchY + pitchH / 2, 3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(pitchX + pitchW - 82, pitchY + pitchH / 2, 3, 0, Math.PI * 2);
    context.fill();
    for (const [cx, cy, a0] of [
      [pitchX, pitchY, 0],
      [pitchX + pitchW, pitchY, Math.PI / 2],
      [pitchX, pitchY + pitchH, -Math.PI / 2],
      [pitchX + pitchW, pitchY + pitchH, Math.PI],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      context.stroke();
    }
    // Goals: frames + net hatch outside the goal lines.
    const cy = pitchY + pitchH / 2;
    const mouthTop = cy - FIELD.goalMouth / 2;
    for (const left of [true, false]) {
      const gx = left ? pitchX - FIELD.goalDepth : pitchX + pitchW;
      context.fillStyle = 'rgba(255,255,255,0.16)';
      context.fillRect(gx, mouthTop, FIELD.goalDepth, FIELD.goalMouth);
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      context.strokeRect(gx, mouthTop, FIELD.goalDepth, FIELD.goalMouth);
      context.lineWidth = 1;
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      for (let i = 1; i < 4; i += 1) {
        context.beginPath();
        context.moveTo(gx, mouthTop + (FIELD.goalMouth / 4) * i);
        context.lineTo(gx + FIELD.goalDepth, mouthTop + (FIELD.goalMouth / 4) * i);
        context.stroke();
      }
    }
  }

  function drawPlayer(p) {
    const def = p.team === 0 ? HOME : AWAY;
    // Shadow.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(p.x + 2, p.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Controlled marker.
    if (p.controlled) {
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(p.x, p.y - PLAYER.radius - 16);
      context.lineTo(p.x - 7, p.y - PLAYER.radius - 26);
      context.lineTo(p.x + 7, p.y - PLAYER.radius - 26);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 4, 0, Math.PI * 2);
      context.stroke();
    }
    // Body.
    context.fillStyle = def.color;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.stroke();
    // Trim stripe for the goalkeeper.
    if (p.role === 'GK') {
      context.strokeStyle = def.trim;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius - 5, 0, Math.PI * 2);
      context.stroke();
    }
    text(String(p.num), p.x, p.y + 4, 12, '#ffffff', 'center', '700');
    // Name tag.
    text(`${p.name}`, p.x, p.y - PLAYER.radius - 4, 10, '#ffffff', 'center', '600');
    // Stamina bar under the controlled player.
    if (p.controlled) {
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.fillRect(p.x - 18, p.y + PLAYER.radius + 3, 36, 5);
      context.fillStyle = p.stamina > 30 ? PALETTE.gold : '#e5534b';
      context.fillRect(p.x - 18, p.y + PLAYER.radius + 3, 36 * (p.stamina / 100), 5);
    }
  }

  function drawBall(state) {
    const b = state.ball;
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(b.x + 2, b.y + 5, 9, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(b.x, b.y, 8, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#1c2733';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#1c2733';
    context.beginPath();
    context.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, HUD_H, FIELD.width, 2);
    // Left: competition + venue.
    text(STADIUM.competition, 16, 18, 13, PALETTE.gold, 'left', '700');
    text(`${STADIUM.name} • ${STADIUM.attendance.toLocaleString('en-US')} penonton • ${STADIUM.weather}`, 16, 36, 11, PALETTE.muted, 'left');
    // Centre: scoreboard on the first line, clock beneath it.
    const cx = FIELD.width / 2;
    text(HOME.short, cx - 108, 25, 20, HOME.color, 'right', '800');
    text(`${state.score[0]} - ${state.score[1]}`, cx, 26, 21, PALETTE.text, 'center', '800');
    text(AWAY.short, cx + 108, 25, 20, AWAY.color, 'left', '800');
    text(`${clockText(state)}'`, cx, 41, 11, PALETTE.gold, 'center', '700');
    // Right: live intent (the readable opponent).
    const intent = state.ball.owner !== null && state.ball.owner.team === 1
      ? 'GARUDA menyerang — BIMA memburu gol'
      : state.ball.owner !== null
        ? 'SENJA menguasai bola — ARIEF target man'
        : 'Bola lepas — dua tim mengejar';
    text('GARUDA FC  •  1-2-1-1  •  pressing tinggi', FIELD.width - 16, 18, 12, PALETTE.text, 'right', '600');
    text(intent, FIELD.width - 16, 36, 11, PALETTE.muted, 'right');
  }

  function drawBottom(state) {
    const y0 = BOTTOM_Y;
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, y0, FIELD.width, FIELD.height - y0);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, y0, FIELD.width, 2);
    // Left: event feed.
    text('KEJADIAN', 16, y0 + 18, 11, PALETTE.gold, 'left', '700');
    state.feed.slice(0, 3).forEach((f, i) => {
      text(`${f.minute}'  ${f.text}`, 16, y0 + 36 + i * 14, 12, i === 0 ? PALETTE.feed : PALETTE.muted, 'left');
    });
    // Centre: stamina of the home outfielders.
    text('STAMINA SENJA', 470, y0 + 18, 11, PALETTE.gold, 'left', '700');
    state.players.filter((p) => p.team === 0 && p.role !== 'GK').forEach((p, i) => {
      const x = 470 + i * 96;
      text(`${p.controlled ? '▶ ' : ''}${p.name} #${p.num}`, x, y0 + 34, 11, p.controlled ? PALETTE.gold : PALETTE.text, 'left', '600');
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.fillRect(x, y0 + 40, 84, 6);
      context.fillStyle = p.stamina > 30 ? '#4fc3f7' : '#e5534b';
      context.fillRect(x, y0 + 40, 84 * (p.stamina / 100), 6);
    });
    // Right: match stats on one line + possession bar beneath it.
    const s = state.stats;
    text('STATISTIK', 930, y0 + 18, 11, PALETTE.gold, 'left', '700');
    const totalPoss = s.possession[0] + s.possession[1];
    const homeShare = totalPoss > 0 ? s.possession[0] / totalPoss : 0.5;
    text(`Tembakan ${s.shots[0]}-${s.shots[1]} • Sasaran ${s.onTarget[0]}-${s.onTarget[1]} • Umpan ${s.passOk[0]}/${s.passes[0]}-${s.passOk[1]}/${s.passes[1]} • Bola ${Math.round(homeShare * 100)}-${Math.round((1 - homeShare) * 100)}%`, 930, y0 + 36, 12, PALETTE.text, 'left');
    context.fillStyle = AWAY.color;
    context.fillRect(930, y0 + 44, 300, 8);
    context.fillStyle = HOME.color;
    context.fillRect(930, y0 + 44, 300 * homeShare, 8);
  }

  function drawGoalBanner(state) {
    const g = state.lastGoal;
    if (g === null) return;
    const def = g.team === 0 ? HOME : AWAY;
    const w = 640;
    const h = 92;
    const x = (FIELD.width - w) / 2;
    const y = 120;
    context.fillStyle = 'rgba(16,26,48,0.94)';
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x, y, w, h);
    text('GOOOL!', FIELD.width / 2, y + 42, 40, PALETTE.gold, 'center', '800');
    text(`${g.scorer.name} #${g.scorer.num}  •  ${g.minute}'  •  ${def.name} ${state.score[0]}-${state.score[1]}`, FIELD.width / 2, y + 72, 16, PALETTE.text, 'center', '600');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 680;
    const height = 120 + lines.length * 30 + 56;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,21,38,0.92)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent ?? PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 58, 40, accent ?? PALETTE.gold, 'center', '800');
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, y + 104 + i * 30, line.size ?? 17, line.color ?? PALETTE.text, 'center', line.weight ?? '400');
    });
    text(prompt, FIELD.width / 2, y + height - 26, 16, PALETTE.gold, 'center', '600');
  }

  function drawTitle(state) {
    const homeLine = HOME.players.map((p) => `#${p.num} ${p.name} (${p.role})`).join('   ');
    const awayLine = AWAY.players.map((p) => `#${p.num} ${p.name} (${p.role})`).join('   ');
    drawPanel(
      'SENJA CUP — FINAL',
      [
        { text: `${HOME.name}  vs  ${AWAY.name}   •   ${STADIUM.date}`, size: 18, color: PALETTE.text, weight: '700' },
        { text: `SENJA  ${homeLine}`, size: 14, color: HOME.color, weight: '600' },
        { text: `GARUDA  ${awayLine}`, size: 14, color: AWAY.color, weight: '600' },
        { text: 'WASD / panah gerak  •  Shift sprint  •  Spasi tembak  •  X umpan  •  klik umpan ke titik', size: 14, color: PALETTE.muted },
        { text: '90 menit (1 detik = 1 menit)  •  5 lawan 5  •  formasi 1-2-1-1', size: 14, color: PALETTE.muted },
      ],
      'Tekan Spasi atau klik untuk kickoff',
    );
  }

  function drawOver(state, best) {
    const s = state.stats;
    const totalPoss = s.possession[0] + s.possession[1];
    const homeShare = totalPoss > 0 ? Math.round((s.possession[0] / totalPoss) * 100) : 50;
    const winner = state.score[0] === state.score[1] ? 'HASIL IMBANG' : state.score[0] > state.score[1] ? 'SENJA UNITED JUARA!' : 'GARUDA FC JUARA!';
    const motm = state.motm !== null ? `${state.motm.name} #${state.motm.num} (${state.motm.team === 0 ? 'SENJA' : 'GARUDA'})` : '—';
    drawPanel(
      `FULL-TIME  ${state.score[0]} - ${state.score[1]}`,
      [
        { text: winner, size: 20, color: PALETTE.gold, weight: '800' },
        { text: `Tembakan ${s.shots[0]} - ${s.shots[1]}   •   Tepat sasaran ${s.onTarget[0]} - ${s.onTarget[1]}   •   Penyelamatan ${s.saves[0]} - ${s.saves[1]}`, size: 15 },
        { text: `Umpan sukses ${s.passOk[0]}/${s.passes[0]} - ${s.passOk[1]}/${s.passes[1]}   •   Penguasaan ${homeShare}% - ${100 - homeShare}%`, size: 15 },
        { text: `Man of the Match: ${motm}`, size: 16, color: PALETTE.gold, weight: '700' },
        { text: `${STADIUM.name}  •  ${STADIUM.attendance.toLocaleString('en-US')} penonton`, size: 13, color: PALETTE.muted },
      ],
      'Tekan Spasi atau klik untuk main lagi',
    );
  }

  /** Paint one frame: the stadium, the pitch, the players, the HUD and the screen's panel. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands();
    drawPitch();
    for (const p of state.players) drawPlayer(p);
    drawBall(state);
    drawHud(state);
    drawBottom(state);
    if (state.phase === 'goal') drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_PAUSED) {
      drawPanel('JEDA', [{ text: 'Pertandingan dijeda — bola menunggu.', size: 16, color: PALETTE.muted }], 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PLAY && state.phase === 'kickoff') {
      text('KICKOFF', FIELD.width / 2, 150, 30, PALETTE.gold, 'center', '800');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** CSS-pixel point to logical field coordinates, or null outside the field. */
    toLogical(px, py) {
      const x = (px - view.cssX) / view.cssScale;
      const y = (py - view.cssY) / view.cssScale;
      if (x < 0 || x > FIELD.width || y < 0 || y > FIELD.height) return null;
      return { x, y };
    },
  };
}
