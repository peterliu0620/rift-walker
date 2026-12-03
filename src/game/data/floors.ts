import type { FloorDef, RoomDef, RoomType, RunPlan, Side } from '../types';
import type { RNG } from '../core/rng';
import { waveSizesFor } from './progression';
import { mapStyleFor } from './mapStyles';

type ThemeId = 'moss' | 'ruin' | 'forge';

const SECRET_ALIASES: Record<'workshop' | 'trial' | 'vault', Record<ThemeId, string>> = {
  workshop: { moss: '苔纹附魔坊', ruin: '骨铸附魔坊', forge: '熔金附魔坊' },
  trial: { moss: '荆棘试炼场', ruin: '骸骨试炼场', forge: '熔火试炼场' },
  vault: { moss: '萤藏秘库', ruin: '王陵秘库', forge: '烬心秘库' },
};
const SECRET_DOOR_LABEL: Record<'workshop' | 'trial' | 'vault', string> = {
  workshop: '工坊',
  trial: '试炼',
  vault: '秘库',
};

interface DoorBlueprint {
  side: Side;
  to: string | { nextFloor: number } | { prevFloor: number };
  label?: string;
  offset?: number;
}

interface RoomBlueprint {
  ref: string;
  name: string;
  type: RoomType;
  layout: string;
  mapX: number;
  mapY: number;
  doors: DoorBlueprint[];
  waveSizes?: number[];
  elite?: string;
  bossId?: string;
  loot?: string[];
}

interface FloorBlueprint {
  index: number;
  rooms: RoomBlueprint[];
}

interface BiomeBlueprint {
  layer: number;
  name: string;
  theme: ThemeId;
  pools: string[][];
  bruisers: string[];
  floors: FloorBlueprint[];
}

const ELITE_LOOT = ['W02-001', 'W03-001', 'W08-002'];
const CHEST_LOOT = ['W01-003', 'W04-001', 'W05-001', 'W06-001', 'W08-003'];

const MOSS_FLOORS: FloorBlueprint[] = [
  {
    index: 1,
    rooms: [
      {
        ref: 'entry',
        name: '苔径入口',
        type: 'spawn',
        layout: 'entry',
        mapX: 0,
        mapY: 1,
        doors: [{ side: 'E', to: 'a' }],
      },
      {
        ref: 'a',
        name: '萤火林隙',
        type: 'combat',
        layout: 'combat',
        mapX: 1,
        mapY: 1,
        doors: [
          { side: 'W', to: 'entry' },
          { side: 'E', to: 'b' },
        ],
        waveSizes: [3, 3],
      },
      {
        ref: 'b',
        name: '蕨影回廊',
        type: 'combat',
        layout: 'combat',
        mapX: 2,
        mapY: 1,
        doors: [
          { side: 'W', to: 'a' },
          { side: 'S', to: 'chest', label: '宝箱' },
          { side: 'E', to: 'exit' },
        ],
        waveSizes: [3, 3],
      },
      {
        ref: 'chest',
        name: '萤藏木匣',
        type: 'chest',
        layout: 'treasure',
        mapX: 2,
        mapY: 2,
        doors: [{ side: 'N', to: 'b' }],
        loot: CHEST_LOOT,
      },
      {
        ref: 'exit',
        name: '林心哨口',
        type: 'combat',
        layout: 'combat',
        mapX: 3,
        mapY: 1,
        doors: [
          { side: 'W', to: 'b' },
          { side: 'S', to: 'secret', label: '秘龛' },
          { side: 'E', to: { nextFloor: 2 }, label: '1-2' },
        ],
        waveSizes: [3, 4],
      },
      {
        ref: 'secret',
        name: '萤火秘龛',
        type: 'special',
        layout: 'treasure',
        mapX: 3,
        mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 2,
    rooms: [
      {
        ref: 'entry',
        name: '藤桥驿道',
        type: 'spawn',
        layout: 'entry',
        mapX: 0,
        mapY: 1,
        doors: [
          { side: 'W', to: { prevFloor: 1 } },
          { side: 'E', to: 'a' },
        ],
      },
      {
        ref: 'a',
        name: '菌毯小径',
        type: 'combat',
        layout: 'combat',
        mapX: 1,
        mapY: 1,
        doors: [
          { side: 'W', to: 'entry' },
          { side: 'S', to: 'chest', label: '宝箱' },
          { side: 'E', to: 'b' },
        ],
        waveSizes: [3, 3],
      },
      {
        ref: 'chest',
        name: '苔藏木匣',
        type: 'chest',
        layout: 'treasure',
        mapX: 1,
        mapY: 2,
        doors: [{ side: 'N', to: 'a' }],
        loot: CHEST_LOOT,
      },
      {
        ref: 'b',
        name: '巡林营地',
        type: 'combat',
        layout: 'combat',
        mapX: 2,
        mapY: 1,
        doors: [
          { side: 'W', to: 'a' },
          { side: 'E', to: 'exit' },
        ],
        waveSizes: [3, 4],
      },
      {
        ref: 'exit',
        name: '古藤门廊',
        type: 'combat',
        layout: 'combat',
        mapX: 3,
        mapY: 1,
        doors: [
          { side: 'W', to: 'b' },
          { side: 'S', to: 'secret', label: '秘龛' },
          { side: 'E', to: { nextFloor: 3 }, label: '1-3' },
        ],
        waveSizes: [3, 4],
      },
      {
        ref: 'secret',
        name: '菌雾秘龛',
        type: 'special',
        layout: 'treasure',
        mapX: 3,
        mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 3,
    rooms: [
      {
        ref: 'entry',
        name: '雾根阶道',
        type: 'spawn',
        layout: 'entry',
        mapX: 0,
        mapY: 1,
        doors: [
          { side: 'W', to: { prevFloor: 2 } },
          { side: 'E', to: 'a' },
        ],
      },
      {
        ref: 'a',
        name: '傩影岔路',
        type: 'combat',
        layout: 'combat',
        mapX: 1,
        mapY: 1,
        doors: [
          { side: 'W', to: 'entry' },
          { side: 'N', to: 'chest', label: '宝箱' },
          { side: 'E', to: 'b' },
        ],
        waveSizes: [3, 3, 3],
      },
      {
        ref: 'chest',
        name: '苔痕暗窖',
        type: 'chest',
        layout: 'treasure',
        mapX: 1,
        mapY: 0,
        doors: [{ side: 'S', to: 'a' }],
        loot: CHEST_LOOT,
      },
      {
        ref: 'b',
        name: '根须回廊',
        type: 'combat',
        layout: 'combat',
        mapX: 2,
        mapY: 1,
        doors: [
          { side: 'W', to: 'a' },
          { side: 'E', to: 'c' },
        ],
        waveSizes: [3, 3, 3],
      },
      {
        ref: 'c',
        name: '倒木甬道',
        type: 'combat',
        layout: 'combat',
        mapX: 3,
        mapY: 1,
        doors: [
          { side: 'W', to: 'b' },
          { side: 'E', to: 'exit' },
        ],
        waveSizes: [3, 3, 3],
      },
      {
        ref: 'exit',
        name: '青苔门闩',
        type: 'combat',
        layout: 'combat',
        mapX: 4,
        mapY: 1,
        doors: [
          { side: 'W', to: 'c' },
          { side: 'N', to: 'secret', label: '秘境' },
          { side: 'E', to: { nextFloor: 4 }, label: '1-4' },
        ],
        waveSizes: [3, 4, 4],
      },
      {
        ref: 'secret',
        name: '腐根秘境',
        type: 'special',
        layout: 'treasure',
        mapX: 4,
        mapY: 0,
        doors: [{ side: 'S', to: 'exit' }],
      },
    ],
  },
  {
    index: 4,
    rooms: [
      {
        ref: 'entry',
        name: '深林驿',
        type: 'spawn',
        layout: 'entry',
        mapX: 0,
        mapY: 1,
        doors: [
          { side: 'W', to: { prevFloor: 3 } },
          { side: 'E', to: 'a' },
        ],
      },
      {
        ref: 'a',
        name: '苔商岔口',
        type: 'combat',
        layout: 'combat',
        mapX: 1,
        mapY: 1,
        doors: [
          { side: 'W', to: 'entry' },
          { side: 'N', to: 'shop', label: '商店' },
          { side: 'E', to: 'b' },
        ],
        waveSizes: [3, 3, 3],
      },
      {
        ref: 'shop',
        name: '苔商营地',
        type: 'shop',
        layout: 'shop',
        mapX: 1,
        mapY: 0,
        doors: [{ side: 'S', to: 'a' }],
      },
      {
        ref: 'b',
        name: '树屋岔口',
        type: 'combat',
        layout: 'combat',
        mapX: 2,
        mapY: 1,
        doors: [
          { side: 'W', to: 'a' },
          { side: 'S', to: 'chest', label: '宝箱' },
          { side: 'E', to: 'c' },
        ],
        waveSizes: [3, 3, 3],
      },
      {
        ref: 'chest',
        name: '树屋宝库',
        type: 'chest',
        layout: 'treasure',
        mapX: 2,
        mapY: 2,
        doors: [{ side: 'N', to: 'b' }],
        loot: CHEST_LOOT,
      },
      {
        ref: 'c',
        name: '苔痕长廊',
        type: 'combat',
        layout: 'combat',
        mapX: 3,
        mapY: 1,
        doors: [
          { side: 'W', to: 'b' },
          { side: 'S', to: 'event', label: '秘境' },
          { side: 'E', to: 'exit' },
        ],
        waveSizes: [3, 4, 4],
      },
      {
        ref: 'event',
        name: '苔心秘境',
        type: 'special',
        layout: 'treasure',
        mapX: 3,
        mapY: 2,
        doors: [{ side: 'N', to: 'c' }],
      },
      {
        ref: 'exit',
        name: '林海门庭',
        type: 'combat',
        layout: 'combat',
        mapX: 4,
        mapY: 1,
        doors: [
          { side: 'W', to: 'c' },
          { side: 'S', to: 'secret', label: '秘龛' },
          { side: 'E', to: { nextFloor: 5 }, label: '1-5' },
        ],
        waveSizes: [3, 4, 4],
      },
      {
        ref: 'secret',
        name: '林海秘龛',
        type: 'special',
        layout: 'treasure',
        mapX: 4,
        mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 5,
    rooms: [
      {
        ref: 'entry',
        name: '祭场前庭',
        type: 'spawn',
        layout: 'entry',
        mapX: 0,
        mapY: 1,
        doors: [
          { side: 'W', to: { prevFloor: 4 } },
          { side: 'E', to: 'a' },
        ],
      },
      {
        ref: 'a',
        name: '荒祭甬道',
        type: 'combat',
        layout: 'combat',
        mapX: 1,
        mapY: 1,
        doors: [
          { side: 'W', to: 'entry' },
          { side: 'N', to: 'elite', label: '精英' },
          { side: 'E', to: 'b' },
        ],
        waveSizes: [4, 4, 4],
      },
      {
        ref: 'elite',
        name: '大傩祭坛',
        type: 'elite',
        layout: 'altar',
        mapX: 1,
        mapY: 0,
        doors: [{ side: 'S', to: 'a' }],
        elite: 'maskElite',
        loot: ELITE_LOOT,
      },
      {
        ref: 'b',
        name: '枯藤回廊',
        type: 'combat',
        layout: 'combat',
        mapX: 2,
        mapY: 1,
        doors: [
          { side: 'W', to: 'a' },
          { side: 'E', to: 'c' },
        ],
        waveSizes: [4, 4, 4],
      },
      {
        ref: 'c',
        name: '祭坛门扉',
        type: 'combat',
        layout: 'combat',
        mapX: 3,
        mapY: 1,
        doors: [
          { side: 'W', to: 'b' },
          { side: 'S', to: 'secret', label: '秘龛' },
          { side: 'E', to: 'd' },
        ],
        waveSizes: [4, 4, 4],
      },
      {
        ref: 'secret',
        name: '傩纹秘龛',
        type: 'special',
        layout: 'treasure',
        mapX: 3,
        mapY: 2,
        doors: [{ side: 'N', to: 'c' }],
      },
      {
        ref: 'd',
        name: '傩鼓长阶',
        type: 'combat',
        layout: 'combat',
        mapX: 4,
        mapY: 1,
        doors: [
          { side: 'W', to: 'c' },
          { side: 'E', to: 'boss', label: 'BOSS' },
        ],
        waveSizes: [4, 4, 4],
      },
      {
        ref: 'boss',
        name: '苔冠祭场',
        type: 'boss',
        layout: 'boss',
        mapX: 5,
        mapY: 1,
        doors: [{ side: 'W', to: 'd' }],
        bossId: 'goblinPriest',
      },
    ],
  },
];

const RUIN_FLOORS: FloorBlueprint[] = [
  {
    index: 1,
    rooms: [
      { ref: 'entry', name: '骨门关', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1, doors: [{ side: 'E', to: 'a' }] },
      {
        ref: 'a', name: '残碑甬道', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'E', to: 'b' }], waveSizes: [3, 3],
      },
      {
        ref: 'b', name: '墓钟廊', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'S', to: 'chest', label: '宝箱' }, { side: 'E', to: 'exit' }], waveSizes: [3, 3],
      },
      {
        ref: 'chest', name: '灰瓮暗格', type: 'chest', layout: 'treasure', mapX: 2, mapY: 2,
        doors: [{ side: 'N', to: 'b' }], loot: CHEST_LOOT,
      },
      {
        ref: 'exit', name: '荒冢哨楼', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: { nextFloor: 2 }, label: '2-2' }], waveSizes: [3, 4],
      },
      {
        ref: 'secret', name: '荒冢秘龛', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 2,
    rooms: [
      {
        ref: 'entry', name: '荒冢驿站', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 1 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '骨灰巷', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'S', to: 'chest', label: '宝箱' }, { side: 'E', to: 'b' }], waveSizes: [3, 3],
      },
      {
        ref: 'chest', name: '灰瓮小窖', type: 'chest', layout: 'treasure', mapX: 1, mapY: 2,
        doors: [{ side: 'N', to: 'a' }], loot: CHEST_LOOT,
      },
      {
        ref: 'b', name: '蝙蝠庭院', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'E', to: 'exit' }], waveSizes: [3, 4],
      },
      {
        ref: 'exit', name: '残碑墓门', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: { nextFloor: 3 }, label: '2-3' }], waveSizes: [3, 4],
      },
      {
        ref: 'secret', name: '骨灰秘龛', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 3,
    rooms: [
      {
        ref: 'entry', name: '千碑阶', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 2 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '骑士墓厅', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'N', to: 'chest', label: '宝箱' }, { side: 'E', to: 'b' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'chest', name: '殉葬甲库', type: 'chest', layout: 'treasure', mapX: 1, mapY: 0,
        doors: [{ side: 'S', to: 'a' }], loot: CHEST_LOOT,
      },
      {
        ref: 'b', name: '白骨长街', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'E', to: 'c' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'c', name: '骨堆回廊', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'E', to: 'exit' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'exit', name: '墓园阙', type: 'combat', layout: 'combat', mapX: 4, mapY: 1,
        doors: [{ side: 'W', to: 'c' }, { side: 'N', to: 'secret', label: '秘境' }, { side: 'E', to: { nextFloor: 4 }, label: '2-4' }], waveSizes: [3, 4, 4],
      },
      {
        ref: 'secret', name: '千碑秘境', type: 'special', layout: 'treasure', mapX: 4, mapY: 0,
        doors: [{ side: 'S', to: 'exit' }],
      },
    ],
  },
  {
    index: 4,
    rooms: [
      {
        ref: 'entry', name: '掘墓人驿', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 3 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '鬼市岔口', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'N', to: 'shop', label: '商店' }, { side: 'E', to: 'b' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'shop', name: '鬼市摊', type: 'shop', layout: 'shop', mapX: 1, mapY: 0,
        doors: [{ side: 'S', to: 'a' }],
      },
      {
        ref: 'b', name: '墓碑石阵', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'S', to: 'chest', label: '宝箱' }, { side: 'E', to: 'c' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'chest', name: '石棺暗格', type: 'chest', layout: 'treasure', mapX: 2, mapY: 2,
        doors: [{ side: 'N', to: 'b' }], loot: CHEST_LOOT,
      },
      {
        ref: 'c', name: '送葬大街', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'event', label: '秘境' }, { side: 'E', to: 'exit' }], waveSizes: [3, 4, 4],
      },
      {
        ref: 'event', name: '守墓秘境', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'c' }],
      },
      {
        ref: 'exit', name: '墓园大门', type: 'combat', layout: 'combat', mapX: 4, mapY: 1,
        doors: [{ side: 'W', to: 'c' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: { nextFloor: 5 }, label: '2-5' }], waveSizes: [3, 4, 4],
      },
      {
        ref: 'secret', name: '鬼市秘龛', type: 'special', layout: 'treasure', mapX: 4, mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 5,
    rooms: [
      {
        ref: 'entry', name: '墓园前庭', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 4 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '送葬大道', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'N', to: 'elite', label: '精英' }, { side: 'E', to: 'b' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'elite', name: '守墓密室', type: 'elite', layout: 'altar', mapX: 1, mapY: 0,
        doors: [{ side: 'S', to: 'a' }], elite: 'graveAbom', loot: ELITE_LOOT,
      },
      {
        ref: 'b', name: '白骨回廊', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'E', to: 'c' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'c', name: '殉葬门', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: 'd' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'secret', name: '王陵秘龛', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'c' }],
      },
      {
        ref: 'd', name: '王陵长阶', type: 'combat', layout: 'combat', mapX: 4, mapY: 1,
        doors: [{ side: 'W', to: 'c' }, { side: 'E', to: 'boss', label: 'BOSS' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'boss', name: '骷髅王座', type: 'boss', layout: 'boss', mapX: 5, mapY: 1,
        doors: [{ side: 'W', to: 'd' }], bossId: 'skeletonKing',
      },
    ],
  },
];

const FORGE_FLOORS: FloorBlueprint[] = [
  {
    index: 1,
    rooms: [
      { ref: 'entry', name: '焦土裂口', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1, doors: [{ side: 'E', to: 'a' }] },
      {
        ref: 'a', name: '余烬道', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'E', to: 'b' }], waveSizes: [3, 3],
      },
      {
        ref: 'b', name: '熔渣渠', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'S', to: 'chest', label: '宝箱' }, { side: 'E', to: 'exit' }], waveSizes: [3, 3],
      },
      {
        ref: 'chest', name: '废料暗格', type: 'chest', layout: 'treasure', mapX: 2, mapY: 2,
        doors: [{ side: 'N', to: 'b' }], loot: CHEST_LOOT,
      },
      {
        ref: 'exit', name: '烟囱哨', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: { nextFloor: 2 }, label: '3-2' }], waveSizes: [3, 4],
      },
      {
        ref: 'secret', name: '余烬秘龛', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 2,
    rooms: [
      {
        ref: 'entry', name: '灰风驿站', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 1 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '铁渣巷', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'S', to: 'chest', label: '宝箱' }, { side: 'E', to: 'b' }], waveSizes: [3, 3],
      },
      {
        ref: 'chest', name: '煤仓夹层', type: 'chest', layout: 'treasure', mapX: 1, mapY: 2,
        doors: [{ side: 'N', to: 'a' }], loot: CHEST_LOOT,
      },
      {
        ref: 'b', name: '风箱庭院', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'E', to: 'exit' }], waveSizes: [3, 4],
      },
      {
        ref: 'exit', name: '炉口城门', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: { nextFloor: 3 }, label: '3-3' }], waveSizes: [3, 4],
      },
      {
        ref: 'secret', name: '灰风秘龛', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 3,
    rooms: [
      {
        ref: 'entry', name: '赤铁阶', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 2 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '弃炉厅', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'N', to: 'chest', label: '宝箱' }, { side: 'E', to: 'b' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'chest', name: '匠人遗柜', type: 'chest', layout: 'treasure', mapX: 1, mapY: 0,
        doors: [{ side: 'S', to: 'a' }], loot: CHEST_LOOT,
      },
      {
        ref: 'b', name: '熔流长街', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'E', to: 'c' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'c', name: '锻锤回廊', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'E', to: 'exit' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'exit', name: '炉心阙', type: 'combat', layout: 'combat', mapX: 4, mapY: 1,
        doors: [{ side: 'W', to: 'c' }, { side: 'N', to: 'secret', label: '秘境' }, { side: 'E', to: { nextFloor: 4 }, label: '3-4' }], waveSizes: [3, 4, 4],
      },
      {
        ref: 'secret', name: '匠魂秘境', type: 'special', layout: 'treasure', mapX: 4, mapY: 0,
        doors: [{ side: 'S', to: 'exit' }],
      },
    ],
  },
  {
    index: 4,
    rooms: [
      {
        ref: 'entry', name: '工头驿', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 3 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '黑市岔口', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'N', to: 'shop', label: '商店' }, { side: 'E', to: 'b' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'shop', name: '灰市铁铺', type: 'shop', layout: 'shop', mapX: 1, mapY: 0,
        doors: [{ side: 'S', to: 'a' }],
      },
      {
        ref: 'b', name: '冷却塔', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'S', to: 'chest', label: '宝箱' }, { side: 'E', to: 'c' }], waveSizes: [3, 3, 3],
      },
      {
        ref: 'chest', name: '塔底货仓', type: 'chest', layout: 'treasure', mapX: 2, mapY: 2,
        doors: [{ side: 'N', to: 'b' }], loot: CHEST_LOOT,
      },
      {
        ref: 'c', name: '熔渣大街', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'event', label: '秘境' }, { side: 'E', to: 'exit' }], waveSizes: [3, 4, 4],
      },
      {
        ref: 'event', name: '熔渣秘境', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'c' }],
      },
      {
        ref: 'exit', name: '铸门残影', type: 'combat', layout: 'combat', mapX: 4, mapY: 1,
        doors: [{ side: 'W', to: 'c' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: { nextFloor: 5 }, label: '3-5' }], waveSizes: [3, 4, 4],
      },
      {
        ref: 'secret', name: '黑市秘龛', type: 'special', layout: 'treasure', mapX: 4, mapY: 2,
        doors: [{ side: 'N', to: 'exit' }],
      },
    ],
  },
  {
    index: 5,
    rooms: [
      {
        ref: 'entry', name: '铸世前庭', type: 'spawn', layout: 'entry', mapX: 0, mapY: 1,
        doors: [{ side: 'W', to: { prevFloor: 4 } }, { side: 'E', to: 'a' }],
      },
      {
        ref: 'a', name: '热风大道', type: 'combat', layout: 'combat', mapX: 1, mapY: 1,
        doors: [{ side: 'W', to: 'entry' }, { side: 'N', to: 'elite', label: '精英' }, { side: 'E', to: 'b' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'elite', name: '熔炉祭坛', type: 'elite', layout: 'altar', mapX: 1, mapY: 0,
        doors: [{ side: 'S', to: 'a' }], elite: 'magmaBeast', loot: ELITE_LOOT,
      },
      {
        ref: 'b', name: '赤烬回廊', type: 'combat', layout: 'combat', mapX: 2, mapY: 1,
        doors: [{ side: 'W', to: 'a' }, { side: 'E', to: 'c' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'c', name: '巨像门', type: 'combat', layout: 'combat', mapX: 3, mapY: 1,
        doors: [{ side: 'W', to: 'b' }, { side: 'S', to: 'secret', label: '秘龛' }, { side: 'E', to: 'd' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'secret', name: '熔心秘龛', type: 'special', layout: 'treasure', mapX: 3, mapY: 2,
        doors: [{ side: 'N', to: 'c' }],
      },
      {
        ref: 'd', name: '炽白长阶', type: 'combat', layout: 'combat', mapX: 4, mapY: 1,
        doors: [{ side: 'W', to: 'c' }, { side: 'E', to: 'boss', label: 'BOSS' }], waveSizes: [4, 4, 4],
      },
      {
        ref: 'boss', name: '熔心王座', type: 'boss', layout: 'boss', mapX: 5, mapY: 1,
        doors: [{ side: 'W', to: 'd' }], bossId: 'volcanoWyrm',
      },
    ],
  },
];

const MOSS_POOLS = [
  ['goblin', 'archer', 'boar', 'boarRage', 'bee'],
  ['goblin', 'archer', 'boar', 'boarRage', 'bee', 'persimmon'],
  ['goblin', 'archer', 'boar', 'boarRage', 'bee', 'persimmon', 'shaman', 'algae'],
  ['goblin', 'archer', 'boar', 'boarRage', 'bee', 'persimmon', 'shaman', 'algae', 'lurker', 'sapling'],
  ['goblin', 'archer', 'boar', 'boarRage', 'bee', 'persimmon', 'shaman', 'algae', 'lurker', 'sapling', 'dart'],
];

const RUIN_POOLS = [
  ['skeleton', 'boneArcher', 'skeletonMage', 'bigSkeleton', 'graveBat'],
  ['skeleton', 'boneArcher', 'skeletonMage', 'bigSkeleton', 'graveBat', 'tombstone', 'boneSpider', 'ghost'],
  ['skeleton', 'boneArcher', 'skeletonMage', 'bigSkeleton', 'graveBat', 'tombstone', 'boneSpider', 'ghost', 'gravedigger', 'boneWorm'],
  ['skeleton', 'boneArcher', 'skeletonMage', 'bigSkeleton', 'graveBat', 'tombstone', 'boneSpider', 'ghost', 'gravedigger', 'boneWorm', 'boneDragon', 'skeletonShaman', 'boneKnight'],
  ['skeleton', 'boneArcher', 'skeletonMage', 'bigSkeleton', 'graveBat', 'tombstone', 'boneSpider', 'ghost', 'gravedigger', 'boneWorm', 'boneDragon', 'skeletonShaman', 'boneKnight'],
];

const FORGE_POOLS = [
  ['magmaSlime', 'fireGoblin', 'fireAnt', 'lavaTurtle', 'ashMage'],
  ['magmaSlime', 'fireGoblin', 'fireAnt', 'lavaTurtle', 'ashMage', 'fireElemental', 'lavaThrower', 'volcanoBat'],
  ['magmaSlime', 'fireGoblin', 'fireAnt', 'lavaTurtle', 'ashMage', 'fireElemental', 'lavaThrower', 'volcanoBat', 'magmaLurker', 'obsidianGolem', 'fireShaman'],
  ['magmaSlime', 'fireGoblin', 'fireAnt', 'lavaTurtle', 'ashMage', 'fireElemental', 'lavaThrower', 'volcanoBat', 'magmaLurker', 'obsidianGolem', 'fireShaman', 'ashHound', 'coreJuvenile', 'forgePriest', 'coreGuard'],
  ['magmaSlime', 'fireGoblin', 'fireAnt', 'lavaTurtle', 'ashMage', 'fireElemental', 'lavaThrower', 'volcanoBat', 'magmaLurker', 'obsidianGolem', 'fireShaman', 'ashHound', 'coreJuvenile', 'forgePriest', 'coreGuard'],
];

const BIOMES: BiomeBlueprint[] = [
  {
    layer: 1,
    name: '苔语密林',
    theme: 'moss',
    pools: MOSS_POOLS,
    bruisers: ['goblin', 'boar', 'boarRage'],
    floors: MOSS_FLOORS,
  },
  {
    layer: 2,
    name: '寂骨墓园',
    theme: 'ruin',
    pools: RUIN_POOLS,
    bruisers: ['skeleton', 'bigSkeleton', 'gravedigger', 'boneWorm'],
    floors: RUIN_FLOORS,
  },
  {
    layer: 3,
    name: '赤烬火山',
    theme: 'forge',
    pools: FORGE_POOLS,
    bruisers: ['magmaSlime', 'lavaTurtle', 'obsidianGolem', 'ashHound'],
    floors: FORGE_FLOORS,
  },
];

function makeWaves(rng: RNG, pool: string[], bruisers: string[], sizes: number[]): string[][] {
  return sizes.map((size) => {
    const wave: string[] = [rng.pick(bruisers)];
    while (wave.length < size) wave.push(rng.pick(pool));
    return rng.shuffle(wave);
  });
}

export function buildRun(rng: RNG): RunPlan {
  const floors: FloorDef[] = [];
  const rooms: RoomDef[] = [];

  const idFor = (layer: number, floorIndex: number, slot: number): number =>
    layer * 10000 + floorIndex * 100 + slot;
  const entryIdFor = (layer: number, floorIndex: number): number => idFor(layer, floorIndex, 1);
  const lastRoomIdFor = (layer: number, floorIndex: number, floorsOfBiome: FloorBlueprint[]): number => {
    const blueprint = floorsOfBiome.find((f) => f.index === floorIndex);
    if (!blueprint) return idFor(layer, floorIndex, 1);
    const exitIndex = blueprint.rooms.findIndex((r) =>
      r.doors.some((d) => typeof d.to === 'object' && 'nextFloor' in d.to),
    );
    return idFor(layer, floorIndex, exitIndex >= 0 ? exitIndex + 1 : blueprint.rooms.length);
  };

  const order = rng.shuffle(BIOMES);
  for (let slot = 0; slot < order.length; slot++) {
    const biome = order[slot];
    const layer = slot + 1;
    for (const blueprint of biome.floors) {
      const style = mapStyleFor(biome.theme, blueprint.index);
      const floorRooms: RoomDef[] = [];
      const localIds = new Map<string, number>();
      blueprint.rooms.forEach((room, i) => localIds.set(room.ref, idFor(layer, blueprint.index, i + 1)));

      blueprint.rooms.forEach((spec, i) => {
        const id = idFor(layer, blueprint.index, i + 1);
        const doors = spec.doors.map((door, di) => {
          let to: number;
          if (typeof door.to === 'string') {
            to = localIds.get(door.to) ?? id;
          } else if ('nextFloor' in door.to) {
            to = entryIdFor(layer, door.to.nextFloor);
          } else {
            to = lastRoomIdFor(layer, door.to.prevFloor, biome.floors);
          }
          return {
            id: `${layer}-${blueprint.index}-${spec.ref}-${di}`,
            side: door.side,
            to,
            offset: door.offset,
            label: door.label,
          };
        });

        const pool = biome.pools[blueprint.index - 1] ?? biome.pools[0];
        const room: RoomDef = {
          id,
          type: spec.type,
          name: spec.name,
          subtitle: `${style.name} · ${layer}-${blueprint.index}${spec.type === 'boss' ? ' · BOSS' : ''}`,
          mapX: spec.mapX,
          mapY: spec.mapY,
          doors,
          layout: spec.layout,
          waves: spec.waveSizes ? makeWaves(rng, pool, biome.bruisers, waveSizesFor(layer, blueprint.index)) : undefined,
          elite: spec.elite,
          loot: spec.loot,
          floorKey: `${layer}-${blueprint.index}`,
          floorIndex: blueprint.index,
          layerIndex: layer,
          theme: biome.theme,
          bossId: spec.bossId,
        };
        floorRooms.push(room);
        rooms.push(room);

        if (spec.type === 'special' && spec.ref === 'secret') {
          const alias: 'workshop' | 'trial' | 'vault' | null =
            blueprint.index === 1 ? 'workshop' : blueprint.index === 2 ? 'trial' : blueprint.index === 3 ? 'vault' : null;
          if (alias) {
            room.type = alias;
            room.name = SECRET_ALIASES[alias][biome.theme];
            if (alias === 'trial') {
              const size = (waveSizesFor(layer, blueprint.index)[0] ?? 4) + 1;
              room.waves = makeWaves(rng, pool, biome.bruisers, [size, size, size]);
            }
            for (const other of rooms) {
              for (const door of other.doors) {
                if (door.to === room.id) door.label = SECRET_DOOR_LABEL[alias];
              }
            }
          }
        }
      });

      floors.push({
        key: `${layer}-${blueprint.index}`,
        label: `${style.name} · ${layer}-${blueprint.index}`,
        layer,
        index: blueprint.index,
        rooms: floorRooms,
        entryRoomId: floorRooms[0].id,
        theme: biome.theme,
        biome: biome.name,
      });
    }
  }

  const roomById = new Map(rooms.map((room) => [room.id, room]));
  return { floors, rooms, roomById, totalRooms: rooms.length };
}