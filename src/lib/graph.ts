import { getCollection } from 'astro:content';
import { RELATION_LABELS, type Graph, type GraphEdge, type GraphNode } from './constants';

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
    }));
    const ids = new Set(nodes.map((n) => n.id));

    const edges: GraphEdge[] = [];
    const problems: string[] = [];
    for (const entry of relationEntries) {
      entry.data.relations.forEach((r, i) => {
        for (const end of [r.from, r.to]) {
          if (!ids.has(end)) problems.push(`relations/${entry.id} 第 ${i + 1} 条：找不到节点 "${end}"`);
        }
        edges.push({
          id: `${entry.id}#${i}`,
          from: r.from,
          to: r.to,
          type: r.type,
          label: RELATION_LABELS[r.type],
          note: r.note,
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
