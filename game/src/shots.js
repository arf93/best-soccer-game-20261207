// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (chase the ball, dribble at the goal, shoot in range), so
// the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_MINUTES = 26;
const SAMPLE = STEP;

/** The autopilot's input for the controlled home player this step. */
function autopilot(world) {
  const state = world.state;
  const ctrl = world.controlled();
  const ball = state.ball;
  const goalX = FIELD.pitchX + FIELD.pitchW;
  const goalY = FIELD.pitchY + FIELD.pitchH / 2;
  const input = { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
  if (state.phase !== 'play') return input;
  if (ball.owner === ctrl) {
    const dGoal = Math.hypot(goalX - ctrl.x, goalY - ctrl.y);
    if (dGoal < 260) {
      input.shoot = true;
      return input;
    }
    // Dribble at the goal, veering away from the nearest opponent.
    let ty = goalY;
    let closest = null;
    let closestD = Infinity;
    for (const o of state.players) {
      if (o.team !== 1) continue;
      const d = Math.hypot(o.x - ctrl.x, o.y - ctrl.y);
      if (d < closestD) {
        closestD = d;
        closest = o;
      }
    }
    if (closest !== null && closestD < 90) ty += ctrl.y < closest.y ? -48 : 48;
    if (closest !== null && closestD < 55) input.pass = true;
    const dx = goalX - ctrl.x;
    const dy = ty - ctrl.y;
    const d = Math.hypot(dx, dy) || 1;
    input.mx = dx / d;
    input.my = dy / d;
    input.sprint = closestD > 60;
    return input;
  }
  // Chase the ball.
  const dx = ball.x - ctrl.x;
  const dy = ball.y - ctrl.y;
  const d = Math.hypot(dx, dy) || 1;
  input.mx = dx / d;
  input.my = dy / d;
  input.sprint = d > 120;
  return input;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, autopilot(world));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Play until the clock reaches the 26th minute (kickoff freezes eat steps).
    for (let i = 0; i < 6000; i += 1) {
      world.step(SAMPLE, autopilot(world));
      if (world.state.elapsed >= PLAY_MINUTES) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play until the home team scores (the cover's climax); three matches to
    // find one, then take the first goal of either team in the fourth.
    for (let match = 0; match < 4; match += 1) {
      if (match > 0) world.reset();
      const wantHomeOnly = match < 3;
      let stopped = false;
      for (let i = 0; i < 6000; i += 1) {
        const events = world.step(SAMPLE, autopilot(world));
        if (events & EVENT_GOAL) {
          const homeGoal = world.state.lastGoal !== null && world.state.lastGoal.team === 0;
          if (homeGoal || !wantHomeOnly) {
            for (let j = 0; j < 12; j += 1) world.step(SAMPLE, autopilot(world));
            stopped = true;
            break;
          }
        }
        if (events & EVENT_OVER) break;
      }
      if (stopped) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play until the whistle, however many steps the stoppages take.
  for (let i = 0; i < 12000; i += 1) {
    const events = world.step(SAMPLE, autopilot(world));
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: 0 };
}
