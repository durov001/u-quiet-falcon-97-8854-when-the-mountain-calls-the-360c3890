// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. The map is an ASCII grid drawn in a
// monospace font; the side panel holds the quest, the clue and the gear.

export const FIELD = { width: 1280, height: 800 };

// Map grid: 68 columns by 38 rows of ASCII cells.
export const MAP = { cols: 68, rows: 38, cellW: 10, cellH: 18, x: 10, y: 34 };
// Side panel: quest, clue, gear, log.
export const PANEL = { x: 706, width: 564, y: 34 };

export const PLAYER = { maxHp: 20, attack: 3, sneakBase: 0.7 };

export const ENEMY = {
  wolf: { glyph: 'w', name: 'mountain wolf', hp: 6, dmg: 1, range: 5, speed: 2 },
  bat: { glyph: 'b', name: 'cave bat', hp: 3, dmg: 1, range: 5, speed: 1 },
  goat: { glyph: 'g', name: 'wild goat', hp: 4, dmg: 1, range: 4, speed: 2 },
  beast: { glyph: 'B', name: 'the Beast of the Pass', hp: 20, dmg: 4, range: 8, speed: 1 },
};

/** The nine regions of the pass, in a 3 by 3 grid, with their theme and hazard. */
export const REGIONS = [
  { id: 1, name: 'Trailhead', theme: 'pine', hazard: null, hazardGear: null },
  { id: 2, name: 'Old Shrine', theme: 'shrine', hazard: null, hazardGear: null },
  { id: 3, name: 'Wolf Den', theme: 'den', hazard: 'wolves', hazardGear: null },
  { id: 4, name: 'The Chasm', theme: 'chasm', hazard: 'chasm', hazardGear: 'rope' },
  { id: 5, name: 'Ice Shelf', theme: 'ice', hazard: 'ice', hazardGear: 'crampons' },
  { id: 6, name: 'Dark Hollow', theme: 'dark', hazard: 'dark', hazardGear: 'lantern' },
  { id: 7, name: 'Cursed Cairn', theme: 'cairn', hazard: 'curse', hazardGear: 'lantern' },
  { id: 8, name: 'Beast Lair', theme: 'lair', hazard: 'beast', hazardGear: null },
  { id: 9, name: 'The Peak', theme: 'peak', hazard: 'wind', hazardGear: null },
];

/** The three quests, one per seed. Each names its target, its region and the gear it wants. */
export const QUESTS = {
  relic: {
    type: 'relic',
    title: 'RECOVER THE RELIC',
    targetName: 'the Sun Relic',
    targetRegion: 9,
    targetGlyph: '$',
    gearHint: 'rope and crampons',
    brief: 'Climb to the Peak and bring the Sun Relic home.',
  },
  curse: {
    type: 'curse',
    title: 'BREAK THE CURSE',
    targetName: 'the Cursed Cairn',
    targetRegion: 7,
    targetGlyph: 'n',
    gearHint: 'a lantern',
    brief: 'Reach the Cursed Cairn and break it with light.',
  },
  beast: {
    type: 'beast',
    title: 'DRIVE OUT THE BEAST',
    targetName: 'the Beast of the Pass',
    targetRegion: 8,
    targetGlyph: 'B',
    gearHint: 'bait and a strong arm',
    brief: 'Drive the Beast out of its lair, then come home.',
  },
};

export const GEAR = {
  rope: { glyph: '!', name: 'Rope', note: 'cross the chasm' },
  lantern: { glyph: '(', name: 'Lantern', note: 'light the dark + break the curse' },
  crampons: { glyph: '[', name: 'Crampons', note: 'walk the ice' },
  bait: { glyph: '%', name: 'Bait', note: 'lure a creature away' },
  herbs: { glyph: '+', name: 'Herbs', note: 'heal 5 HP (press H)' },
  boots: { glyph: '"', name: 'Quiet Boots', note: 'sneak always works' },
};

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#171a21',
  panelEdge: '#2c3242',
  text: '#e8e4d8',
  muted: '#8b93a3',
  dim: '#5a6274',
  gold: '#f2c94c',
  snow: '#eef2f7',
  rock: '#9a8f7a',
  rockDark: '#5c5344',
  pine: '#4e9a51',
  water: '#4f8fd0',
  ice: '#a8d8e8',
  dark: '#3a3f4d',
  blood: '#e5534b',
  beast: '#c05a8a',
  player: '#ffd34d',
  title: '#f2c94c',
  changed: '#ff7a3c',
  clue: '#7fd0ff',
};

export const FONT = '"IBM Plex Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'when-the-mountain-calls.best';
