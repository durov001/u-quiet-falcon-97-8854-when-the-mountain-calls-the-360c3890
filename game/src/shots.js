// The screenshot scenes behind ?shot=cover|encounter|return|end. Each one plays
// the real rules forward from a fresh world for a fixed script, steered by a
// breadth-first autopilot that walks the true corridors, picks up the true
// gear and answers the true encounters — so the frame is what a real climb
// looks like, and the same seed always gives the same frame.

import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Most turns any scene may spend walking; a scene that cannot finish in this many turns is left where it is. */
const STEP_LIMIT = 2500;

function walkTo(world, target) {
  const { state } = world;
  let guard = 0;
  while (guard < STEP_LIMIT) {
    guard += 1;
    if (state.phase === 'dead' || state.phase === 'won') return false;
    if (state.player.x === target.x && state.player.y === target.y) return true;
    // An open encounter is answered until it closes: lure with bait, sneak
    // otherwise, fight only as a last resort. A failed sneak leaves it open.
    while (state.encounter) {
      const foe = state.encounter.enemy;
      let choice = 1;
      if (state.gear.bait > 0) choice = 3;
      else if (state.gear.boots || foe.kind !== 'beast') choice = 2;
      world.step({ choice });
      if (state.phase === 'dead') return false;
    }
    if (state.player.hp <= 8 && state.gear.herbs > 0) {
      world.step({ use: 'herbs' });
      continue;
    }
    const path = world.findPath({ x: state.player.x, y: state.player.y }, target);
    if (!path || path.length === 0) return false;
    const next = path[0];
    const events = world.step({ dx: Math.sign(next.x - state.player.x), dy: Math.sign(next.y - state.player.y) });
    if (events & EVENT_OVER) return false;
  }
  return state.player.x === target.x && state.player.y === target.y;
}

function itemAt(world, gear) {
  const item = world.state.items.find((it) => it.gear === gear);
  return item ? { x: item.x, y: item.y } : null;
}

function enemySpot(world, kind) {
  const foe = world.state.enemies.find((e) => e.kind === kind);
  return foe ? { x: foe.x, y: foe.y } : null;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any unknown name is the cover.
 */
export function stageShot(name, world) {
  const { state } = world;
  world.reset();
  if (name === 'encounter') {
    // Find the clue, take the rope, then hunt the nearest wolf: walk toward
    // where it IS (it moves), and step into it to open the choice menu.
    const tablet = world.roomCentre(2);
    walkTo(world, tablet);
    const bait = itemAt(world, 'bait');
    if (bait) walkTo(world, bait);
    const rope = itemAt(world, 'rope');
    if (rope) walkTo(world, rope);
    let guard = 0;
    while (guard < 600 && !state.encounter && state.phase === 'play') {
      guard += 1;
      const wolf = state.enemies.find((e) => e.kind === 'wolf');
      if (!wolf) break;
      const dist = Math.abs(wolf.x - state.player.x) + Math.abs(wolf.y - state.player.y);
      if (dist === 1) {
        world.step({ dx: Math.sign(wolf.x - state.player.x), dy: Math.sign(wolf.y - state.player.y) });
        break;
      }
      if (state.player.hp <= 8 && state.gear.herbs > 0) {
        world.step({ use: 'herbs' });
        continue;
      }
      const path = world.findPath({ x: state.player.x, y: state.player.y }, { x: wolf.x, y: wolf.y });
      if (!path || path.length === 0) break;
      const next = path[0];
      world.step({ dx: Math.sign(next.x - state.player.x), dy: Math.sign(next.y - state.player.y) });
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'return' || name === 'end') {
    // The full climb for the seed's quest, then part (return) or all (end) of the way home.
    const tablet = world.roomCentre(2);
    walkTo(world, tablet);
    const rope = itemAt(world, 'rope');
    if (rope) walkTo(world, rope);
    const lantern = itemAt(world, 'lantern');
    if (lantern) walkTo(world, lantern);
    const crampons = itemAt(world, 'crampons');
    if (crampons) walkTo(world, crampons);
    // The quest target, by the seed's quest.
    if (state.quest.type === 'relic') {
      walkTo(world, world.roomCentre(9));
    } else if (state.quest.type === 'curse') {
      walkTo(world, world.roomCentre(7));
    } else {
      const beast = enemySpot(world, 'beast');
      if (beast) {
        // Walk up to the Beast and fight it until it falls.
        walkTo(world, beast);
        world.step({ dx: Math.sign(beast.x - state.player.x), dy: Math.sign(beast.y - state.player.y) });
        let guard = 0;
        while (state.encounter && guard < 12) {
          guard += 1;
          world.step({ choice: 1 });
          if (state.phase === 'dead') break;
        }
      }
    }
    if (!state.questDone) return { screen: SCREEN_PLAY, best: 0 };
    if (name === 'return') {
      // Part of the way home, through the changed pass.
      const home = world.roomCentre(1);
      const path = world.findPath({ x: state.player.x, y: state.player.y }, home);
      if (path) {
        const halfway = path[Math.floor(path.length / 2)] || home;
        walkTo(world, halfway);
      }
      return { screen: SCREEN_PLAY, best: 0 };
    }
    // End: all the way home to the Trailhead — the run's outcome on screen.
    walkTo(world, world.roomCentre(1));
    return { screen: state.phase === 'won' ? SCREEN_OVER : SCREEN_PLAY, best: state.phase === 'won' ? state.turns : 0 };
  }
  // Cover: the climb in progress — clue found, rope and lantern in hand,
  // standing at the chasm's edge with the whole pass on screen.
  const tablet = world.roomCentre(2);
  walkTo(world, tablet);
  const bait = itemAt(world, 'bait');
  if (bait) walkTo(world, bait);
  const rope = itemAt(world, 'rope');
  if (rope) walkTo(world, rope);
  const lantern = itemAt(world, 'lantern');
  if (lantern) walkTo(world, lantern);
  const edge = world.roomCentre(4);
  walkTo(world, { x: edge.x, y: edge.y - 2 });
  return { screen: SCREEN_PLAY, best: 0 };
}

export { SCREEN_TITLE };
