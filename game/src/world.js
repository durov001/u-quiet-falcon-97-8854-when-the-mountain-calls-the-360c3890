// The game's rules and state, with no drawing and no browser in it: a seeded
// mountain pass of nine connected regions, one @ adventurer on keyboard
// turns, one quest per seed with its true clue, gear that gates danger, a
// pass that changes behind you, and death ending the run with its outcome.
// step() advances one turn and returns what happened as bit flags, so the
// caller can react without the world knowing about screens.

import { ENEMY, GEAR, MAP, PLAYER, QUESTS, REGIONS } from './config.js';
import { int, pick, shuffled } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_QUEST = 4;
export const EVENT_OVER = 8;
export const EVENT_ENCOUNTER = 16;
export const EVENT_CHANGED = 32;

/** Region grid: 3 by 3. Each region is a room; corridors join neighbours. */
const RW = 21;
const RH = 11;
const OX = 1;
const OY = 1;

function regionBounds(id) {
  const r = Math.floor((id - 1) / 3);
  const c = (id - 1) % 3;
  return { x0: OX + c * (RW + 1), y0: OY + r * (RH + 1), x1: OX + c * (RW + 1) + RW - 1, y1: OY + r * (RH + 1) + RH - 1 };
}

function regionAt(x, y) {
  if (x < OX || y < OY) return 0;
  const c = Math.floor((x - OX) / (RW + 1));
  const r = Math.floor((y - OY) / (RH + 1));
  if (c > 2 || r > 2) return 0;
  const b = regionBounds(r * 3 + c + 1);
  if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return 0;
  return r * 3 + c + 1;
}

export function createWorld(random, seed) {
  const tiles = [];
  const regionOf = [];
  for (let y = 0; y < MAP.rows; y += 1) {
    tiles.push(new Array(MAP.cols).fill('#'));
    regionOf.push(new Array(MAP.cols).fill(0));
  }
  const state = {
    seed,
    player: { x: 0, y: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp },
    enemies: [],
    items: [],
    quest: null,
    clueFound: false,
    gear: { rope: false, lantern: false, crampons: false, bait: 0, herbs: 0, boots: false },
    log: [],
    turns: 0,
    kills: 0,
    visited: new Set([1]),
    phase: 'play',
    encounter: null,
    changed: false,
    outcome: null,
    cause: null,
    questDone: false,
  };

  function inBounds(x, y) {
    return x >= 0 && x < MAP.cols && y >= 0 && y < MAP.rows;
  }

  function carveRoom(id) {
    const b = regionBounds(id);
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) {
        tiles[y][x] = '.';
        regionOf[y][x] = id;
      }
    }
    // A few rock pillars inside, never on the room's centre cross.
    const cx = Math.floor((b.x0 + b.x1) / 2);
    const cy = Math.floor((b.y0 + b.y1) / 2);
    const pillars = int(random, 2, 5);
    for (let i = 0; i < pillars; i += 1) {
      const x = int(random, b.x0 + 1, b.x1);
      const y = int(random, b.y0 + 1, b.y1);
      if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) continue;
      tiles[y][x] = '#';
    }
  }

  function carveCorridor(x0, y0, x1, y1) {
    let x = x0;
    let y = y0;
    while (x !== x1) {
      if (tiles[y][x] === '#') tiles[y][x] = '.';
      if (regionOf[y][x] === 0) regionOf[y][x] = regionAt(x, y) || regionAt(x0, y0);
      x += Math.sign(x1 - x);
    }
    while (y !== y1) {
      if (tiles[y][x] === '#') tiles[y][x] = '.';
      if (regionOf[y][x] === 0) regionOf[y][x] = regionAt(x, y) || regionAt(x0, y0);
      y += Math.sign(y1 - y);
    }
    if (tiles[y][x] === '#') tiles[y][x] = '.';
  }

  function roomCentre(id) {
    const b = regionBounds(id);
    return { x: Math.floor((b.x0 + b.x1) / 2), y: Math.floor((b.y0 + b.y1) / 2) };
  }

  function randomFloor(id) {
    const b = regionBounds(id);
    const c1 = roomCentre(1);
    for (let tries = 0; tries < 60; tries += 1) {
      const x = int(random, b.x0, b.x1 + 1);
      const y = int(random, b.y0, b.y1 + 1);
      // Never on the trailhead's start, or the cell beside it.
      if (Math.abs(x - c1.x) <= 1 && Math.abs(y - c1.y) <= 1) continue;
      if (tiles[y][x] === '.' || tiles[y][x] === ':') return { x, y };
    }
    return roomCentre(id);
  }

  function addEnemy(kind, region, x, y) {
    const def = ENEMY[kind];
    const at = x !== undefined ? { x, y } : randomFloor(region);
    state.enemies.push({ kind, glyph: def.glyph, name: def.name, hp: def.hp, maxHp: def.hp, dmg: def.dmg, range: def.range, speed: def.speed, x: at.x, y: at.y, calm: 0, acted: false, cool: 0 });
  }

  function addItem(gear, region, x, y) {
    const at = x !== undefined ? { x, y } : randomFloor(region);
    state.items.push({ gear, glyph: GEAR[gear].glyph, x: at.x, y: at.y });
  }

  function say(text) {
    state.log.unshift(text);
    if (state.log.length > 6) state.log.length = 6;
  }

  function build() {
    for (let id = 1; id <= 9; id += 1) carveRoom(id);
    // Corridors join every neighbouring pair, so the pass is one connected graph.
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const id = r * 3 + c + 1;
        const centre = roomCentre(id);
        if (c < 2) {
          const next = roomCentre(id + 1);
          carveCorridor(centre.x, centre.y, next.x, next.y);
        }
        if (r < 2) {
          const next = roomCentre(id + 3);
          carveCorridor(centre.x, centre.y, next.x, next.y);
        }
      }
    }
    // Region themes, drawn onto the floor.
    const b4 = regionBounds(4);
    for (let x = b4.x0; x <= b4.x1; x += 1) tiles[b4.y0 + 5][x] = '~';
    const b5 = regionBounds(5);
    for (let y = b5.y0; y <= b5.y1; y += 1) {
      for (let x = b5.x0; x <= b5.x1; x += 1) if (tiles[y][x] === '.') tiles[y][x] = ':';
    }
    const b1 = regionBounds(1);
    const c1 = roomCentre(1);
    for (let i = 0; i < 7; i += 1) {
      const x = int(random, b1.x0, b1.x1 + 1);
      const y = int(random, b1.y0, b1.y1 + 1);
      // Pines stay out of the trailhead's centre, where you start.
      if (Math.abs(x - c1.x) <= 2 && Math.abs(y - c1.y) <= 2) continue;
      if (tiles[y][x] === '.') tiles[y][x] = '♣';
    }
    // The clue tablet in the Old Shrine.
    const shrine = roomCentre(2);
    tiles[shrine.y][shrine.x] = 'T';
    // The quest target, by the seed's quest.
    const quest = state.quest;
    if (quest.type === 'relic') {
      const peak = roomCentre(9);
      tiles[peak.y][peak.x] = '$';
    } else if (quest.type === 'curse') {
      const cairn = roomCentre(7);
      tiles[cairn.y][cairn.x] = 'n';
    }
    // Decorative terrain, one flavour per region: walkable floor with a
    // different face, so the rooms read as places and not empty grids.
    const decor = { 1: [',', '≈'], 2: [',', '▲'], 3: ['x', ','], 4: ['▲', ','], 5: ['*', ':'], 6: ['≈', '.'], 7: ['▲', 'x'], 8: ['x', '▲'], 9: ['*', '▲'] };
    for (let id = 1; id <= 9; id += 1) {
      const b = regionBounds(id);
      const glyphs = decor[id];
      const count = int(random, 8, 15);
      for (let i = 0; i < count; i += 1) {
        const x = int(random, b.x0, b.x1 + 1);
        const y = int(random, b.y0, b.y1 + 1);
        if (tiles[y][x] !== '.' && tiles[y][x] !== ':') continue;
        tiles[y][x] = glyphs[i % glyphs.length];
      }
    }
    // Gear, placed where the clue says to look.
    addItem('rope', 3);
    addItem('lantern', 2);
    addItem('crampons', 4);
    addItem('bait', 1);
    addItem('bait', 2);
    addItem('herbs', 3);
    addItem('herbs', 5);
    addItem('boots', 5);
    // Creatures.
    addEnemy('wolf', 3);
    addEnemy('wolf', 3);
    addEnemy('bat', 6);
    addEnemy('bat', 6);
    addEnemy('goat', 5);
    addEnemy('goat', 5);
    if (quest.type === 'beast') addEnemy('beast', 8);
    // The player starts at the Trailhead.
    const start = roomCentre(1);
    state.player.x = start.x;
    state.player.y = start.y;
  }

  function questFor(seedValue) {
    const keys = ['relic', 'curse', 'beast'];
    return QUESTS[keys[seedValue % 3]];
  }

  function reset() {
    for (let y = 0; y < MAP.rows; y += 1) {
      tiles[y].fill('#');
      regionOf[y].fill(0);
    }
    state.enemies.length = 0;
    state.items.length = 0;
    state.player.hp = PLAYER.maxHp;
    state.log.length = 0;
    state.turns = 0;
    state.kills = 0;
    state.visited = new Set([1]);
    state.phase = 'play';
    state.encounter = null;
    state.changed = false;
    state.outcome = null;
    state.cause = null;
    state.questDone = false;
    state.clueFound = false;
    state.gear = { rope: false, lantern: false, crampons: false, bait: 0, herbs: 0, boots: false };
    state.quest = questFor(seed);
    build();
    say(`Seed ${seed} — ${state.quest.title}. ${state.quest.brief}`);
    say('Find the clue tablet in the Old Shrine (region 2).');
  }

  function tileAt(x, y) {
    return inBounds(x, y) ? tiles[y][x] : '#';
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.x === x && e.y === y) || null;
  }

  function walkable(x, y, forPlayer) {
    const t = tileAt(x, y);
    if (t === '#' || t === '♣' || t === '▒' || t === 'T') return false;
    if (t === '~' && forPlayer && !state.gear.rope) return false;
    return true;
  }

  function sees(x, y) {
    // The Dark Hollow is pitch dark without a lantern: only adjacent cells show.
    if (regionAt(state.player.x, state.player.y) === 6 && !state.gear.lantern) {
      return Math.abs(x - state.player.x) + Math.abs(y - state.player.y) <= 1;
    }
    return true;
  }

  /** Breadth-first path over walkable tiles, ignoring creatures. Null when none. */
  function findPath(from, to) {
    if (!walkable(to.x, to.y, true) && !(to.x === state.player.x && to.y === state.player.y)) {
      // The target itself may be a feature tile; allow ending adjacent to it.
      const near = [
        { x: to.x + 1, y: to.y }, { x: to.x - 1, y: to.y },
        { x: to.x, y: to.y + 1 }, { x: to.x, y: to.y - 1 },
      ].find((c) => walkable(c.x, c.y, true));
      if (!near) return null;
      to = near;
    }
    const key = (x, y) => `${x},${y}`;
    const prev = new Map([[key(from.x, from.y), null]]);
    const queue = [{ x: from.x, y: from.y }];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === to.x && cur.y === to.y) {
        const path = [];
        let k = key(cur.x, cur.y);
        while (prev.get(k) !== null) {
          const [px, py] = k.split(',').map(Number);
          path.unshift({ x: px, y: py });
          k = prev.get(k);
        }
        return path;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!walkable(nx, ny, true) || prev.has(key(nx, ny))) continue;
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  function hurt(amount, cause) {
    state.player.hp -= amount;
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.phase = 'dead';
      state.cause = cause;
      state.outcome = 'dead';
      return EVENT_OVER;
    }
    return 0;
  }

  function pickup() {
    let events = 0;
    const idx = state.items.findIndex((it) => it.x === state.player.x && it.y === state.player.y);
    if (idx < 0) return events;
    const item = state.items[idx];
    state.items.splice(idx, 1);
    if (item.gear === 'bait') state.gear.bait += 1;
    else if (item.gear === 'herbs') state.gear.herbs += 1;
    else state.gear[item.gear] = true;
    say(`Picked up ${GEAR[item.gear].name} — ${GEAR[item.gear].note}.`);
    return events | EVENT_PICKUP;
  }

  function revealClue() {
    if (state.clueFound) return 0;
    const t = tileAt(state.player.x, state.player.y);
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].some(([dx, dy]) => tileAt(state.player.x + dx, state.player.y + dy) === 'T');
    if (!near && t !== 'T') return 0;
    state.clueFound = true;
    const q = state.quest;
    const region = REGIONS[q.targetRegion - 1];
    say(`CLUE (true): ${q.targetName} lies in Region ${q.targetRegion}, ${region.name}. Bring ${q.gearHint}.`);
    return EVENT_PICKUP;
  }

  function completeQuest() {
    state.questDone = true;
    say(`QUEST DONE — ${state.quest.title}. Now come home: return to the Trailhead, region 1.`);
    changePass();
    return EVENT_QUEST | EVENT_CHANGED;
  }

  /** The twist: the pass reshapes behind you the moment the quest is done. */
  function changePass() {
    if (state.changed) return;
    state.changed = true;
    // Rockfall blocks the corridor between the Peak and the Dark Hollow.
    const a = roomCentre(9);
    const b = roomCentre(6);
    const midX = Math.floor((a.x + b.x) / 2);
    const midY = Math.floor((a.y + b.y) / 2);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        if (inBounds(midX + dx, midY + dy) && tiles[midY + dy][midX + dx] === '.') tiles[midY + dy][midX + dx] = '▒';
      }
    }
    // A crack opens a new way through: between the Chasm and the Cairn.
    const c = roomCentre(4);
    const d = roomCentre(7);
    carveCorridor(c.x, c.y, d.x, d.y);
    // Fresh creatures move into the regions you already cleared.
    addEnemy('wolf', 2);
    addEnemy('bat', 3);
    addEnemy('wolf', 1);
    say('THE PASS HAS CHANGED — rockfall blocks the old way back. A crack opens a new one. New tracks in the snow.');
  }

  function enemiesTurn() {
    let events = 0;
    for (const e of state.enemies) {
      // A creature that already struck back in an encounter this turn has acted.
      if (e.acted) {
        e.acted = false;
        continue;
      }
      if (e.calm > 0) {
        e.calm -= 1;
        continue;
      }
      // Speed: a creature with speed N acts once every N turns.
      if (e.cool > 0) {
        e.cool -= 1;
        continue;
      }
      e.cool = e.speed - 1;
      const dist = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
      let step = null;
      if (dist <= e.range) {
        // Chase: the step that closes the distance.
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ dx, dy, d: Math.abs(e.x + dx - state.player.x) + Math.abs(e.y + dy - state.player.y) }))
          .filter((o) => walkable(e.x + o.dx, e.y + o.dy, false) && !enemyAt(e.x + o.dx, e.y + o.dy));
        options.sort((p, q) => p.d - q.d);
        if (options.length > 0 && options[0].d < dist) step = options[0];
      } else {
        // Wander.
        const options = shuffled(random, [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]])
          .filter(([dx, dy]) => (dx === 0 && dy === 0) || (walkable(e.x + dx, e.y + dy, false) && !enemyAt(e.x + dx, e.y + dy)));
        if (options.length > 0) step = { dx: options[0][0], dy: options[0][1] };
      }
      if (step && (step.dx !== 0 || step.dy !== 0)) {
        e.x += step.dx;
        e.y += step.dy;
      }
      // A creature that ends adjacent to you attacks.
      if (Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1) {
        say(`The ${e.name} hits you for ${e.dmg}.`);
        events |= hurt(e.dmg, `slain by ${e.name === 'the Beast of the Pass' ? 'the Beast' : `a ${e.name}`}`);
        if (state.phase === 'dead') return events;
      }
    }
    return events;
  }

  function checkQuestTile() {
    const t = tileAt(state.player.x, state.player.y);
    const q = state.quest;
    if (state.questDone) return 0;
    if (q.type === 'relic' && t === '$') {
      say('You lift the Sun Relic from its shrine. It is warm as noon.');
      return completeQuest();
    }
    if (q.type === 'curse' && t === 'n') {
      if (!state.gear.lantern) {
        say('The Cairn hums in the dark. The clue said: break it with LIGHT. Bring a lantern.');
        return 0;
      }
      say('Your lantern flares. The curse breaks like thin ice.');
      return completeQuest();
    }
    return 0;
  }

  /**
   * One turn. `action` is {dx, dy} to move, {choice} to answer an encounter,
   * {use:'herbs'} to drink, or {wait:true} to pass. Returns event flags.
   */
  function step(action) {
    if (state.phase === 'dead' || state.phase === 'won') return 0;
    let events = 0;
    if (state.encounter) {
      return answerEncounter(action);
    }
    if (action.use === 'herbs') {
      if (state.gear.herbs <= 0) {
        say('No herbs left.');
        return 0;
      }
      if (state.player.hp >= state.player.maxHp) {
        say('Already at full health.');
        return 0;
      }
      state.gear.herbs -= 1;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5);
      say('You chew the bitter herbs. +5 HP.');
      state.turns += 1;
      return enemiesTurn();
    }
    if (action.wait) {
      state.turns += 1;
      return enemiesTurn();
    }
    const nx = state.player.x + action.dx;
    const ny = state.player.y + action.dy;
    const foe = enemyAt(nx, ny);
    if (foe) {
      state.encounter = { enemy: foe, fromX: state.player.x, fromY: state.player.y };
      say(`A ${foe.name} blocks the way! Choose: 1 FIGHT, 2 SNEAK, 3 LURE, 4 BACK AWAY.`);
      return EVENT_ENCOUNTER;
    }
    if (!walkable(nx, ny, true)) {
      const t = tileAt(nx, ny);
      if (t === '~') say('The chasm yawns below. You need a ROPE to cross.');
      else if (t === '▒') say('Rubble blocks the way. The pass has changed.');
      return 0;
    }
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;
    const region = regionAt(nx, ny);
    if (region > 0 && !state.visited.has(region)) {
      state.visited.add(region);
      say(`Region ${region} — ${REGIONS[region - 1].name}.`);
    }
    // Ice: without crampons you slide on, and may fall.
    if (tileAt(nx, ny) === ':' && !state.gear.crampons) {
      const sx = nx + action.dx;
      const sy = ny + action.dy;
      if (walkable(sx, sy, true) && !enemyAt(sx, sy)) {
        state.player.x = sx;
        state.player.y = sy;
        say('The ice takes you — you slide on!');
      }
      if (random() < 0.25) {
        say('You fall hard on the ice. -1 HP.');
        events |= hurt(1, 'fell on the ice');
        if (state.phase === 'dead') return events;
      }
    }
    events |= pickup();
    events |= revealClue();
    events |= checkQuestTile();
    if (state.phase === 'dead') return events;
    if (state.questDone && region === 1) {
      state.phase = 'won';
      state.outcome = 'won';
      say('You are home. The mountain lets you go — this time.');
      return events | EVENT_OVER;
    }
    events |= enemiesTurn();
    return events;
  }

  /** Answer the open encounter. Returns event flags. */
  function answerEncounter(action) {
    const enc = state.encounter;
    if (!enc) return 0;
    const foe = enc.enemy;
    let events = 0;
    if (action.choice === 1) {
      // FIGHT: you strike, it strikes back if it lives.
      const dmg = PLAYER.attack + (state.gear.crampons ? 1 : 0);
      foe.hp -= dmg;
      say(`You strike the ${foe.name} for ${dmg}.`);
      if (foe.hp <= 0) {
        state.enemies.splice(state.enemies.indexOf(foe), 1);
        state.kills += 1;
        say(`The ${foe.name} falls.`);
        if (foe.kind === 'beast') {
          say('The Beast is driven out!');
          events |= completeQuest();
        } else if (random() < 0.35) {
          addItem(random() < 0.5 ? 'herbs' : 'bait', regionAt(foe.x, foe.y) || 1, foe.x, foe.y);
          say('It drops something.');
        }
        state.encounter = null;
        state.turns += 1;
        return events | enemiesTurn();
      }
      say(`The ${foe.name} hits you for ${foe.dmg}.`);
      foe.acted = true;
      events |= hurt(foe.dmg, `slain by ${foe.name === 'the Beast of the Pass' ? 'the Beast' : `a ${foe.name}`}`);
      state.encounter = null;
      state.turns += 1;
      if (state.phase === 'dead') return events;
      return events | enemiesTurn();
    }
    if (action.choice === 2) {
      // SNEAK: quiet boots always work; otherwise 70%.
      const ok = state.gear.boots || random() < PLAYER.sneakBase;
      if (ok) {
        say(`You slip past the ${foe.name} like smoke.`);
        // Step into its cell; it steps aside.
        const side = shuffled(random, [[1, 0], [-1, 0], [0, 1], [0, -1]]).find(([dx, dy]) => walkable(foe.x + dx, foe.y + dy, false) && !enemyAt(foe.x + dx, foe.y + dy));
        if (side) {
          foe.x += side[0];
          foe.y += side[1];
        }
        state.player.x = enc.enemy.x;
        state.player.y = enc.enemy.y;
        state.encounter = null;
        state.turns += 1;
        events |= pickup();
        return events | enemiesTurn();
      }
      say(`The ${foe.name} hears you! It strikes for ${foe.dmg}.`);
      events |= hurt(foe.dmg, `slain by a ${foe.name}`);
      if (state.phase === 'dead') return events;
      return events;
    }
    if (action.choice === 3) {
      // LURE: spend bait; the creature wanders off, calm for 20 turns.
      if (state.gear.bait <= 0) {
        say('No bait left.');
        return 0;
      }
      state.gear.bait -= 1;
      foe.calm = 20;
      say(`You toss bait. The ${foe.name} pads away after it.`);
      state.encounter = null;
      state.turns += 1;
      return events | enemiesTurn();
    }
    // BACK AWAY.
    state.encounter = null;
    state.turns += 1;
    say('You back away, slowly.');
    return events | enemiesTurn();
  }

  function outcome() {
    const gearCount = Object.values(state.gear).reduce((n, v) => n + (typeof v === 'boolean' ? (v ? 1 : 0) : v), 0);
    return {
      outcome: state.outcome,
      cause: state.cause,
      quest: state.quest.title,
      questDone: state.questDone,
      turns: state.turns,
      regions: state.visited.size,
      kills: state.kills,
      gear: gearCount,
      seed: state.seed,
    };
  }

  reset();
  return { state, reset, step, findPath, tileAt, regionAt, sees, walkable, outcome, roomCentre };
}
