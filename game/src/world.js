// The match rules and state, with no drawing and no browser in it: the pitch,
// two teams of five named players, the ball, goals, the 90-minute clock, the
// stats and the feed. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens.
// Nothing here allocates after createWorld returns (the feed reuses its slots).

import {
  AI_SHOOT_RANGE, AWAY, BALL, FIELD, GOAL_BANNER_SECONDS, HOME, KICKOFF_FREEZE,
  MATCH_SECONDS, PLAYER, SHOOT_RANGE,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_SAVE = 4;
export const EVENT_SHOT = 8;

const FEED_MAX = 6;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function goalCenter(team) {
  // The goal a team attacks: home attacks right, away attacks left.
  const x = team === 0 ? FIELD.pitchX + FIELD.pitchW : FIELD.pitchX;
  return { x, y: FIELD.pitchY + FIELD.pitchH / 2 };
}
function ownGoalLine(team) {
  return team === 0 ? FIELD.pitchX : FIELD.pitchX + FIELD.pitchW;
}

export function createWorld(random) {
  const players = [];
  for (const team of [0, 1]) {
    const def = team === 0 ? HOME : AWAY;
    for (const p of def.players) {
      players.push({
        team,
        num: p.num,
        name: p.name,
        role: p.role,
        homeX: FIELD.pitchX + p.x * FIELD.pitchW,
        homeY: FIELD.pitchY + p.y * FIELD.pitchH,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fx: 1, // facing x: 1 right, -1 left
        stamina: PLAYER.staminaMax,
        tackleCd: 0,
        protect: 0,
        controlled: false,
      });
    }
  }
  const home = players.filter((p) => p.team === 0);
  const away = players.filter((p) => p.team === 1);

  const ball = { x: 0, y: 0, vx: 0, vy: 0, owner: null, lastTouch: null };
  const state = {
    players,
    ball,
    score: [0, 0],
    elapsed: 0, // seconds; one second = one match minute
    phase: 'kickoff', // kickoff | play | goal | over
    phaseT: 0,
    kickoffTeam: 0,
    lastGoal: null, // { team, scorer, assist, minute }
    stats: {
      shots: [0, 0],
      onTarget: [0, 0],
      passes: [0, 0],
      passOk: [0, 0],
      possession: [0, 0],
      saves: [0, 0],
    },
    feed: [], // { minute, text }, newest first, FEED_MAX kept
    motm: null,
  };

  function minute() {
    return Math.min(90, Math.floor(state.elapsed) + 1);
  }
  function pushFeed(text) {
    state.feed.unshift({ minute: minute(), text });
    if (state.feed.length > FEED_MAX) state.feed.length = FEED_MAX;
  }

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === 0 ? 1 : -1;
      p.tackleCd = 0;
      p.protect = 0;
    }
    ball.x = FIELD.pitchX + FIELD.pitchW / 2;
    ball.y = FIELD.pitchY + FIELD.pitchH / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = null;
    ball.lastTouch = null;
    const kicker = (kickoffTeam === 0 ? home : away).find((p) => p.role === 'FW');
    ball.owner = kicker;
    ball.lastTouch = kicker;
    state.kickoffTeam = kickoffTeam;
    state.phase = 'kickoff';
    state.phaseT = 0;
    pickControlled();
  }

  function reset() {
    state.score = [0, 0];
    state.elapsed = 0;
    state.lastGoal = null;
    state.motm = null;
    state.stats.shots = [0, 0];
    state.stats.onTarget = [0, 0];
    state.stats.passes = [0, 0];
    state.stats.passOk = [0, 0];
    state.stats.possession = [0, 0];
    state.stats.saves = [0, 0];
    state.feed.length = 0;
    for (const p of players) p.stamina = PLAYER.staminaMax;
    pushFeed('Kickoff! Final Senja Cup dimulai.');
    resetPositions(0);
  }

  /** The controlled home player: nearest to the ball, kept while carrying it. */
  function pickControlled() {
    let best = null;
    let bestD = Infinity;
    for (const p of home) {
      if (p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    for (const p of home) p.controlled = false;
    if (best !== null) best.controlled = true;
  }
  function controlled() {
    return home.find((p) => p.controlled) ?? home[3];
  }

  function passTargetOf(from) {
    const mates = (from.team === 0 ? home : away).filter((p) => p !== from);
    let best = null;
    let bestScore = -Infinity;
    const goal = goalCenter(from.team);
    for (const m of mates) {
      const forward = from.team === 0 ? m.x - from.x : from.x - m.x;
      let nearestOpp = Infinity;
      for (const o of from.team === 0 ? away : home) {
        nearestOpp = Math.min(nearestOpp, dist(m.x, m.y, o.x, o.y));
      }
      const score = forward * 1.4 + Math.min(nearestOpp, 160) + (m.role === 'FW' ? 60 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  function kickBall(from, tx, ty, speed, kind) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * speed;
    ball.vy = (dy / d) * speed;
    ball.owner = null;
    ball.lastTouch = from;
    if (kind === 'shoot') {
      state.stats.shots[from.team] += 1;
      // On target when the aim point is inside the goal mouth.
      const goal = goalCenter(from.team);
      const mouthTop = FIELD.pitchY + (FIELD.pitchH - FIELD.goalMouth) / 2;
      const mouthBottom = mouthTop + FIELD.goalMouth;
      if (ty >= mouthTop && ty <= mouthBottom) state.stats.onTarget[from.team] += 1;
      return EVENT_SHOT;
    }
    state.stats.passes[from.team] += 1;
    return 0;
  }

  function shoot(from) {
    const goal = goalCenter(from.team);
    // Aim at the far corner from the keeper, with a little spread: a keeper who
    // guesses wrong or cannot cover the corner in time concedes.
    const gk = (from.team === 0 ? away : home).find((p) => p.role === 'GK');
    const side = gk !== undefined && gk.y >= goal.y ? -1 : 1;
    const mouthTop = FIELD.pitchY + (FIELD.pitchH - FIELD.goalMouth) / 2;
    const mouthBottom = mouthTop + FIELD.goalMouth;
    const aimY = clamp(goal.y + side * 56 + (random() - 0.5) * 22, mouthTop + 6, mouthBottom - 6);
    return kickBall(from, goal.x, aimY, BALL.shootSpeed, 'shoot');
  }

  function pass(from, target) {
    if (target === null) target = passTargetOf(from);
    if (target === null) return 0;
    // Lead the target slightly along its motion.
    const tx = target.x + target.vx * 0.25;
    const ty = target.y + target.vy * 0.25;
    return kickBall(from, tx, ty, BALL.passSpeed, 'pass');
  }

  function movePlayer(p, tx, ty, dt, sprint) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const carrying = ball.owner === p;
    let speed = carrying ? PLAYER.dribbleSpeed : PLAYER.speed;
    if (sprint && p.stamina > 1 && !carrying) speed = PLAYER.sprintSpeed;
    if (sprint && p.stamina > 1 && carrying) speed = PLAYER.dribbleSpeed * 1.3;
    if (p.role === 'GK') speed = Math.min(speed, 130); // a keeper cannot sprint across the mouth
    if (sprint && p.stamina > 0) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    if (d > 2) {
      const wantVx = (dx / d) * speed;
      const wantVy = (dy / d) * speed;
      p.vx += clamp(wantVx - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
      p.vy += clamp(wantVy - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
      p.fx = wantVx >= 0 ? 1 : -1;
    } else {
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.vy *= Math.max(0, 1 - 8 * dt);
    }
    p.x = clamp(p.x + p.vx * dt, FIELD.pitchX + PLAYER.radius, FIELD.pitchX + FIELD.pitchW - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, FIELD.pitchY + PLAYER.radius, FIELD.pitchY + FIELD.pitchH - PLAYER.radius);
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.protect > 0) p.protect -= dt;
  }

  /** One AI field player's steering target and whether it should shoot or pass. */
  function aiThink(p, dt) {
    const carrier = ball.owner;
    const myBall = carrier !== null && carrier.team === p.team;
    const theirBall = carrier !== null && carrier.team !== p.team;
    if (p.role === 'GK') {
      const line = ownGoalLine(p.team);
      const gx = p.team === 0 ? line + 22 : line - 22;
      const cy = FIELD.pitchY + FIELD.pitchH / 2;
      // Hold the centre while the ball is far; track it (slowly — the keeper
      // cannot teleport across the mouth) once it comes close.
      const ballDist = Math.abs(ball.x - line);
      const gy = ballDist > 380 ? cy : clamp(ball.y, FIELD.pitchY + (FIELD.pitchH - FIELD.goalMouth) / 2 + 10, FIELD.pitchY + (FIELD.pitchH + FIELD.goalMouth) / 2 - 10);
      if (ball.owner === null && dist(p.x, p.y, ball.x, ball.y) < 90 && Math.hypot(ball.vx, ball.vy) < 200) {
        return { x: ball.x, y: ball.y, sprint: false };
      }
      return { x: gx, y: gy, sprint: false };
    }
    if (carrier === p) {
      const goal = goalCenter(p.team);
      const dGoal = dist(p.x, p.y, goal.x, goal.y);
      // Shoot when close; the closer, the likelier each step.
      if (dGoal < AI_SHOOT_RANGE && random() < dt * (0.55 + (1 - dGoal / AI_SHOOT_RANGE) * 1.6)) {
        return { shoot: true };
      }
      // Pass when a defender is breathing down the carrier's neck.
      let nearestOpp = Infinity;
      for (const o of p.team === 0 ? away : home) nearestOpp = Math.min(nearestOpp, dist(p.x, p.y, o.x, o.y));
      if (nearestOpp < 42 && random() < dt * 1.4) return { pass: true };
      // Dribble at the goal, veering away from the nearest opponent.
      let tx = goal.x;
      let ty = goal.y;
      let closest = null;
      let closestD = Infinity;
      for (const o of p.team === 0 ? away : home) {
        const d = dist(p.x, p.y, o.x, o.y);
        if (d < closestD) {
          closestD = d;
          closest = o;
        }
      }
      if (closest !== null && closestD < 90) ty += p.y < closest.y ? -46 : 46;
      return { x: tx, y: ty, sprint: closestD > 60 };
    }
    if (myBall) {
      // Support: push up into space ahead of the carrier.
      const dir = p.team === 0 ? 1 : -1;
      return { x: p.homeX + dir * 130, y: clamp(carrier.y + (p.homeY - carrier.y) * 0.4, FIELD.pitchY + 30, FIELD.pitchY + FIELD.pitchH - 30), sprint: false };
    }
    if (theirBall) {
      // The two nearest outfielders press; the rest hold shape.
      const mates = (p.team === 0 ? home : away).filter((q) => q.role !== 'GK');
      const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
      if (sorted[0] === p || sorted[1] === p) {
        const d = dist(p.x, p.y, carrier.x, carrier.y);
        return { x: carrier.x, y: carrier.y, sprint: d > 140 };
      }
      return { x: p.homeX, y: p.homeY, sprint: false };
    }
    // Loose ball: nearest outfielder of each team chases it.
    const mates = (p.team === 0 ? home : away).filter((q) => q.role !== 'GK');
    const nearest = mates.reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
    if (nearest === p) return { x: ball.x, y: ball.y, sprint: true };
    return { x: p.homeX, y: p.homeY, sprint: false };
  }

  function tryTackle(p) {
    const carrier = ball.owner;
    if (carrier === null || carrier.team === p.team || carrier.protect > 0) return;
    if (p.tackleCd > 0) return;
    if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRange) {
      p.tackleCd = PLAYER.tackleCooldown;
      ball.owner = null;
      ball.lastTouch = p;
      const dx = ball.x - carrier.x;
      const dy = ball.y - carrier.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / d) * 190 + (random() - 0.5) * 120;
      ball.vy = (dy / d) * 190 + (random() - 0.5) * 120;
      carrier.protect = 0.5;
    }
  }

  function goalScored(team) {
    const scorer = ball.lastTouch;
    const minuteNow = minute();
    state.score[team] += 1;
    state.lastGoal = { team, scorer: scorer !== null ? scorer : { num: 9, name: 'ARIEF' }, minute: minuteNow };
    const def = team === 0 ? HOME : AWAY;
    const name = scorer !== null ? `${scorer.name} #${scorer.num}` : def.name;
    pushFeed(`GOOOL! ${name} (${def.short}) — ${state.score[0]}-${state.score[1]}`);
    state.phase = 'goal';
    state.phaseT = 0;
    return EVENT_GOAL;
  }

  function finishMatch() {
    state.phase = 'over';
    state.phaseT = 0;
    // Man of the match: most goal involvements, then most shots on target.
    let best = null;
    let bestScore = -1;
    for (const p of players) {
      const goals = state.feed.filter((f) => f.text.includes(`${p.name} #${p.num}`)).length;
      const s = goals * 10 + (p.team === 0 ? state.stats.onTarget[0] : state.stats.onTarget[1]);
      if (s > bestScore) {
        bestScore = s;
        best = p;
      }
    }
    state.motm = best;
    const winner = state.score[0] === state.score[1] ? 'imbang' : state.score[0] > state.score[1] ? HOME.name : AWAY.name;
    pushFeed(`FULL-TIME ${state.score[0]}-${state.score[1]} — ${winner} juara Senja Cup!`);
  }

  /**
   * One fixed step. `input` drives the controlled home player:
   * { mx, my, sprint, shoot, pass, passX, passY, selectX, selectY }.
   */
  function step(dt, input) {
    let events = 0;
    if (state.phase === 'over') return events;
    if (state.phase === 'kickoff') {
      state.phaseT += dt;
      if (state.phaseT >= KICKOFF_FREEZE) {
        state.phase = 'play';
        state.phaseT = 0;
      }
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseT += dt;
      state.elapsed += dt;
      if (state.phaseT >= GOAL_BANNER_SECONDS) {
        resetPositions(1 - state.lastGoal.team);
      }
      return events;
    }

    // Play phase.
    state.elapsed += dt;
    if (state.elapsed >= MATCH_SECONDS) {
      state.elapsed = MATCH_SECONDS;
      finishMatch();
      return EVENT_OVER;
    }
    if (ball.owner !== null) state.stats.possession[ball.owner.team] += dt;

    const ctrl = controlled();
    // Manual re-select with a click: nearest home outfielder to the click.
    if (input !== null && input.selectX !== undefined && input.selectX !== null) {
      let best = null;
      let bestD = Infinity;
      for (const p of home) {
        if (p.role === 'GK') continue;
        const d = dist(p.x, p.y, input.selectX, input.selectY);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best !== null && bestD < 220) {
        for (const p of home) p.controlled = false;
        best.controlled = true;
      }
    }

    // The controlled player.
    if (input !== null) {
      const sprint = Boolean(input.sprint);
      const tx = ctrl.x + (input.mx ?? 0) * 60;
      const ty = ctrl.y + (input.my ?? 0) * 60;
      movePlayer(ctrl, tx, ty, dt, sprint);
      if (ball.owner === ctrl) {
        if (input.shoot) events |= shoot(ctrl);
        else if (input.pass) {
          if (input.passX !== undefined && input.passX !== null) {
            events |= kickBall(ctrl, input.passX, input.passY, BALL.passSpeed, 'pass');
          } else {
            events |= pass(ctrl, null);
          }
        }
      }
    }

    // Everyone else thinks and moves.
    for (const p of players) {
      if (p === ctrl) continue;
      const think = aiThink(p, dt);
      if (think.shoot) {
        if (ball.owner === p) events |= shoot(p);
        movePlayer(p, p.x, p.y, dt, false);
      } else if (think.pass) {
        if (ball.owner === p) events |= pass(p, null);
        movePlayer(p, p.x, p.y, dt, false);
      } else {
        movePlayer(p, think.x, think.y, dt, Boolean(think.sprint));
      }
      tryTackle(p);
    }
    tryTackle(ctrl);

    // The ball follows its carrier, or flies free.
    if (ball.owner !== null) {
      const o = ball.owner;
      ball.x = o.x + o.fx * BALL.dribbleOffset;
      ball.y = o.y + 6;
      ball.vx = 0;
      ball.vy = 0;
    } else {
      const decay = Math.exp(-BALL.friction * dt);
      ball.vx *= decay;
      ball.vy *= decay;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > BALL.maxSpeed) {
        ball.vx = (ball.vx / speed) * BALL.maxSpeed;
        ball.vy = (ball.vy / speed) * BALL.maxSpeed;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const cy = FIELD.pitchY + FIELD.pitchH / 2;
      const mouthTop = cy - FIELD.goalMouth / 2;
      const mouthBottom = cy + FIELD.goalMouth / 2;
      const leftLine = FIELD.pitchX;
      const rightLine = FIELD.pitchX + FIELD.pitchW;
      // Goal? Crossed a goal line inside the mouth.
      if (ball.x - BALL.radius <= leftLine && ball.y >= mouthTop && ball.y <= mouthBottom && ball.vx < 0) {
        return events | goalScored(1);
      }
      if (ball.x + BALL.radius >= rightLine && ball.y >= mouthTop && ball.y <= mouthBottom && ball.vx > 0) {
        return events | goalScored(0);
      }
      // Bounce off the pitch edges (and the goal line outside the mouth).
      if (ball.y - BALL.radius < FIELD.pitchY) {
        ball.y = FIELD.pitchY + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.7;
      }
      if (ball.y + BALL.radius > FIELD.pitchY + FIELD.pitchH) {
        ball.y = FIELD.pitchY + FIELD.pitchH - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.7;
      }
      if (ball.x - BALL.radius < leftLine) {
        ball.x = leftLine + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.7;
      }
      if (ball.x + BALL.radius > rightLine) {
        ball.x = rightLine - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
      // Trap a slow ball; a fast ball is saved by the goalkeeper.
      if (speed < 200) {
        for (const p of players) {
          if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.trapRange) {
            const prev = ball.lastTouch;
            ball.owner = p;
            ball.lastTouch = p;
            p.protect = 0.4;
            // A completed pass: a teammate traps the passer's ball.
            if (prev !== null && prev !== p && prev.team === p.team) state.stats.passOk[p.team] += 1;
            break;
          }
        }
      } else {
        for (const p of players) {
          if (p.role !== 'GK') continue;
          if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 6) {
            // The keeper parries it away from goal.
            const dir = p.team === 0 ? 1 : -1;
            ball.vx = dir * 260 + (random() - 0.5) * 160;
            ball.vy = (random() - 0.5) * 320;
            state.stats.saves[p.team] += 1;
            pushFeed(`SAVE! ${p.name} #${p.num} menepis tembakan.`);
            events |= EVENT_SAVE;
            break;
          }
        }
      }
    }

    // Keep the controlled player on the ball's team-mate nearest the ball.
    if (ball.owner === null || ball.owner.team !== 0) {
      const now = controlled();
      let best = null;
      let bestD = Infinity;
      for (const p of home) {
        if (p.role === 'GK') continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best !== null && best !== now) {
        for (const p of home) p.controlled = false;
        best.controlled = true;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, controlled, minute, goalCenter };
}
