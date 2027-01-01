// 不依赖 astro:content，服务端和浏览器端都能导入。界面文案和标签见 i18n.ts。

// 公开的联系邮箱（页脚、关于页、隐私政策）
export const CONTACT_EMAIL = 'rayzlabs@hotmail.com';

export const NODE_KINDS = ['event', 'person', 'organization', 'place', 'concept'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const RELATION_TYPES = [
  'caused',
  'led_to',
  'precedent',
  'reaction_to',
  'part_of',
  'involved',
  'context',
] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

export const MECHANISMS = ['political', 'economic', 'military', 'ideological', 'legal', 'geographic', 'technological', 'social'] as const;
export type Mechanism = (typeof MECHANISMS)[number];

export const STRENGTHS = ['direct', 'contributing', 'background'] as const;
export type Strength = (typeof STRENGTHS)[number];

export const KIND_COLORS: Record<NodeKind, string> = {
  event: '#e0492f',
  person: '#2f6fed',
  organization: '#0f9f74',
  place: '#c7850f',
  concept: '#7c4dde',
};

/** 传给浏览器端可视化组件的精简数据 */
export interface GraphNode {
  id: string;
  kind: NodeKind;
  /** 当前语言的标题 */
  title: string;
  titleEn: string;
  start?: string;
  end?: string;
  location?: { name: string; lat: number; lng: number };
  summary: string;
  significance?: string;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  type: RelationType;
  /** 当前语言的关系名称 */
  label: string;
  note?: string;
  analysis?: string;
  mechanisms: Mechanism[];
  strength?: Strength;
  /** 两端都有日期时，起点年份之差（年） */
  lag?: number;
  debated: boolean;
}

/** 专题的时期分段（时间地图用）：from 为起始年份，每段到下一段开始为止 */
export interface Period {
  title: string;
  from: number;
}

/** 时期色带的颜色，按顺序循环使用 */
export const PERIOD_COLORS = ['#e9d3b8', '#cfdcb6', '#bcd3e6', '#dccbe4', '#f1c9bd', '#c9e0d6', '#e6dfb0'];

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** 年份数字，公元前为负 */
export function yearOf(d: string): number {
  return d.startsWith('-') ? -Number(d.slice(1).split('-')[0]) : Number(d.split('-')[0]);
}

/** Google Analytics 4 衡量 ID（G-XXXXXXXXXX）。留空则不加载统计代码；只在正式构建中加载。 */
export const GA_MEASUREMENT_ID = 'G-KJ9LN9XRDR';

/** Google AdSense 发布商 ID（pub-XXXXXXXXXXXXXXXX）。AdSense 账户开通后填写，/ads.txt 会自动加上授权记录。 */
export const ADSENSE_PUB_ID = 'pub-8372619640631658';

/** 疆域数据的来源与许可（地图署名和关于页共用） */
export const TERRITORY_SOURCE = 'https://github.com/aourednik/historical-basemaps';
export const GPL_URL = 'https://www.gnu.org/licenses/gpl-3.0.html';
export const REPO_URL = 'https://github.com/zhengxr566/history-visualizer';
