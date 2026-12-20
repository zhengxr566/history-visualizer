// 生成专题"时间地图"的疆域图层：public/territories/<name>.geojson
//
// 数据来源：historical-basemaps（https://github.com/aourednik/historical-basemaps，GPL-3.0），
// 固定在下面的提交版本。原数据对中国部分有不少错误（如 1400 年仍画成蒙古、700 年标为隋），
// 这里按年代挑选正确的快照，改正名称，并用手绘的分界线切分三国、宋金、西夏等并立政权。
// 结果只是示意，不是精确疆域。
//
// 用法：node scripts/build-territories.mjs        （下载的快照缓存在 .cache/historical-basemaps/）
import fs from 'node:fs';
import path from 'node:path';
import polygonClipping from 'polygon-clipping';

const COMMIT = '2bc211ee968eef5706857a171e68c199ae47c80f';
const CACHE = path.resolve('.cache/historical-basemaps');
const OUT_DIR = path.resolve('public/territories');

// ---------- 读取快照 ----------
const snapshots = new Map();
async function snapshot(year) {
  if (snapshots.has(year)) return snapshots.get(year);
  const file = path.join(CACHE, `world_${year}.geojson`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const url = `https://raw.githubusercontent.com/aourednik/historical-basemaps/${COMMIT}/geojson/world_${year}.geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`下载失败 ${url}: ${res.status}`);
    fs.writeFileSync(file, await res.text());
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  snapshots.set(year, data);
  return data;
}

/** GeoJSON 几何 → polygon-clipping 的 MultiPolygon 坐标 */
const toMulti = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

/** 按名称取快照中的政权 */
async function shape(year, name) {
  const data = await snapshot(year);
  const fs_ = data.features.filter((f) => f.properties.NAME === name && f.geometry);
  if (!fs_.length) throw new Error(`world_${year} 中没有 ${name}`);
  return polygonClipping.union(...fs_.map((f) => toMulti(f.geometry)));
}

/** 取快照中位于某个范围内、没有名称的地块（例如台湾岛） */
async function unnamedWithin(year, [x0, y0, x1, y1]) {
  const data = await snapshot(year);
  const hits = data.features.filter((f) => {
    if (f.properties.NAME || !f.geometry) return false;
    const pts = toMulti(f.geometry).flatMap((p) => p[0]);
    return pts.every(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  });
  if (!hits.length) throw new Error(`world_${year} 中 ${[x0, y0, x1, y1]} 范围内没有无名地块`);
  return polygonClipping.union(...hits.map((f) => toMulti(f.geometry)));
}

const poly = (pts) => [[[...pts, pts[0]]]];
const union = (...a) => polygonClipping.union(...a);
const minus = (a, ...b) => polygonClipping.difference(a, ...b);
const and = (a, b) => polygonClipping.intersection(a, b);

// ---------- 手绘分界（经纬度，近似） ----------
// 三国：蜀汉（四川盆地、汉中、南中）
const SHU = poly([[100, 34.0], [104.8, 34.0], [107.2, 33.7], [108.6, 33.0], [109.6, 32.2], [110.3, 31.3], [109.9, 29.5], [108.6, 27.6], [106.6, 25.6], [105.4, 23.2], [103, 22], [97, 22], [97, 28]]);
// 三国：孙吴（长江中下游以南、岭南、交州），北界大致沿长江以北的江淮之间
const WU = poly([[110.3, 31.3], [111.5, 31.4], [112.6, 31.0], [114.2, 30.9], [115.6, 31.2], [117.0, 31.5], [118.4, 32.0], [119.6, 32.3], [122.5, 32.3], [126, 28], [118, 15], [104, 15], [105.4, 23.2], [106.6, 25.6], [108.6, 27.6], [109.9, 29.5]]);
// 宋金：绍兴和议（1142）大致以淮河—大散关为界，此线以南为南宋
const SOUTH_OF_HUAI = poly([[95, 33.9], [102, 33.9], [104.5, 34.2], [107.0, 34.1], [109, 33.5], [111, 33.0], [112.5, 32.6], [114, 32.3], [115.5, 32.4], [117, 32.9], [118.5, 33.3], [119.6, 33.8], [121.5, 34.2], [127, 30], [127, 15], [95, 15]]);
// 西夏：河西走廊、宁夏、河套西部
const XIA = poly([[97, 41.5], [97, 37.6], [100.5, 36.6], [103.5, 35.4], [106.2, 35.6], [107.6, 36.9], [109.2, 37.9], [110.6, 39.0], [110.8, 40.4], [108, 41.8], [103, 42.3]]);

// ---------- 政权列表：[from, to) 年份区间，公元前为负 ----------
const C = {
  qin: '#8c5a3c', han: '#c0504d', xin: '#a86a3d', wei: '#4f7fbf', shu: '#7fa64a', wu: '#e08a3c', jin: '#8a6bb0',
  north: '#3e9bb3', south: '#e08a3c', sui: '#b5803a', tang: '#c9a227', five: '#9a8f7a', liao: '#5b8f7b', song: '#d0644c',
  xia: '#a3925c', jurchen: '#4f7fbf', mongol: '#6f7fa0', yuan: '#6f7fa0', ming: '#c0504d', qing: '#d4a536', other: '#8d9a6a',
};
async function regimes() {
  const han200 = await shape(200, 'Han');
  const wei = minus(han200, SHU, WU);
  const shu = and(han200, SHU);
  const wu = and(han200, WU);
  const song = await shape(1100, 'Song Empire');
  const liao = await shape(1100, 'Liao');
  const xia = minus(XIA, liao);
  const southSong = minus(and(song, SOUTH_OF_HUAI), XIA);
  const jin = minus(union(liao, song), SOUTH_OF_HUAI, XIA);
  const gk = await shape(1279, 'Great Khanate');
  const taiwan = await unnamedWithin(1783, [119.5, 21.5, 122.5, 25.5]);
  return [
    ['qin', '秦', '秦', '秦', 'Qin', -221, -206, C.qin, union(await shape('bc200', 'Han Empire'), await shape('bc200', 'Nan-Yue'), await shape('bc200', 'Min-Yue'))],
    ['han-w1', '西汉', '西漢', '前漢', 'Western Han', -206, -111, C.han, await shape('bc200', 'Han Empire')],
    ['nanyue', '南越', '南越', '南越', 'Nanyue', -204, -111, C.other, await shape('bc200', 'Nan-Yue')],
    ['minyue', '闽越', '閩越', '閩越', 'Minyue', -202, -110, C.five, await shape('bc200', 'Min-Yue')],
    ['han-w2', '西汉', '西漢', '前漢', 'Western Han', -111, 9, C.han, await shape('bc1', 'Han')],
    ['xin', '新', '新', '新', 'Xin', 9, 23, C.xin, await shape('bc1', 'Han')],
    ['han-e', '东汉', '東漢', '後漢', 'Eastern Han', 23, 220, C.han, await shape(100, 'Han')],
    ['wei', '魏', '魏', '魏', 'Cao Wei', 220, 263, C.wei, wei],
    ['wei-2', '魏', '魏', '魏', 'Cao Wei', 263, 266, C.wei, union(wei, shu)],
    ['jin-w1', '西晋', '西晉', '西晋', 'Western Jin', 266, 280, C.jin, union(wei, shu)],
    ['shu', '蜀汉', '蜀漢', '蜀漢', 'Shu Han', 220, 263, C.shu, shu],
    ['wu', '吴', '吳', '呉', 'Eastern Wu', 220, 280, C.wu, wu],
    ['jin-w2', '西晋', '西晉', '西晋', 'Western Jin', 280, 317, C.jin, await shape(300, 'Jin')],
    ['jin-e', '东晋', '東晉', '東晋', 'Eastern Jin', 317, 420, C.jin, await shape(400, 'Jin')],
    ['sixteen', '十六国', '十六國', '五胡十六国', 'Sixteen Kingdoms', 317, 439, C.north, await shape(400, 'Sixteen Kingdoms')],
    ['south', '南朝', '南朝', '南朝', 'Southern dynasties', 420, 589, C.south, await shape(500, 'Jin Empire')],
    ['north', '北朝', '北朝', '北朝', 'Northern dynasties', 439, 581, C.north, await shape(500, 'Toba Wei')],
    ['sui-n', '隋', '隋', '隋', 'Sui', 581, 589, C.sui, await shape(500, 'Toba Wei')],
    ['sui', '隋', '隋', '隋', 'Sui', 589, 618, C.sui, await shape(600, 'Sui Empire')],
    // 原数据把 700 年的唐标成了"Sui Empire"
    ['tang-1', '唐', '唐', '唐', 'Tang', 618, 755, C.tang, await shape(700, 'Sui Empire')],
    ['tang-2', '唐', '唐', '唐', 'Tang', 755, 907, C.tang, await shape(800, 'Tang Empire')],
    ['five', '五代十国', '五代十國', '五代十国', 'Five Dynasties and Ten Kingdoms', 907, 960, C.five, await shape(1000, 'Song Empire')],
    ['liao', '辽', '遼', '遼', 'Liao', 916, 1125, C.liao, liao],
    ['song-n1', '北宋', '北宋', '北宋', 'Northern Song', 960, 1038, C.song, song],
    ['song-n2', '北宋', '北宋', '北宋', 'Northern Song', 1038, 1127, C.song, minus(song, XIA)],
    ['xia', '西夏', '西夏', '西夏', 'Western Xia', 1038, 1227, C.xia, xia],
    ['jin-j1', '金', '金', '金', 'Jin (Jurchen)', 1125, 1127, C.jurchen, liao],
    ['jin-j2', '金', '金', '金', 'Jin (Jurchen)', 1127, 1234, C.jurchen, jin],
    ['song-s', '南宋', '南宋', '南宋', 'Southern Song', 1127, 1279, C.song, southSong],
    ['mongol-1', '蒙古', '蒙古', 'モンゴル帝国', 'Mongol Empire', 1227, 1234, C.mongol, minus(gk, southSong, jin)],
    ['mongol-2', '蒙古', '蒙古', 'モンゴル帝国', 'Mongol Empire', 1234, 1271, C.mongol, minus(gk, southSong)],
    ['yuan-1', '元', '元', '元', 'Yuan', 1271, 1279, C.yuan, minus(gk, southSong)],
    ['yuan-2', '元', '元', '元', 'Yuan', 1279, 1368, C.yuan, gk],
    // 原数据 1400 年仍画成蒙古，这里用 1492 年的明朝轮廓
    ['ming', '明', '明', '明', 'Ming', 1368, 1644, C.ming, await shape(1492, 'Ming Empire')],
    ['qing-1', '清', '清', '清', 'Qing', 1644, 1662, C.qing, await shape(1650, 'Manchu Empire')],
    ['southern-ming', '南明', '南明', '南明', 'Southern Ming', 1644, 1662, C.ming, await shape(1650, 'Post-Ming Warlords')],
    // 原数据 1700 年仍有"明朝残余军阀"，这里用 1715 年的轮廓
    ['qing-2', '清', '清', '清', 'Qing', 1662, 1683, C.qing, minus(await shape(1715, 'Manchu Empire'), taiwan)],
    ['tungning', '明郑', '明鄭', '鄭氏政権', 'Kingdom of Tungning', 1662, 1683, C.ming, taiwan],
    ['qing-3', '清', '清', '清', 'Qing', 1683, 1759, C.qing, union(await shape(1715, 'Manchu Empire'), taiwan)],
    ['qing-4', '清', '清', '清', 'Qing', 1759, 1860, C.qing, union(await shape(1783, 'Qing Empire'), taiwan)],
    ['qing-5', '清', '清', '清', 'Qing', 1860, 1895, C.qing, union(await shape(1880, 'Manchu Empire'), taiwan)],
    // 1895 年《马关条约》割让台湾
    ['qing-6', '清', '清', '清', 'Qing', 1895, 1913, C.qing, minus(await shape(1880, 'Manchu Empire'), taiwan)],
  ];
}

// ---------- 简化与标注点 ----------
function ringArea(r) {
  let a = 0;
  for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
  return a / 2;
}
function simplifyRing(r, tol) {
  // Douglas–Peucker
  const keep = new Uint8Array(r.length);
  keep[0] = keep[r.length - 1] = 1;
  // 闭合环首尾相同，先以离起点最远的点把环分成两段
  let far = 1;
  for (let i = 1; i < r.length - 1; i++)
    if (Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]) > Math.hypot(r[far][0] - r[0][0], r[far][1] - r[0][1])) far = i;
  keep[far] = 1;
  const stack = [[0, far], [far, r.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, dmax = 0;
    const [x1, y1] = r[a], [x2, y2] = r[b];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * r[i][0] - dx * r[i][1] + x2 * y1 - y2 * x1) / len;
      if (d > dmax) (dmax = d), (best = i);
    }
    if (dmax > tol && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return r.filter((_, i) => keep[i]).map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
}
function simplify(multi, tol = 0.04, minArea = 0.15) {
  return multi
    .map((p) => p.map((r) => simplifyRing(r, tol)).filter((r) => r.length >= 4))
    .filter((p) => p.length && Math.abs(ringArea(p[0])) >= minArea);
}
function inside([x, y], polygon) {
  let c = false;
  for (const ring of polygon)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
  return c;
}
function segDist([px, py], [x1, y1], [x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
}
/** 标注点：最大地块内部离边界最远的格点（近似"不可达极"），比质心更不容易落到凹形区域外 */
function labelPoint(multi) {
  const p = multi.reduce((a, b) => (Math.abs(ringArea(b[0])) > Math.abs(ringArea(a[0])) ? b : a));
  const xs = p[0].map((c) => c[0]), ys = p[0].map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.max((x1 - x0) / 40, (y1 - y0) / 40, 0.05);
  let best = [(x0 + x1) / 2, (y0 + y1) / 2], bestD = -1;
  for (let x = x0; x <= x1; x += step)
    for (let y = y0; y <= y1; y += step) {
      if (!inside([x, y], p)) continue;
      let d = Infinity;
      for (const ring of p) for (let i = 0; i < ring.length - 1; i++) d = Math.min(d, segDist([x, y], ring[i], ring[i + 1]));
      if (d > bestD) (bestD = d), (best = [x, y]);
    }
  return best.map((v) => Math.round(v * 100) / 100);
}

// ---------- 输出 ----------
const features = [];
for (const [id, zh, hant, ja, en, from, to, color, geom] of await regimes()) {
  const coords = simplify(geom);
  if (!coords.length) throw new Error(`${id} 简化后为空`);
  const props = { id, zh, hant, ja, en, from, to, color };
  features.push({ type: 'Feature', properties: { ...props, role: 'area' }, geometry: { type: 'MultiPolygon', coordinates: coords } });
  features.push({ type: 'Feature', properties: { ...props, role: 'label' }, geometry: { type: 'Point', coordinates: labelPoint(coords) } });
}
fs.mkdirSync(OUT_DIR, { recursive: true });
const out = {
  type: 'FeatureCollection',
  // 许可说明随文件一起分发（GPL-3.0 要求衍生作品同样以 GPL-3.0 提供并注明来源）
  license: 'GPL-3.0',
  licenseUrl: 'https://www.gnu.org/licenses/gpl-3.0.html',
  attribution:
    'Derived from historical-basemaps by André Ourednik and contributors (https://github.com/aourednik/historical-basemaps, GPL-3.0), ' +
    `commit ${COMMIT}. Revised by historyvisualizer.com: China-related polities corrected, Three Kingdoms / Song–Jin / Western Xia ` +
    'boundaries drawn by hand, simplified. Borders are approximate. ' +
    'Generated by https://github.com/zhengxr566/history-visualizer/blob/main/scripts/build-territories.mjs',
  features,
};
const file = path.join(OUT_DIR, 'china.geojson');
fs.writeFileSync(file, JSON.stringify(out));
console.log(`wrote ${file}: ${features.length / 2} regimes, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
