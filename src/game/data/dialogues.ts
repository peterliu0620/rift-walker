export const MOB_DIALOGUE: Record<string, string[]> = {
  goblin: ['这片苔藓是我先踩的！', '别踩我的蘑菇！', '湿漉漉的，正好滑你一跤。'],
  archer: ['站住，让我瞄准一下。', '藤弓拉了三十年，没失过手。', '风往那边吹？算了。'],
  boar: ['哼哧——', '这块地归我拱了。', '跑？我四条腿。'],
  boarRage: ['哼哧哧哧哧！！', '别拦我！'],
  bee: ['嗡嗡嗡。', '一朵花只能采三口。', '守卫蜂群，出动！'],
  persimmon: ['别看我软，我很涩。', '熟了才好吃。', '我其实是个果实，谢谢。'],
  shaman: ['孢子会替我说话。', '苔藓之下，万物生长。', '咳……今天孢子有点多。'],
  algae: ['……（缓缓摇曳）', '水里泡着挺舒服。', '别碰我的花瓣。'],
  maskElite: ['傩面之下，是另一张脸。', '祭鼓一响，谁也走不了。', '把面具还给我！'],
  skeleton: ['我的骨头今天有点松。', '关节响，不代表我老了。', '谁偷了我的膝盖骨？'],
  boneArcher: ['骨箭不贵，命贵。', '我数到三。', '瞄准……好像没弦了。'],
  skeletonMage: ['骨火不熄，法阵不灭。', '我召唤的是……嗯，先等等。', '亡者也要讲规矩。'],
  bigSkeleton: ['大骨头，大骨头！', '一棒子下去，地都记得。'],
  graveBat: ['吱吱——借点血。', '夜里的路，我熟。'],
  tombstone: ['我为墓碑代言。', '别敲我，我很脆。', '刻字另收费。'],
  boneSpider: ['蛛丝有点黏，别介意。', '八条腿，八份工资。'],
  ghost: ['我穿墙，不穿心。', '好冷……你们不冷吗？', '别怕，我只是路过。'],
  gravedigger: ['入土为安，懂不懂？', '这铲子挖过更好的。'],
  boneWorm: ['地下都是我的家。', '骨堆下面，惊喜不断。'],
  boneKnight: ['我的盾，比你的勇气硬。', '冲锋之前，先礼后兵。'],
  boneDragon: ['（低吼）', '小是小了点，也是龙。'],
  skeletonShaman: ['骷髅听我号令！', '亡者也需要一位领队。'],
  graveAbom: ['拼拼凑凑，也是我。', '别担心，我不咬……头。'],
  magmaSlime: ['咕嘟……咕嘟……', '我分裂了，又合并了。', '烫吗？我不觉得。'],
  fireGoblin: ['火刀出鞘，寸草不生。', '别跑，让我点一下。'],
  fireAnt: ['蚁多咬死象！', '快！先手！', '我的尾针有点烫。'],
  lavaTurtle: ['缩壳是战术，不是害怕。', '慢慢爬，也能烫到你。'],
  ashMage: ['灰烬里也能开出火。', '落点已算好，别站那。'],
  fireElemental: ['火不会道歉。', '我追着你，是因为喜欢。'],
  lavaThrower: ['接住这罐！', '抛物线，懂？'],
  volcanoBat: ['扑棱——烫！', '飞高点，温度刚好。'],
  magmaLurker: ['岩浆下面，路很长。', '你踩到我头顶了。'],
  obsidianGolem: ['黑曜石，很硬。', '拳头比道理好使。'],
  fireShaman: ['火焰听我号令。', '给你的同行也加点火？'],
  coreJuvenile: ['熔核在跳动……', '核心很烫，别碰。', '我还只是个幼体。'],
  ashHound: ['嗅到你了。', '灰烬里长大的狗，跑得快。'],
  forgePriest: ['熔炉见证，火祭开始。', '跪下，或者燃烧。'],
  magmaBeast: ['大地在颤抖。', '山也会醒来。'],
  coreGuard: ['熔核护盾，反弹一切。', '守卫核心，是我的荣耀。'],
};

export const THEME_DIALOGUE: Record<string, string[]> = {
  moss: ['苔径深处，叮叮当当。', '林子里今天很热闹。', '别迷路，跟着萤火走。'],
  ruin: ['碑文在低声念你的名字。', '夜风穿过骨头缝。', '这里埋着的，不止是亡者。'],
  forge: ['热浪让人清醒。', '熔渣的味道，习惯就好。', '炉火还没熄，别停。'],
};

export const BOSS_TAUNTS: Record<string, string> = {
  goblinPriest: '苔冠之下，万物归寂。献上你的路费吧！',
  skeletonKing: '我的王座缺一块垫脚石……就你了。',
  volcanoWyrm: '燃尽吧，连同你的名字一起。',
};

export const MERCHANT_LINES: string[] = [
  '苔商：货真价实，童叟无欺。',
  '苔商：买不买都行，别碰易碎品。',
  '苔商：今天特价，明天更贵。',
  '苔商：你的金币，我早有耳闻。',
];

export const ALTAR_LINES: Record<string, string[]> = {
  moss: ['古树低语：选一条路，别回头。', '萤火聚成一句话：付出，便有回报。'],
  ruin: ['石碑浮现刻痕：亡者的交易，一成不变。', '冷风在耳边说：拿走，必有代价。'],
  forge: ['炉火炸开火星：以火之名，成交。', '铁砧回响：锻掉旧的，换新的。'],
};

export function mobLine(kind: string, theme: string): string {
  const lines = MOB_DIALOGUE[kind] ?? THEME_DIALOGUE[theme] ?? THEME_DIALOGUE.moss;
  return lines[Math.floor(Math.random() * lines.length)];
}

export function merchantLine(): string {
  return MERCHANT_LINES[Math.floor(Math.random() * MERCHANT_LINES.length)];
}

export function altarLine(theme: string): string {
  const lines = ALTAR_LINES[theme] ?? ALTAR_LINES.moss;
  return lines[Math.floor(Math.random() * lines.length)];
}