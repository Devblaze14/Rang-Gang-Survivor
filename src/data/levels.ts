import type { BossId } from './bosses.ts';
import type { EnemyKind } from './enemies.ts';

export const WORLD = { w: 3600, h: 2600 } as const;
/**
 * Positions below are written as if the middle of the map were at 1400, 1000. The map reaches this much
 * further out than 0, 0, so places in the outer ring have negative numbers.
 */
export const OUT = { x: 400, y: 300 } as const;

export type ObstacleKind =
  | 'house' | 'shop' | 'classroom' | 'tank' | 'station' | 'teaStall' | 'washer' | 'pillar' | 'carriage'
  | 'cart' | 'crates' | 'bench' | 'planter' | 'basket';

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Shots fly over low props; tall ones stop them. */
  low: boolean;
}

export interface FeatureSpot {
  kind: 'drum' | 'pile' | 'tap';
  x: number;
  y: number;
}

export interface SpawnEntry {
  kind: EnemyKind;
  weight: number;
  /** Fraction of the wave after which this enemy may appear. */
  from: number;
  group: number;
}

export interface LevelDef {
  name: string;
  short: string;
  intro: string;
  time: number;
  spawn: readonly [number, number];
  hpMul: number;
  dmgMul: number;
  bpm: number;
  boss: BossId;
  mix: readonly SpawnEntry[];
  obstacles: readonly Obstacle[];
  features: readonly FeatureSpot[];
  /** Boss arena, always the open middle of the map. */
  arena: Rect;
  bossObstacles: readonly Obstacle[];
  trainY?: number;
  bleached?: boolean;
}

export interface Rect { x: number; y: number; w: number; h: number }

const LOW: ReadonlySet<ObstacleKind> = new Set(['cart', 'crates', 'bench', 'planter', 'basket']);
type Row = readonly [ObstacleKind, number, number, number, number];
const build = (rows: readonly Row[]): Obstacle[] =>
  rows.map(([kind, x, y, w, h]) => ({ kind, x: x + OUT.x, y: y + OUT.y, w, h, low: LOW.has(kind) }));
const spots = (kind: FeatureSpot['kind'], at: readonly (readonly [number, number])[]): FeatureSpot[] =>
  at.map(([x, y]) => ({ kind, x: x + OUT.x, y: y + OUT.y }));

/** Buildings along the edge of the map, and low props in the lane between them and the inner blocks. */
const ring = (kind: ObstacleKind, w: number, h: number, prop: ObstacleKind, pw: number, ph: number): Row[] => [
  ...[-300, 330, 1000, 1660, 2280, 2860].flatMap((x): Row[] => [[kind, x, -250, w, h], [kind, x, 2080, w, h]]),
  ...[340, 1400].flatMap((y): Row[] => [[kind, -345, y, w, h], [kind, 2900, y, w, h]]),
  [prop, -30, 620, pw, ph], [prop, 2750, 620, pw, ph], [prop, -30, 1330, pw, ph], [prop, 2750, 1330, pw, ph],
  [prop, 860, 30, pw, ph], [prop, 1880, 30, pw, ph], [prop, 860, 1950, pw, ph], [prop, 1880, 1950, pw, ph],
];
const CORNERS = [[60, 60], [2740, 60], [60, 1930], [2740, 1930]] as const;

const ARENA: Rect = { x: 800 + OUT.x, y: 530 + OUT.y, w: 1200, h: 940 };

export const LEVELS: readonly LevelDef[] = [
  {
    name: 'Mohalla Gully', short: 'Gully', intro: 'White walls, white clothes. Not for long.',
    time: 70, spawn: [1, 2.2], hpMul: 1, dmgMul: 1, bpm: 100, boss: 'bunty', arena: ARENA, bossObstacles: [],
    mix: [
      { kind: 'chhotu', weight: 10, from: 0, group: 3 },
      { kind: 'pinky', weight: 4, from: 0.2, group: 1 },
      { kind: 'bablu', weight: 2.5, from: 0.45, group: 1 },
    ],
    obstacles: build([
      ...ring('house', 250, 160, 'bench', 90, 34),
      ['house', 200, 220, 300, 170], ['house', 680, 180, 260, 150], ['house', 1220, 150, 340, 170],
      ['house', 1860, 200, 280, 160], ['house', 2320, 260, 280, 180], ['house', 160, 720, 260, 190],
      ['house', 2400, 760, 250, 200], ['house', 180, 1240, 280, 180], ['house', 2360, 1300, 280, 180],
      ['house', 320, 1680, 320, 160], ['house', 960, 1700, 280, 150], ['house', 1560, 1690, 320, 160],
      ['house', 2180, 1690, 300, 160], ['cart', 600, 620, 90, 46], ['bench', 620, 1180, 90, 34],
      ['planter', 2120, 640, 60, 44], ['planter', 2160, 1240, 60, 44], ['crates', 1080, 1560, 70, 50],
      ['bench', 1640, 420, 90, 34],
    ]),
    features: spots('drum', [...CORNERS, [560, 860], [1000, 460], [1500, 720], [1240, 1180], [1980, 900], [2140, 1480], [760, 1480], [1720, 1560], [2220, 540]]),
  },
  {
    name: 'Rang Bazaar', short: 'Bazaar', intro: 'Careful. Those powder piles go off in chains.',
    time: 85, spawn: [1.4, 3.2], hpMul: 2.5, dmgMul: 1.25, bpm: 106, boss: 'dj', arena: ARENA, bossObstacles: [],
    mix: [
      { kind: 'chhotu', weight: 10, from: 0, group: 4 },
      { kind: 'pinky', weight: 4, from: 0, group: 1 },
      { kind: 'bablu', weight: 3, from: 0.15, group: 1 },
      { kind: 'scooty', weight: 1.8, from: 0.2, group: 1 },
      { kind: 'bhai', weight: 1.5, from: 0.35, group: 1 },
    ],
    obstacles: build([
      ...ring('shop', 240, 130, 'cart', 90, 46),
      ['shop', 240, 260, 240, 120], ['shop', 600, 260, 240, 120], ['shop', 1000, 220, 240, 120],
      ['shop', 1560, 220, 240, 120], ['shop', 1960, 260, 240, 120], ['shop', 2320, 260, 240, 120],
      ['shop', 180, 760, 200, 130], ['shop', 180, 1140, 200, 130], ['shop', 2420, 760, 200, 130],
      ['shop', 2420, 1140, 200, 130], ['shop', 260, 1640, 240, 120], ['shop', 640, 1680, 240, 120],
      ['shop', 1080, 1700, 240, 120], ['shop', 1500, 1700, 240, 120], ['shop', 1920, 1680, 240, 120],
      ['shop', 2300, 1640, 240, 120], ['cart', 580, 720, 90, 46], ['cart', 2130, 700, 90, 46],
      ['cart', 580, 1260, 90, 46], ['cart', 2130, 1290, 90, 46], ['crates', 1370, 430, 70, 50],
      ['crates', 1370, 1560, 70, 50],
    ]),
    features: spots('pile', [...CORNERS, [1400, 40], [1480, 90], [700, 900], [790, 990], [700, 1080], [1200, 700], [1300, 760], [1210, 840], [1640, 1160], [1740, 1220], [1640, 1290], [2060, 940], [2060, 1050], [1000, 1360], [1100, 1420], [1800, 560], [1900, 620]]),
  },
  {
    name: 'School Maidan', short: 'School', intro: 'Exams are over. Aim for the back of the bucket.',
    time: 95, spawn: [2, 4.4], hpMul: 5, dmgMul: 1.5, bpm: 112, boss: 'professor', arena: ARENA, bossObstacles: [],
    mix: [
      { kind: 'chhotu', weight: 10, from: 0, group: 5 },
      { kind: 'pinky', weight: 4, from: 0, group: 2 },
      { kind: 'bablu', weight: 2.5, from: 0, group: 1 },
      { kind: 'dabba', weight: 3, from: 0.1, group: 2 },
      { kind: 'scooty', weight: 1.6, from: 0.2, group: 1 },
      { kind: 'bhai', weight: 1.8, from: 0.3, group: 1 },
    ],
    obstacles: build([
      ...ring('classroom', 250, 160, 'planter', 60, 44),
      ['classroom', 260, 180, 620, 170], ['classroom', 1920, 180, 620, 170], ['tank', 1310, 200, 180, 150],
      ['classroom', 140, 700, 200, 420], ['classroom', 2460, 760, 200, 420], ['classroom', 420, 1700, 520, 160],
      ['classroom', 1860, 1700, 520, 160], ['bench', 560, 600, 90, 34], ['bench', 560, 1360, 90, 34],
      ['bench', 2150, 600, 90, 34], ['bench', 2150, 1360, 90, 34], ['planter', 1140, 1640, 60, 44],
      ['planter', 1600, 1640, 60, 44], ['crates', 1080, 420, 70, 50], ['crates', 1660, 420, 70, 50],
    ]),
    features: spots('tap', [...CORNERS, [1400, 400], [470, 900], [2330, 960], [1400, 1660]]),
  },
  {
    name: 'Railway Colony', short: 'Railway', intro: 'Mind the train. It does not mind you.',
    time: 105, spawn: [2.4, 5], hpMul: 14, dmgMul: 2.15, bpm: 118, boss: 'chachi', arena: ARENA, trainY: 1000 + OUT.y,
    bossObstacles: build([
      ['carriage', 1260, 960, 280, 80], ['pillar', 1030, 740, 46, 40], ['pillar', 1724, 740, 46, 40],
      ['pillar', 1030, 1240, 46, 40], ['pillar', 1724, 1240, 46, 40],
    ]),
    mix: [
      { kind: 'chhotu', weight: 10, from: 0, group: 6 },
      { kind: 'pinky', weight: 4, from: 0, group: 2 },
      { kind: 'bablu', weight: 3, from: 0, group: 2 },
      { kind: 'dabba', weight: 2.5, from: 0, group: 2 },
      { kind: 'scooty', weight: 2, from: 0.1, group: 2 },
      { kind: 'bhai', weight: 2, from: 0.15, group: 1 },
      { kind: 'pehelwan', weight: 0.7, from: 0.3, group: 1 },
    ],
    obstacles: build([
      ...ring('house', 250, 160, 'crates', 70, 50),
      ['station', 420, 260, 560, 170], ['station', 1820, 260, 560, 170], ['teaStall', 1300, 280, 200, 120],
      ['house', 160, 640, 240, 170], ['house', 2400, 640, 240, 170], ['house', 160, 1240, 240, 170],
      ['house', 2400, 1240, 240, 170], ['station', 420, 1640, 560, 170], ['station', 1820, 1640, 560, 170],
      ['teaStall', 1300, 1640, 200, 120], ['pillar', 640, 760, 46, 40], ['pillar', 640, 1220, 46, 40],
      ['pillar', 2110, 760, 46, 40], ['pillar', 2110, 1220, 46, 40], ['bench', 1080, 620, 90, 34],
      ['bench', 1620, 620, 90, 34], ['crates', 1080, 1380, 70, 50], ['crates', 1640, 1380, 70, 50],
    ]),
    features: spots('drum', [...CORNERS, [560, 900], [1400, 760], [1400, 1260], [2240, 900], [2240, 1130], [560, 1130]]),
  },
  {
    name: 'The White Factory', short: 'Factory', intro: 'It wants the whole world white. Paint back.',
    time: 80, spawn: [3, 6], hpMul: 26, dmgMul: 3, bpm: 124, boss: 'safedi', bleached: true, bossObstacles: [],
    arena: { x: 900 + OUT.x, y: 600 + OUT.y, w: 1000, h: 800 },
    mix: [
      { kind: 'chhotu', weight: 10, from: 0, group: 6 },
      { kind: 'pinky', weight: 4, from: 0, group: 2 },
      { kind: 'bablu', weight: 3, from: 0, group: 2 },
      { kind: 'dabba', weight: 2.5, from: 0, group: 2 },
      { kind: 'scooty', weight: 2, from: 0, group: 2 },
      { kind: 'bhai', weight: 2.2, from: 0, group: 1 },
      { kind: 'pehelwan', weight: 0.8, from: 0.2, group: 1 },
    ],
    obstacles: build([
      ...ring('washer', 180, 150, 'basket', 80, 50),
      ['washer', 260, 240, 180, 150], ['washer', 500, 240, 180, 150], ['washer', 1010, 200, 180, 150],
      ['washer', 1310, 200, 180, 150], ['washer', 1610, 200, 180, 150], ['washer', 2120, 240, 180, 150],
      ['washer', 2360, 240, 180, 150], ['washer', 180, 820, 180, 150], ['washer', 180, 1080, 180, 150],
      ['washer', 2440, 820, 180, 150], ['washer', 2440, 1080, 180, 150], ['washer', 260, 1640, 180, 150],
      ['washer', 500, 1640, 180, 150], ['washer', 1010, 1680, 180, 150], ['washer', 1610, 1680, 180, 150],
      ['washer', 2120, 1640, 180, 150], ['washer', 2360, 1640, 180, 150], ['basket', 620, 700, 80, 50],
      ['basket', 2090, 700, 80, 50], ['basket', 620, 1270, 80, 50], ['basket', 2090, 1270, 80, 50],
    ]),
    features: [],
  },
];
