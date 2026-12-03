export type BossStyle = 'priest' | 'king' | 'wyrm';

export interface BossDef {
  id: string;
  name: string;
  title: string;
  texture: string;
  style: BossStyle;
  hp: number;
  contact: number;
  bullet: number;
  heavy: number;
  totemHp: number;
  phases: number;
  element: string;
  tint: number;
  summonKinds: string[];
  phaseCuts: [number, number];
  phaseNames: [string, string, string];
}

export const BOSS_DEFS: Record<string, BossDef> = {
  goblinPriest: {
    id: 'goblinPriest',
    name: '哥布林大祭司',
    title: '苔冠之下',
    texture: 'boss',
    style: 'priest',
    hp: 680,
    contact: 4.1,
    bullet: 3.3,
    heavy: 4.5,
    totemHp: 38,
    phases: 3,
    element: '毒',
    tint: 0x8fe15b,
    summonKinds: ['goblin', 'archer'],
    phaseCuts: [0.6, 0.25],
    phaseNames: ['苔冠初醒', '傩舞回响', '苔冠怒放'],
  },
  skeletonKing: {
    id: 'skeletonKing',
    name: '骷髅王',
    title: '万墓之主',
    texture: 'bossSkeleton',
    style: 'king',
    hp: 1100,
    contact: 4.8,
    bullet: 3.8,
    heavy: 5.1,
    totemHp: 0,
    phases: 3,
    element: '无',
    tint: 0xd9d2b8,
    summonKinds: ['skeleton', 'boneArcher'],
    phaseCuts: [0.6, 0.25],
    phaseNames: ['王座苏醒', '骸骨冲锋', '万墓归王'],
  },
  volcanoWyrm: {
    id: 'volcanoWyrm',
    name: '火山沙虫',
    title: '熔心之底',
    texture: 'bossWyrm',
    style: 'wyrm',
    hp: 1700,
    contact: 5.5,
    bullet: 4.4,
    heavy: 5.9,
    totemHp: 0,
    phases: 3,
    element: '火',
    tint: 0xff8a4a,
    summonKinds: ['fireGoblin', 'magmaSlime'],
    phaseCuts: [0.65, 0.3],
    phaseNames: ['地脉躁动', '岩浆喷涌', '熔心崩解'],
  },
};

export const BOSS_ORDER = ['goblinPriest', 'skeletonKing', 'volcanoWyrm'];