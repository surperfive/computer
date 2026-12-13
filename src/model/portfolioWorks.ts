import {
  DISK_CARTRIDGES,
  DiskCartridgeSpec,
  PortfolioChapterCode,
} from './dimensions';

export type PortfolioCategory =
  | '00 小程序'
  | '01 视频生成'
  | '02 生图应用'
  | '03 实战·LoRA';

export interface PortfolioWorkItem {
  diskIndex: number;
  slotCode: string;
  chapterCode: PortfolioChapterCode;
  pageRef: string;
  title: string;
  enTitle: string;
  category: PortfolioCategory;
  year: string;
  featured: boolean;
  seriesCode: string;
  clientOrVenue: string;
  tools: string;
  summary: string;
  deliverables: string;
  previewImage: string;
  liveUrl?: string;
  liveLabel?: string;
  cartridge: DiskCartridgeSpec;
}

export interface StudioProfile {
  brandName: string;
  headline: string;
  subheadline: string;
  cities: string;
  archiveTag: string;
  websiteUrl: string;
  miniAppUrl: string;
  bio: string;
  statement: string;
  email: string;
  phone: string;
  wechatId: string;
  disciplines: readonly string[];
  highlights: readonly { year: string; title: string; venue: string }[];
  socials: readonly { label: string; handle: string; url: string }[];
}

export const ZRH_STUDIO_PROFILE: StudioProfile = {
  brandName: 'ZRH',
  headline: 'ZRH · 个人作品集',
  subheadline: 'VISUAL DESIGN PORTFOLIO · 2026',
  cities: 'VISUAL EXPLORER · 2026',
  archiveTag: 'VISUAL EXPLORER  //  PORTFOLIO / WEB / VISUAL SYSTEM  //  2026',
  websiteUrl: 'https://zportfolio.pages.dev/',
  miniAppUrl: 'https://greenbite-lite-meal.pages.dev/',
  bio: 'ZRH 是一名兼具 AIGC 全链路落地能力与平面/视觉系统功底的视觉设计师。2026 作品集涵盖四大板块、共 40 页实战档案：从 Vibe Coding 轻食点餐小程序端到端开发，到 Alpha 通道 AI 特效与短剧电商视频、B 端后台系统与全套品牌 VI 生图，以及大型音乐节/冰雪周/数贸会商业项目与三套定制风格 LoRA 模型训练。',
  statement:
    '每一盒磁盘对应作品集 PDF 中的真实专题页（/01–/40）——点击任意磁盘或小标题即可触发 3D 磁盘箱装载，并自动推镜至 CRT 屏幕查看原页作品画面。',
  email: 'zrh@zportfolio.pages.dev',
  phone: '+86 138-0000-2026',
  wechatId: 'ZRH_PORTFOLIO_2026',
  disciplines: [
    '00 · AIGC 小程序 Vibe Coding 从需求到落地',
    '01 · AIGC 视频生成（Alpha 特效 / 短剧 / 电商）',
    '02 · AIGC 辅助生图、品牌 VI 与 B 端系统设计',
    '03 · 商业活动主视觉实战与定制 LoRA 训练',
  ],
  highlights: [
    { year: '2026', title: '《AI小程序 FRESH FOOD》AIGC 全链路落地', venue: 'Cloudflare Pages 在线可访问' },
    { year: '2026', title: '《蓝鲸商枢》B 端商家后台系统（40+ 页面构建）', venue: 'AI 辅助设计 & React 可运行实现' },
    { year: '2025', title: '黑龙江第五届数贸会 50 页参展手册 & 亚冬会 LOGO 提案', venue: '商业出版与大型赛事规范' },
    { year: '2024', title: '抚远国际蔓越莓音乐节 & 全国大众欢乐冰雪周主视觉', venue: '哈尔滨之夏大屏 / 启动仪式 KV' },
  ],
  socials: [
    { label: '个人 Vibe Coding 作品站', handle: 'zportfolio.pages.dev', url: 'https://zportfolio.pages.dev/' },
    { label: 'AI小程序在线体验', handle: 'greenbite-lite-meal.pages.dev', url: 'https://greenbite-lite-meal.pages.dev/' },
  ],
};

interface WorkMetaSeed {
  enTitle: string;
  category: PortfolioCategory;
  year: string;
  featured: boolean;
  seriesCode: string;
  clientOrVenue: string;
  tools: string;
  summary: string;
  deliverables: string;
  liveUrl?: string;
  liveLabel?: string;
}

const WORK_META_BY_INDEX: readonly WorkMetaSeed[] = [
  {
    enTitle: 'AIGC MINI PROGRAM · PROMPT & NEO-BRUTALISM RESTYLE',
    category: '00 小程序',
    year: '2026',
    featured: true,
    seriesCode: 'CH.00 · /01–04',
    clientOrVenue: 'AI小程序 FRESH FOOD',
    tools: 'Vibe Coding · AI Repaint · SVG / CSS',
    summary:
      '通过提示词生成手机壳内五 Tab 点餐原型（首页/点餐/今日抽卡/订单/我的），再重绘为荧光青柠新粗野主义（Neo-Brutalism / Y2K）皮肤，并将非实拍元素转为手绘黑线稿高保真复刻。',
    deliverables: '原型草稿 · 新粗野重绘稿 · 手绘转绘规范',
    liveUrl: 'https://greenbite-lite-meal.pages.dev/',
    liveLabel: '访问AI小程序在线 Demo',
  },
  {
    enTitle: 'MINI PROGRAM ASSETS · MASCOT IP & 61 LINEAR ICONS',
    category: '00 小程序',
    year: '2026',
    featured: false,
    seriesCode: 'CH.00 · /05–09',
    clientOrVenue: 'AI小程序品牌资产库',
    tools: 'AIGC 资产生成 · Lucide 24×24 网格 · 3D 渲染',
    summary:
      '构建完整品牌视觉资源：青柠绿圆耳小兔 IP 三视图与 FRESH FOOD 手写标（#A6E300/#000000）、61 枚 1.6px 线性图标、盲盒/红包 3D 组件卡、4:3 卡券海报以及实拍菜品与 10 枚食材贴纸图标。',
    deliverables: 'IP 三视图 · 61 枚图标 · 3D 卡片 · 卡券海报',
    liveUrl: 'https://greenbite-lite-meal.pages.dev/',
    liveLabel: '访问AI小程序在线 Demo',
  },
  {
    enTitle: 'MINI PROGRAM MOTION, PIXEL POLISH & WCAG AA UI SPEC',
    category: '00 小程序',
    year: '2026',
    featured: false,
    seriesCode: 'CH.00 · /10–13',
    clientOrVenue: 'AI小程序动效与无障碍规范',
    tools: 'CSS / Motion 缓动 · WCAG AA 对比度校验',
    summary:
      '定制开屏 4.9s、加购飞球 2.9s、盲盒单抽 5.2s / 十连抽 6.2s 等可中断动效；完成六处像素级细节修正，并将按钮对比度从 2.56:1 调优至 7.58:1，满足 WCAG AA 与 44×44 触控标准。',
    deliverables: '6 组核心交互动效 · 像素优化对照 · 无障碍规范',
    liveUrl: 'https://greenbite-lite-meal.pages.dev/',
    liveLabel: '访问AI小程序在线 Demo',
  },
  {
    enTitle: 'MINI PROGRAM LAUNCH, BRAND MERCH & EMOJI PACK',
    category: '00 小程序',
    year: '2026',
    featured: true,
    seriesCode: 'CH.00 · /14–16',
    clientOrVenue: 'AI小程序上线成品 & IP 延展',
    tools: 'GitHub · Cloudflare Pages · 品牌周边延展',
    summary:
      '6 屏完整移动端成品部署上线；延展快闪摊位、立牌、T 恤、棒球帽、帆布袋、沙拉碗与直饮杯等全套线下物料，并产出 8 枚透明 PNG 静态表情包与 2 枚 2.3s 循环动态表情。',
    deliverables: '线上可交互站点 · 线下全套物料 · 10 枚表情包',
    liveUrl: 'https://greenbite-lite-meal.pages.dev/',
    liveLabel: '在线体验AI小程序',
  },
  {
    enTitle: 'AI VIDEO VFX ASSETS ① · ALPHA CHANNEL PRORES 4444',
    category: '01 视频生成',
    year: '2026',
    featured: false,
    seriesCode: 'CH.01 · /17',
    clientOrVenue: 'AIGC 透明通道动画特效',
    tools: '自研 Alpha 通道工作流 · ProRes 4444',
    summary:
      '通过自研特制工作流直接输出带 Alpha 透明通道的动态特效素材（火焰 3s、堆雪人 2.3s、耳机转台 3s），边缘干净无杂色，支持后期即插即用合成。',
    deliverables: '3 组 ProRes 4444 透明通道特效视频',
    liveUrl: 'https://zportfolio.pages.dev/',
    liveLabel: '前往作品站观看视频',
  },
  {
    enTitle: 'AI VIDEO GIFT ASSETS ② · TRANSPARENT ALPHA PACK',
    category: '01 视频生成',
    year: '2026',
    featured: false,
    seriesCode: 'CH.01 · /18',
    clientOrVenue: '直播 / 互动透明礼物动画',
    tools: '自研 Alpha 管线 · ProRes 4444 · 576–864px',
    summary:
      '覆盖钻石（3s）、超跑（6.6s）、花门城堡（6.6s）与礼盒柴犬（4.5s）四套带透明通道的礼物动画素材，黑底合成无灰边，适配直播送礼与活动动效叠加。',
    deliverables: '4 组透明通道礼物动画（ProRes 4444 交付）',
    liveUrl: 'https://zportfolio.pages.dev/',
    liveLabel: '前往作品站观看视频',
  },
  {
    enTitle: 'AI VERTICAL SHORT DRAMA · STORYBOARD TO FINAL CUT',
    category: '01 视频生成',
    year: '2026',
    featured: true,
    seriesCode: 'CH.01 · /19',
    clientOrVenue: 'AI 短剧三部曲（竖屏 24fps）',
    tools: '人物三视图一致性 · Skill 提示词推理 · 后期剪辑',
    summary:
      '采用分镜、生成、剪辑三段式出片管线制作三条竖屏短剧：《烧心》（1:52）、《灭霸》（1:02）、《打斗》（0:11），1080×1920 / 1080×1440 规格，保持角色跨镜一致性。',
    deliverables: '3 条完整竖屏短剧 · 分镜与角色设定集',
    liveUrl: 'https://zportfolio.pages.dev/',
    liveLabel: '前往作品站观看短剧',
  },
  {
    enTitle: 'AI E-COMMERCE VIDEO · STORY HOOK & PRODUCT CLOSE-UP',
    category: '01 视频生成',
    year: '2026',
    featured: false,
    seriesCode: 'CH.01 · /20',
    clientOrVenue: 'AI 电商带货短视频',
    tools: 'AI 视频生成 · 24fps 竖屏 · 音效口播分轨',
    summary:
      '拆分剧情带货（0:19 悬念开场第 3 秒切入商品）与商品特写（0:07 第一视角开袋微距）两条商业转化路线，音画与口播分轨交付，便于快速投放复剪。',
    deliverables: '2 条竖屏电商带货视频 · 分轨工程',
    liveUrl: 'https://zportfolio.pages.dev/',
    liveLabel: '前往作品站观看视频',
  },
  {
    enTitle: 'BLUEWHALE HUB · B2B MERCHANT ADMIN SYSTEM (40+ PAGES)',
    category: '02 生图应用',
    year: '2026',
    featured: true,
    seriesCode: 'CH.02 · /21–24',
    clientOrVenue: '蓝鲸商枢 · B 端后台管理系统',
    tools: 'AI 辅助设计 · React 构建 · Glassmorphism',
    summary:
      '端到端设计并构建 40+ 页面的 B2B 商家后台系统：冷灰蓝 #EBF0F7 基底配深蓝主色 #1D4ED8 与 22–24px 毛玻璃卡片，涵盖概览 GMV、项目看板、订单结算、财务设置与移动端，配弹簧动效与数字滚动。',
    deliverables: '40+ 页面完整 UI · 可运行 React 交互原型',
  },
  {
    enTitle: 'E-COMMERCE DETAIL PAGES · PROMPT-DRIVEN LAYOUT',
    category: '02 生图应用',
    year: '2026',
    featured: false,
    seriesCode: 'CH.02 · /25',
    clientOrVenue: 'ZRH JEWELRY / VAPOR EDGE / 护肤详情页',
    tools: '精准 Prompt 版式控制 · AIGC 生图与精修',
    summary:
      '通过结构化提示词精准控制画面质感、商品构图与文字留白布局，覆盖极简高端护肤详情页、ZRH JEWELRY 珠宝专题页与 ZRH VAPOR EDGE 运动潮流电商首页。',
    deliverables: '3 套跨品类商业电商页面视觉方案',
  },
  {
    enTitle: 'ZRH COFFEE · FULL BRAND VI & MASCOT PROPOSAL',
    category: '02 生图应用',
    year: '2026',
    featured: true,
    seriesCode: 'CH.02 · /26',
    clientOrVenue: 'ZRH COFFEE 臻焙咖啡全案 VI',
    tools: 'AIGC 品牌视觉系统 · 吉祥物 IP 延展',
    summary:
      '打造皇家蓝与亮黄高对比撞色的 ZRH COFFEE 全套品牌 VI 提案板：包含双语 Logo 制图规范、黄色卡通咖啡豆吉祥物多动作延展，以及礼盒、豆袋、挂耳、外带杯与门店展架实景应用。',
    deliverables: '完整品牌 VI 手册板 · 包装与门店物料提案',
  },
  {
    enTitle: 'MULTI-STYLE POSTER SERIES · CROSS-GENRE DESIGN',
    category: '02 生图应用',
    year: '2026',
    featured: false,
    seriesCode: 'CH.02 · /27',
    clientOrVenue: '跨场景商业与艺术海报合集',
    tools: 'AIGC 多风格控图 · 平面排版精修',
    summary:
      '覆盖白酒狂欢之夜、台湾孔版印刷玻璃工艺展、ZRH 新品发布、电影展、SHATTERED 悬疑电影海报与端午安康国风海报，在多种印刷工艺与视觉风格间自由切换。',
    deliverables: '6 组不同视觉语境的高精海报',
  },
  {
    enTitle: 'MULTI-STYLE ILLUSTRATION · NARRATIVE ARTWORKS',
    category: '02 生图应用',
    year: '2026',
    featured: false,
    seriesCode: 'CH.02 · /28',
    clientOrVenue: '多风格商业与绘本插画',
    tools: 'AIGC 笔触控制 · 材质后期精修',
    summary:
      '探索蜡笔水粉（Summer Is Purrfect 夏日猫咪）、静谧森林秘境、月夜白龙与白猫、粉色古风园林与奇幻荧光花卉等多元插画材质与叙事光影表达。',
    deliverables: '5 组风格化叙事插画作品',
  },
  {
    enTitle: '2024 AIGC ANNUAL REPORT · NEO-BRUTALISM PPT DECK',
    category: '02 生图应用',
    year: '2025',
    featured: false,
    seriesCode: 'CH.02 · /29',
    clientOrVenue: '2024 AIGC 年终总结报告',
    tools: 'AIGC 版式灵感 · 16:9 演示系统设计',
    summary:
      '采用新粗野桌面 UI 美学设计 16:9 年终报告演示文稿：黑白高对比碰撞荧光青柠强调色，通过不对称网格、粗框模块化信息卡片与清晰数据图表提升汇报辨识度。',
    deliverables: '整套 16:9 风格化商业 PPT 模板与内页',
  },
  {
    enTitle: 'ZRH AIGC CREATION FEST · EVENT VISUAL SYSTEM',
    category: '02 生图应用',
    year: '2026',
    featured: true,
    seriesCode: 'CH.02 · /30',
    clientOrVenue: '科技创意节展会视觉系统提案',
    tools: 'AIGC 空间导视提案 · 3D IP 视觉整合',
    summary:
      '以电光蓝、青、紫外、霓虹橙与酸绿构建 ZRH AIGC CREATION FEST 科技创意节视觉体系，围绕 ZETA 3D 机器人吉祥物落地入口拱门、展位搭建、全场导视与创意周边。',
    deliverables: '展会主视觉板 · IP 设定 · 空间与物料延展',
  },
  {
    enTitle: 'MULTI-LIGHTING 3D PRODUCT GRID & FLAGSHIP TWS PAGE',
    category: '02 生图应用',
    year: '2026',
    featured: false,
    seriesCode: 'CH.02 · /31–32',
    clientOrVenue: 'ZRH FLAGSHIP TWS 旗舰降噪耳机',
    tools: '多光源球形布光重渲染 · 电商详情页合成',
    summary:
      '先通过多打光多角度九宫格精准控制无线耳机材质反光与结构一致性，再延伸落地 ZRH 旗舰降噪耳机宣传详情页（42dB ANC、36H 续航、12mm 动圈、蓝牙 5.4、AI 通话降噪）。',
    deliverables: '多机位多光源产品图集 · 旗舰耳机宣传详情页',
  },
  {
    enTitle: '2024 BUKELIYU MARTIAL ARTS · HAND-DRAWN WECHAT ARTICLE',
    category: '03 实战·LoRA',
    year: '2024',
    featured: false,
    seriesCode: 'CH.03 · /33',
    clientOrVenue: '公众号《2024 不可里予 · 武林大会》',
    tools: '纯手绘插画 · 公众号 SVG 动效排版',
    summary:
      '独立完成纯手绘江湖风格主题动效公众号，原创塑造豪看女居士、冷面判官等特色人物角色与趣味互动分镜，兼顾角色辨识度与移动端阅读节奏。',
    deliverables: '全套角色手绘插画 · 动效推文视觉落地',
  },
  {
    enTitle: 'FUYUAN CRANBERRY MUSIC FEST & ICE-SNOW WEEK KV',
    category: '03 实战·LoRA',
    year: '2024',
    featured: true,
    seriesCode: 'CH.03 · /34–35',
    clientOrVenue: '抚远国际蔓越莓音乐节 / 全国大众欢乐冰雪周',
    tools: '大型活动 KV 主视觉 · 舞台大屏与物料延展',
    summary:
      '商业落地两场大型文旅与体育活动主视觉：抚远国际蔓越莓音乐节“来东抚远游 找福气源头”哈尔滨之夏大屏舞台视觉，以及 2024 全国大众欢乐冰雪周启动仪式 KV 与全套活动物料。',
    deliverables: '双场大型活动主视觉 KV · 舞台大屏与延展物料',
  },
  {
    enTitle: 'BRAND LOGO PROPOSALS & 50P DIGITAL TRADE EXPO HANDBOOK',
    category: '03 实战·LoRA',
    year: '2025',
    featured: false,
    seriesCode: 'CH.03 · /36–37',
    clientOrVenue: '哈尔滨商业大学 / 亚冬会提案 / 黑龙江第五届数贸会',
    tools: '标志标准化制图 · 50 页大型画册网格排版',
    summary:
      '包含哈尔滨商业大学廉洁文化月落地 LOGO、第九届亚冬会 Harbin 2025 标志标准规范提案，以及黑龙江第五届数贸会 50 页参展手册全案（五大章节色彩编码与企业信息版式体系）。',
    deliverables: '2 套 LOGO 规范提案 · 50 页数贸会参展手册全案',
  },
  {
    enTitle: 'THREE CUSTOM STYLE LORA MODELS · DATASET & TRAINING',
    category: '03 实战·LoRA',
    year: '2026',
    featured: true,
    seriesCode: 'CH.03 · /38–40',
    clientOrVenue: '新中式 / 未来复古 / 二次元光影画风 LoRA',
    tools: '数据集筛选打标 · LoRA 模型训练 · 风格评测',
    summary:
      '系统完成三套垂直风格 LoRA 数据集构建、打标与模型训练：涵盖东方雅韵新中式插画 LoRA、T-90 / MISATO 未来复古排版 LoRA，以及基于 62 张精选样本训练的二次元光影画风 LoRA。',
    deliverables: '3 套定制风格 LoRA 权重 · 训练集与生图样张',
  },
];

export const PORTFOLIO_WORKS: readonly PortfolioWorkItem[] = DISK_CARTRIDGES.map(
  (cartridge, idx) => {
    const meta = WORK_META_BY_INDEX[idx];
    return {
      diskIndex: cartridge.index,
      slotCode: cartridge.slotCode,
      chapterCode: cartridge.chapterCode,
      pageRef: cartridge.pageRef,
      title: cartridge.title,
      enTitle: meta.enTitle,
      category: meta.category,
      year: meta.year,
      featured: meta.featured,
      seriesCode: meta.seriesCode,
      clientOrVenue: meta.clientOrVenue,
      tools: meta.tools,
      summary: meta.summary,
      deliverables: meta.deliverables,
      previewImage: cartridge.previewImage,
      liveUrl: meta.liveUrl,
      liveLabel: meta.liveLabel,
      cartridge,
    };
  },
);

export const PORTFOLIO_CATEGORIES: readonly ('全部' | PortfolioCategory)[] = [
  '全部',
  '00 小程序',
  '01 视频生成',
  '02 生图应用',
  '03 实战·LoRA',
];
