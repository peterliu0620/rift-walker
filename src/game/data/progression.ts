export const LAYER_HP_CURVE: Record<number, number[]> = {
  1: [10, 12, 15, 18, 22],
  2: [28, 32, 38, 45, 55],
  3: [65, 75, 90, 105, 120],
};

export const LAYER_DAMAGE_CURVE: Record<number, number[]> = {
  1: [2.7, 2.8, 3.0, 3.1, 3.3],
  2: [3.3, 3.4, 3.5, 3.7, 3.9],
  3: [3.8, 4.0, 4.1, 4.3, 4.4],
};

const SPAWN_CUTOFFS: Record<number, number[]> = {
  1: [5, 6, 8, 10, 12],
  2: [5, 8, 11, 13, 14],
  3: [5, 8, 11, 14, 16],
};

const PROJECTILE_CURVE: Record<number, number[]> = {
  1: [148, 154, 160, 166, 172],
  2: [166, 172, 178, 184, 190],
  3: [184, 190, 196, 202, 208],
};

const INTERVAL_CURVE: Record<number, number[]> = {
  1: [1.55, 1.5, 1.45, 1.4, 1.35],
  2: [1.42, 1.37, 1.33, 1.29, 1.25],
  3: [1.3, 1.26, 1.22, 1.18, 1.14],
};

const HOME_PROJECTILE: Record<number, number> = { 1: 154, 2: 163, 3: 196 };
const HOME_INTERVAL: Record<number, number> = { 1: 1.58, 2: 1.55, 3: 1.43 };

function homeLayerForId(id: string): number {
  const match = /^M(\d+)-/.exec(id);
  if (!match) return 1;
  const group = Number(match[1]);
  return group === 4 ? 2 : group === 7 ? 3 : 1;
}

export function spawnFloorForId(id: string): number {
  const match = /^M(\d+)-(\d+)$/.exec(id);
  if (!match) return 1;
  const group = Number(match[1]);
  const layer = group === 4 ? 2 : group === 7 ? 3 : 1;
  const index = Number(match[2]);
  const cutoffs = SPAWN_CUTOFFS[layer] ?? SPAWN_CUTOFFS[1];
  const floor = cutoffs.findIndex((cutoff) => index <= cutoff);
  return floor < 0 ? 5 : floor + 1;
}

export function enemyScaleFor(id: string, layer: number, floor: number): { hp: number; damage: number; projSpeed: number; interval: number } {
  const hpCurve = LAYER_HP_CURVE[layer] ?? LAYER_HP_CURVE[1];
  const dmgCurve = LAYER_DAMAGE_CURVE[layer] ?? LAYER_DAMAGE_CURVE[1];
  const projCurve = PROJECTILE_CURVE[layer] ?? PROJECTILE_CURVE[1];
  const intCurve = INTERVAL_CURVE[layer] ?? INTERVAL_CURVE[1];
  const targetIndex = Math.max(0, Math.min(4, floor - 1));
  const spawnIndex = Math.max(0, Math.min(4, spawnFloorForId(id) - 1));
  const home = homeLayerForId(id);
  // Relative to the mob's own layer, so a forge mob pulled into layer 1 is as
  // sturdy as that layer's fodder instead of keeping its 3-layer HP pool.
  const homeHpCurve = LAYER_HP_CURVE[home] ?? LAYER_HP_CURVE[1];
  const homeDmgCurve = LAYER_DAMAGE_CURVE[home] ?? LAYER_DAMAGE_CURVE[1];
  return {
    hp: hpCurve[targetIndex] / homeHpCurve[spawnIndex],
    damage: dmgCurve[targetIndex] / homeDmgCurve[spawnIndex],
    projSpeed: projCurve[targetIndex] / (HOME_PROJECTILE[home] ?? HOME_PROJECTILE[1]),
    interval: intCurve[targetIndex] / (HOME_INTERVAL[home] ?? HOME_INTERVAL[1]),
  };
}

export function waveSizesFor(layer: number, floor: number): number[] {
  const perWave: Record<number, number[]> = {
    1: [3, 3, 3, 3, 4],
    2: [4, 4, 4, 4, 5],
    3: [5, 5, 5, 5, 6],
  };
  const size = (perWave[layer] ?? perWave[1])[Math.max(0, Math.min(4, floor - 1))];
  const waveCount = floor <= 2 ? 2 : 3;
  return Array.from({ length: waveCount }, () => size);
}