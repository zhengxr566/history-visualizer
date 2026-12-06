// 浏览器端：地图 + 时间轴 + 关系网络三视图联动。
// 任何一个视图里选中节点，都会通过 select() 同步到其他视图和详情面板。
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 默认按自身文件位置查找 worker，经 Vite 打包后会找不到，这里显式打包并指定。
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { Timeline, DataSet } from 'vis-timeline/standalone';
import 'vis-timeline/styles/vis-timeline-graph2d.min.css';
import cytoscape from 'cytoscape';
import { KIND_COLORS, type Graph, type GraphEdge, type GraphNode } from '../lib/constants';
import { UI, labels, localePath, formatLag as fmtLag, formatRange as fmtRange, type Lang } from '../lib/i18n';

type Dict = (typeof UI)[Lang];

/** 页面其他部分（如因果链卡片）请求在三视图中高亮一条路径 */
export interface PathRequest {
  ids: string[];
  title?: string;
}

type Origin = 'map' | 'timeline' | 'network' | 'detail' | 'init';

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
  const timelineEl = root.querySelector<HTMLElement>('[data-timeline]')!;
  const networkEl = root.querySelector<HTMLElement>('[data-network]')!;
  const detailEl = root.querySelector<HTMLElement>('[data-detail]')!;

  let selected: string | undefined;
  const listeners: Array<(id: string, origin: Origin) => void> = [];
  const pathListeners: Array<(ids: string[]) => void> = [];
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
      <div class="d-body">
        <span class="kind-pill" style="--kind:${KIND_COLORS[n.kind]}">${L.kind[n.kind]}</span>
        <h3>${escapeHtml(n.title)}</h3>
        <p class="en">${escapeHtml(n.titleEn)}</p>
        ${n.start ? `<p class="meta"><b>${U.time}</b>${formatRange(n.start, n.end)}</p>` : ''}
        ${n.location ? `<p class="meta"><b>${U.place}</b>${escapeHtml(n.location.name)}</p>` : ''}
        <p class="d-summary">${escapeHtml(n.summary)}</p>
        ${n.significance ? `<div class="d-sig"><b>${U.significance}</b>${escapeHtml(n.significance)}</div>` : ''}
        <a class="more" href="${localePath(lang, `/node/${n.id}/`)}">${T.nodeDetail}</a>
        ${upstream ? `<h4>${U.upstream}</h4><ul class="rel">${upstream}</ul>` : ''}
        ${downstream ? `<h4>${U.downstream}</h4><ul class="rel">${downstream}</ul>` : ''}
      </div>`;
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
        data: {
          type: 'FeatureCollection',
          features: graph.edges.flatMap((e) => {
            const a = byId.get(e.from)?.location;
            const b = byId.get(e.to)?.location;
            if (!a || !b) return [];
            return [
              {
                type: 'Feature' as const,
                properties: { debated: e.debated },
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
        paint: { 'line-color': '#e0492f', 'line-opacity': 0.4, 'line-width': 1.2, 'line-dasharray': [2, 2] },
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
        paint: { 'text-color': '#26272b', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
      });
      map.fitBounds(bounds, { padding: 50, maxZoom: 6, duration: 0 });

      map.on('click', 'nodes', (ev) => {
        const id = ev.features?.[0]?.properties?.id;
        if (id) select(String(id), 'map');
      });
      map.on('mouseenter', 'nodes', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'nodes', () => (map.getCanvas().style.cursor = ''));

      ready = true;
      if (pendingPath) drawPath(pendingPath);
      else if (pending) highlight(pending, true);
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
  if (dated.length === 0) {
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

  // ---------- 关系网络 ----------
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

  document.addEventListener('hv:path', (ev) => {
    const { ids, title } = (ev as CustomEvent<PathRequest>).detail;
    showPath(ids, title);
  });

  if (focus && byId.has(focus)) select(focus, 'init');
  else detailEl.innerHTML = `<p class="hint">${T.hint}</p>`;
}

document.querySelectorAll<HTMLElement>('[data-triple-view]').forEach(init);
