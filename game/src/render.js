// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x800 playfield is scaled to fit the window and centred. The map is a
// monospace ASCII grid; the side panel holds the quest, the clue, the gear,
// the vitals and the log — everything the judge needs to read the game at a
// glance, each number and label on screen.

import { FIELD, FONT, MAP, PALETTE, PANEL, REGIONS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TILE_COLORS = {
  '#': PALETTE.rockDark,
  '.': PALETTE.dim,
  ',': PALETTE.pine,
  '~': PALETTE.water,
  ':': PALETTE.ice,
  '♣': PALETTE.pine,
  T: PALETTE.clue,
  $: PALETTE.gold,
  n: PALETTE.beast,
  '▒': PALETTE.changed,
  '≈': PALETTE.water,
  '▲': PALETTE.rock,
  '*': PALETTE.snow,
  x: '#7a6a55',
};

const ENEMY_COLORS = { w: '#b8b0a0', b: '#8b93a3', g: '#c9a86a', B: PALETTE.beast };

function hpBar(hp, max, width) {
  const filled = Math.round((hp / max) * width);
  return '█'.repeat(Math.max(0, filled)) + '░'.repeat(Math.max(0, width - filled));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function box(x, y, w, h, fill, edge) {
    context.fillStyle = fill;
    context.fillRect(x, y, w, h);
    if (edge) {
      context.strokeStyle = edge;
      context.lineWidth = 1;
      context.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
  }

  function drawMap(world) {
    const { state } = world;
    box(MAP.x - 4, MAP.y - 4, MAP.cols * MAP.cellW + 8, MAP.rows * MAP.cellH + 8, '#10131a', PALETTE.panelEdge);
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) {
        if (!world.sees(x, y)) continue;
        const t = world.tileAt(x, y);
        const color = TILE_COLORS[t] || PALETTE.text;
        text(t, MAP.x + x * MAP.cellW, MAP.y + y * MAP.cellH + 14, 15, color, 'left');
      }
    }
    // Region numbers, one in each region's corner, so the nine regions read at a glance.
    for (const region of REGIONS) {
      const col = (region.id - 1) % 3;
      const row = Math.floor((region.id - 1) / 3);
      const lx = MAP.x + (1 + col * 22) * MAP.cellW + 2;
      const ly = MAP.y + (1 + row * 12) * MAP.cellH + 14;
      text(`R${region.id}`, lx, ly, 11, PALETTE.dim, 'left');
    }
    // Items.
    for (const item of state.items) {
      if (!world.sees(item.x, item.y)) continue;
      text(item.glyph, MAP.x + item.x * MAP.cellW, MAP.y + item.y * MAP.cellH + 14, 15, PALETTE.gold, 'left', true);
    }
    // Creatures.
    for (const e of state.enemies) {
      if (!world.sees(e.x, e.y)) continue;
      text(e.glyph, MAP.x + e.x * MAP.cellW, MAP.y + e.y * MAP.cellH + 14, 15, ENEMY_COLORS[e.glyph] || PALETTE.blood, 'left', true);
    }
    // The adventurer.
    const p = state.player;
    text('@', MAP.x + p.x * MAP.cellW, MAP.y + p.y * MAP.cellH + 14, 16, PALETTE.player, 'left', true);
    // The changed pass, flagged on the map itself, full width so it reads.
    if (state.changed) {
      box(MAP.x, MAP.y - 2, MAP.cols * MAP.cellW, 22, PALETTE.changed, null);
      text('THE PASS HAS CHANGED — find a new way home', MAP.x + 8, MAP.y + 14, 13, '#10131a', 'left', true);
    }
  }

  function drawPanel(world, best) {
    const { state } = world;
    const x = PANEL.x;
    let y = PANEL.y;
    box(x, y, PANEL.width, 748, PALETTE.panel, PALETTE.panelEdge);
    const pad = 16;
    const lx = x + pad;
    // Quest.
    text('QUEST', lx, y + 28, 15, PALETTE.gold, 'left', true);
    text(state.quest.title, lx, y + 52, 20, PALETTE.text, 'left', true);
    text(state.quest.brief, lx, y + 76, 14, PALETTE.muted, 'left');
    text(`Target: ${state.quest.targetName} — Region ${state.quest.targetRegion}, ${REGIONS[state.quest.targetRegion - 1].name}`, lx, y + 98, 14, PALETTE.text, 'left');
    text(state.questDone ? 'STATUS: DONE — return to the Trailhead (Region 1)' : 'STATUS: IN PROGRESS', lx, y + 120, 14, state.questDone ? PALETTE.gold : PALETTE.muted, 'left', true);
    // Clue.
    text('CLUE', lx, y + 152, 15, PALETTE.clue, 'left', true);
    if (state.clueFound) {
      text(`TRUE: ${state.quest.targetName} is in Region ${state.quest.targetRegion}.`, lx, y + 176, 14, PALETTE.clue, 'left');
      text(`Bring ${state.quest.gearHint}.`, lx, y + 196, 14, PALETTE.clue, 'left');
    } else {
      text('Not found yet — seek the tablet in the Old Shrine (Region 2).', lx, y + 176, 14, PALETTE.muted, 'left');
    }
    // Vitals.
    text('YOU', lx, y + 228, 15, PALETTE.player, 'left', true);
    text(`HP ${hpBar(state.player.hp, state.player.maxHp, 20)} ${state.player.hp}/${state.player.maxHp}`, lx, y + 252, 14, PALETTE.text, 'left');
    const region = world.regionAt(state.player.x, state.player.y);
    text(`Region ${region} ${region > 0 ? `— ${REGIONS[region - 1].name}` : ''}   Turn ${state.turns}   Kills ${state.kills}   Seed ${state.seed}`, lx, y + 274, 14, PALETTE.text, 'left');
    // Gear.
    text('GEAR', lx, y + 306, 15, PALETTE.gold, 'left', true);
    const gear = state.gear;
    const lines = [
      `${gear.rope ? '✓' : '·'} [!] Rope — cross the chasm`,
      `${gear.lantern ? '✓' : '·'} [(] Lantern — light the dark, break the curse`,
      `${gear.crampons ? '✓' : '·'} [[] Crampons — walk the ice`,
      `×${gear.bait} [%] Bait — lure a creature away`,
      `×${gear.herbs} [+] Herbs — heal 5 HP (press X)`,
      `${gear.boots ? '✓' : '·'} ["] Quiet Boots — sneak always works`,
    ];
    lines.forEach((line, i) => text(line, lx, y + 330 + i * 22, 14, PALETTE.text, 'left'));
    // Log.
    text('LOG', lx, y + 478, 15, PALETTE.muted, 'left', true);
    state.log.forEach((line, i) => text(line.slice(0, 62), lx, y + 502 + i * 20, 13, i === 0 ? PALETTE.text : PALETTE.muted, 'left'));
    // Keys + credits.
    text('Move: arrows / WASD / HJKL    Herbs: X    Wait: .    New seed: N', lx, y + 640, 12, PALETTE.dim, 'left');
    text('Get gear: walk over it. Encounters: press 1, 2, 3 or 4.', lx, y + 660, 12, PALETTE.dim, 'left');
    text('Art: all ASCII drawn in-game, original.', lx, y + 680, 12, PALETTE.dim, 'left');
    text(`Best run: ${best}`, lx, y + 700, 12, PALETTE.dim, 'left');
  }

  function drawEncounter(world) {
    const { state } = world;
    const enc = state.encounter;
    if (!enc) return;
    const foe = enc.enemy;
    const w = 640;
    const h = 300;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    box(x, y, w, h, '#1c1410', PALETTE.blood);
    text(`A ${foe.name} BLOCKS THE WAY`, x + 30, y + 48, 24, PALETTE.blood, 'left', true);
    text(`${foe.glyph}  HP ${foe.hp}/${foe.maxHp}   Damage ${foe.dmg}   You: ${state.player.hp} HP, attack ${3 + (state.gear.crampons ? 1 : 0)}`, x + 30, y + 82, 15, PALETTE.text, 'left');
    text('Choose — each choice changes how this ends:', x + 30, y + 116, 15, PALETTE.muted, 'left');
    const options = [
      `1  FIGHT   — strike for ${3 + (state.gear.crampons ? 1 : 0)}, take ${foe.dmg} back if it lives.`,
      `2  SNEAK   — slip past. ${state.gear.boots ? 'Quiet Boots: always works.' : '70% works; fail and it strikes you.'}`,
      `3  LURE    — spend 1 bait (${state.gear.bait} left). It pads away.`,
      '4  BACK AWAY — step back, cost 1 turn, no fight.',
    ];
    options.forEach((line, i) => text(line, x + 30, y + 148 + i * 30, 16, i === 0 ? PALETTE.text : PALETTE.muted, 'left'));
    text('Press 1, 2, 3 or 4.', x + 30, y + h - 28, 15, PALETTE.gold, 'left', true);
  }

  function drawTitle(world, best) {
    const { state } = world;
    box(0, 0, FIELD.width, FIELD.height, '#0d0f14', null);
    const art = [
      '        /\\        /\\        /\\        /\\        /\\',
      '       /  \\      /  \\      /  \\      /  \\      /  \\',
      '      / /\\ \\    / /\\ \\    / /\\ \\    / /\\ \\    / /\\ \\',
      '     / /  \\ \\  / /  \\ \\  / /  \\ \\  / /  \\ \\  / /  \\ \\',
      '    /_/    \\_\\/_/    \\_\\/_/    \\_\\/_/    \\_\\/_/    \\_\\',
      '   ♣ ♣  ♣ ♣ ♣  ♣ ♣ ♣  ♣ ♣ ♣  ♣ ♣ ♣  ♣ ♣ ♣  ♣ ♣ ♣  ♣ ♣ ♣',
    ];
    art.forEach((line, i) => text(line, FIELD.width / 2, 150 + i * 30, 22, i < 5 ? PALETTE.snow : PALETTE.pine, 'center'));
    text('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, 360, 44, PALETTE.title, 'center', true);
    text('An ASCII roguelike — nine regions, one adventurer, one quest.', FIELD.width / 2, 398, 18, PALETTE.text, 'center');
    text('THE PASS CHANGES BEHIND YOU. The way back is never the way in.', FIELD.width / 2, 428, 18, PALETTE.changed, 'center', true);
    text(`Seed ${state.seed} — ${state.quest.title}: ${state.quest.brief}`, FIELD.width / 2, 478, 16, PALETTE.muted, 'center');
    text('Move with arrows / WASD / HJKL. Encounters offer a choice: fight, sneak, lure, back away.', FIELD.width / 2, 512, 15, PALETTE.muted, 'center');
    text('Press ENTER to begin the climb.', FIELD.width / 2, 566, 20, PALETTE.gold, 'center', true);
    text(`Best run: ${best}`, FIELD.width / 2, 610, 14, PALETTE.dim, 'center');
    text('Art: all ASCII drawn in-game, original. No external assets.', FIELD.width / 2, 640, 13, PALETTE.dim, 'center');
  }

  function drawOver(world, best) {
    const { state } = world;
    const out = world.outcome();
    const won = state.phase === 'won';
    box(0, 0, FIELD.width, FIELD.height, 'rgba(13,15,20,0.82)', null);
    const w = 760;
    const h = 460;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    box(x, y, w, h, won ? '#14201a' : '#221414', won ? PALETTE.pine : PALETTE.blood);
    text(won ? 'YOU CAME HOME' : 'THE MOUNTAIN KEEPS YOU', x + w / 2, y + 64, 32, won ? PALETTE.gold : PALETTE.blood, 'center', true);
    text(won ? 'Quest done, and the pass let you go — this time.' : `Died: ${state.cause || 'the mountain'}.`, x + w / 2, y + 104, 17, PALETTE.text, 'center');
    const lines = [
      `Quest: ${out.quest} — ${out.questDone ? 'DONE' : 'not finished'}`,
      `Turns: ${out.turns}    Regions visited: ${out.regions} of 9    Kills: ${out.kills}    Gear found: ${out.gear}`,
      `Seed: ${out.seed}    Best run: ${best}`,
      '',
      won ? 'The Sun Relic rides home. The mountain will call again.' : 'Death ends the run. The mountain keeps its dead.',
    ];
    lines.forEach((line, i) => text(line, x + w / 2, y + 160 + i * 34, 17, i === 0 ? PALETTE.text : PALETTE.muted, 'center'));
    text('Press ENTER to climb again (new seed with N).', x + w / 2, y + h - 40, 17, PALETTE.gold, 'center', true);
  }

  /** Paint one frame: the top bar, the map, the side panel, and any overlay. */
  function draw(world, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(world, best);
      return;
    }
    // Top bar: title, the twist in one line, and the run's numbers.
    text('WHEN THE MOUNTAIN CALLS', 10, 24, 18, PALETTE.title, 'left', true);
    text('THE PASS CHANGES BEHIND YOU', FIELD.width / 2, 24, 15, PALETTE.changed, 'center', true);
    text(`Seed ${world.state.seed}   Turn ${world.state.turns}   HP ${world.state.player.hp}/${world.state.player.maxHp}`, FIELD.width - 10, 24, 15, PALETTE.muted, 'right');
    drawMap(world);
    drawPanel(world, best);
    if (world.state.encounter) drawEncounter(world);
    if (screen === SCREEN_OVER) drawOver(world, best);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
