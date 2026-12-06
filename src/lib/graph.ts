import { getCollection, type CollectionEntry } from 'astro:content';
import { yearOf, type Graph, type GraphEdge, type GraphNode } from './constants';
import { labels, type Lang } from './i18n';

export * from './constants';

export type NodeText = {
  title: string;
  location?: string;
  summary: string;
  significance?: string;
  background?: string;
  keyFacts: string[];
  tags: string[];
};

let jaNodeCache: Promise<Map<string, CollectionEntry<'jaNodes'>['data']>> | undefined;
/** 日语节点翻译，并检查翻译文件是否对应已有节点 */
function getJaNodes() {
  jaNodeCache ??= (async () => {
    const [nodes, ja] = await Promise.all([getCollection('nodes'), getCollection('jaNodes')]);
    const ids = new Set(nodes.map((n) => n.id));
    const orphans = ja.filter((t) => !ids.has(t.id)).map((t) => t.id);
    if (orphans.length) throw new Error(`ja/nodes 中的翻译找不到对应节点：${orphans.join(', ')}`);
    return new Map(ja.map((t) => [t.id, t.data]));
  })();
  return jaNodeCache;
}

/** 节点在某种语言下的文字内容；缺少翻译的字段回退到中文 */
export async function nodeText(entry: CollectionEntry<'nodes'>, lang: Lang): Promise<NodeText> {
  const d = entry.data;
  const zh: NodeText = {
    title: d.title.zh,
    location: d.location?.name,
    summary: d.summary,
    significance: d.significance,
    background: d.background,
    keyFacts: d.keyFacts,
    tags: d.tags,
  };
  if (lang !== 'ja') return zh; // 繁体中文用简体原文，输出时转换
  const t = (await getJaNodes()).get(entry.id);
  if (!t) return zh;
  return {
    title: t.title,
    location: t.location ?? zh.location,
    summary: t.summary,
    significance: t.significance ?? zh.significance,
    background: t.background ?? zh.background,
    keyFacts: t.keyFacts ?? zh.keyFacts,
    // 标签不回退：避免日语页面夹杂中文标签
    tags: t.tags ?? [],
  };
}

const cache = new Map<Lang, Promise<Graph>>();

/** 读取全部节点和关系，并检查关系两端的节点是否存在（构建时报错，避免断链） */
export function getGraph(lang: Lang = 'zh'): Promise<Graph> {
  if (!cache.has(lang)) cache.set(lang, buildGraph(lang));
  return cache.get(lang)!;
}

async function buildGraph(lang: Lang): Promise<Graph> {
    const [nodeEntries, relationEntries, jaRelationEntries] = await Promise.all([
      getCollection('nodes'),
      getCollection('relations'),
      lang === 'ja' ? getCollection('jaRelations') : Promise.resolve([]),
    ]);
    const L = labels(lang);

    const nodes: GraphNode[] = await Promise.all(
      nodeEntries.map(async (entry) => {
        const { id, data } = entry;
        const t = await nodeText(entry, lang);
        return {
          id,
          kind: data.kind,
          title: t.title,
          titleEn: data.title.en,
          start: data.start,
          end: data.end,
          location: data.location && { ...data.location, name: t.location ?? data.location.name },
          summary: t.summary,
          significance: t.significance,
        };
      }),
    );

    // 关系翻译按 from>to 对应
    const relText = new Map<string, { note?: string; analysis?: string }>();
    for (const entry of jaRelationEntries) {
      for (const r of entry.data.relations) relText.set(`${r.from}>${r.to}`, r);
    }
    const used = new Set<string>();
    const byId = new Map(nodes.map((n) => [n.id, n]));

    const edges: GraphEdge[] = [];
    const problems: string[] = [];
    for (const entry of relationEntries) {
      entry.data.relations.forEach((r, i) => {
        for (const end of [r.from, r.to]) {
          if (!byId.has(end)) problems.push(`relations/${entry.id} 第 ${i + 1} 条：找不到节点 "${end}"`);
        }
        // 只在两端都是有日期的事件时计算时间间隔
        const a = byId.get(r.from);
        const b = byId.get(r.to);
        const lag =
          a?.start && b?.start && a.kind === 'event' && b.kind === 'event'
            ? Math.abs(yearOf(b.start) - yearOf(a.start))
            : undefined;
        const key = `${r.from}>${r.to}`;
        const tr = relText.get(key);
        if (tr) used.add(key);
        edges.push({
          id: `${entry.id}#${i}`,
          from: r.from,
          to: r.to,
          type: r.type,
          label: L.relation[r.type],
          note: tr?.note ?? r.note,
          analysis: tr?.analysis ?? r.analysis,
          mechanisms: r.mechanisms,
          strength: r.strength,
          lag,
          debated: r.confidence === 'debated',
        });
      });
    }
    for (const key of relText.keys()) {
      if (!used.has(key)) problems.push(`ja/relations 中的翻译 "${key}" 找不到对应关系`);
    }
    if (problems.length) throw new Error(`知识图谱数据有误：\n${problems.join('\n')}`);

    return { nodes, edges };
}

/** 取若干节点及它们之间的关系 */
export function subgraph(graph: Graph, ids: Iterable<string>): Graph {
  const keep = new Set(ids);
  const missing = [...keep].filter((id) => !graph.nodes.some((n) => n.id === id));
  if (missing.length) throw new Error(`找不到节点：${missing.join(', ')}`);
  return {
    nodes: graph.nodes.filter((n) => keep.has(n.id)),
    edges: graph.edges.filter((e) => keep.has(e.from) && keep.has(e.to)),
  };
}

/** 某节点及其一度邻居 */
export function neighborhood(graph: Graph, id: string): Graph {
  const ids = new Set([id]);
  for (const e of graph.edges) {
    if (e.from === id) ids.add(e.to);
    if (e.to === id) ids.add(e.from);
  }
  return subgraph(graph, ids);
}

/** 两个节点之间的关系（任一方向），返回关系和是否与链条方向相反 */
export function edgeBetween(graph: Graph, a: string, b: string): { edge: GraphEdge; reversed: boolean } | undefined {
  const fwd = graph.edges.find((e) => e.from === a && e.to === b);
  if (fwd) return { edge: fwd, reversed: false };
  const back = graph.edges.find((e) => e.from === b && e.to === a);
  return back ? { edge: back, reversed: true } : undefined;
}

export interface ChainStep {
  node: GraphNode;
  /** 指向下一个节点的关系（最后一步没有） */
  link?: { edge: GraphEdge; reversed: boolean };
}

/** 把因果链解析为步骤；相邻节点之间没有关系时构建报错，保证每条链都有数据支撑 */
export function resolveChain(graph: Graph, ids: string[], where: string): ChainStep[] {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  return ids.map((id, i) => {
    const node = byId.get(id);
    if (!node) throw new Error(`${where}：因果链中找不到节点 "${id}"`);
    if (i === ids.length - 1) return { node };
    const link = edgeBetween(graph, id, ids[i + 1]);
    if (!link) throw new Error(`${where}：因果链中 "${id}" 与 "${ids[i + 1]}" 之间没有关系，请先在 relations 中添加`);
    return { node, link };
  });
}

/** 按关联数排序的枢纽节点 */
export function hubs(graph: Graph, limit = 3): { node: GraphNode; degree: number }[] {
  const deg = new Map<string, number>();
  for (const e of graph.edges) {
    deg.set(e.from, (deg.get(e.from) ?? 0) + 1);
    deg.set(e.to, (deg.get(e.to) ?? 0) + 1);
  }
  return graph.nodes
    .map((node) => ({ node, degree: deg.get(node.id) ?? 0 }))
    .sort((a, b) => b.degree - a.degree)
    .slice(0, limit);
}
