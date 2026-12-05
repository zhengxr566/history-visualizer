// 不依赖 astro:content，服务端和浏览器端都能导入。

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
export const MECHANISM_LABELS: Record<Mechanism, string> = {
  political: '政治',
  economic: '经济',
  military: '军事',
  ideological: '意识形态',
  legal: '法律',
  geographic: '地理',
  technological: '技术',
  social: '社会',
};

export const STRENGTHS = ['direct', 'contributing', 'background'] as const;
export type Strength = (typeof STRENGTHS)[number];
export const STRENGTH_LABELS: Record<Strength, string> = {
  direct: '直接作用',
  contributing: '促成因素',
  background: '背景因素',
};

export const KIND_LABELS: Record<NodeKind, string> = {
  event: '事件',
  person: '人物',
  organization: '组织',
  place: '地点',
  concept: '概念',
};

export const KIND_COLORS: Record<NodeKind, string> = {
  event: '#e0492f',
  person: '#2f6fed',
  organization: '#0f9f74',
  place: '#c7850f',
  concept: '#7c4dde',
};

export const RELATION_LABELS: Record<RelationType, string> = {
  caused: '导致',
  led_to: '演变为',
  precedent: '历史先例',
  reaction_to: '回应',
  part_of: '属于',
  involved: '参与',
  context: '背景',
};

/** 传给浏览器端可视化组件的精简数据 */
export interface GraphNode {
  id: string;
  kind: NodeKind;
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
  label: string;
  note?: string;
  analysis?: string;
  mechanisms: Mechanism[];
  strength?: Strength;
  /** 两端都有日期时，起点年份之差（年） */
  lag?: number;
  debated: boolean;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** "1869-11-17" → "1869年11月17日"；"-0221" → "公元前221年" */
export function formatDate(d?: string): string {
  if (!d) return '';
  const bc = d.startsWith('-');
  const [y, m, day] = (bc ? d.slice(1) : d).split('-');
  let s = `${bc ? '公元前' : ''}${Number(y)}年`;
  if (m) s += `${Number(m)}月`;
  if (day) s += `${Number(day)}日`;
  return s;
}

/** 年份数字，公元前为负 */
export function yearOf(d: string): number {
  return d.startsWith('-') ? -Number(d.slice(1).split('-')[0]) : Number(d.split('-')[0]);
}

/** 时间间隔的中文描述："同年"、"相隔 87 年" */
export function formatLag(lag?: number): string {
  if (lag === undefined) return '';
  return lag === 0 ? '同年' : `相隔 ${lag} 年`;
}

export function formatRange(start?: string, end?: string): string {
  if (!start) return '';
  return end && end !== start ? `${formatDate(start)} – ${formatDate(end)}` : formatDate(start);
}
