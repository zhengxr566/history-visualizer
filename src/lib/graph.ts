import { getCollection } from 'astro:content';
import { RELATION_LABELS, yearOf, type Graph, type GraphEdge, type GraphNode } from './constants';

export * from './constants';

let cache: Promise<Graph> | undefined;

/** 读取全部节点和关系，并检查关系两端的节点是否存在（构建时报错，避免断链） */
export function getGraph(): Promise<Graph> {
  cache ??= (async () => {
    const [nodeEntries, relationEntries] = await Promise.all([
      getCollection('nodes'),
      getCollection('relations'),
    ]);

    const nodes: GraphNode[] = nodeEntries.map(({ id, data }) => ({
      id,
      kind: data.kind,
      title: data.title.zh,
      titleEn: data.title.en,
      start: data.start,
      end: data.end,
      location: data.location,
      summary: data.summary,
      significance: data.significance,
    }));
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
        edges.push({
          id: `${entry.id}#${i}`,
          from: r.from,
          to: r.to,
          type: r.type,
          label: RELATION_LABELS[r.type],
          note: r.note,
          analysis: r.analysis,
          mechanisms: r.mechanisms,
          strength: r.strength,
          lag,
          debated: r.confidence === 'debated',
        });
      });
    }
    if (problems.length) throw new Error(`知识图谱数据有误：\n${problems.join('\n')}`);

    return { nodes, edges };
  })();
  return cache;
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
