// 多语言：界面文案、标签和日期格式。不依赖 astro:content，服务端和浏览器端都能导入。
// 中文是默认语言（路径无前缀），繁体中文在 /zh-hant/ 下（由简体自动转换，见 src/lib/hant.ts 和 src/middleware.ts），
// 日语在 /ja/ 下。内容翻译放在 src/content/ja/。
import type { Mechanism, NodeKind, RelationType, Strength } from './constants';
import { CONTACT_EMAIL } from './constants';

export const LANGS = ['zh', 'zh-hant', 'ja'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'zh';

export const HTML_LANG: Record<Lang, string> = { zh: 'zh-CN', 'zh-hant': 'zh-Hant', ja: 'ja' };
export const LANG_NAMES: Record<Lang, string> = { zh: '简体中文', 'zh-hant': '繁體中文', ja: '日本語' };

/** 站内路径加语言前缀："/node/x/" → "/ja/node/x/" */
export function localePath(lang: Lang, path: string): string {
  return lang === DEFAULT_LANG ? path : `/${lang}${path}`;
}

/** 从带前缀的路径中取出语言和不带前缀的路径 */
export function splitLocale(pathname: string): { lang: Lang; path: string } {
  const m = pathname.match(/^\/(ja|zh-hant)(\/.*|$)/);
  return m ? { lang: m[1] as Lang, path: m[2] || '/' } : { lang: DEFAULT_LANG, path: pathname };
}

// 繁体中文与简体共用中文文案，页面输出时再统一转换
type BaseLang = Exclude<Lang, 'zh-hant'>;
const baseLang = (lang: Lang): BaseLang => (lang === 'zh-hant' ? 'zh' : lang);

const KIND: Record<BaseLang, Record<NodeKind, string>> = {
  zh: { event: '事件', person: '人物', organization: '组织', place: '地点', concept: '概念' },
  ja: { event: '出来事', person: '人物', organization: '組織', place: '場所', concept: '概念' },
};

const RELATION: Record<BaseLang, Record<RelationType, string>> = {
  zh: { caused: '导致', led_to: '演变为', precedent: '历史先例', reaction_to: '回应', part_of: '属于', involved: '参与', context: '背景' },
  ja: { caused: '引き起こした', led_to: '発展', precedent: '歴史的先例', reaction_to: '対応', part_of: '一部', involved: '関与', context: '背景' },
};

const MECHANISM: Record<BaseLang, Record<Mechanism, string>> = {
  zh: { political: '政治', economic: '经济', military: '军事', ideological: '意识形态', legal: '法律', geographic: '地理', technological: '技术', social: '社会' },
  ja: { political: '政治', economic: '経済', military: '軍事', ideological: 'イデオロギー', legal: '法', geographic: '地理', technological: '技術', social: '社会' },
};

const STRENGTH: Record<BaseLang, Record<Strength, string>> = {
  zh: { direct: '直接作用', contributing: '促成因素', background: '背景因素' },
  ja: { direct: '直接的要因', contributing: '促進要因', background: '背景要因' },
};

const zh = {
  siteName: '历史可视化',
  siteDescription: '从头条新闻出发，追溯历史背景，用地图、时间轴和关系网络把历史事件连成一张知识网络。',
  homeAria: '历史可视化 首页',
  navAria: '主导航',
  nav: { home: '首页', weekly: '历史专题', graph: '知识网络', about: '关于' },
  footTagline: ['今天的新闻，都有很长的来历。', '从一个头条出发，追溯它的来龙去脉。'],
  footBrowse: '浏览',
  footNote: '说明',
  footNoteText:
    '目前的内容由 AI 根据公开资料生成，未经专业审校，并不严谨，可能存在错误，请勿作为学术或决策依据。每个节点列出参考来源，引用前请查证原始资料。历史因果常有多种解读，有争议的关系以虚线标注。欢迎指正。',
  langSwitch: '切换语言',

  // 首页
  heroEyebrow: '从头条出发 · 追溯它的历史',
  heroTitle: ['今天的新闻，', '都有很长的', '来历', '。'],
  heroLead:
    '每期选一条重大新闻或一个地区，沿着因果链往回追溯，用地图、时间轴和关系网络呈现。所有专题共享同一张历史知识网络，读得越多，越能看清事件之间的联系。',
  readLatest: '阅读最新专题',
  exploreGraph: '探索知识网络 →',
  stats: { issues: '期专题', events: '个历史事件', nodes: '个知识节点', edges: '条关联' },
  latestIssue: '最新专题',
  timeSpan: '时间跨度',
  nNodes: (n: number) => `${n} 个节点`,
  nEdges: (n: number) => `${n} 条关联`,
  readAndExplore: '阅读并探索 →',
  threeViews: '三种视角看同一段历史',
  views: [
    { t: '地图', d: '事件发生在哪里？从苏伊士到好望角，一眼看清地理格局。' },
    { t: '时间轴', d: '事情按什么顺序发生？百年跨度和几天之内的变化放在同一条轴上。' },
    { t: '关系网络', d: '谁导致了什么？因果、先例、回应……把孤立的事件连成网络。' },
  ],
  pastIssues: '往期专题',
  allIssues: '全部专题 →',

  // 专题列表
  weeklyTitle: '历史专题',
  weeklyDescription: '历史可视化的专题合集：从头条新闻出发追溯历史背景。',
  weeklyCount: (n: number) => `共 ${n} 期`,
  weeklyIntro: '每期从一条头条新闻出发，沿因果链往回追溯。最新的在最前面。',
  issuePrefix: '第',
  issueSuffix: '期',
  draft: '草稿',
  noTranslation: '',

  // 专题页
  weeklyLabel: '历史专题',
  headlineLabel: '本期头条',
  historicalEvents: '历史事件',
  knowledgeNodes: '知识节点',
  relations: '关联',
  keyQuestion: '核心问题',
  takeaways: '本期要点',
  explore: '交互探索',
  exploreHint: '按 ▶ 沿时间重走一遍，或点击地图、列表中的任意事件；下方列出它的前因和后果。',
  chains: '关键因果链',
  chainsHint: '把散落的事件串成几条主线，每一步都来自知识图谱。点击"在图中高亮"，在上方地图中查看整条链。',
  perspectives: '多方视角',
  deepReading: '深度阅读',
  toc: '目录',
  tocAria: '本文目录',
  hubs: '枢纽节点',
  hubsNote: '本期关联最多的节点，往往是理解全局的关键。',
  nRelations: (n: number) => `${n} 条关联`,
  crossLinks: '与往期的连接',
  alsoIn: '也出现在：',
  listSep: '、',
  issueNodes: '本期节点',
  pagerAria: '上一期和下一期',
  prevIssue: '← 上一期',
  nextIssue: '下一期 →',

  // 因果链
  chainN: (n: number) => `链 ${String(n).padStart(2, '0')}`,
  highlight: '在图中高亮 ↗',

  // 节点页
  time: '时间',
  place: '地点',
  directRelations: '直接关联',
  nItems: (n: number) => `${n} 条`,
  appearsIn: '出现专题',
  nIssues: (n: number) => `${n} 期`,
  significance: '历史意义',
  keyFacts: '关键事实',
  background: '背景',
  graphSection: '关联图谱',
  analysisSection: '关联分析',
  upstream: '由何而来',
  upstreamHint: '原因、背景、先例，以及本事件所回应的对象',
  downstream: '影响了什么',
  downstreamHint: '后果、回响，以及针对本事件的回应',
  relToThis: (label: string) => `${label}本节点`,
  debated: '有争议',
  debatedTitle: '学界对这条关系有不同看法',
  appearsInIssues: '出现在这些专题中',
  notInIssues: '暂未出现在专题中。',
  sources: '参考来源',

  // 知识网络
  graphTitle: '知识网络',
  graphDescription: '历史可视化收录的全部历史事件、人物、组织和它们之间的关系。',
  graphIntro: '网站收录的全部节点和关系。新专题都会接入这张网络，不同时代、不同地区的事件由此连在一起。',

  // 关于
  aboutTitle: '关于',
  aboutHeading: '关于历史可视化',
  aboutIntro:
    '新闻告诉我们发生了什么，历史告诉我们为什么会发生。每期我们选一条重大头条或一个地区的历史，往回追溯它的背景，并把涉及的事件、人物、组织和地点放进同一张知识网络。专题越多，网络越密，不同事件之间的联系也越清楚。',
  aboutHowTo: '怎么读这张网络',
  aboutKinds: (s: string) => `节点分为：${s}。`,
  aboutRelations: (s: string) => `关系分为：${s}。虚线表示学界对这条关系存在争议。`,
  aboutAi: '内容是怎样制作的',
  aboutAiText:
    '本站目前的内容，包括专题文章、节点、关系、翻译和地图上的疆域，都由 AI 根据维基百科等公开资料和开放数据生成，站长只做了有限的核对，并未经过历史学者审校。因此内容并不严谨，日期、人物、因果判断和疆域边界都可能有错误或过度简化。请把本站当作了解背景的入口，而不是权威来源；引用时请查证各节点列出的原始资料。',
  aboutSources: '来源与更正',
  aboutSourcesText: '每个节点都列出了参考来源。历史因果往往有多种解释，我们尽量呈现主流观点并标注争议。如发现错误，欢迎来信指正。',
  aboutTranslation: '',
  aboutMaps: '地图数据',
  aboutMapsBase: '底图来自 OpenFreeMap，地图数据 © OpenStreetMap 贡献者，以 ODbL 许可提供。',
  aboutMapsTerritory:
    '专题中的历史疆域改编自 André Ourednik 等人维护的开源项目 historical-basemaps（GPL-3.0 许可）。中国部分修正了原数据的若干错误，手绘了三国、宋金、西夏等并立政权的分界；日本部分原数据只有大致的海岸线，各时期由谁掌权、南北朝和战国的分割、虾夷等地区的范围都是本站手绘的；朝鲜半岛部分借用了海岸线和高句丽、渤海的轮廓，古朝鲜、汉郡县、三国的分界、高丽的北界和元朝直辖地区等也是本站手绘的；美洲部分的各国轮廓取自原数据，新法兰西、路易斯安那、十三殖民地、美国的扩张步骤以及易洛魁和科曼奇的范围是本站手绘的，殖民帝国的颜色表示主张的范围而非实际控制；琉球部分只借用了海岸线，三山的分界、各岛归入王国的先后和萨摩藩的范围是本站手绘的，较小的岛屿没有画出；越南部分借用了越南、柬埔寨和南越国的轮廓，历代南界、南北对峙时期的分界以及高地和西北山地的范围是本站手绘的；菲律宾部分借用了吕宋、棉兰老等八个岛的轮廓，宿务、莱特、苏禄等岛和各时期的控制范围是本站手绘的，许多小岛没有画出；泰国部分借用了暹罗、柬埔寨和马来各邦的轮廓，早期各政权、属国和割让地区的分界是本站手绘的。所有疆域都做了简化。修订后的疆域文件同样以 GPL-3.0 许可发布，任何人都可以下载、修改和再发布；生成它的脚本公开在本站的代码仓库中。疆域只是近似示意，并非精确边界。',
  aboutMapsLinks: { original: '原始数据', license: 'GPL-3.0 许可全文', file: '本站修订的疆域文件', script: '生成脚本' },
  aboutContact: '联系方式',
  aboutContactText: '内容有误、对专题有建议，或有其他事情想联系站长，欢迎来信：',
  aboutPrivacy: '隐私',
  aboutPrivacyText: '本站使用 Google Analytics 统计流量，地图图块从 OpenFreeMap 加载。会处理哪些信息、怎样拒绝，详见',
  privacyLink: '隐私政策',
  privacyLinkAfter: '。',

  notFound: {
    title: '找不到这个页面',
    text: '网址可能有误，或者页面已经移动。可以从下面的入口继续浏览。',
    otherLangs: '部分专题只提供繁体中文版和日语版。',
    home: '回到首页',
    weekly: '浏览历史专题',
  },

  // 隐私政策
  privacy: {
    title: '隐私政策',
    updated: '最后更新：2026年12月31日',
    intro:
      '本政策说明 historyvisualizer.com（以下简称"本站"）在你浏览网站时会处理哪些信息、为什么处理，以及你可以怎样拒绝。本站由个人经营，没有会员注册、留言或表单。除非你主动来信，本站不会直接取得你的姓名、电子邮件等可以识别个人身份的信息。',
    sections: [
      {
        h: '本站会处理的信息',
        ps: [
          '流量统计：本站使用 Google Analytics 4 统计浏览情况，包括浏览的页面、来源网站、大致地区、设备类型、浏览器和语言等。这些信息以 Cookie 等技术收集，由 Google 处理。本站只查看汇总后的统计报表，用来了解哪些内容有人阅读、改进网站，不会尝试识别具体的访客。根据 Google 的说明，Google Analytics 4 不会记录或保存 IP 地址。',
          '服务器日志：本站托管在 Cloudflare Pages。为了传送网页和防范攻击，Cloudflare 会处理连线请求中的 IP 地址、浏览器信息等技术数据。',
          '地图图块：地图的底图从 OpenFreeMap 加载。加载时你的浏览器会直接向 OpenFreeMap 的服务器发出请求，对方因此会收到你的 IP 地址和浏览器信息。',
          '本站不会在你的浏览器中另行保存个人信息。',
        ],
        links: [],
      },
      {
        h: '广告',
        ps: [
          '本站将来可能以 Google AdSense 展示广告。届时，Google 等第三方供应商会使用 Cookie，根据你过去浏览本站或其他网站的情况展示广告。Google 使用广告 Cookie，使它和它的合作伙伴能够根据你对本站和互联网上其他网站的浏览情况展示广告。',
          '你可以在 Google 的广告设置中停用个性化广告，也可以在 aboutads.info 停用其他第三方供应商的个性化广告 Cookie。',
        ],
        links: [
          { label: 'Google 广告设置', href: 'https://adssettings.google.com/' },
          { label: 'Google 如何使用合作伙伴网站的信息', href: 'https://policies.google.com/technologies/partner-sites' },
          { label: 'aboutads.info', href: 'https://www.aboutads.info/choices/' },
        ],
      },
    ],
    table: {
      h: '传送到外部的信息',
      intro: '浏览本站时，以下信息会从你的浏览器传送到外部服务：',
      head: ['服务（提供者）', '传送的信息', '用途'],
      rows: [
        ['Google Analytics（Google LLC）', '浏览的页面、来源网站、设备和浏览器信息、Cookie ID', '流量统计'],
        ['Cloudflare Pages（Cloudflare, Inc.）', 'IP 地址、浏览器信息、请求的网址', '网站托管与安全防护'],
        ['OpenFreeMap', 'IP 地址、浏览器信息、请求的地图范围', '显示地图'],
        ['Google AdSense（Google LLC，开始展示广告后）', '浏览的页面、设备信息、Cookie ID', '展示广告与衡量效果'],
      ],
    },
    sections2: [
      {
        h: '如何拒绝 Cookie 和统计',
        ps: ['你可以在浏览器设置中拒绝或删除 Cookie，也可以安装 Google 提供的停用插件拒绝 Google Analytics 统计。拒绝 Cookie 不会影响你阅读本站的内容。'],
        links: [{ label: 'Google Analytics 停用插件', href: 'https://tools.google.com/dlpage/gaoptout' }],
      },
      {
        h: '第三方提供与跨境传输',
        ps: [
          '上述服务的提供者位于美国等地，信息可能在你所在地以外的国家或地区处理和保存。本站不会出售任何信息；除法律要求外，也不会把信息提供给上述服务以外的第三方。各服务如何处理信息，请参阅它们的隐私政策。',
        ],
        links: [
          { label: 'Google 隐私权政策', href: 'https://policies.google.com/privacy' },
          { label: 'Cloudflare 隐私政策', href: 'https://www.cloudflare.com/privacypolicy/' },
          { label: 'OpenFreeMap', href: 'https://openfreemap.org/' },
        ],
      },
      {
        h: '政策的修改',
        ps: ['本站可能根据服务的变化或法律要求修改本政策。修改后的内容会在本页公布，并更新上方的日期。'],
        links: [],
      },
      {
        h: '联系方式',
        ps: [
          '对本政策或本站内容有疑问，或发现错误，欢迎来信，也可以在本站代码仓库的 GitHub Issues 中提出。Issues 是公开的，请不要在其中填写个人信息。',
          '你来信时提供的电子邮件地址、姓名和信件内容，只用于回复和处理你的来信。',
        ],
        links: [
          { label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
          { label: 'GitHub Issues', href: 'https://github.com/zhengxr566/history-visualizer/issues' },
        ],
      },
    ],
  },

  // 三视图（浏览器端）
  tv: {
    map: '地图',
    mapSub: '在哪里',
    network: '关系网络',
    networkSub: '为什么',
    timeline: '时间轴',
    timelineSub: '何时 · 拖动平移，Ctrl + 滚轮缩放',
    fitAll: '⤢ 全部',
    fitAllTitle: '显示全部节点',
    noLocation: '这些节点没有地理位置',
    noTime: '这些节点没有时间信息',
    hint: '点击地图、时间轴或网络中的任意节点，查看详情和关联。',
    nodeDetail: '节点详情 →',
    toThis: '→ 本条',
    fromThis: '本条 →',
    analysis: '关联分析',
    chain: '因果链',
    chainHint: '↑ 表示关系方向与阅读方向相反。点击节点查看详情。',
    story: '时间地图',
    storySub: '按 ▶ 沿时间重走一遍 · 点击列表或时间条跳转 · ← → 键逐条前后',
    play: '播放',
    pause: '暂停',
    prev: '上一个',
    next: '下一个',
    speed: '播放速度',
    showAll: '全部时期',
    showAllTitle: '取消时间筛选，显示所有节点',
    storyIntro: '本期共 {n} 个时间点，分为 {p} 个时期。按 ▶ 从最早的事件开始播放。',
    close: '关闭',
    stepOf: '{i} / {n}',
    bce: '前',
    territoryNote: '疆域为近似示意，并非精确边界',
    regimeRest: '未变化的 {n} 个见地图标注',
    territoryCredit: '疆域：{src}（{lic}），本站修订',
    regimeNew: '新',
    regimeGone: '与上一个时间点相比已结束',
    regimeBandCap: '并立政权 · 按实际年代比例',
    regimeBand: '下方色带为同一时期并立的政权，点击可跳到该政权存续期间的事件',
  },
};

type Dict = typeof zh;

const ja: Dict = {
  siteName: '歴史可視化',
  siteDescription: 'ニュースの見出しから歴史的背景をたどり、地図・年表・関係ネットワークで出来事をつなぐ歴史の知識ネットワーク。',
  homeAria: '歴史可視化 ホーム',
  navAria: 'メインナビゲーション',
  nav: { home: 'ホーム', weekly: '特集', graph: 'ネットワーク', about: '概要' },
  footTagline: ['今日のニュースには、長い来歴がある。', 'ひとつのニュースから、その背景をたどります。'],
  footBrowse: 'メニュー',
  footNote: 'ご注意',
  footNoteText:
    '掲載内容は AI が公開資料をもとに生成したもので、専門家の校閲を受けていません。厳密なものではなく、誤りが含まれている可能性があります。学術研究や意思決定の根拠には使わないでください。各項目に参考文献を載せていますので、引用の際は原資料をご確認ください。歴史の因果関係にはさまざまな解釈があります。見解が分かれるものは破線で示しました。お気づきの点があればお知らせください。',
  langSwitch: '言語を切り替える',

  heroEyebrow: 'ニュースの向こうにある歴史をたどる',
  heroTitle: ['今日のニュースには、', '長い', '来歴', 'がある。'],
  heroLead:
    '大きなニュースや一つの地域を取り上げ、なぜそうなったのかを過去へさかのぼり、地図・年表・関係ネットワークで見せます。どの特集も同じ知識ネットワークにつながっているので、読み進めるほど出来事どうしの結びつきが見えてきます。',
  readLatest: '最新の特集を読む',
  exploreGraph: '知識ネットワークを見る →',
  stats: { issues: '本の特集', events: '件の出来事', nodes: '件の項目', edges: '件のつながり' },
  latestIssue: '最新の特集',
  timeSpan: '時間の幅',
  nNodes: (n: number) => `${n} 項目`,
  nEdges: (n: number) => `${n} 件のつながり`,
  readAndExplore: '特集を読む →',
  threeViews: 'ひとつの歴史を、三つの見方で',
  views: [
    { t: '地図', d: 'どこで起きたのか。スエズから喜望峰まで、位置関係がひと目でわかります。' },
    { t: '年表', d: 'どんな順に起きたのか。百年単位の流れも、数日の出来事も、同じ軸の上でたどれます。' },
    { t: '関係ネットワーク', d: '何がきっかけで、何が起きたのか。ばらばらに見える出来事のつながりを図にしました。' },
  ],
  pastIssues: 'バックナンバー',
  allIssues: 'すべての特集 →',

  weeklyTitle: '歴史特集',
  weeklyDescription: '歴史可視化の特集一覧。ニュースを入り口に、その歴史的背景をたどります。',
  weeklyCount: (n: number) => `全 ${n} 号`,
  weeklyIntro: 'ひとつのニュースや地域を入り口に、その背景をさかのぼります。新しい順に並べています。',
  issuePrefix: '第',
  issueSuffix: '号',
  draft: '下書き',
  noTranslation: '日本語版は準備中です。',

  weeklyLabel: '歴史特集',
  headlineLabel: 'この特集のテーマ',
  historicalEvents: '出来事',
  knowledgeNodes: '項目',
  relations: 'つながり',
  keyQuestion: 'この特集の問い',
  takeaways: 'この号のポイント',
  explore: '地図と年表でたどる',
  exploreHint: '▶ を押すと時間順に再生します。地図や一覧の出来事をクリックすると、その原因と影響が下に表示されます。',
  chains: '出来事の流れを読む',
  chainsHint: 'ばらばらに見える出来事を、いくつかの流れにまとめました。「地図で見る」を押すと、その流れが上の地図に表示されます。',
  perspectives: '立場による見方の違い',
  deepReading: '解説',
  toc: '目次',
  tocAria: '本文の目次',
  hubs: '鍵となる項目',
  hubsNote: 'この号でつながりの多い項目です。全体をつかむ手がかりになります。',
  nRelations: (n: number) => `つながり ${n} 件`,
  crossLinks: '過去の号とのつながり',
  alsoIn: '登場する号：',
  listSep: '、',
  issueNodes: 'この号の項目',
  pagerAria: '前の号と次の号',
  prevIssue: '← 前の号',
  nextIssue: '次の号 →',

  chainN: (n: number) => `流れ ${String(n).padStart(2, '0')}`,
  highlight: '地図で見る ↗',

  time: '時期',
  place: '場所',
  directRelations: '直接のつながり',
  nItems: (n: number) => `${n} 件`,
  appearsIn: '登場する特集',
  nIssues: (n: number) => `${n} 号`,
  significance: '歴史的意義',
  keyFacts: '主な事実',
  background: '背景',
  graphSection: '関係図',
  analysisSection: 'つながりの解説',
  upstream: 'なぜ起きたのか',
  upstreamHint: '原因・背景・先例と、きっかけになった出来事',
  downstream: 'その後どうなったのか',
  downstreamHint: '結果や影響と、この出来事を受けた動き',
  relToThis: (label: string) => `${label} → この項目`,
  debated: '議論あり',
  debatedTitle: 'この関係については研究者の間で見解が分かれています',
  appearsInIssues: '登場する特集',
  notInIssues: 'まだ特集には登場していません。',
  sources: '参考文献',

  graphTitle: '知識ネットワーク',
  graphDescription: '歴史可視化に収録した出来事・人物・組織と、そのつながり。',
  graphIntro:
    'このサイトに収録したすべての項目と、そのつながりです。新しい特集を加えるたびにネットワークが広がり、時代も地域も異なる出来事がつながっていきます。',

  aboutTitle: 'このサイトについて',
  aboutHeading: '歴史可視化について',
  aboutIntro:
    'ニュースは何が起きたかを伝え、歴史はなぜそれが起きたかを教えてくれます。このサイトでは、大きなニュースや一つの地域の歴史を取り上げて背景をさかのぼり、関わる出来事・人物・組織・場所を同じ知識ネットワークに加えていきます。特集が増えるほど、出来事どうしのつながりがはっきり見えてきます。',
  aboutHowTo: 'ネットワークの見方',
  aboutKinds: (s: string) => `項目の種類：${s}。`,
  aboutRelations: (s: string) => `つながりの種類：${s}。破線は、研究者の間で見解が分かれているものです。`,
  aboutAi: 'コンテンツの作り方',
  aboutAiText:
    '当サイトの記事、各項目とそのつながり、翻訳、地図上の領域は、ウィキペディアなどの公開資料とオープンデータをもとに AI が生成したものです。運営者による確認は一部にとどまり、歴史研究者の校閲も受けていません。日付や人物、因果関係の説明、領域の境界などに、誤りや単純化しすぎた点があるかもしれません。背景を知る入り口としてお読みいただき、引用の際は各項目に載せた原資料をご確認ください。',
  aboutSources: '出典と訂正',
  aboutSourcesText:
    '各項目に参考文献を載せています。歴史の因果関係にはさまざまな解釈があるため、広く受け入れられている見解を紹介しながら、議論のある点はその旨を記すようにしています。誤りにお気づきの際はご連絡ください。',
  aboutTranslation: '日本語版は中国語版をもとに作成しています。まだ日本語にしていない項目は中国語で表示されます。',
  aboutMaps: '地図データ',
  aboutMapsBase: '背景地図は OpenFreeMap を使用しています。地図データ © OpenStreetMap 貢献者（ODbL ライセンス）。',
  aboutMapsTerritory:
    '特集に表示する歴史上の領域は、André Ourednik らが管理するオープンソースのプロジェクト historical-basemaps（GPL-3.0 ライセンス）をもとにしています。中国については元データの誤りをいくつか修正し、三国、宋と金、西夏など並立した政権の境界を手作業で描きました。日本については元データにおおまかな海岸線しかないため、各時代の支配勢力、南北朝や戦国の分裂、蝦夷などの範囲は当サイトが手作業で描いたものです。朝鮮半島については海岸線と高句麗・渤海の輪郭を元データから借り、古朝鮮、漢の郡県、三国の境界、高麗の北辺、元の直轄地なども当サイトが手作業で描きました。アメリカ大陸については各国の輪郭を元データから借り、ヌーベルフランス、ルイジアナ、13植民地、アメリカ合衆国の拡大の各段階、イロコイとコマンチの範囲は当サイトが手作業で描きました。植民地帝国の色は領有を主張した範囲を示し、実効支配の範囲ではありません。琉球については海岸線のみを借り、三山の境界、各島が王国に加わった順序、薩摩藩の範囲は当サイトが手作業で描き、小さな島は省いています。ベトナムについてはベトナム、カンボジア、南越の輪郭を借り、歴代の南の境界、南北対立期の境界、高地と北西山地の範囲は当サイトが手作業で描きました。フィリピンについてはルソン、ミンダナオなど8島の輪郭を借り、セブ、レイテ、スールーなどの島と各時代の支配範囲は当サイトが手作業で描き、多くの小島は省いています。タイについてはシャム、カンボジア、マレー諸国の輪郭を借り、初期の諸政権、属国、割譲地域の境界は当サイトが手作業で描きました。いずれも形を簡略化しています。修正した領域ファイルも GPL-3.0 ライセンスで公開しており、誰でもダウンロード、改変、再配布できます。生成に使ったスクリプトは当サイトのコードリポジトリで公開しています。領域はおおよその目安で、正確な境界ではありません。',
  aboutMapsLinks: { original: '元のデータ', license: 'GPL-3.0 ライセンス全文', file: '当サイトで修正した領域ファイル', script: '生成スクリプト' },
  aboutContact: 'お問い合わせ',
  aboutContactText: '誤りのご指摘、特集へのご意見、そのほかのご連絡は、下記のメールアドレスまでお願いいたします。',
  aboutPrivacy: 'プライバシー',
  aboutPrivacyText: '当サイトはアクセス解析に Google アナリティクスを使用し、地図タイルを OpenFreeMap から読み込んでいます。取り扱う情報と拒否の方法については',
  privacyLink: 'プライバシーポリシー',
  privacyLinkAfter: 'をご覧ください。',

  notFound: {
    title: 'ページが見つかりません',
    text: 'URL が間違っているか、ページが移動した可能性があります。以下のリンクからご覧ください。',
    otherLangs: '一部の特集は繁体字中国語版と日本語版のみです。',
    home: 'トップページへ戻る',
    weekly: '特集一覧を見る',
  },

  privacy: {
    title: 'プライバシーポリシー',
    updated: '最終更新日：2026年12月31日',
    intro:
      '本ポリシーは、historyvisualizer.com（以下「当サイト」）をご覧いただく際に、どのような情報をどのような目的で取り扱うか、またそれを拒否する方法について説明するものです。当サイトは個人が運営しており、会員登録、コメント、お問い合わせフォームはありません。メールでお問い合わせいただく場合を除き、氏名やメールアドレスなど、個人を特定できる情報を直接お預かりすることはありません。',
    sections: [
      {
        h: '取り扱う情報',
        ps: [
          'アクセス解析：当サイトは Google アナリティクス 4 を使用して、閲覧ページ、参照元サイト、おおよその地域、端末の種類、ブラウザ、言語などを計測しています。これらの情報は Cookie などの技術で収集され、Google によって処理されます。当サイトが確認するのは集計された統計レポートのみで、閲覧状況の把握とサイトの改善に利用し、個々の訪問者を特定することはありません。Google によれば、Google アナリティクス 4 は IP アドレスを記録・保存しません。',
          'サーバーログ：当サイトは Cloudflare Pages でホスティングしています。ページの配信と攻撃の防止のため、Cloudflare はアクセス時の IP アドレスやブラウザ情報などの技術的なデータを処理します。',
          '地図タイル：地図の背景は OpenFreeMap から読み込んでいます。読み込みの際、お使いのブラウザから OpenFreeMap のサーバーに直接リクエストが送られるため、IP アドレスとブラウザ情報が同サーバーに送信されます。',
          '当サイトがお使いのブラウザに個人情報を別途保存することはありません。',
        ],
        links: [],
      },
      {
        h: '広告について',
        ps: [
          '当サイトでは、今後 Google AdSense による広告を掲載する場合があります。その際、Google などの第三者配信事業者は Cookie を使用して、当サイトや他のサイトへの過去のアクセス情報に基づいて広告を配信します。Google が広告 Cookie を使用することにより、Google やそのパートナーは当サイトやインターネット上の他のサイトへのアクセス情報に基づいて広告を配信できます。',
          'パーソナライズ広告は Google の広告設定で無効にできます。また、aboutads.info では、他の第三者配信事業者によるパーソナライズ広告用の Cookie を無効にできます。',
        ],
        links: [
          { label: 'Google 広告設定', href: 'https://adssettings.google.com/' },
          { label: 'Google によるパートナーサイトの情報の使用', href: 'https://policies.google.com/technologies/partner-sites?hl=ja' },
          { label: 'aboutads.info', href: 'https://www.aboutads.info/choices/' },
        ],
      },
    ],
    table: {
      h: '外部に送信される情報',
      intro: '当サイトの閲覧時に、お使いのブラウザから次の外部サービスへ情報が送信されます。',
      head: ['送信先（提供者）', '送信される情報', '利用目的'],
      rows: [
        ['Google アナリティクス（Google LLC）', '閲覧ページ、参照元、端末・ブラウザ情報、Cookie 識別子', 'アクセス解析'],
        ['Cloudflare Pages（Cloudflare, Inc.）', 'IP アドレス、ブラウザ情報、リクエストされた URL', 'サイトのホスティングとセキュリティ'],
        ['OpenFreeMap', 'IP アドレス、ブラウザ情報、リクエストされた地図の範囲', '地図の表示'],
        ['Google AdSense（Google LLC、広告掲載開始後）', '閲覧ページ、端末情報、Cookie 識別子', '広告の配信と効果測定'],
      ],
    },
    sections2: [
      {
        h: 'Cookie とアクセス解析を拒否する方法',
        ps: ['ブラウザの設定で Cookie を拒否または削除できます。また、Google が提供するオプトアウト アドオンを使うと、Google アナリティクスによる計測を拒否できます。Cookie を拒否しても、当サイトの内容は通常どおりご覧いただけます。'],
        links: [{ label: 'Google アナリティクス オプトアウト アドオン', href: 'https://tools.google.com/dlpage/gaoptout?hl=ja' }],
      },
      {
        h: '第三者提供と外国への移転',
        ps: [
          '上記サービスの提供者は米国などに所在しており、情報は日本国外で処理・保存される場合があります。当サイトが情報を販売することはなく、法令に基づく場合を除き、上記サービス以外の第三者に提供することもありません。各サービスにおける情報の取り扱いについては、それぞれのプライバシーポリシーをご確認ください。',
        ],
        links: [
          { label: 'Google プライバシー ポリシー', href: 'https://policies.google.com/privacy?hl=ja' },
          { label: 'Cloudflare プライバシーポリシー', href: 'https://www.cloudflare.com/ja-jp/privacypolicy/' },
          { label: 'OpenFreeMap', href: 'https://openfreemap.org/' },
        ],
      },
      {
        h: '本ポリシーの変更',
        ps: ['サービスの変更や法令の改正に応じて、本ポリシーを変更することがあります。変更後の内容は本ページに掲載し、上記の日付を更新します。'],
        links: [],
      },
      {
        h: 'お問い合わせ',
        ps: [
          '本ポリシーや当サイトの内容に関するご質問、誤りのご指摘は、メールまたは当サイトのコードリポジトリの GitHub Issues でお受けしています。Issues は公開されるため、個人情報は記入しないでください。',
          'メールでお知らせいただいたメールアドレス、お名前、お問い合わせの内容は、返信と対応のためにのみ利用します。',
        ],
        links: [
          { label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
          { label: 'GitHub Issues', href: 'https://github.com/zhengxr566/history-visualizer/issues' },
        ],
      },
    ],
  },

  tv: {
    map: '地図',
    mapSub: 'どこで',
    network: '関係ネットワーク',
    networkSub: 'なぜ',
    timeline: '年表',
    timelineSub: 'いつ · ドラッグで移動、Ctrl + ホイールで拡大縮小',
    fitAll: '⤢ 全体',
    fitAllTitle: 'すべての項目を表示',
    noLocation: '場所の情報がない項目です',
    noTime: '年代の情報がない項目です',
    hint: '地図・年表・ネットワークの項目をクリックすると、説明とつながりが表示されます。',
    nodeDetail: '詳しく見る →',
    toThis: '→ この項目',
    fromThis: 'この項目 →',
    analysis: 'つながりの解説',
    chain: '出来事の流れ',
    chainHint: '↑ は、矢印の向きが上から読む順と逆であることを表します。項目をクリックすると詳しい説明が開きます。',
    story: 'タイムマップ',
    storySub: '▶ で時間順に再生 · 一覧や時間バーをクリックして移動 · ← → キーで前後へ',
    play: '再生',
    pause: '一時停止',
    prev: '前へ',
    next: '次へ',
    speed: '再生速度',
    showAll: '全期間',
    showAllTitle: '時間の絞り込みを解除し、すべての項目を表示',
    storyIntro: '{n} の出来事を、{p} つの時期に分けてたどります。▶ を押すと最も古い出来事から再生します。',
    close: '閉じる',
    stepOf: '{i} / {n}',
    bce: '前',
    territoryNote: '領域はおおよその目安で、正確な境界ではありません',
    regimeRest: '変化のない {n} の国・勢力は地図に表示',
    territoryCredit: '領域：{src}（{lic}）、当サイトで修正',
    regimeNew: '新',
    regimeGone: '前の時点までに終わった政権',
    regimeBandCap: '並立した政権・実際の年代比',
    regimeBand: '下の帯は同時期に並立した政権。クリックするとその政権の時期の出来事に移動します',
  },
};

export const UI: Record<Lang, Dict> = { zh, 'zh-hant': zh, ja };

export function labels(lang: Lang) {
  const b = baseLang(lang);
  return { kind: KIND[b], relation: RELATION[b], mechanism: MECHANISM[b], strength: STRENGTH[b] };
}

/** "1869-11-17" → "1869年11月17日"；"-0221" → "公元前221年"（日语："紀元前221年"） */
export function formatDate(d: string | undefined, lang: Lang): string {
  if (!d) return '';
  const bc = d.startsWith('-');
  const [y, m, day] = (bc ? d.slice(1) : d).split('-');
  let s = `${bc ? (lang === 'ja' ? '紀元前' : '公元前') : ''}${Number(y)}年`;
  if (m) s += `${Number(m)}月`;
  if (day) s += `${Number(day)}日`;
  return s;
}

export function formatRange(start: string | undefined, end: string | undefined, lang: Lang): string {
  if (!start) return '';
  return end && end !== start ? `${formatDate(start, lang)} – ${formatDate(end, lang)}` : formatDate(start, lang);
}

/** 时间间隔："同年"、"相隔 87 年"（日语："87年後"） */
export function formatLag(lag: number | undefined, lang: Lang): string {
  if (lag === undefined) return '';
  if (lag === 0) return '同年';
  return lang === 'ja' ? `${lag}年後` : `相隔 ${lag} 年`;
}

/** 年份简写，公元前加"前"：-221 → "前221" */
export function shortYear(y: number, lang: Lang): string {
  return y < 0 ? `${lang === 'ja' ? '前' : '前'}${-y}` : String(y);
}

export function formatPublishDate(d: Date): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 期号："第 001 期" / "第 001 号" */
export function formatIssue(n: number, lang: Lang): string {
  const t = UI[lang];
  return `${t.issuePrefix} ${String(n).padStart(3, '0')} ${t.issueSuffix}`;
}
