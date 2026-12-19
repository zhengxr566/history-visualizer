// 浏览器端：地图 + 时间轴 + 关系网络三视图联动。
// 任何一个视图里选中节点，都会通过 select() 同步到其他视图和详情面板。
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 默认按自身文件位置查找 worker，经 Vite 打包后会找不到，这里显式打包并指定。
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { Timeline, DataSet } from 'vis-timeline/standalone';
import 'vis-timeline/styles/vis-timeline-graph2d.min.css';
import cytoscape from 'cytoscape';
import { KIND_COLORS, PERIOD_COLORS, type Graph, type GraphEdge, type GraphNode, type Period } from '../lib/constants';
import { UI, labels, localePath, formatLag as fmtLag, formatRange as fmtRange, type Lang } from '../lib/i18n';

type Dict = (typeof UI)[Lang];

/** 页面其他部分（如因果链卡片）请求在三视图中高亮一条路径 */
export interface PathRequest {
  ids: string[];
  title?: string;
}

type Origin = 'map' | 'timeline' | 'network' | 'detail' | 'init' | 'story';

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';
maplibregl.setWorkerUrl(maplibreWorkerUrl);

/** "1869-11-17" / "1869" / "-0221" → Date（支持公元 100 年以前和公元前） */
function toDate(s: string): Date {
  const bc = s.startsWith('-');
  const [y, m = '1', d = '1'] = (bc ? s.slice(1) : s).split('-');
  const date = new Date(0);
  date.setFullYear(bc ? -Number(y) : Number(y), Number(m) - 1, Number(d));
  date.setHours(0, 0, 0, 0);
  return date;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function init(root: HTMLElement) {
  const dataEl = root.querySelector<HTMLScriptElement>('script[data-graph]');
  if (!dataEl) return;
  const graph: Graph = JSON.parse(dataEl.textContent || '{"nodes":[],"edges":[]}');
  const focus = root.dataset.focus;
  const lang = (root.dataset.lang as Lang) || 'zh';
  // 文案优先读页面里的 JSON（繁体页面已在服务端转换），没有时用内置文案
  const i18nEl = root.querySelector<HTMLScriptElement>('script[data-i18n]');
  const I: { ui: Dict; labels: ReturnType<typeof labels> } = i18nEl
    ? JSON.parse(i18nEl.textContent || '{}')
    : { ui: UI[lang], labels: labels(lang) };
  const U = I.ui;
  const T = U.tv;
  const L = I.labels;
  const formatLag = (lag?: number) => fmtLag(lag, lang);
  const formatRange = (s?: string, e?: string) => fmtRange(s, e, lang);
  // 地图上的中日文标签用浏览器本地字体渲染，按语言选择字形
  const cjkFont = getComputedStyle(document.documentElement).getPropertyValue('--cjk').trim() || 'sans-serif';
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));

  const mapEl = root.querySelector<HTMLElement>('[data-map]')!;
  const timelineEl = root.querySelector<HTMLElement>('[data-timeline]');
  const networkEl = root.querySelector<HTMLElement>('[data-network]');
  const detailEl = root.querySelector<HTMLElement>('[data-detail]')!;

  let selected: string | undefined;
  const listeners: Array<(id: string, origin: Origin) => void> = [];
  const pathListeners: Array<(ids: string[]) => void> = [];
  /** 时间地图的"当前时刻"：之后的节点在地图上变淡；undefined 表示不按时间筛选 */
  const cursorListeners: Array<(t: number | undefined) => void> = [];
  const startTime = (n?: GraphNode) => (n?.start ? toDate(n.start).getTime() : undefined);
  const clearPathFns: Array<() => void> = [];
  let pathActive = false;

  function select(id: string, origin: Origin) {
    if (!byId.has(id) || id === selected) return;
    if (pathActive) {
      pathActive = false;
      for (const fn of clearPathFns) fn();
    }
    selected = id;
    for (const fn of listeners) fn(id, origin);
  }

  function showPath(ids: string[], title?: string) {
    const valid = ids.filter((id) => byId.has(id));
    if (valid.length < 2) return;
    pathActive = true;
    selected = undefined;
    for (const fn of pathListeners) fn(valid);
    renderPathDetail(valid, title);
  }

  const edgeBetween = (a: string, b: string): { e: GraphEdge; reversed: boolean } | undefined => {
    const f = graph.edges.find((e) => e.from === a && e.to === b);
    if (f) return { e: f, reversed: false };
    const r = graph.edges.find((e) => e.from === b && e.to === a);
    return r ? { e: r, reversed: true } : undefined;
  };

  const relMeta = (e: GraphEdge) =>
    [
      e.strength ? `<span class="strength s-${e.strength}">${L.strength[e.strength]}</span>` : '',
      ...e.mechanisms.map((m) => `<span class="mech">${L.mechanism[m]}</span>`),
      e.lag !== undefined ? `<span class="lag">${formatLag(e.lag)}</span>` : '',
      e.debated ? `<span class="debated" title="${U.debatedTitle}">${U.debated}</span>` : '',
    ].join('');

  // ---------- 详情面板 ----------
  listeners.push((id) => {
    const n = byId.get(id)!;
    const item = (e: Graph['edges'][number], otherId: string, incoming: boolean) => {
      const other = byId.get(otherId)!;
      const btn = `<button type="button" data-goto="${otherId}">${escapeHtml(other.title)}</button>`;
      const type = `<span class="rel-type">${e.label}</span>`;
      const meta = relMeta(e);
      const extra =
        (meta ? `<div class="rel-meta">${meta}</div>` : '') +
        (e.note ? `<div class="note">${escapeHtml(e.note)}</div>` : '') +
        (e.analysis ? `<details class="analysis"><summary>${T.analysis}</summary><p>${escapeHtml(e.analysis)}</p></details>` : '');
      return `<li>${incoming ? `${btn} ${type}<span class="dir">${T.toThis}</span>` : `<span class="dir">${T.fromThis}</span> ${type}${btn}`}${extra}</li>`;
    };
    const upstream = graph.edges.filter((e) => e.to === id).map((e) => item(e, e.from, true)).join('');
    const downstream = graph.edges.filter((e) => e.from === id).map((e) => item(e, e.to, false)).join('');
    detailEl.innerHTML = `
      <div class="d-band" style="--kind:${KIND_COLORS[n.kind]}"></div>
      <div class="d-body"><div class="d-main">
        <span class="kind-pill" style="--kind:${KIND_COLORS[n.kind]}">${L.kind[n.kind]}</span>
        <h3>${escapeHtml(n.title)}</h3>
        <p class="en">${escapeHtml(n.titleEn)}</p>
        ${n.start ? `<p class="meta"><b>${U.time}</b>${formatRange(n.start, n.end)}</p>` : ''}
        ${n.location ? `<p class="meta"><b>${U.place}</b>${escapeHtml(n.location.name)}</p>` : ''}
        <p class="d-summary">${escapeHtml(n.summary)}</p>
        ${n.significance ? `<div class="d-sig"><b>${U.significance}</b>${escapeHtml(n.significance)}</div>` : ''}
        <a class="more" href="${localePath(lang, `/node/${n.id}/`)}">${T.nodeDetail}</a>
        </div><div class="d-rels">
        <div>${upstream ? `<h4>${U.upstream}</h4><ul class="rel">${upstream}</ul>` : ''}</div>
        <div>${downstream ? `<h4>${U.downstream}</h4><ul class="rel">${downstream}</ul>` : ''}</div>
      </div></div>`;
  });
  function renderPathDetail(ids: string[], title?: string) {
    const steps = ids
      .map((id, i) => {
        const n = byId.get(id)!;
        const link = i < ids.length - 1 ? edgeBetween(id, ids[i + 1]) : undefined;
        const linkHtml = link
          ? `<div class="p-link"><span class="p-arrow">${link.reversed ? '↑' : '↓'}</span><span class="rel-type">${link.e.label}</span>${
              link.e.lag !== undefined ? `<span class="lag">${formatLag(link.e.lag)}</span>` : ''
            }${link.e.note ? `<span class="p-note">${escapeHtml(link.e.note)}</span>` : ''}</div>`
          : '';
        return `<li><button type="button" data-goto="${id}"><i style="background:${KIND_COLORS[n.kind]}"></i>${escapeHtml(n.title)}</button>${
          n.start ? `<span class="p-date">${formatRange(n.start, n.end)}</span>` : ''
        }${linkHtml}</li>`;
      })
      .join('');
    detailEl.innerHTML = `
      <div class="d-band" style="--kind:var(--accent)"></div>
      <div class="d-body">
        <span class="kind-pill">${T.chain}</span>
        <h3>${escapeHtml(title ?? T.chain)}</h3>
        <p class="en">${T.chainHint}</p>
        <ol class="path">${steps}</ol>
      </div>`;
  }

  detailEl.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-goto]');
    if (btn?.dataset.goto) select(btn.dataset.goto, 'detail');
  });

  // ---------- 地图 ----------
  const located = graph.nodes.filter((n): n is GraphNode & { location: NonNullable<GraphNode['location']> } =>
    Boolean(n.location),
  );
  if (located.length === 0) {
    mapEl.classList.add('empty');
    mapEl.textContent = T.noLocation;
  } else {
    const map = new maplibregl.Map({
      container: mapEl,
      style: MAP_STYLE,
      center: [located[0].location.lng, located[0].location.lat],
      zoom: 2,
      attributionControl: { compact: true },
      localIdeographFontFamily: cjkFont,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const bounds = new maplibregl.LngLatBounds();
    for (const n of located) bounds.extend([n.location.lng, n.location.lat]);

    let ready = false;
    let pending: string | undefined;
    let prevSelected: string | undefined;

    const highlight = (id: string, fly: boolean) => {
      if (prevSelected) map.setFeatureState({ source: 'nodes', id: prevSelected }, { selected: false });
      const n = byId.get(id);
      if (!n?.location) {
        prevSelected = undefined;
        return;
      }
      map.setFeatureState({ source: 'nodes', id }, { selected: true });
      prevSelected = id;
      if (fly) map.flyTo({ center: [n.location.lng, n.location.lat], zoom: Math.max(map.getZoom(), 4), speed: 1.4 });
    };

    map.on('load', () => {
      map.addSource('path', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('nodes', {
        type: 'geojson',
        promoteId: 'id',
        data: {
          type: 'FeatureCollection',
          features: located.map((n) => ({
            type: 'Feature',
            properties: { id: n.id, title: n.title, color: KIND_COLORS[n.kind] },
            geometry: { type: 'Point', coordinates: [n.location.lng, n.location.lat] },
          })),
        },
      });
      map.addSource('edges', {
        type: 'geojson',
        promoteId: 'id',
        data: {
          type: 'FeatureCollection',
          features: graph.edges.flatMap((e) => {
            const a = byId.get(e.from)?.location;
            const b = byId.get(e.to)?.location;
            if (!a || !b) return [];
            return [
              {
                type: 'Feature' as const,
                properties: { id: e.id, debated: e.debated },
                geometry: { type: 'LineString' as const, coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
              },
            ];
          }),
        },
      });
      map.addLayer({
        id: 'edges',
        type: 'line',
        source: 'edges',
        paint: {
          'line-color': '#e0492f',
          'line-opacity': ['case', ['boolean', ['feature-state', 'future'], false], 0.06, 0.4],
          'line-width': 1.2,
          'line-dasharray': [2, 2],
        },
      });
      map.addLayer({
        id: 'path',
        type: 'line',
        source: 'path',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#e0492f', 'line-width': 3, 'line-opacity': 0.85 },
      });
      map.addLayer({
        id: 'nodes',
        type: 'circle',
        source: 'nodes',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': ['case', ['boolean', ['feature-state', 'selected'], false], 10, ['boolean', ['feature-state', 'path'], false], 8, 6],
          'circle-stroke-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#0c0c0d', '#ffffff'],
          'circle-stroke-width': ['case', ['boolean', ['feature-state', 'selected'], false], 3, 1.5],
          'circle-opacity': ['case', ['boolean', ['feature-state', 'future'], false], 0.18, 1],
          'circle-stroke-opacity': ['case', ['boolean', ['feature-state', 'future'], false], 0.3, 1],
        },
      });
      map.addLayer({
        id: 'labels',
        type: 'symbol',
        source: 'nodes',
        layout: {
          'text-field': ['get', 'title'],
          'text-size': 12,
          // 底图字体服务器提供的字体；中日韩文字由浏览器本地字体渲染
          'text-font': ['Noto Sans Regular'],
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#26272b',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.6,
          'text-opacity': ['case', ['boolean', ['feature-state', 'future'], false], 0.2, 1],
        },
      });
      map.fitBounds(bounds, { padding: 50, maxZoom: 6, duration: 0 });

      map.on('click', 'nodes', (ev) => {
        const id = ev.features?.[0]?.properties?.id;
        if (id) select(String(id), 'map');
      });
      map.on('mouseenter', 'nodes', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'nodes', () => (map.getCanvas().style.cursor = ''));

      ready = true;
      if (pendingCursor !== null) applyCursor(pendingCursor);
      if (pendingPath) drawPath(pendingPath);
      else if (pending) highlight(pending, true);
    });

    // 时间筛选：晚于当前时刻的节点和连线变淡
    let pendingCursor: number | undefined | null = null;
    const applyCursor = (t: number | undefined) => {
      for (const n of located) {
        const s = startTime(n);
        map.setFeatureState({ source: 'nodes', id: n.id }, { future: t !== undefined && s !== undefined && s > t });
      }
      for (const e of graph.edges) {
        if (!byId.get(e.from)?.location || !byId.get(e.to)?.location) continue;
        const s = Math.max(startTime(byId.get(e.from)) ?? -Infinity, startTime(byId.get(e.to)) ?? -Infinity);
        map.setFeatureState({ source: 'edges', id: e.id }, { future: t !== undefined && s > t });
      }
    };
    cursorListeners.push((t) => {
      if (!ready) pendingCursor = t;
      else applyCursor(t);
    });

    let pendingPath: string[] | undefined;
    let pathIds: string[] = [];
    const setPathState = (ids: string[], on: boolean) => {
      for (const id of ids) if (byId.get(id)?.location) map.setFeatureState({ source: 'nodes', id }, { path: on });
    };
    const drawPath = (ids: string[]) => {
      if (prevSelected) map.setFeatureState({ source: 'nodes', id: prevSelected }, { selected: false });
      prevSelected = undefined;
      setPathState(pathIds, false);
      pathIds = ids;
      setPathState(ids, true);
      const pts = ids
        .map((id) => byId.get(id)?.location)
        .filter((l): l is NonNullable<GraphNode['location']> => Boolean(l));
      (map.getSource('path') as maplibregl.GeoJSONSource).setData({
        type: 'FeatureCollection',
        features:
          pts.length > 1
            ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.map((l) => [l.lng, l.lat]) } }]
            : [],
      });
      if (pts.length) {
        const b = new maplibregl.LngLatBounds();
        for (const l of pts) b.extend([l.lng, l.lat]);
        map.fitBounds(b, { padding: 60, maxZoom: 5, duration: 800 });
      }
    };
    pathListeners.push((ids) => {
      if (!ready) {
        pendingPath = ids;
        return;
      }
      drawPath(ids);
    });
    clearPathFns.push(() => {
      pendingPath = undefined;
      if (!ready) return;
      setPathState(pathIds, false);
      pathIds = [];
      (map.getSource('path') as maplibregl.GeoJSONSource).setData({ type: 'FeatureCollection', features: [] });
    });

    listeners.push((id, origin) => {
      if (!ready) {
        pending = id;
        return;
      }
      highlight(id, origin !== 'map');
    });
  }

  // ---------- 时间轴 ----------
  const dated = graph.nodes.filter((n) => n.start);
  if (!timelineEl) {
    // 时间地图页面没有单独的时间轴
  } else if (dated.length === 0) {
    timelineEl.classList.add('empty');
    timelineEl.textContent = T.noTime;
  } else {
    const items = new DataSet(
      dated.map((n) => {
        const isRange = Boolean(n.end && n.end !== n.start);
        // 点事件不能带 end 字段（即使是 undefined），否则 vis-timeline 聚焦时会报错
        return {
          id: n.id,
          content: escapeHtml(n.title),
          start: toDate(n.start!),
          ...(isRange ? { end: toDate(n.end!) } : {}),
          type: isRange ? 'range' : 'point',
          className: `kind-${n.kind}`,
          title: `${n.title}（${formatRange(n.start, n.end)}）`,
        };
      }),
    );
    const timeline = new Timeline(timelineEl, items, {
      stack: true,
      maxHeight: 340,
      minHeight: 200,
      zoomKey: 'ctrlKey',
      orientation: { axis: 'top' },
      margin: { item: 6 },
      showCurrentTime: false,
    });
    timeline.on('select', ({ items: ids }: { items: string[] }) => {
      if (ids[0]) select(String(ids[0]), 'timeline');
    });
    listeners.push((id, origin) => {
      if (!items.get(id)) {
        timeline.setSelection([]);
        return;
      }
      timeline.setSelection([id]);
      // 只平移不缩放（focus 会把单点事件放大到毫秒级）
      if (origin !== 'timeline' && origin !== 'init') {
        const item = items.get(id)!;
        const s = (item.start as Date).getTime();
        const e = item.end ? (item.end as Date).getTime() : s;
        timeline.moveTo(new Date((s + e) / 2), { animation: { duration: 600, easingFunction: 'easeInOutQuad' } });
      }
    });
    pathListeners.push((ids) => {
      const present = ids.filter((id) => items.get(id));
      timeline.setSelection(present);
      if (!present.length) return;
      const times = present.flatMap((id) => {
        const it = items.get(id)!;
        const st = (it.start as Date).getTime();
        return [st, it.end ? (it.end as Date).getTime() : st];
      });
      const min = Math.min(...times);
      const max = Math.max(...times);
      const pad = Math.max((max - min) * 0.08, 365 * 24 * 3600 * 1000);
      timeline.setWindow(new Date(min - pad), new Date(max + pad), {
        animation: { duration: 600, easingFunction: 'easeInOutQuad' },
      });
    });
  }

  // ---------- 关系网络（专题页没有） ----------
  if (networkEl) initNetwork(networkEl);
  function initNetwork(networkEl: HTMLElement) {
    const SHAPES = { event: 'ellipse', person: 'round-rectangle', organization: 'hexagon', place: 'rectangle', concept: 'diamond' } as const;
    const degree = new Map<string, number>();
    for (const e of graph.edges) {
      degree.set(e.from, (degree.get(e.from) ?? 0) + 1);
      degree.set(e.to, (degree.get(e.to) ?? 0) + 1);
    }
    const LAYOUT = { name: 'cose', animate: false, nodeRepulsion: () => 12000, idealEdgeLength: () => 85, padding: 24 } as const;
    const cy = cytoscape({
      container: networkEl,
      elements: [
        ...graph.nodes.map((n) => ({
          data: {
            id: n.id,
            label: n.title,
            color: KIND_COLORS[n.kind],
            shape: SHAPES[n.kind],
            size: 14 + Math.min(degree.get(n.id) ?? 0, 8) * 2.5,
          },
        })),
        ...graph.edges.map((e) => ({
          data: { id: e.id, source: e.from, target: e.to, label: e.label },
          classes: e.debated ? 'debated' : '',
        })),
      ],
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            shape: 'data(shape)' as never,
            label: 'data(label)',
            'font-size': 11,
            'font-family': `"Inter Variable", ${cjkFont}`,
            color: '#3a3b40',
            'text-valign': 'bottom',
            'text-margin-y': 4,
            'text-wrap': 'wrap',
            'text-max-width': '90px',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.75,
            'text-background-padding': '1px',
            width: 'data(size)',
            height: 'data(size)',
            'border-width': 2,
            'border-color': '#ffffff',
            'transition-property': 'opacity, width, height',
            'transition-duration': 200,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 1.3,
            'line-color': '#d6d6d2',
            'target-arrow-color': '#d6d6d2',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.8,
            'curve-style': 'bezier',
            label: '',
            'font-size': 10,
            color: '#c23a22',
            'text-rotation': 'autorotate',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.9,
            'text-background-padding': '2px',
          },
        },
        { selector: 'edge.debated', style: { 'line-style': 'dashed' } },
        {
          selector: 'node.path',
          style: { 'border-color': '#e0492f', 'border-width': 3, color: '#0c0c0d', 'font-weight': 'bold', 'z-index': 10 },
        },
        {
          selector: 'edge.path',
          style: { 'line-color': '#e0492f', 'target-arrow-color': '#e0492f', width: 3, label: 'data(label)', 'z-index': 9 },
        },
        { selector: '.faded', style: { opacity: 0.16 } },
        {
          selector: 'node.focus',
          style: { 'border-color': '#0c0c0d', 'border-width': 3, color: '#0c0c0d', 'font-weight': 'bold', 'font-size': 13, 'z-index': 10 },
        },
        {
          selector: 'edge.focus',
          style: { 'line-color': '#e0492f', 'target-arrow-color': '#e0492f', width: 2, label: 'data(label)', 'z-index': 9 },
        },
      ],
      layout: LAYOUT,
      minZoom: 0.2,
      maxZoom: 3,
    });

    // 节点很少时 fit 会放得过大，限制一下
    cy.on('layoutstop', () => {
      cy.stop(true); // 取消布局前排队的居中动画，避免覆盖下面的居中
      if (cy.zoom() > 1.3) cy.zoom(1.3);
      // 重新布局后：大图保持选中节点居中，小图整体居中
      cy.center(selected && cy.nodes().length > 12 ? cy.getElementById(selected) : cy.elements());
    });
    cy.on('tap', 'node', (ev) => select(ev.target.id(), 'network'));
    cy.on('tap', (ev) => {
      if (ev.target === cy) {
        cy.elements().removeClass('faded focus');
      }
    });
    listeners.push((id, origin) => {
      const node = cy.getElementById(id);
      const hood = node.closedNeighborhood();
      cy.elements().removeClass('focus').addClass('faded');
      hood.removeClass('faded');
      node.addClass('focus');
      node.connectedEdges().addClass('focus');
      if (origin !== 'network' && cy.nodes().length > 12) cy.animate({ center: { eles: node } }, { duration: 500 });
    });

    pathListeners.push((ids) => {
      cy.elements().removeClass('focus path').addClass('faded');
      let eles = cy.collection();
      ids.forEach((id, i) => {
        const n = cy.getElementById(id);
        eles = eles.union(n);
        if (i < ids.length - 1) eles = eles.union(n.edgesWith(cy.getElementById(ids[i + 1])));
      });
      eles.removeClass('faded').addClass('path');
      cy.stop(true);
      cy.animate({ fit: { eles, padding: 40 } }, { duration: 600 });
    });
    clearPathFns.push(() => cy.elements().removeClass('path'));

    root.querySelector('[data-fit]')?.addEventListener('click', () => cy.animate({ fit: { eles: cy.elements(), padding: 24 } }, { duration: 400 }));

    // 适应容器尺寸变化（例如窄屏布局切换）
    let fitted = false;
    new ResizeObserver(() => {
      cy.resize();
      // 首次拿到真实尺寸时重新布局并适配视野
      if (!fitted && networkEl.clientHeight > 0) {
        fitted = true;
        cy.layout(LAYOUT).run();
      }
    }).observe(networkEl);

  }

  // ---------- 时间地图（专题页） ----------
  const periodsEl = root.querySelector<HTMLScriptElement>('script[data-periods]');
  if (periodsEl) initStory(JSON.parse(periodsEl.textContent || '[]') as Period[]);

  function initStory(periodDefs: Period[]) {
    const railEl = root.querySelector<HTMLElement>('[data-rail]')!;
    const trackEl = root.querySelector<HTMLElement>('[data-track]')!;
    const periodCard = root.querySelector<HTMLElement>('[data-period-card]')!;
    const evCard = root.querySelector<HTMLElement>('[data-ev-card]')!;
    const playBtn = root.querySelector<HTMLButtonElement>('[data-play]')!;
    const speedBtn = root.querySelector<HTMLButtonElement>('[data-speed]')!;
    const allBtn = root.querySelector<HTMLButtonElement>('[data-all]')!;
    const panel = root.querySelector<HTMLElement>('[data-story-panel]')!;
    const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

    // 时间点：有日期的节点（人物的日期是生年，不算），按时间排序
    const steps = graph.nodes
      .filter((n) => n.start && n.kind !== 'person')
      .map((n) => ({ n, t: startTime(n)!, y: Number(n.start!.startsWith('-') ? '-' + n.start!.slice(1).split('-')[0] : n.start!.split('-')[0]) }))
      .sort((a, b) => a.t - b.t || a.n.title.localeCompare(b.n.title));
    if (!steps.length) {
      panel.querySelector('.scrubber')?.remove();
      railEl.remove();
      periodCard.remove();
      return;
    }
    const lastYear = steps[steps.length - 1].y;
    const periods = (periodDefs.length ? periodDefs : [{ title: '', from: steps[0].y }]).map((p, i, arr) => ({
      ...p,
      to: i < arr.length - 1 ? arr[i + 1].from - 1 : Math.max(lastYear, p.from),
      color: PERIOD_COLORS[i % PERIOD_COLORS.length],
    }));
    const periodOf = (y: number) => {
      let k = 0;
      periods.forEach((p, i) => {
        if (y >= p.from) k = i;
      });
      return k;
    };
    const stepPeriod = steps.map((s) => periodOf(s.y));
    const stepIndex = new Map(steps.map((s, i) => [s.n.id, i]));
    const yearsLabel = (p: (typeof periods)[number]) => (p.from === p.to ? `${p.from}` : `${p.from}–${p.to}`);
    const shortDate = (d: string) => {
      const [y, m] = (d.startsWith('-') ? d.slice(1) : d).split('-');
      return (d.startsWith('-') ? '-' : '') + (m ? `${y}.${m}` : y);
    };

    // 列表：按时期分组
    railEl.innerHTML = periods
      .map((p, k) => {
        const items = steps
          .map((s, i) => ({ s, i }))
          .filter(({ i }) => stepPeriod[i] === k)
          .map(
            ({ s, i }) =>
              `<li data-i="${i}"><button type="button" data-step="${i}"><span class="r-date">${shortDate(s.n.start!)}</span><span>${escapeHtml(s.n.title)}</span></button></li>`,
          )
          .join('');
        if (!items) return '';
        return `<li class="r-period" style="--pc:${p.color}"><i></i>${escapeHtml(p.title || '')}<span>${yearsLabel(p)}</span></li>${items}`;
      })
      .join('');
    const railItems = [...railEl.querySelectorAll<HTMLElement>('li[data-i]')];

    // 时间条：每个时期的宽度按其中的时间点数量分配（保证密集的近年也能点到），时期内按时间线性排列
    const counts = periods.map((_, k) => stepPeriod.filter((x) => x === k).length);
    const weights = counts.map((c) => Math.max(c, 1) + 1.5);
    const total = weights.reduce((a, b) => a + b, 0);
    const GAP = 0.4; // 时期之间的间隔（%）
    const usable = 100 - GAP * (periods.length - 1);
    let acc = 0;
    const segs = periods.map((p, k) => {
      const w = (weights[k] / total) * usable;
      const seg = { left: acc, width: w };
      acc += w + GAP;
      return seg;
    });
    const posOf = (i: number) => {
      const k = stepPeriod[i];
      const p = periods[k];
      const { left, width } = segs[k];
      const t0 = toDate(String(p.from)).getTime();
      const t1 = toDate(String(p.to + 1)).getTime();
      const f = Math.min(Math.max((steps[i].t - t0) / (t1 - t0 || 1), 0), 1);
      return left + 3 + f * (width - 6 > 0 ? width - 6 : 0);
    };
    trackEl.innerHTML =
      segs
        .map(
          (sg, k) =>
            `<div class="sc-seg" data-seg="${k}" style="left:${sg.left}%;width:${sg.width}%;--pc:${periods[k].color}" title="${escapeHtml(
              `${periods[k].title} ${yearsLabel(periods[k])}`.trim(),
            )}"><span>${escapeHtml(periods[k].title)}</span></div><span class="sc-year${k === 0 ? ' first' : ''}" style="left:${sg.left}%">${periods[k].from}</span>`,
        )
        .join('') +
      steps.map((_, i) => `<i class="sc-tick" data-tick="${i}" style="left:${posOf(i)}%"></i>`).join('') +
      `<span class="sc-cursor" data-cursor hidden></span>`;
    trackEl.setAttribute('role', 'slider');
    trackEl.setAttribute('tabindex', '0');
    trackEl.setAttribute('aria-valuemin', '1');
    trackEl.setAttribute('aria-valuemax', String(steps.length));
    trackEl.setAttribute('aria-label', T.story);
    const ticks = [...trackEl.querySelectorAll<HTMLElement>('.sc-tick')];
    const segEls = [...trackEl.querySelectorAll<HTMLElement>('.sc-seg')];
    const cursorEl = trackEl.querySelector<HTMLElement>('[data-cursor]')!;

    let current = -1; // 当前时间点；-1 表示还没开始
    let filtering = false; // 地图是否按当前时刻筛选
    let timer: number | undefined;
    let speed = 1;

    const renderPeriodCard = () => {
      if (current < 0) {
        periodCard.innerHTML = `<p>${escapeHtml(fill(T.storyIntro, { n: steps.length, p: periods.length }))}</p>`;
        return;
      }
      const p = periods[stepPeriod[current]];
      periodCard.style.setProperty('--pc', p.color);
      periodCard.innerHTML = `<div class="pc-head"><i class="pc-dot"></i><b>${escapeHtml(p.title)}</b><span class="pc-years">${yearsLabel(
        p,
      )}</span><span class="pc-step">${fill(T.stepOf, { i: current + 1, n: steps.length })}</span></div>`;
    };

    const renderEvCard = (n: GraphNode) => {
      evCard.style.setProperty('--kind', KIND_COLORS[n.kind]);
      evCard.innerHTML = `<button type="button" class="ec-close" data-close aria-label="${T.close}" title="${T.close}">×</button>
        ${n.start ? `<div class="ec-date">${formatRange(n.start, n.end)}</div>` : ''}
        <h4>${escapeHtml(n.title)}</h4>
        ${n.location ? `<div class="ec-loc">${escapeHtml(n.location.name)}</div>` : ''}
        <p>${escapeHtml(n.summary)}</p>
        <a href="${localePath(lang, `/node/${n.id}/`)}">${T.nodeDetail}</a>`;
      evCard.hidden = false;
    };
    evCard.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('[data-close]')) evCard.hidden = true;
    });

    const setFiltering = (on: boolean) => {
      filtering = on;
      allBtn.classList.toggle('on', !on);
      allBtn.setAttribute('aria-pressed', String(!on));
      const t = on && current >= 0 ? steps[current].t : undefined;
      for (const fn of cursorListeners) fn(t);
      ticks.forEach((el, i) => el.classList.toggle('past', current >= 0 && i <= current));
      railItems.forEach((el) => el.classList.toggle('future', on && current >= 0 && Number(el.dataset.i) > current));
    };

    // 同步到当前时间点（由任何视图的选择触发）
    const sync = (i: number) => {
      current = i;
      cursorEl.hidden = false;
      cursorEl.style.left = `${posOf(i)}%`;
      trackEl.setAttribute('aria-valuenow', String(i + 1));
      trackEl.setAttribute('aria-valuetext', `${steps[i].n.title} ${steps[i].n.start}`);
      segEls.forEach((el, k) => el.classList.toggle('active', k === stepPeriod[i]));
      railItems.forEach((el) => el.classList.toggle('current', Number(el.dataset.i) === i));
      const li = railItems.find((el) => Number(el.dataset.i) === i);
      if (li) {
        // 只滚动列表本身，不带动整个页面
        const top = li.offsetTop - railEl.clientHeight / 2 + li.clientHeight / 2;
        railEl.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
      }
      renderPeriodCard();
      setFiltering(filtering);
    };

    const go = (i: number) => {
      if (i < 0 || i >= steps.length) return;
      if (!filtering) setFiltering(true);
      if (steps[i].n.id === selected) sync(i);
      else select(steps[i].n.id, 'story');
    };

    const stop = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
      playBtn.textContent = '▶';
      playBtn.setAttribute('aria-label', T.play);
      playBtn.title = T.play;
    };
    const tick = () => {
      if (current >= steps.length - 1) return stop();
      go(current + 1);
      timer = window.setTimeout(tick, 4200 / speed);
    };
    const play = () => {
      playBtn.textContent = '❚❚';
      playBtn.setAttribute('aria-label', T.pause);
      playBtn.title = T.pause;
      if (current >= steps.length - 1 || current < 0) go(0);
      else go(current + 1);
      timer = window.setTimeout(tick, 4200 / speed);
    };
    playBtn.addEventListener('click', () => (timer === undefined ? play() : stop()));
    root.querySelector('[data-prev]')!.addEventListener('click', () => {
      stop();
      go(current <= 0 ? 0 : current - 1);
    });
    root.querySelector('[data-next]')!.addEventListener('click', () => {
      stop();
      go(current + 1);
    });
    speedBtn.addEventListener('click', () => {
      speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1;
      speedBtn.textContent = `${speed === 0.5 ? '½' : speed}×`;
    });
    allBtn.addEventListener('click', () => setFiltering(!filtering));
    railEl.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-step]');
      if (!b) return;
      stop();
      go(Number(b.dataset.step));
    });
    // 点击时间条：跳到最近的时间点
    trackEl.addEventListener('click', (ev) => {
      const r = trackEl.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * 100;
      let best = 0;
      steps.forEach((_, i) => {
        if (Math.abs(posOf(i) - x) < Math.abs(posOf(best) - x)) best = i;
      });
      stop();
      go(best);
    });
    trackEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Home') go(0);
      else if (ev.key === 'End') go(steps.length - 1);
      else return;
      ev.preventDefault();
      stop();
    });
    panel.addEventListener('keydown', (ev) => {
      const tag = (ev.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        stop();
        go(ev.key === 'ArrowRight' ? current + 1 : Math.max(current - 1, 0));
      }
    });

    // 任何视图里选中节点：时间条和列表跟着走；不是播放器自己触发的选择会暂停播放
    listeners.push((id, origin) => {
      if (origin !== 'story' && origin !== 'init') stop();
      const n = byId.get(id)!;
      const i = stepIndex.get(id);
      if (i !== undefined) sync(i);
      else {
        railItems.forEach((el) => el.classList.remove('current'));
      }
      if (origin !== 'init') renderEvCard(n);
    });
    pathListeners.push(() => {
      stop();
      evCard.hidden = true;
      // 因果链跨越多个时期，显示整条链时取消时间筛选
      setFiltering(false);
    });

    renderPeriodCard();
    allBtn.classList.add('on');
  }

  document.addEventListener('hv:path', (ev) => {
    const { ids, title } = (ev as CustomEvent<PathRequest>).detail;
    showPath(ids, title);
  });

  if (focus && byId.has(focus)) select(focus, 'init');
  else detailEl.innerHTML = `<p class="hint">${T.hint}</p>`;
}

document.querySelectorAll<HTMLElement>('[data-triple-view]').forEach(init);
