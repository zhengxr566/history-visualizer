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

export const KIND_LABELS: Record<NodeKind, string> = {
  event: '事件',
  person: '人物',
  organization: '组织',
  place: '地点',
  concept: '概念',
};

export const KIND_COLORS: Record<NodeKind, string> = {
  event: '#c8553d',
  person: '#2f6690',
  organization: '#588157',
  place: '#8a5a44',
  concept: '#7b5ea7',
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
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  type: RelationType;
  label: string;
  note?: string;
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

export function formatRange(start?: string, end?: string): string {
  if (!start) return '';
  return end && end !== start ? `${formatDate(start)} – ${formatDate(end)}` : formatDate(start);
}
