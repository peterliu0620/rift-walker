export type MapBiome = 'moss' | 'ruin' | 'forge';
export type MapSurface = 'moss' | 'stone' | 'wood' | 'ash' | 'metal' | 'water';
export type AmbienceId =
  | 'fireflies'
  | 'spores'
  | 'ritual'
  | 'canopy'
  | 'jadechoir'
  | 'ashentrance'
  | 'cryptdrip'
  | 'stelehum'
  | 'ghostmarket'
  | 'royaldrone'
  | 'embercrackle'
  | 'ashgust'
  | 'forgeclang'
  | 'blackmarket'
  | 'corepulse';
export type MapFeature =
  | 'firefly'
  | 'spore'
  | 'ritual'
  | 'canopy'
  | 'crown'
  | 'ash'
  | 'crypt'
  | 'stele'
  | 'market'
  | 'royal'
  | 'slag'
  | 'gust'
  | 'rivet'
  | 'gear'
  | 'core';

export interface MapPalette {
  floorBase: string;
  floorJoint: string;
  floorSeam: string;
  floorSpeckA: string;
  floorSpeckB: string;
  markA: string;
  markB: string;
  wallBase: string;
  stoneA: string;
  stoneB: string;
  wallLight: string;
  wallDark: string;
  mortar: string;
  topBase: string;
  topLight: string;
  topDark: string;
}

export interface MapStyle {
  id: string;
  biome: MapBiome;
  floor: number;
  name: string;
  tagline: string;
  accent: number;
  accentCss: string;
  floorTint: number;
  wallTint: number;
  propTint: number;
  shadow: number;
  motes: [number, number];
  decals: string[];
  surface: MapSurface;
  ambience: AmbienceId;
  ambientInterval: [number, number];
  feature: MapFeature;
  pal: MapPalette;
}

const MOSS_COLORS = '#a8ff8f';
const RUIN_COLORS = '#8fd0e8';
const FORGE_COLORS = '#ff8a4a';

export const MAP_STYLES: MapStyle[] = [
  {
    id: 'moss-1',
    biome: 'moss',
    floor: 1,
    name: '萤火林隙',
    tagline: '流萤在苔径上标出安全的呼吸',
    accent: 0xa8ff8f,
    accentCss: MOSS_COLORS,
    floorTint: 0xffffff,
    wallTint: 0xffffff,
    propTint: 0xffffff,
    shadow: 0x040a07,
    motes: [0xa8ff8f, 0xffe19b],
    decals: ['decal-moss', 'decal-crack'],
    surface: 'moss',
    ambience: 'fireflies',
    ambientInterval: [3.4, 7.2],
    feature: 'firefly',
    pal: {
      floorBase: '#1a3827', floorJoint: '#132b1d', floorSeam: '#0f2318',
      floorSpeckA: '#244a32', floorSpeckB: '#2c5638', markA: '#b7e36a', markB: '#ffd36b',
      wallBase: '#101e16', stoneA: '#26382b', stoneB: '#223326',
      wallLight: '#354b39', wallDark: '#18281d', mortar: '#0b1610',
      topBase: '#3f6b3a', topLight: '#5f8f49', topDark: '#2c5638',
    },
  },
  {
    id: 'moss-2',
    biome: 'moss',
    floor: 2,
    name: '雾菌湿地',
    tagline: '孢子随潮雾漂浮，脚印会短暂发光',
    accent: 0x7fe4d5,
    accentCss: '#7fe4d5',
    floorTint: 0xdffff8,
    wallTint: 0xd8fff8,
    propTint: 0xd8fff8,
    shadow: 0x03100e,
    motes: [0x7fe4d5, 0xd9a8ff],
    decals: ['decal-moss', 'decal-rune'],
    surface: 'water',
    ambience: 'spores',
    ambientInterval: [2.8, 6.2],
    feature: 'spore',
    pal: {
      floorBase: '#153330', floorJoint: '#0f2624', floorSeam: '#0a1c1a',
      floorSpeckA: '#2c5a50', floorSpeckB: '#3c7167', markA: '#7fe4d5', markB: '#d9a8ff',
      wallBase: '#0c211f', stoneA: '#24443f', stoneB: '#1f3c38',
      wallLight: '#356058', wallDark: '#142c29', mortar: '#081513',
      topBase: '#3c7167', topLight: '#5a9a8a', topDark: '#27504a',
    },
  },
  {
    id: 'moss-3',
    biome: 'moss',
    floor: 3,
    name: '傩影藤廊',
    tagline: '褪色的傩面挂在藤间，辨认着来客',
    accent: 0xe8c26a,
    accentCss: '#e8c26a',
    floorTint: 0xfff0d0,
    wallTint: 0xffe8c8,
    propTint: 0xffe6c0,
    shadow: 0x080702,
    motes: [0xe8c26a, 0xc45446],
    decals: ['decal-rune', 'decal-moss', 'decal-crack'],
    surface: 'wood',
    ambience: 'ritual',
    ambientInterval: [3.8, 8.0],
    feature: 'ritual',
    pal: {
      floorBase: '#29291b', floorJoint: '#1d1e13', floorSeam: '#16170e',
      floorSpeckA: '#3f3d24', floorSpeckB: '#5a5a2f', markA: '#e8c26a', markB: '#c45446',
      wallBase: '#14160f', stoneA: '#2b2d1d', stoneB: '#262719',
      wallLight: '#464a2c', wallDark: '#1a1c11', mortar: '#0c0d08',
      topBase: '#5a5a2f', topLight: '#86864a', topDark: '#3e3e20',
    },
  },
  {
    id: 'moss-4',
    biome: 'moss',
    floor: 4,
    name: '树冠集市',
    tagline: '灯笼吊在枝杈间，叶片间藏着交易的耳语',
    accent: 0xffd27a,
    accentCss: '#ffd27a',
    floorTint: 0xfff2d0,
    wallTint: 0xffeccb,
    propTint: 0xfff0cc,
    shadow: 0x050a03,
    motes: [0xffd27a, 0xc8ff8f],
    decals: ['decal-moss', 'decal-crack'],
    surface: 'wood',
    ambience: 'canopy',
    ambientInterval: [3.0, 6.4],
    feature: 'canopy',
    pal: {
      floorBase: '#26331f', floorJoint: '#1a2518', floorSeam: '#131c11',
      floorSpeckA: '#3d552b', floorSpeckB: '#5f7a35', markA: '#ffd27a', markB: '#f0a24a',
      wallBase: '#111c13', stoneA: '#2f3a28', stoneB: '#2a3424',
      wallLight: '#4c5e35', wallDark: '#1c271a', mortar: '#0a120b',
      topBase: '#4f6b32', topLight: '#75994a', topDark: '#354a24',
    },
  },
  {
    id: 'moss-5',
    biome: 'moss',
    floor: 5,
    name: '苔冠祭场',
    tagline: '古苔覆满王冠，祭场的呼吸仍未停止',
    accent: 0x9fe8c0,
    accentCss: '#9fe8c0',
    floorTint: 0xeafff5,
    wallTint: 0xeafff5,
    propTint: 0xeafff5,
    shadow: 0x020806,
    motes: [0x9fe8c0, 0xe7e9e4],
    decals: ['decal-rune', 'decal-bone', 'decal-moss'],
    surface: 'moss',
    ambience: 'jadechoir',
    ambientInterval: [4.0, 8.6],
    feature: 'crown',
    pal: {
      floorBase: '#182b26', floorJoint: '#11211c', floorSeam: '#0b1814',
      floorSpeckA: '#28463a', floorSpeckB: '#3d6650', markA: '#9fe8c0', markB: '#e7e9e4',
      wallBase: '#0d1a16', stoneA: '#233a31', stoneB: '#1f342c',
      wallLight: '#3a5a4b', wallDark: '#15261f', mortar: '#07100d',
      topBase: '#4d7a63', topLight: '#70a58a', topDark: '#335646',
    },
  },
  {
    id: 'ruin-1',
    biome: 'ruin',
    floor: 1,
    name: '灰烬墓门',
    tagline: '灰烬从门楣落下，像无人收殓的雪',
    accent: 0x9aa6b8,
    accentCss: RUIN_COLORS,
    floorTint: 0xffffff,
    wallTint: 0xffffff,
    propTint: 0xffffff,
    shadow: 0x04060b,
    motes: [0xd8d0b2, 0x9aa6b8],
    decals: ['decal-crack', 'decal-bone'],
    surface: 'stone',
    ambience: 'ashentrance',
    ambientInterval: [3.6, 7.6],
    feature: 'ash',
    pal: {
      floorBase: '#1c1e26', floorJoint: '#15171d', floorSeam: '#101217',
      floorSpeckA: '#252832', floorSpeckB: '#30333e', markA: '#c9c2a6', markB: '#5d5a86',
      wallBase: '#12141a', stoneA: '#2a2d38', stoneB: '#252832',
      wallLight: '#3b3f4d', wallDark: '#1c1f27', mortar: '#0c0e13',
      topBase: '#4a5060', topLight: '#6a7286', topDark: '#333641',
    },
  },
  {
    id: 'ruin-2',
    biome: 'ruin',
    floor: 2,
    name: '幽蓝骨窖',
    tagline: '蓝焰照不亮窖底，只照出骨头的轮廓',
    accent: 0x8fd0e8,
    accentCss: RUIN_COLORS,
    floorTint: 0xd8ecff,
    wallTint: 0xd8ecff,
    propTint: 0xd8ecff,
    shadow: 0x02050a,
    motes: [0x8fd0e8, 0xe8e8ee],
    decals: ['decal-bone', 'decal-rune', 'decal-crack'],
    surface: 'stone',
    ambience: 'cryptdrip',
    ambientInterval: [2.4, 5.8],
    feature: 'crypt',
    pal: {
      floorBase: '#171d2a', floorJoint: '#0f141e', floorSeam: '#0a0e16',
      floorSpeckA: '#232c3d', floorSpeckB: '#2f3a50', markA: '#8fd0e8', markB: '#d8d0b2',
      wallBase: '#0c111a', stoneA: '#232c3d', stoneB: '#1e2635',
      wallLight: '#35435c', wallDark: '#141b26', mortar: '#070b12',
      topBase: '#3a4d68', topLight: '#5b779b', topDark: '#2a3950',
    },
  },
  {
    id: 'ruin-3',
    biome: 'ruin',
    floor: 3,
    name: '千碑长厅',
    tagline: '每块碑都刻着同一句警告，字迹却各自不同',
    accent: 0xb9a0ff,
    accentCss: '#b9a0ff',
    floorTint: 0xe8ddff,
    wallTint: 0xe8ddff,
    propTint: 0xe8ddff,
    shadow: 0x05030a,
    motes: [0xb9a0ff, 0xd8d0b2],
    decals: ['decal-rune', 'decal-bone', 'decal-crack'],
    surface: 'stone',
    ambience: 'stelehum',
    ambientInterval: [3.2, 7.0],
    feature: 'stele',
    pal: {
      floorBase: '#201d2a', floorJoint: '#16131e', floorSeam: '#100d16',
      floorSpeckA: '#302b3f', floorSpeckB: '#423a58', markA: '#b9a0ff', markB: '#d8d0b2',
      wallBase: '#120f19', stoneA: '#2c273c', stoneB: '#272236',
      wallLight: '#443b60', wallDark: '#1b1726', mortar: '#0a0810',
      topBase: '#4a4166', topLight: '#6e6091', topDark: '#352d4a',
    },
  },
  {
    id: 'ruin-4',
    biome: 'ruin',
    floor: 4,
    name: '鬼市冥街',
    tagline: '摊主不收活人的钱，只收未说完的话',
    accent: 0x8fffd0,
    accentCss: '#8fffd0',
    floorTint: 0xdcfff2,
    wallTint: 0xdcfff2,
    propTint: 0xdcfff2,
    shadow: 0x020806,
    motes: [0x8fffd0, 0xe0b85a],
    decals: ['decal-rune', 'decal-moss', 'decal-bone'],
    surface: 'stone',
    ambience: 'ghostmarket',
    ambientInterval: [2.6, 6.0],
    feature: 'market',
    pal: {
      floorBase: '#18201f', floorJoint: '#101817', floorSeam: '#0a1110',
      floorSpeckA: '#263a35', floorSpeckB: '#344c45', markA: '#8fffd0', markB: '#e0b85a',
      wallBase: '#0b1413', stoneA: '#22332f', stoneB: '#1d2c29',
      wallLight: '#355249', wallDark: '#14211e', mortar: '#06100e',
      topBase: '#3c5c52', topLight: '#5a8174', topDark: '#2a453d',
    },
  },
  {
    id: 'ruin-5',
    biome: 'ruin',
    floor: 5,
    name: '王陵深座',
    tagline: '金线在王座上呼吸，沉睡者仍握着权柄',
    accent: 0xffd27a,
    accentCss: '#ffd27a',
    floorTint: 0xffeccf,
    wallTint: 0xffeccf,
    propTint: 0xffeccf,
    shadow: 0x06030b,
    motes: [0xffd27a, 0xb9a0ff],
    decals: ['decal-rune', 'decal-bone', 'decal-ember'],
    surface: 'stone',
    ambience: 'royaldrone',
    ambientInterval: [4.2, 9.0],
    feature: 'royal',
    pal: {
      floorBase: '#241c30', floorJoint: '#191221', floorSeam: '#120c19',
      floorSpeckA: '#352846', floorSpeckB: '#49365f', markA: '#ffd27a', markB: '#9a7dff',
      wallBase: '#130d1b', stoneA: '#332642', stoneB: '#2c203a',
      wallLight: '#4c3a63', wallDark: '#21172c', mortar: '#0a0610',
      topBase: '#533f6e', topLight: '#7d61a3', topDark: '#3a2b4f',
    },
  },
  {
    id: 'forge-1',
    biome: 'forge',
    floor: 1,
    name: '焦土熔道',
    tagline: '焦土仍有温度，裂隙里渗出橙红的光',
    accent: 0xff8a4a,
    accentCss: FORGE_COLORS,
    floorTint: 0xffffff,
    wallTint: 0xffffff,
    propTint: 0xffd6bd,
    shadow: 0x0b0504,
    motes: [0xff8a4a, 0xffe36b],
    decals: ['decal-crack', 'decal-ember'],
    surface: 'ash',
    ambience: 'embercrackle',
    ambientInterval: [2.6, 6.0],
    feature: 'slag',
    pal: {
      floorBase: '#201613', floorJoint: '#150d0b', floorSeam: '#120c0a',
      floorSpeckA: '#2a1d18', floorSpeckB: '#382821', markA: '#c0451c', markB: '#ff8a3d',
      wallBase: '#160f0d', stoneA: '#2a1d18', stoneB: '#241813',
      wallLight: '#412b22', wallDark: '#33231d', mortar: '#0e0908',
      topBase: '#5a382a', topLight: '#7d4a34', topDark: '#3d2a21',
    },
  },
  {
    id: 'forge-2',
    biome: 'forge',
    floor: 2,
    name: '灰烬风廊',
    tagline: '热风卷着灰，远处的风箱像在喘息',
    accent: 0xd9b26a,
    accentCss: '#d9b26a',
    floorTint: 0xfff0d8,
    wallTint: 0xfff0d8,
    propTint: 0xfff0d8,
    shadow: 0x080707,
    motes: [0xcfc4b4, 0xffb066],
    decals: ['decal-ember', 'decal-crack'],
    surface: 'ash',
    ambience: 'ashgust',
    ambientInterval: [3.4, 7.8],
    feature: 'gust',
    pal: {
      floorBase: '#252320', floorJoint: '#1b1917', floorSeam: '#141211',
      floorSpeckA: '#34302b', floorSpeckB: '#46413a', markA: '#d9b26a', markB: '#8c8678',
      wallBase: '#151311', stoneA: '#302c28', stoneB: '#2a2723',
      wallLight: '#484039', wallDark: '#221f1c', mortar: '#0c0b0a',
      topBase: '#51463d', topLight: '#756555', topDark: '#393029',
    },
  },
  {
    id: 'forge-3',
    biome: 'forge',
    floor: 3,
    name: '赤铁铸厅',
    tagline: '赤铁在锻锤下呻吟，火星像短命的星群',
    accent: 0xff9a62,
    accentCss: '#ff9a62',
    floorTint: 0xffe6d8,
    wallTint: 0xffe6d8,
    propTint: 0xffe6d8,
    shadow: 0x0a0403,
    motes: [0xff9a62, 0x9aa0aa],
    decals: ['decal-ember', 'decal-crack', 'decal-rune'],
    surface: 'metal',
    ambience: 'forgeclang',
    ambientInterval: [2.2, 5.4],
    feature: 'rivet',
    pal: {
      floorBase: '#2a1a18', floorJoint: '#1e1211', floorSeam: '#160d0c',
      floorSpeckA: '#3d2420', floorSpeckB: '#5c322a', markA: '#ff9a62', markB: '#9aa0aa',
      wallBase: '#170e0d', stoneA: '#32201d', stoneB: '#2b1c19',
      wallLight: '#51322c', wallDark: '#241614', mortar: '#0e0807',
      topBase: '#5f3a30', topLight: '#8a5646', topDark: '#432a23',
    },
  },
  {
    id: 'forge-4',
    biome: 'forge',
    floor: 4,
    name: '熔渣黑市',
    tagline: '铁面摊主把熔渣炼成货币，也炼成谎言',
    accent: 0x9fe86a,
    accentCss: '#9fe86a',
    floorTint: 0xe8ffe0,
    wallTint: 0xe8ffe0,
    propTint: 0xe8ffe0,
    shadow: 0x020402,
    motes: [0x9fe86a, 0xffb066],
    decals: ['decal-ember', 'decal-crack', 'decal-rune'],
    surface: 'metal',
    ambience: 'blackmarket',
    ambientInterval: [2.4, 5.8],
    feature: 'gear',
    pal: {
      floorBase: '#1b1f1c', floorJoint: '#121613', floorSeam: '#0d100e',
      floorSpeckA: '#28302a', floorSpeckB: '#374438', markA: '#9fe86a', markB: '#ffb066',
      wallBase: '#0d110e', stoneA: '#242b25', stoneB: '#1f2620',
      wallLight: '#38463a', wallDark: '#171d18', mortar: '#060906',
      topBase: '#354236', topLight: '#546853', topDark: '#253028',
    },
  },
  {
    id: 'forge-5',
    biome: 'forge',
    floor: 5,
    name: '熔心王座',
    tagline: '地心的脉搏在王座下回响，每一次都是最后一拍',
    accent: 0xffe36b,
    accentCss: '#ffe36b',
    floorTint: 0xffe2c8,
    wallTint: 0xffe2c8,
    propTint: 0xffe2c8,
    shadow: 0x0c0302,
    motes: [0xffe36b, 0xff6b4a],
    decals: ['decal-ember', 'decal-crack', 'decal-rune'],
    surface: 'metal',
    ambience: 'corepulse',
    ambientInterval: [3.0, 6.6],
    feature: 'core',
    pal: {
      floorBase: '#2b1614', floorJoint: '#1e0e0d', floorSeam: '#160908',
      floorSpeckA: '#42211c', floorSpeckB: '#663024', markA: '#ffe36b', markB: '#ff6b4a',
      wallBase: '#180b0a', stoneA: '#38201b', stoneB: '#301b17',
      wallLight: '#5a2f25', wallDark: '#261310', mortar: '#100606',
      topBase: '#68392c', topLight: '#9c5a42', topDark: '#47281f',
    },
  },
];

export const MAP_STYLE_BY_ID: Record<string, MapStyle> = Object.fromEntries(
  MAP_STYLES.map((style) => [style.id, style]),
);

export function mapStyleFor(biome: string | undefined, floor: number | undefined): MapStyle {
  const safeBiome: MapBiome = biome === 'ruin' || biome === 'forge' ? biome : 'moss';
  const safeFloor = Math.max(1, Math.min(5, Math.floor(floor ?? 1)));
  return MAP_STYLE_BY_ID[`${safeBiome}-${safeFloor}`] ?? MAP_STYLES[0];
}

export function mapStyleId(biome: string | undefined, floor: number | undefined): string {
  return mapStyleFor(biome, floor).id;
}