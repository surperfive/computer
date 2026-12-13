/**
 * Exact physical coordinate system & hard-surface dimensional specification
 * for the AIGC Workstation 1985 retro desktop computer, derived directly from
 * the 3-view orthographic blueprint (Front, Right Side, Back).
 *
 * Units: 1 Three.js unit = 10 cm (decimeter), centered on X = 0, grounded at Y = 0.
 * +X = Right (viewer's right in Front View)
 * +Y = Up
 * +Z = Front (toward user / keyboard side)
 */

export type CameraPresetId =
  | 'hero'
  | 'front'
  | 'side'
  | 'back'
  | 'rearIO'
  | 'crt'
  | 'diskBox';

export type ShadingMode = 'pbr' | 'clay' | 'wireframe';

export type StudioLightingMode = 'blueprint' | 'studioDark' | 'warmDesk';

export type PatinaPreset = 'aged1985' | 'mint1985' | 'heavyWear';

export type TextureSourceMode = 'atlas' | 'procedural';

/**
 * Normalized [0..1] crop boxes for the user-provided 3-view texture atlas (/assets/aistudio/image_51dec137.png).
 */
export const ATLAS_CROP_REGIONS = {
  // Clean weathered ABS panel interior with warm yellowing & subtle patina (zero vents/notches)
  absChassisClean: { x: 0.440, y: 0.525, w: 0.165, h: 0.115 },
  // Left side panel clean weathered interior with warm patina & subtle scuffs (zero perforated holes)
  absSideWeathered: { x: 0.120, y: 0.510, w: 0.185, h: 0.120 },
  // Monitor side taper & grime swatch
  absMonitorSide: { x: 0.470, y: 0.088, w: 0.085, h: 0.130 },
  // Rear galvanized steel swatch (clean top-right PSU brushed steel surface, zero slots/screws)
  steelRearSample: { x: 0.932, y: 0.392, w: 0.034, h: 0.085 },
  // Keyboard alpha (spacebar) & modifier keycap clean unprinted plastic swatches
  keycapAlphaSample: { x: 0.170, y: 0.910, w: 0.120, h: 0.018 },
  keycapModSample: { x: 0.422, y: 0.908, w: 0.022, h: 0.016 },
  // Monitor rear IBM spec sticker base tone
  rearStickerTone: { x: 0.798, y: 0.135, w: 0.072, h: 0.058 },
} as const;

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
  orthographicAligned: boolean;
}

export interface ExplodedOffsets {
  monitorBezel: Vec3Tuple;
  crtGlass: Vec3Tuple;
  monitorShell: Vec3Tuple;
  monitorStand: Vec3Tuple;
  desktopTopCover: Vec3Tuple;
  desktopFrontBezel: Vec3Tuple;
  desktopRearPanel: Vec3Tuple;
  desktopBase: Vec3Tuple;
  keyboard: Vec3Tuple;
  diskStorage: Vec3Tuple;
  cables: Vec3Tuple;
}

export const WORKSTATION_DIMS = {
  // Desktop Chassis (grounded via rubber feet at Y = 0)
  footHeight: 0.14,
  footRadius: 0.16,
  desktop: {
    width: 5.0,        // 50 cm wide
    height: 1.82,      // 18.2 cm tall body
    depth: 3.65,       // 36.5 cm deep
    chinOutset: 0.34,  // Angled lower front lip protrusion visible in Side View
    bevel: 0.06,
    baseY: 0.14,       // Sits directly on top of rubber feet
    centerZ: -0.25,    // Slightly behind origin so keyboard sits nicely in front
  },

  // Swivel Pedestal Stand (rests flush on top of desktop chassis)
  stand: {
    baseWidth: 2.8,
    baseDepth: 2.35,
    baseHeight: 0.16,
    neckWidth: 2.1,
    neckDepth: 1.95,
    neckHeight: 0.42,
    baseY: 0.14 + 1.82, // 1.96 — flush on top of desktop
    centerZ: -0.35,
  },

  // CRT Monitor Assembly (sits directly on swivel stand, strictly narrower than 5.00 desktop base)
  monitor: {
    width: 4.78,       // 47.8 cm wide bezel (< 50 cm desktop base)
    height: 4.04,      // 40.4 cm tall bezel
    screenWidth: 4.16, // Enlarged 87% width visible CRT aperture
    screenHeight: 3.04,// Enlarged 75% height visible CRT aperture
    screenOffsetY: 0.10, // Vertical screen offset relative to monitor center
    frontDepth: 0.92,  // Thick front bezel block (Side View)
    rearMidDepth: 1.25,// First rear taper segment
    rearBackDepth: 1.38,// Rear CRT tube housing
    rearBackWidth: 3.30,
    rearBackHeight: 2.76,
    bevel: 0.08,
    baseY: 0.14 + 1.82 + 0.16 + 0.34, // 2.46 — slightly nested into swivel collar
    frontFaceZ: 1.48,  // Aligned right over desktop front plane
  },

  // Retro Mechanical Keyboard (grounded at Y = 0 in front of desktop)
  keyboard: {
    width: 5.25,       // Slightly wider than desktop as seen in Front View
    depth: 2.02,       // 20.2 cm deep
    rearHeight: 0.54,  // Sloped wedge rear height
    frontHeight: 0.24, // Sloped wedge front lip height
    footHeight: 0.06,
    centerZ: 3.08,     // Clear of angled desktop front chin with realistic desk gap
    slopeAngleRad: Math.atan2(0.54 - 0.24, 2.02),
  },

  // External Enlarged Two-Tier IBM AIGC Disk Storage Tower (grounded at Y = 0, forward beside keyboard right flank)
  diskStorage: {
    width: 3.62,       // Upright two-tier flight-case tower proportions (height > width)
    height: 4.12,      // Elongated vertical silhouette with two tall stacked bays (DSK-01..10 & DSK-11..20)
    depth: 2.12,       // Deep bay housing for recessed cartridge slide
    footHeight: 0.12,  // 4 dark rubber corner feet grounded at Y = 0
    footRadius: 0.16,
    baseY: 0.12,       // Sits flush on rubber feet
    centerX: 4.95,     // Left wall at +3.14 -> clean corridor from desktop (+2.50) and keyboard (+2.625)
    centerZ: 1.98,     // Forward near keyboard right region (Z: +0.92 .. +3.04)
  },
} as const;

export type PortfolioChapterCode = '00' | '01' | '02' | '03';

export interface DiskCartridgeSpec {
  index: number;
  slotCode: string;
  chapterCode: PortfolioChapterCode;
  pageRef: string;
  title: string;
  shortLabel: string;
  previewImage: string;
  previewPages: readonly string[];
  spineTopHex: string;
  spineMidHex: string;
  spineBotHex: string;
  textHex: string;
  buttonHex: string;
  hasHeaderBand?: boolean;
}

/**
 * 20 vertical AIGC data cartridges across two stacked bays, mapped to ZRH's 2026 Portfolio PDF (240 DPI):
 * - Slots 0..9 (DSK-01..10): Upper Tier — Ch.00 Mini Program (01–04), Ch.01 AI Video (05–08), Ch.02 Start (09–10)
 * - Slots 10..19 (DSK-11..20): Lower Tier — Ch.02 Image Gen & E-com (11–16), Ch.03 Practical & LoRA (17–20)
 */
export const DISK_CARTRIDGES: readonly DiskCartridgeSpec[] = [
  {
    index: 0,
    slotCode: 'DSK-01',
    chapterCode: '00',
    pageRef: '/01–04',
    title: 'AI小程序 · 提示词与重绘',
    shortLabel: '提示词重绘',
    previewImage: '/assets/portfolio/page-05.jpg',
    previewPages: [
      '/assets/portfolio/page-03.jpg',
      '/assets/portfolio/page-04.jpg',
      '/assets/portfolio/page-05.jpg',
      '/assets/portfolio/page-06.jpg',
    ],
    spineTopHex: '#B7D868',
    spineMidHex: '#D9EB9B',
    spineBotHex: '#8FB547',
    textHex: '#181E10',
    buttonHex: '#A6D638',
    hasHeaderBand: true,
  },
  {
    index: 1,
    slotCode: 'DSK-02',
    chapterCode: '00',
    pageRef: '/05–09',
    title: 'AI小程序 · IP与61枚图标',
    shortLabel: 'IP与图标',
    previewImage: '/assets/portfolio/page-07.jpg',
    previewPages: [
      '/assets/portfolio/page-07.jpg',
      '/assets/portfolio/page-08.jpg',
      '/assets/portfolio/page-09.jpg',
      '/assets/portfolio/page-10.jpg',
      '/assets/portfolio/page-11.jpg',
    ],
    spineTopHex: '#C8DE8E',
    spineMidHex: '#E3EDB8',
    spineBotHex: '#9DBE62',
    textHex: '#1B2112',
    buttonHex: '#C8DF84',
  },
  {
    index: 2,
    slotCode: 'DSK-03',
    chapterCode: '00',
    pageRef: '/10–13',
    title: 'AI小程序 · 动效与UI规范',
    shortLabel: '动效与规范',
    previewImage: '/assets/portfolio/page-12.jpg',
    previewPages: [
      '/assets/portfolio/page-12.jpg',
      '/assets/portfolio/page-13.jpg',
      '/assets/portfolio/page-14.jpg',
      '/assets/portfolio/page-15.jpg',
    ],
    spineTopHex: '#BBD19A',
    spineMidHex: '#D8E5C0',
    spineBotHex: '#8FA874',
    textHex: '#192116',
    buttonHex: '#9AB874',
  },
  {
    index: 3,
    slotCode: 'DSK-04',
    chapterCode: '00',
    pageRef: '/14–16',
    title: 'AI小程序 · 成品与IP周边',
    shortLabel: '成品与周边',
    previewImage: '/assets/portfolio/page-16.jpg',
    previewPages: [
      '/assets/portfolio/page-16.jpg',
      '/assets/portfolio/page-17.jpg',
      '/assets/portfolio/page-18.jpg',
    ],
    spineTopHex: '#A9C88B',
    spineMidHex: '#CBE0B4',
    spineBotHex: '#7D9E63',
    textHex: '#172013',
    buttonHex: '#4E6B47',
  },
  {
    index: 4,
    slotCode: 'DSK-05',
    chapterCode: '01',
    pageRef: '/17',
    title: 'AI视频素材 ① · 特效Alpha',
    shortLabel: '特效Alpha',
    previewImage: '/assets/portfolio/page-19.jpg',
    previewPages: ['/assets/portfolio/page-19.jpg'],
    spineTopHex: '#E87F3A',
    spineMidHex: '#F2A365',
    spineBotHex: '#C95E21',
    textHex: '#241309',
    buttonHex: '#E26C29',
    hasHeaderBand: true,
  },
  {
    index: 5,
    slotCode: 'DSK-06',
    chapterCode: '01',
    pageRef: '/18',
    title: 'AI视频素材 ② · 礼物Alpha',
    shortLabel: '礼物Alpha',
    previewImage: '/assets/portfolio/page-20.jpg',
    previewPages: ['/assets/portfolio/page-20.jpg'],
    spineTopHex: '#E69B4C',
    spineMidHex: '#F2BE7E',
    spineBotHex: '#C97B30',
    textHex: '#24180B',
    buttonHex: '#DF9240',
  },
  {
    index: 6,
    slotCode: 'DSK-07',
    chapterCode: '01',
    pageRef: '/19',
    title: 'AI短剧视频 · 竖屏三部曲',
    shortLabel: 'AI短剧',
    previewImage: '/assets/portfolio/page-21.jpg',
    previewPages: ['/assets/portfolio/page-21.jpg'],
    spineTopHex: '#DFAD58',
    spineMidHex: '#EECA84',
    spineBotHex: '#BF8B38',
    textHex: '#231A0B',
    buttonHex: '#D7A049',
  },
  {
    index: 7,
    slotCode: 'DSK-08',
    chapterCode: '01',
    pageRef: '/20',
    title: 'AI电商视频 · 剧情带货特写',
    shortLabel: '电商带货',
    previewImage: '/assets/portfolio/page-22.jpg',
    previewPages: ['/assets/portfolio/page-22.jpg'],
    spineTopHex: '#D8B772',
    spineMidHex: '#E8CFA0',
    spineBotHex: '#B6924E',
    textHex: '#231D10',
    buttonHex: '#C9A45A',
  },
  {
    index: 8,
    slotCode: 'DSK-09',
    chapterCode: '02',
    pageRef: '/21–24',
    title: '蓝鲸商枢 · B端后台系统',
    shortLabel: '蓝鲸商枢',
    previewImage: '/assets/portfolio/page-23.jpg',
    previewPages: [
      '/assets/portfolio/page-23.jpg',
      '/assets/portfolio/page-24.jpg',
      '/assets/portfolio/page-25.jpg',
      '/assets/portfolio/page-26.jpg',
    ],
    spineTopHex: '#7DA8CC',
    spineMidHex: '#ACC8E0',
    spineBotHex: '#5982A8',
    textHex: '#12202E',
    buttonHex: '#3A6EA5',
    hasHeaderBand: true,
  },
  {
    index: 9,
    slotCode: 'DSK-10',
    chapterCode: '02',
    pageRef: '/25',
    title: '电商详情页 · ZRH品牌',
    shortLabel: '电商详情页',
    previewImage: '/assets/portfolio/page-27.jpg',
    previewPages: ['/assets/portfolio/page-27.jpg'],
    spineTopHex: '#84B9B3',
    spineMidHex: '#AED4CF',
    spineBotHex: '#5F9690',
    textHex: '#132422',
    buttonHex: '#639C95',
  },
  {
    index: 10,
    slotCode: 'DSK-11',
    chapterCode: '02',
    pageRef: '/26',
    title: '全套VI品牌 · ZRH COFFEE',
    shortLabel: 'ZRH咖啡VI',
    previewImage: '/assets/portfolio/page-28.jpg',
    previewPages: ['/assets/portfolio/page-28.jpg'],
    spineTopHex: '#7A99C7',
    spineMidHex: '#E7CC6E',
    spineBotHex: '#4E6E9E',
    textHex: '#161F2D',
    buttonHex: '#2C56A0',
  },
  {
    index: 11,
    slotCode: 'DSK-12',
    chapterCode: '02',
    pageRef: '/27',
    title: '多风格海报 · 跨场景生图',
    shortLabel: '多风格海报',
    previewImage: '/assets/portfolio/page-29.jpg',
    previewPages: ['/assets/portfolio/page-29.jpg'],
    spineTopHex: '#92B8C2',
    spineMidHex: '#BDD7DE',
    spineBotHex: '#6B939E',
    textHex: '#152328',
    buttonHex: '#7EA8B2',
  },
  {
    index: 12,
    slotCode: 'DSK-13',
    chapterCode: '02',
    pageRef: '/28',
    title: '多风格插画 · 叙事绘本风',
    shortLabel: '多风格插画',
    previewImage: '/assets/portfolio/page-30.jpg',
    previewPages: ['/assets/portfolio/page-30.jpg'],
    spineTopHex: '#9ABBA6',
    spineMidHex: '#C2DACB',
    spineBotHex: '#749882',
    textHex: '#15241B',
    buttonHex: '#779F87',
  },
  {
    index: 13,
    slotCode: 'DSK-14',
    chapterCode: '02',
    pageRef: '/29',
    title: '风格PPT · AIGC年终报告',
    shortLabel: 'AIGC年终PPT',
    previewImage: '/assets/portfolio/page-31.jpg',
    previewPages: ['/assets/portfolio/page-31.jpg'],
    spineTopHex: '#C8D0B8',
    spineMidHex: '#E2E7D6',
    spineBotHex: '#9EA88E',
    textHex: '#1D2018',
    buttonHex: '#C7D39B',
  },
  {
    index: 14,
    slotCode: 'DSK-15',
    chapterCode: '02',
    pageRef: '/30',
    title: '展会视觉 · 科技创意节',
    shortLabel: '科技创意节',
    previewImage: '/assets/portfolio/page-32.jpg',
    previewPages: ['/assets/portfolio/page-32.jpg'],
    spineTopHex: '#8E99C7',
    spineMidHex: '#B7C0E0',
    spineBotHex: '#6974A3',
    textHex: '#161B2E',
    buttonHex: '#5968A8',
  },
  {
    index: 15,
    slotCode: 'DSK-16',
    chapterCode: '02',
    pageRef: '/31–32',
    title: '多打光产品图 & 耳机详情页',
    shortLabel: '耳机详情页',
    previewImage: '/assets/portfolio/page-34.jpg',
    previewPages: ['/assets/portfolio/page-33.jpg', '/assets/portfolio/page-34.jpg'],
    spineTopHex: '#9AA8B5',
    spineMidHex: '#C5CFD8',
    spineBotHex: '#738291',
    textHex: '#182026',
    buttonHex: '#556675',
  },
  {
    index: 16,
    slotCode: 'DSK-17',
    chapterCode: '03',
    pageRef: '/33',
    title: '2024不可里予 · 武林大会',
    shortLabel: '武林大会',
    previewImage: '/assets/portfolio/page-35.jpg',
    previewPages: ['/assets/portfolio/page-35.jpg'],
    spineTopHex: '#D88D6A',
    spineMidHex: '#E8B398',
    spineBotHex: '#B66A48',
    textHex: '#26150E',
    buttonHex: '#C96D49',
    hasHeaderBand: true,
  },
  {
    index: 17,
    slotCode: 'DSK-18',
    chapterCode: '03',
    pageRef: '/34–35',
    title: '蔓越莓音乐节 & 欢乐冰雪周',
    shortLabel: '音乐节冰雪',
    previewImage: '/assets/portfolio/page-36.jpg',
    previewPages: ['/assets/portfolio/page-36.jpg', '/assets/portfolio/page-37.jpg'],
    spineTopHex: '#D397A8',
    spineMidHex: '#E6BCC8',
    spineBotHex: '#B07084',
    textHex: '#26141B',
    buttonHex: '#BA6D83',
  },
  {
    index: 18,
    slotCode: 'DSK-19',
    chapterCode: '03',
    pageRef: '/36–37',
    title: 'LOGO提案 & 数贸会50页手册',
    shortLabel: '数贸会手册',
    previewImage: '/assets/portfolio/page-39.jpg',
    previewPages: ['/assets/portfolio/page-38.jpg', '/assets/portfolio/page-39.jpg'],
    spineTopHex: '#D9BC7A',
    spineMidHex: '#EBDAAC',
    spineBotHex: '#B89752',
    textHex: '#241C0D',
    buttonHex: '#C9A457',
  },
  {
    index: 19,
    slotCode: 'DSK-20',
    chapterCode: '03',
    pageRef: '/38–40',
    title: '三大风格 LoRA 模型训练',
    shortLabel: 'LoRA训练',
    previewImage: '/assets/portfolio/page-40.jpg',
    previewPages: [
      '/assets/portfolio/page-40.jpg',
      '/assets/portfolio/page-41.jpg',
      '/assets/portfolio/page-42.jpg',
    ],
    spineTopHex: '#C7A987',
    spineMidHex: '#DFC9AE',
    spineBotHex: '#9E7F5D',
    textHex: '#221A12',
    buttonHex: '#8C6848',
  },
] as const;

/**
 * Exact anchor coordinates for the physical cables connecting Monitor, Keyboard, and Disk Storage.
 */
export const CABLE_ANCHORS = {
  // Thick black monitor power/video cable: monitor lower-rear -> desktop rear-left socket
  monitorStart: {
    x: 0.18,
    y: WORKSTATION_DIMS.monitor.baseY + 0.28,
    z: WORKSTATION_DIMS.monitor.frontFaceZ - (WORKSTATION_DIMS.monitor.frontDepth + WORKSTATION_DIMS.monitor.rearMidDepth + 0.42),
  },
  desktopPowerSocket: {
    x: 1.62, // Viewer's left in Back View (+X in world space!)
    y: WORKSTATION_DIMS.desktop.baseY + 0.36,
    z: WORKSTATION_DIMS.desktop.centerZ - WORKSTATION_DIMS.desktop.depth / 2 - 0.04,
  },
  // Beige coiled keyboard cable: keyboard rear right (in Back View = -X) -> desktop rear DIN port
  keyboardExit: {
    x: -1.85, // Viewer's right in Back View (-X in world space!)
    y: WORKSTATION_DIMS.keyboard.footHeight + 0.18,
    z: WORKSTATION_DIMS.keyboard.centerZ - WORKSTATION_DIMS.keyboard.depth / 2 - 0.02,
  },
  desktopKeyboardPort: {
    x: -0.45, // Right of center in Back View (-X in world space)
    y: WORKSTATION_DIMS.desktop.baseY + 0.38,
    z: WORKSTATION_DIMS.desktop.centerZ - WORKSTATION_DIMS.desktop.depth / 2 - 0.04,
  },
  // Heavy shielded DB-25 data cable: Disk Storage rear "TO WORKSTATION" -> Desktop rear Magenta DB-25 port
  diskBoxPort: {
    x: WORKSTATION_DIMS.diskStorage.centerX,
    y: WORKSTATION_DIMS.diskStorage.baseY + 0.50,
    z: WORKSTATION_DIMS.diskStorage.centerZ - WORKSTATION_DIMS.diskStorage.depth / 2 - 0.06,
  },
  desktopDiskPort: {
    x: 0.95, // Magenta DB-25 Parallel/SCSI port on Desktop rear bulkhead
    y: WORKSTATION_DIMS.desktop.baseY + 0.62,
    z: WORKSTATION_DIMS.desktop.centerZ - WORKSTATION_DIMS.desktop.depth / 2 - 0.08,
  },
} as const;

/**
 * Collision-free spline for the coiled keyboard cord: exits straight from the keyboard rear,
 * clears the -X chassis wall (x <= -2.86, outside -2.52) and rear expansion cage (z <= -2.52),
 * and enters the rear DIN socket cleanly without clipping any geometry.
 */
export const KEYBOARD_CORD_SPINE: Vec3Tuple[] = [
  CABLE_ANCHORS.keyboardExit,
  { x: -2.35, y: 0.17, z: 1.96 },
  { x: -2.86, y: 0.17, z: 1.85 },
  { x: -2.90, y: 0.19, z: 0.35 },
  { x: -2.88, y: 0.21, z: -1.85 },
  { x: -2.42, y: 0.24, z: -2.56 },
  { x: -0.92, y: 0.36, z: -2.52 },
  CABLE_ANCHORS.desktopKeyboardPort,
];

/**
 * Collision-free shielded DB-25 trunk cable spline connecting the forward Disk Storage Tower
 * ("TO WORKSTATION") down along the desk corridor (x = 2.82 between Desktop +2.50 and Disk Box +3.14)
 * and around the rear-right corner to the Desktop PC's rear DB-25 interface port.
 */
export const DISK_BOX_CABLE_SPINE: Vec3Tuple[] = [
  CABLE_ANCHORS.diskBoxPort,
  { x: WORKSTATION_DIMS.diskStorage.centerX, y: 0.42, z: 0.42 },
  { x: 3.92, y: 0.16, z: 0.22 },
  { x: 2.82, y: 0.10, z: -0.25 },
  { x: 2.82, y: 0.10, z: -1.65 },
  { x: 2.48, y: 0.18, z: -2.48 },
  { x: 1.48, y: 0.45, z: -2.54 },
  { x: 0.96, y: 0.72, z: -2.44 },
  CABLE_ANCHORS.desktopDiskPort,
];

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  hero: {
    id: 'hero',
    label: '作品集主视角',
    shortLabel: '首页视角',
    position: { x: 6.7, y: 3.45, z: 22.0 },
    target: { x: 4.95, y: 2.55, z: 0.8 },
    fov: 31,
    orthographicAligned: false,
  },
  front: {
    id: 'front',
    label: '前视图 (Front)',
    shortLabel: '前视图',
    position: { x: 1.75, y: 2.75, z: 19.6 },
    target: { x: 1.75, y: 2.65, z: 0.8 },
    fov: 30,
    orthographicAligned: true,
  },
  side: {
    id: 'side',
    label: '右侧视图 (Side)',
    shortLabel: '右侧视图',
    position: { x: 20.4, y: 2.75, z: 0.9 },
    target: { x: 1.75, y: 2.65, z: 0.9 },
    fov: 30,
    orthographicAligned: true,
  },
  back: {
    id: 'back',
    label: '后视图 (Back)',
    shortLabel: '后视图',
    position: { x: 1.75, y: 2.75, z: -19.6 },
    target: { x: 1.75, y: 2.65, z: 0.5 },
    fov: 30,
    orthographicAligned: true,
  },
  rearIO: {
    id: 'rearIO',
    label: '背部连线特写',
    shortLabel: '接口特写',
    position: { x: 3.1, y: 2.4, z: -9.8 },
    target: { x: 2.5, y: 1.2, z: -0.9 },
    fov: 34,
    orthographicAligned: false,
  },
  crt: {
    id: 'crt',
    label: 'CRT 屏幕特写',
    shortLabel: '屏幕特写',
    position: { x: 1.32, y: 4.50, z: 11.65 },
    target: { x: 1.32, y: 4.50, z: 1.48 },
    fov: 26,
    orthographicAligned: false,
  },
  diskBox: {
    id: 'diskBox',
    label: '磁盘箱特写',
    shortLabel: '磁盘箱',
    position: { x: 6.75, y: 2.25, z: 13.8 },
    target: { x: 6.60, y: 2.15, z: 2.05 },
    fov: 30,
    orthographicAligned: false,
  },
};

/**
 * Maximum polar angle allowed for OrbitControls.
 * Slightly exceeds Math.PI / 2 (90°) so dead-level presets like `crt`, `front`, `side`, `back`,
 * and `diskBox` never get clamped back upwards by OrbitControls.update(), ensuring camera
 * transitions converge deterministically.
 */
export const MAX_ORBIT_POLAR_ANGLE = Math.PI * 0.505;

export type ViewportLayoutMode = 'split' | 'stacked';

export interface ResponsiveCameraFraming {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
}

/**
 * Determines whether overlays sit beside the 3D workstation ('split') or stack cleanly
 * beneath it ('stacked') so typography and 3D hardware never overlap.
 */
export function getViewportLayoutMode(width: number, height: number): ViewportLayoutMode {
  if (width <= 0 || height <= 0) return 'split';
  const aspect = width / height;
  return width < 900 || aspect < 1.12 ? 'stacked' : 'split';
}

/**
 * Computes aspect-aware camera position, target, and FOV for any viewport size.
 * - Wide desktop (>= 16:10, >= 1200px): preserves exact tuned CAMERA_PRESETS framing.
 * - Narrower landscape ('split'): smoothly pulls camera back and shifts target X rightwards
 *   so the 3D model remains strictly in the left zone clear of right-side overlays.
 * - Narrow / portrait ('stacked'): centers the active subject horizontally in the upper half
 *   of the viewport so bottom editorial panels sit cleanly below the 3D hardware.
 */
export function computeResponsiveCameraFraming(
  presetId: CameraPresetId,
  width: number,
  height: number,
): ResponsiveCameraFraming {
  const base = CAMERA_PRESETS[presetId];
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;
  const layoutMode = getViewportLayoutMode(safeW, safeH);

  const dx = base.position.x - base.target.x;
  const dy = base.position.y - base.target.y;
  const dz = base.position.z - base.target.z;

  if (layoutMode === 'stacked') {
    if (presetId === 'hero') {
      const fov = 32;
      const tanHalfV = Math.tan(((fov * Math.PI) / 180) * 0.5);
      // Full workstation bounds: X in [-2.63, 6.76] (center 2.06, halfW 4.70), Y in [0, 6.50] (center 3.25)
      const neededHalfW = 5.35;
      const neededHalfH = 7.75; // keeps 6.50 height inside upper ~42% of viewport
      const dist = Math.max(
        neededHalfW / (tanHalfV * aspect),
        neededHalfH / tanHalfV,
      );
      const halfH = dist * tanHalfV;
      // Place workstation vertical center (y = 3.25) near 28% from top (NDC y = +0.44)
      const targetY = 3.25 - 0.44 * halfH;
      const targetX = 2.06;
      const targetZ = 0.85;
      const baseDist = Math.hypot(dx, dy, dz) || 1;
      const scale = dist / baseDist;
      return {
        position: {
          x: targetX + dx * scale * 0.6,
          y: targetY + Math.max(0.85, dy * scale),
          z: targetZ + dz * scale,
        },
        target: { x: targetX, y: targetY, z: targetZ },
        fov,
      };
    }

    if (presetId === 'crt') {
      const fov = 26;
      const tanHalfV = Math.tan(((fov * Math.PI) / 180) * 0.5);
      // Monitor bezel bounds: X in [-2.39, 2.39], Y in [2.46, 6.50] (center 4.48), front Z = 1.48
      const neededHalfW = 2.74;
      const neededHalfH = 4.75; // keeps 4.04 bezel inside upper ~43% of viewport
      const dist = Math.max(
        neededHalfW / (tanHalfV * aspect),
        neededHalfH / tanHalfV,
      );
      const halfH = dist * tanHalfV;
      // Place monitor vertical center (4.48) around 31% from top (NDC y = +0.38)
      const targetY = 4.48 - 0.38 * halfH;
      return {
        position: { x: 0, y: targetY, z: 1.48 + dist },
        target: { x: 0, y: targetY, z: 1.48 },
        fov,
      };
    }

    if (presetId === 'diskBox') {
      const fov = 30;
      const tanHalfV = Math.tan(((fov * Math.PI) / 180) * 0.5);
      // Disk storage tower bounds: X in [3.14, 6.76] (center 4.95), Y in [0, 4.24] (center 2.12)
      const neededHalfW = 2.35;
      const neededHalfH = 5.05;
      const dist = Math.max(
        neededHalfW / (tanHalfV * aspect),
        neededHalfH / tanHalfV,
      );
      const halfH = dist * tanHalfV;
      const targetY = 2.12 - 0.42 * halfH;
      return {
        position: { x: 5.05, y: targetY + 0.12, z: 2.05 + dist },
        target: { x: 4.95, y: targetY, z: 2.05 },
        fov,
      };
    }

    // Orthographic & rear inspection presets: pull back proportionally when narrow
    const orthoScale = Math.max(1, Math.min(2.25, 1.55 / aspect));
    return {
      position: {
        x: base.target.x + dx * orthoScale,
        y: base.target.y + dy * orthoScale,
        z: base.target.z + dz * orthoScale,
      },
      target: { ...base.target },
      fov: base.fov,
    };
  }

  // Landscape 'split' layout: keep exact tuned desktop framing at >= 1.72 aspect & >= 1200px width,
  // and smoothly pull back + nudge horizontally as aspect narrows so 3D hardware never touches right overlays.
  const refAspect = presetId === 'hero' ? 1.74 : 1.72;
  const aspectRatioScale = aspect < refAspect ? refAspect / aspect : 1;
  const widthTightScale =
    safeW < 1200 ? 1 + ((1200 - safeW) / 300) * 0.08 : 1;
  const distScale = Math.min(1.68, Math.max(aspectRatioScale, widthTightScale));

  if (distScale <= 1.001) {
    return {
      position: { ...base.position },
      target: { ...base.target },
      fov: base.fov,
    };
  }

  let shiftX = 0;
  if (presetId === 'hero') {
    shiftX = 1.15 * (distScale - 1);
  } else if (presetId === 'diskBox') {
    shiftX = 0.72 * (distScale - 1);
  }

  const targetX = base.target.x + shiftX;
  const targetY = base.target.y;
  const targetZ = base.target.z;

  return {
    position: {
      x: targetX + dx * distScale,
      y: targetY + dy * distScale,
      z: targetZ + dz * distScale,
    },
    target: { x: targetX, y: targetY, z: targetZ },
    fov: base.fov,
  };
}

/**
 * Computes exploded-view displacement offsets for each hard-surface sub-assembly.
 * Normalized factor `t` in [0, 1].
 */
export function computeExplodedOffsets(t: number): ExplodedOffsets {
  const f = Math.max(0, Math.min(1, t));
  if (f === 0) {
    return {
      monitorBezel: { x: 0, y: 0, z: 0 },
      crtGlass: { x: 0, y: 0, z: 0 },
      monitorShell: { x: 0, y: 0, z: 0 },
      monitorStand: { x: 0, y: 0, z: 0 },
      desktopTopCover: { x: 0, y: 0, z: 0 },
      desktopFrontBezel: { x: 0, y: 0, z: 0 },
      desktopRearPanel: { x: 0, y: 0, z: 0 },
      desktopBase: { x: 0, y: 0, z: 0 },
      keyboard: { x: 0, y: 0, z: 0 },
      diskStorage: { x: 0, y: 0, z: 0 },
      cables: { x: 0, y: 0, z: 0 },
    };
  }
  return {
    monitorBezel: { x: 0, y: 1.35 * f, z: 1.05 * f },
    crtGlass: { x: 0, y: 1.35 * f, z: 0.35 * f },
    monitorShell: { x: 0, y: 1.35 * f, z: -0.95 * f },
    monitorStand: { x: 0, y: 0.65 * f, z: 0 },
    desktopTopCover: { x: 0, y: 0.25 * f, z: -0.25 * f },
    desktopFrontBezel: { x: 0, y: 0, z: 0.72 * f },
    desktopRearPanel: { x: 0, y: 0, z: -0.88 * f },
    desktopBase: { x: 0, y: 0, z: 0 },
    keyboard: { x: 0, y: 0, z: 1.35 * f },
    diskStorage: { x: 1.15 * f, y: 0, z: 0 },
    cables: { x: 0, y: -0.15 * f, z: -0.45 * f },
  };
}

/**
 * Generates 3D helical points along a smooth spline for the retro coiled keyboard cord.
 * Pure math utility (no Three.js runtime dependency so unit tests can inspect exact curve bounds).
 */
export function generateCoiledCordPoints(
  spinePoints: Vec3Tuple[],
  options: {
    coilStartT?: number;
    coilEndT?: number;
    turns?: number;
    coilRadius?: number;
    samples?: number;
  } = {},
): Vec3Tuple[] {
  const {
    coilStartT = 0.08,
    coilEndT = 0.90,
    turns = 36,
    coilRadius = 0.085,
    samples = 340,
  } = options;

  if (spinePoints.length < 2) {
    return [...spinePoints];
  }

  // Evaluate Catmull-Rom / piecewise smooth interpolation along spinePoints
  const sampleSpine = (t: number): Vec3Tuple => {
    const n = spinePoints.length - 1;
    const scaled = Math.max(0, Math.min(1, t)) * n;
    const idx = Math.min(Math.floor(scaled), n - 1);
    const localT = scaled - idx;

    const p0 = spinePoints[Math.max(0, idx - 1)];
    const p1 = spinePoints[idx];
    const p2 = spinePoints[Math.min(n, idx + 1)];
    const p3 = spinePoints[Math.min(n, idx + 2)];

    const t2 = localT * localT;
    const t3 = t2 * localT;

    const catmull = (v0: number, v1: number, v2: number, v3: number) =>
      0.5 *
      (2 * v1 +
        (-v0 + v2) * localT +
        (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
        (-v0 + 3 * v1 - 3 * v2 + v3) * t3);

    return {
      x: catmull(p0.x, p1.x, p2.x, p3.x),
      y: catmull(p0.y, p1.y, p2.y, p3.y),
      z: catmull(p0.z, p1.z, p2.z, p3.z),
    };
  };

  const result: Vec3Tuple[] = [];
  const eps = 1 / samples;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = sampleSpine(t);
    const pPrev = sampleSpine(Math.max(0, t - eps));
    const pNext = sampleSpine(Math.min(1, t + eps));

    // Tangent vector
    let tx = pNext.x - pPrev.x;
    let ty = pNext.y - pPrev.y;
    let tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Pick stable reference up vector not parallel to tangent
    const refX = Math.abs(ty) > 0.92 ? 1 : 0;
    const refY = Math.abs(ty) > 0.92 ? 0 : 1;
    const refZ = 0;

    // Normal = normalize(cross(tangent, ref))
    let nx = ty * refZ - tz * refY;
    let ny = tz * refX - tx * refZ;
    let nz = tx * refY - ty * refX;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    // Binormal = cross(tangent, normal)
    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;

    // Smoothly ramp coil amplitude in and out
    let envelope = 0;
    if (t >= coilStartT && t <= coilEndT) {
      const ramp = 0.04;
      const inFactor = Math.min(1, (t - coilStartT) / ramp);
      const outFactor = Math.min(1, (coilEndT - t) / ramp);
      envelope = Math.min(inFactor, outFactor);
    }

    const angle = ((t - coilStartT) / Math.max(0.001, coilEndT - coilStartT)) * turns * Math.PI * 2;
    const r = coilRadius * envelope;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    result.push({
      x: p.x + r * (nx * cosA + bx * sinA),
      y: p.y + r * (ny * cosA + by * sinA),
      z: p.z + r * (nz * cosA + bz * sinA),
    });
  }

  return result;
}

export interface LedActivityState {
  monitorGreen: number;
  powerGreen: number;
  driveAmber: number;
  turboAmber: number;
  floppyAmber: number;
}

/**
 * Deterministic multi-channel LED activity waveform simulating a running 1985 AIGC workstation:
 * - POWER & Monitor: steady green glow with subtle mains warmth
 * - DRIVE (HDD): irregular multi-frequency I/O seek bursts & rapid flicker
 * - TURBO: rhythmic compute pulse
 * - Floppy 5.25": periodic dual-flash seek checks every ~3.6s
 */
export function computeLedPulseState(
  elapsedSec: number,
  powered: boolean,
  options: { boostActive?: boolean; turboMode?: boolean } = {},
): LedActivityState {
  if (!powered) {
    return {
      monitorGreen: 0,
      powerGreen: 0,
      driveAmber: 0,
      turboAmber: 0,
      floppyAmber: 0,
    };
  }

  const t = Math.max(0, elapsedSec);
  const { boostActive = false, turboMode = false } = options;

  const monitorGreen = 0.90 + 0.06 * Math.sin(t * 1.9 + 0.7);
  const powerGreen = 0.92 + 0.05 * Math.sin(t * 2.4);

  // HDD DRIVE LED: burst window + high-frequency pseudo-random seek chatter
  const burstCycle = t % 3.4;
  const burstActive = boostActive ? 1.0 : burstCycle < 2.35 ? 1.0 : 0.14;
  const chatterRaw =
    0.48 +
    0.34 * Math.sin(t * 19.3) +
    0.26 * Math.sin(t * 31.7 + 1.4) +
    0.18 * Math.cos(t * 47.1 + 0.5);
  const chatterBinary = chatterRaw > 0.52 ? 1.0 : chatterRaw > 0.36 ? 0.45 : 0.06;
  const driveAmber = Math.max(0.05, Math.min(1.0, burstActive * chatterBinary));

  // TURBO / Compute pulse: faster bright heartbeat when Turbo is latched ON
  const pulse = 0.5 + 0.5 * Math.sin(t * (turboMode ? 8.2 : 4.4));
  const turboAmber = turboMode
    ? 0.45 + 0.55 * Math.pow(pulse, 1.5)
    : 0.28 + 0.72 * Math.pow(pulse, 2.2);

  // 5.25" Floppy drive access LED: crisp double-blink check every 3.6 seconds (or active when boosted)
  const floppyPhase = t % 3.6;
  const isFloppyBurst =
    (floppyPhase >= 0.15 && floppyPhase <= 0.34) ||
    (floppyPhase >= 0.48 && floppyPhase <= 0.68);
  const floppyAmber = isFloppyBurst ? 1.0 : 0.05;

  return {
    monitorGreen,
    powerGreen,
    driveAmber,
    turboAmber,
    floppyAmber,
  };
}

export type HardwareControlId =
  | 'monPagePrev'
  | 'monPageNext'
  | 'monSideRocker'
  | 'floppy525Latch'
  | 'desktopPowerBtn'
  | 'floppy35Eject'
  | 'tileGen'
  | 'tilePrompt'
  | 'tileWorkflow'
  | 'tileAigc'
  | 'rearPsuSwitch';

export interface CrtScreenState {
  promptText: string;
  activeRailIdx: number;
  turboMode: boolean;
  floppyMounted: boolean;
  brightnessLevel: number; // 0..3
  statusText: string;
  lastKey: string;
  keyCount: number;
  genCount: number;
  activeDiskIndex: number | null;
  activeDiskPageIndex?: number;
  activeCrtPageNumber?: number | null;
}

export const RETRO_PROMPT_PRESETS = [
  '1985 beige crt pc',
  'ibm terminal node ui',
  'retro workstation 3d',
  'galvanized steel psu',
] as const;

export const DEFAULT_CRT_SCREEN_STATE: CrtScreenState = {
  promptText: '1985 beige crt pc',
  activeRailIdx: 4,
  turboMode: false,
  floppyMounted: true,
  brightnessLevel: 1,
  statusText: 'READY',
  lastKey: '--',
  keyCount: 0,
  genCount: 0,
  activeDiskIndex: null,
  activeDiskPageIndex: 0,
  activeCrtPageNumber: null,
};

/**
 * Pure state transition for launching/ejecting an external AIGC disk cartridge.
 * Prepares the CRT display hook without overriding the screen artwork yet.
 */
export function toggleDiskSelection(state: CrtScreenState, diskIndex: number): CrtScreenState {
  if (diskIndex < 0 || diskIndex >= DISK_CARTRIDGES.length) return state;
  if (state.activeDiskIndex === diskIndex) {
    return {
      ...state,
      activeDiskIndex: null,
      activeDiskPageIndex: 0,
      activeCrtPageNumber: null,
      statusText: 'DISK EJECT',
    };
  }
  const spec = DISK_CARTRIDGES[diskIndex];
  const defaultIdx = Math.max(0, spec.previewPages.indexOf(spec.previewImage));
  return {
    ...state,
    activeDiskIndex: diskIndex,
    activeDiskPageIndex: defaultIdx,
    activeCrtPageNumber: null,
    statusText: spec.slotCode,
  };
}

export function applyKeyToCrtState(state: CrtScreenState, keyLabel: string): CrtScreenState {
  const nextCount = state.keyCount + 1;
  const upper = keyLabel.trim();

  if (upper === 'Bksp') {
    const trimmed = state.promptText.length > 0 ? state.promptText.slice(0, -1) : '';
    return {
      ...state,
      promptText: trimmed,
      lastKey: 'BKSP',
      keyCount: nextCount,
      statusText: 'EDITING',
    };
  }

  if (upper === 'Enter' || upper === 'Ent') {
    return {
      ...state,
      lastKey: 'ENTER',
      keyCount: nextCount,
      genCount: state.genCount + 1,
      activeRailIdx: 4,
      statusText: `PASS #${state.genCount + 1}`,
    };
  }

  if (upper === 'Esc') {
    return {
      ...state,
      promptText: DEFAULT_CRT_SCREEN_STATE.promptText,
      lastKey: 'ESC',
      keyCount: nextCount,
      statusText: 'RESET',
    };
  }

  if (upper === 'Tab' || upper === '→' || upper === '↓') {
    return {
      ...state,
      activeRailIdx: (state.activeRailIdx + 1) % 7,
      lastKey: upper.toUpperCase(),
      keyCount: nextCount,
      statusText: 'NAV NODE',
    };
  }

  if (upper === '←' || upper === '↑') {
    return {
      ...state,
      activeRailIdx: (state.activeRailIdx + 6) % 7,
      lastKey: upper.toUpperCase(),
      keyCount: nextCount,
      statusText: 'NAV NODE',
    };
  }

  if (upper === 'Space' || upper === '') {
    const nextPrompt =
      state.promptText.length < 22 ? `${state.promptText} ` : state.promptText;
    return {
      ...state,
      promptText: nextPrompt,
      lastKey: 'SPACE',
      keyCount: nextCount,
      statusText: 'TYPING',
    };
  }

  if (upper.length === 1) {
    const ch = upper.toLowerCase();
    const base = state.promptText.length >= 22 ? state.promptText.slice(1) : state.promptText;
    return {
      ...state,
      promptText: `${base}${ch}`,
      lastKey: upper.toUpperCase(),
      keyCount: nextCount,
      statusText: 'TYPING',
    };
  }

  return {
    ...state,
    lastKey: upper.toUpperCase(),
    keyCount: nextCount,
    statusText: `KEY ${upper.toUpperCase()}`,
  };
}

