import type { EnemyData } from '../types';
import { ENEMIES as MOSS_ENEMIES } from './p1';

const RUIN: EnemyData[] = [
  {
    id: 'M04-01', name: '骷髅小兵', kind: 'skeleton', role: '近战',
    hp: 28, shield: 0, contact: 3.3, ranged: 2.1, speed: 74, interval: 1.38, projSpeed: 156,
    xp: 7, gold: 2, element: '无', behavior: '骨刀三连，第三下前摇较长',
  },
  {
    id: 'M04-02', name: '骷髅弓手', kind: 'boneArcher', role: '远程',
    hp: 22, shield: 0, contact: 2.1, ranged: 1.4, speed: 52, interval: 1.68, projSpeed: 156,
    xp: 7, gold: 2, element: '无', behavior: '骨箭齐射，命中后削韧',
  },
  {
    id: 'M04-03', name: '骷髅法师', kind: 'skeletonMage', role: '施法',
    hp: 24, shield: 0, contact: 2.4, ranged: 1.6, speed: 46, interval: 2.08, projSpeed: 156,
    xp: 7, gold: 2, element: '无', behavior: '召唤骨堆蠕虫，追踪骨火',
  },
  {
    id: 'M04-04', name: '大号骷髅', kind: 'bigSkeleton', role: '重甲',
    hp: 45, shield: 5, contact: 3.6, ranged: 2.3, speed: 38, interval: 1.88, projSpeed: 156,
    xp: 9, gold: 3, element: '无', behavior: '骨棒横扫，击退范围宽',
  },
  {
    id: 'M04-05', name: '墓穴蝙蝠', kind: 'graveBat', role: '群居',
    hp: 15, shield: 0, contact: 2.6, ranged: 1.7, speed: 99, interval: 1.08, projSpeed: 156,
    xp: 6, gold: 2, element: '无', behavior: '群起俯冲，吸血回复',
  },
  {
    id: 'M04-06', name: '墓碑石像', kind: 'tombstone', role: '固定',
    hp: 35, shield: 0, contact: 2.5, ranged: 1.7, speed: 0, interval: 1.46, projSpeed: 150,
    xp: 9, gold: 2, element: '无', behavior: '固定不动，扇形发射石屑',
  },
  {
    id: 'M04-07', name: '白骨蜘蛛', kind: 'boneSpider', role: '群居',
    hp: 18, shield: 0, contact: 2.7, ranged: 1.8, speed: 101, interval: 1.06, projSpeed: 162,
    xp: 7, gold: 2, element: '无', behavior: '蛛丝减速，近身群咬',
  },
  {
    id: 'M04-08', name: '幽魂', kind: 'ghost', role: '施法',
    hp: 27, shield: 0, contact: 2.5, ranged: 1.7, speed: 47, interval: 2.06, projSpeed: 162,
    xp: 8, gold: 2, element: '无', behavior: '穿墙游荡，亡魂哀啸',
  },
  {
    id: 'M04-09', name: '掘墓人', kind: 'gravedigger', role: '近战',
    hp: 38, shield: 0, contact: 3.5, ranged: 2.3, speed: 77, interval: 1.34, projSpeed: 168,
    xp: 10, gold: 2, element: '无', behavior: '铁铲重击，召出骨堆',
  },
  {
    id: 'M04-10', name: '骨堆蠕虫', kind: 'boneWorm', role: '伏击',
    hp: 34, shield: 0, contact: 3.7, ranged: 2.4, speed: 89, interval: 1.44, projSpeed: 168,
    xp: 10, gold: 2, element: '无', behavior: '伪装成骨堆，破土捆绑',
  },
  {
    id: 'M04-11', name: '亡灵骑士', kind: 'boneKnight', role: '精英',
    hp: 106, shield: 20, contact: 4.6, ranged: 3, speed: 64, interval: 1.24, projSpeed: 168,
    xp: 15, gold: 8, element: '无', behavior: '举盾格挡，冲锋斩骨', elite: true,
  },
  {
    id: 'M04-12', name: '骨龙幼崽', kind: 'boneDragon', role: '远程',
    hp: 36, shield: 0, contact: 2.4, ranged: 1.6, speed: 52, interval: 1.62, projSpeed: 174,
    xp: 11, gold: 2, element: '无', behavior: '骸骨吐息，低空俯冲',
  },
  {
    id: 'M04-13', name: '骷髅萨满', kind: 'skeletonShaman', role: '施法',
    hp: 38, shield: 0, contact: 2.8, ranged: 1.8, speed: 46, interval: 2.02, projSpeed: 174,
    xp: 11, gold: 2, element: '无', behavior: '召唤骷髅兵，治疗亡灵',
  },
  {
    id: 'M04-14', name: '墓园憎恶', kind: 'graveAbom', role: '精英',
    hp: 154, shield: 30, contact: 5, ranged: 3.3, speed: 63, interval: 1.2, projSpeed: 180,
    xp: 21, gold: 8, element: '无', behavior: '投掷骨臂，血量50%召唤骷髅', elite: true,
  },
];

const FORGE: EnemyData[] = [
  {
    id: 'M07-01', name: '熔岩史莱姆', kind: 'magmaSlime', role: '近战',
    hp: 65, shield: 0, contact: 3.8, ranged: 2.5, speed: 79, interval: 1.28, projSpeed: 186,
    xp: 12, gold: 2, element: '火', behavior: '弹跳逼近，死亡分裂小史莱姆',
  },
  {
    id: 'M07-02', name: '火焰哥布林', kind: 'fireGoblin', role: '近战',
    hp: 65, shield: 0, contact: 3.8, ranged: 2.5, speed: 79, interval: 1.28, projSpeed: 186,
    xp: 12, gold: 2, element: '火', behavior: '火焰短刀，击中点燃',
  },
  {
    id: 'M07-03', name: '火山蚁', kind: 'fireAnt', role: '群居',
    hp: 36, shield: 0, contact: 3, ranged: 2, speed: 105, interval: 0.98, projSpeed: 186,
    xp: 10, gold: 2, element: '火', behavior: '成群爬行，濒死自爆',
  },
  {
    id: 'M07-04', name: '熔岩龟', kind: 'lavaTurtle', role: '重甲',
    hp: 104, shield: 15, contact: 4.2, ranged: 2.7, speed: 42, interval: 1.78, projSpeed: 186,
    xp: 15, gold: 3, element: '火', behavior: '缩壳减伤，爬行留下岩浆',
  },
  {
    id: 'M07-05', name: '灰烬法师', kind: 'ashMage', role: '施法',
    hp: 55, shield: 0, contact: 2.9, ranged: 1.9, speed: 50, interval: 1.98, projSpeed: 186,
    xp: 11, gold: 2, element: '火', behavior: '灰烬弹幕，落点留下火墙',
  },
  {
    id: 'M07-06', name: '火元素', kind: 'fireElemental', role: '施法',
    hp: 64, shield: 0, contact: 3, ranged: 1.9, speed: 48, interval: 1.96, projSpeed: 192,
    xp: 13, gold: 2, element: '火', behavior: '追踪火球，接触后爆炸',
  },
  {
    id: 'M07-07', name: '熔岩投手', kind: 'lavaThrower', role: '远程',
    hp: 60, shield: 0, contact: 2.6, ranged: 1.7, speed: 54, interval: 1.56, projSpeed: 192,
    xp: 13, gold: 2, element: '火', behavior: '抛掷岩浆罐，落点燃烧',
  },
  {
    id: 'M07-08', name: '火山蝠', kind: 'volcanoBat', role: '群居',
    hp: 41, shield: 0, contact: 3.2, ranged: 2.1, speed: 101, interval: 0.96, projSpeed: 192,
    xp: 11, gold: 2, element: '火', behavior: '俯冲点燃，成群骚扰',
  },
  {
    id: 'M07-09', name: '岩浆潜伏者', kind: 'magmaLurker', role: '伏击',
    hp: 81, shield: 0, contact: 4.3, ranged: 2.8, speed: 90, interval: 1.34, projSpeed: 198,
    xp: 15, gold: 2, element: '火', behavior: '岩浆潜行，破土喷发',
  },
  {
    id: 'M07-10', name: '黑曜石傀儡', kind: 'obsidianGolem', role: '重甲',
    hp: 144, shield: 20, contact: 4.5, ranged: 2.9, speed: 41, interval: 1.74, projSpeed: 198,
    xp: 21, gold: 3, element: '火', behavior: '重拳震地，硬化减伤',
  },
  {
    id: 'M07-11', name: '火焰萨满', kind: 'fireShaman', role: '施法',
    hp: 77, shield: 0, contact: 3.1, ranged: 2, speed: 49, interval: 1.94, projSpeed: 198,
    xp: 15, gold: 2, element: '火', behavior: '召唤火元素，强化友军',
  },
  {
    id: 'M07-12', name: '熔核幼体', kind: 'coreJuvenile', role: '精英',
    hp: 294, shield: 60, contact: 5.5, ranged: 3.6, speed: 67, interval: 1.12, projSpeed: 204,
    xp: 34, gold: 8, element: '火', behavior: '熔核弹幕，爆裂灼烧', elite: true,
  },
  {
    id: 'M07-13', name: '灰烬猎犬', kind: 'ashHound', role: '群居',
    hp: 58, shield: 0, contact: 3.4, ranged: 2.2, speed: 105, interval: 0.92, projSpeed: 204,
    xp: 15, gold: 2, element: '火', behavior: '高速冲锋，撕咬点燃',
  },
  {
    id: 'M07-14', name: '火山祭司', kind: 'forgePriest', role: '精英',
    hp: 294, shield: 60, contact: 5.5, ranged: 3.6, speed: 67, interval: 1.12, projSpeed: 204,
    xp: 34, gold: 8, element: '火', behavior: '召唤黑曜石傀儡，火环灼烧', elite: true,
  },
  {
    id: 'M07-15', name: '熔岩巨兽', kind: 'magmaBeast', role: '精英',
    hp: 336, shield: 65, contact: 5.7, ranged: 3.7, speed: 64, interval: 1.1, projSpeed: 210,
    xp: 38, gold: 8, element: '火', behavior: '震地，岩浆喷发', elite: true,
  },
  {
    id: 'M07-16', name: '熔核守卫', kind: 'coreGuard', role: '精英',
    hp: 336, shield: 65, contact: 5.7, ranged: 3.7, speed: 64, interval: 1.1, projSpeed: 210,
    xp: 38, gold: 8, element: '火', behavior: '熔核护盾，反弹弹幕', elite: true,
  },
];

export const ALL_ENEMIES: Record<string, EnemyData> = Object.fromEntries(
  [...Object.values(MOSS_ENEMIES), ...RUIN, ...FORGE].map((enemy) => [enemy.kind, enemy]),
);

export const BIOME_ENEMIES: Record<string, EnemyData[]> = {
  moss: Object.values(MOSS_ENEMIES),
  ruin: RUIN,
  forge: FORGE,
};