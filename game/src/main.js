// Boot and the one loop: input is read every frame, the world advances one
// turn per keypress (turn-based, not real-time), and the renderer paints what
// is there. The game moves between three screens: title, play and over.
//
// ?seed=N fixes the mountain. ?shot=cover|encounter|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_NEW_SEED, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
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
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.state.quest.title}. Find the clue in the Old Shrine.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const out = world.outcome();
    if (out.outcome === 'won') {
      const score = 1000 + out.turns * 0 + out.regions * 100 + out.kills * 50;
      if (score > best) {
        best = score;
        saveBest(best);
      }
    }
    announce(out.outcome === 'won' ? `You came home. Quest done in ${out.turns} turns.` : `Dead: ${out.cause}.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_NEW_SEED) {
      world.reset();
      screen = SCREEN_TITLE;
      announce('New mountain. Press Enter to begin.');
      renderer.draw(world, screen, best);
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      renderer.draw(world, screen, best);
      return;
    }
    if (screen !== SCREEN_PLAY) {
      renderer.draw(world, screen, best);
      return;
    }
    const turn = input.takeTurn();
    if (turn) {
      const events = world.step(turn);
      if (events & EVENT_OVER) endGame();
      else if (world.state.encounter) announce(`A ${world.state.encounter.enemy.name} blocks the way. Choose 1, 2, 3 or 4.`);
    }
    renderer.draw(world, screen, best);
  }

  announce('When the Mountain Calls. Press Enter to begin the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
