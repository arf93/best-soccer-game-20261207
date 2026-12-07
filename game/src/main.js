// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and full-time, with a goal banner inside play.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__senja = { world, screen: () => scene.screen };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (px, py) => renderer.toLogical(px, py));
  let screen = SCREEN_TITLE;
  window.__senja = { world, screen: () => screen };
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kickoff! Senja United melawan Garuda FC.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const homeGoals = world.state.score[0];
    if (homeGoals > best) {
      best = homeGoals;
      saveBest(best);
    }
    announce(`Full-time. Senja United ${world.state.score[0]}, Garuda FC ${world.state.score[1]}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    // Space starts the game too (it is the shoot key once play begins); strip
    // it from the returned actions so kickoff does not fire a shot.
    const startPressed = actions & (ACTION_CONFIRM | ACTION_SHOOT);
    if (startPressed && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return { actions: actions & ~ACTION_SHOOT, click };
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut.');
    }
    return { actions, click };
  }

  function stepGame(pending) {
    if (screen === SCREEN_TITLE) {
      // Ambient kickoff behind the title: the ball sits at the centre.
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const move = input.move();
    const stepInput = {
      mx: move.mx,
      my: move.my,
      sprint: input.sprint(),
      shoot: Boolean(pending.actions & ACTION_SHOOT),
      pass: Boolean(pending.actions & ACTION_PASS),
      passX: null,
      passY: null,
      selectX: null,
      selectY: null,
    };
    // One-shot presses count on the first step of the frame only.
    pending.actions &= ~(ACTION_SHOOT | ACTION_PASS);
    if (pending.click !== null) {
      const click = pending.click;
      pending.click = null;
      const carrier = world.state.ball.owner;
      const ctrl = world.controlled();
      if (carrier === ctrl) {
        // Click while carrying: pass toward the clicked point.
        stepInput.pass = true;
        stepInput.passX = click.x;
        stepInput.passY = click.y;
      } else {
        stepInput.selectX = click.x;
        stepInput.selectY = click.y;
      }
    }
    const events = world.step(STEP, stepInput);
    if (events & EVENT_GOAL) {
      const g = world.state.lastGoal;
      if (g !== null) announce(`Gol! ${g.scorer.name} nomor ${g.scorer.num}, menit ${g.minute}.`);
    } else if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const pending = handleActions();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      stepGame(pending);
      accumulator -= STEP;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Senja Cup final. Senja United melawan Garuda FC. Tekan Spasi atau klik untuk kickoff.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
