// 生成专题"时间地图"的疆域图层：public/territories/<name>.geojson（目前有 china、japan、korea、americas、ryukyu、vietnam、philippines、thailand）
//
// 数据来源：historical-basemaps（https://github.com/aourednik/historical-basemaps，GPL-3.0），
// 固定在下面的提交版本。
// - 中国：原数据有不少错误（如 1400 年仍画成蒙古、700 年标为隋），这里按年代挑选正确的快照，
//   改正名称，并用手绘的分界线切分三国、宋金、西夏等并立政权。
// - 日本：原数据基本只有一个随时间向北扩展的"日本"轮廓，这里只借用它的海岸线，
//   各时期由谁掌权、南北朝和战国的分割、虾夷和奥州藤原氏的范围都是手绘的。
// - 朝鲜半岛：借用海岸线和高句丽、渤海的轮廓；古朝鲜、汉郡县、三国与伽倻、唐的都督府、后三国、
//   高丽的北界、元朝直辖地区和朝鲜王朝向鸭绿江、图们江的扩展都是手绘的。
// - 美洲：各国轮廓取自 1880/1900 年快照；新法兰西、路易斯安那、十三殖民地、美国的扩张步骤、
//   易洛魁与科曼奇的范围是手绘的；殖民帝国的颜色表示主张的范围，远大于实际控制。
// - 琉球：只借用海岸线（与那国岛为手绘）；三山的分界、各岛归入王国的先后和萨摩藩的范围都是手绘的。
// - 越南：借用 1815 年快照中越南、柬埔寨的轮廓和前 200 年的南越；历代南界（横山、海云岭、虬蒙岭等）、
//   南北朝与郑阮的分界、中部高地和西北山地的范围都是手绘的。
// - 菲律宾：借用 1900 年快照中吕宋、棉兰老等八个岛的轮廓；宿务、莱特、保和、马斯巴特和苏禄群岛原数据没有，为手绘。
//   各时期的控制范围（山地、苏丹国、西班牙的沿海据点等）都是手绘的。
// - 泰国：借用 1815、1900 年快照中暹罗、柬埔寨、马来各邦的轮廓；早期各政权、属国和割让地区的分界都是手绘的。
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
async function chinaRegimes() {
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

// ---------- 日本 ----------
const J = {
  yamato: '#b5803a', nara: '#c9a227', heian: '#8a6bb0', north: '#5b8f7b', ezo: '#7f9aa8', oshu: '#a3925c',
  kamakura: '#4f7fbf', kenmu: '#c0504d', muromachi: '#3e9bb3', southCourt: '#e08a3c', sengoku: '#9a8f7a',
  oda: '#d0644c', toyotomi: '#d4a536', tokugawa: '#4a7a5c', ryukyu: '#c66a9a', meiji: '#c0504d',
};
// 北纬线以北 / 以西等手绘范围（近似）
const northOf = (lat) => poly([[125, lat], [150, lat], [150, 47], [125, 47]]);
const westOf = (lng) => poly([[120, 20], [lng, 20], [lng, 47], [120, 47]]);
// 九州（不含本州西端）
const KYUSHU = poly([[128.3, 30.8], [132.4, 30.8], [132.4, 33.6], [131.25, 33.6], [131.05, 33.93], [130.8, 33.93], [130.6, 34.3], [128.3, 34.3]]);
// 南朝据点吉野一带
const YOSHINO = poly([[135.45, 33.85], [136.35, 33.85], [136.35, 34.45], [135.45, 34.45]]);
// 织田信长 1582 年前后控制的近畿、东海、北陆一带
const ODA = poly([[134.3, 34.1], [134.3, 35.7], [135.6, 36.0], [136.2, 36.6], [137.6, 36.7], [138.9, 35.9], [138.5, 34.6], [137.2, 34.6], [136.7, 33.8], [135.2, 33.7]]);
// 北海道范围：南界沿津轻海峡，不含本州北端；北界在宗谷海峡以南（不含库页岛），
// 东界在根室半岛和知床半岛（不含国后岛等南千岛群岛）
const HOKKAIDO = poly([[139.0, 41.33], [140.6, 41.33], [140.75, 41.65], [142.5, 41.65], [145.9, 42.9], [145.9, 43.5], [145.4, 43.55], [145.4, 45.6], [139.0, 45.6]]);
// 松前藩（北海道南端）
const MATSUMAE = poly([[139.7, 41.3], [141.3, 41.3], [141.3, 42.05], [139.7, 42.05]]);

async function japanRegimes() {
  // 海岸线取自 1800 年的"日本"（较早的快照缺少本州北端，bc1 中的北海道轮廓面积为零）
  const japan1800 = await shape(1800, 'Japan');
  const main = minus(and(japan1800, poly([[128, 30.2], [146, 30.2], [146, 41.7], [128, 41.7]])), HOKKAIDO); // 本州、四国、九州
  const ezo = and(japan1800, HOKKAIDO);
  const yam500 = and(main, await shape(500, 'Yamato'));
  const yam600 = and(main, await shape(600, 'Yamato'));
  const ryukyu = await unnamedWithin(800, [122.5, 24, 131.6, 29.5]);
  const matsumae = and(ezo, MATSUMAE);
  const oshu = and(main, northOf(38.3));
  const late = and(main, northOf(39.5));
  const kyushu = and(main, KYUSHU);
  const yoshino = and(main, YOSHINO);
  const west = and(main, westOf(138.6));
  const R = (id, zh, hant, ja, en, from, to, color, g) => [id, zh, hant, ja, en, from, to, color, g];
  return [
    R('yamato-1', '大和政权', '大和政權', 'ヤマト王権', 'Yamato kingship', 250, 600, J.yamato, yam500),
    R('yamato-2', '大和政权', '大和政權', 'ヤマト王権', 'Yamato kingship', 600, 710, J.yamato, yam600),
    R('emishi-1', '虾夷', '蝦夷', '蝦夷', 'Emishi', 250, 600, J.north, minus(main, yam500)),
    R('emishi-2', '虾夷', '蝦夷', '蝦夷', 'Emishi', 600, 794, J.north, minus(main, yam600)),
    R('emishi-3', '虾夷', '蝦夷', '蝦夷', 'Emishi', 794, 811, J.north, late),
    R('nara', '朝廷（奈良）', '朝廷（奈良）', '朝廷（奈良）', 'Imperial court (Nara)', 710, 794, J.nara, yam600),
    R('heian-1', '朝廷（平安）', '朝廷（平安）', '朝廷（平安）', 'Imperial court (Heian)', 794, 811, J.heian, minus(main, late)),
    R('heian-2', '朝廷（平安）', '朝廷（平安）', '朝廷（平安）', 'Imperial court (Heian)', 811, 1087, J.heian, main),
    R('heian-3', '朝廷（平安）', '朝廷（平安）', '朝廷（平安）', 'Imperial court (Heian)', 1087, 1185, J.heian, minus(main, oshu)),
    R('oshu', '奥州藤原氏', '奧州藤原氏', '奥州藤原氏', 'Northern Fujiwara', 1087, 1189, J.oshu, oshu),
    R('kamakura-1', '镰仓幕府', '鎌倉幕府', '鎌倉幕府', 'Kamakura shogunate', 1185, 1189, J.kamakura, minus(main, oshu)),
    R('kamakura-2', '镰仓幕府', '鎌倉幕府', '鎌倉幕府', 'Kamakura shogunate', 1189, 1333, J.kamakura, main),
    R('kenmu', '建武政权', '建武政權', '建武政権', 'Kenmu regime', 1333, 1336, J.kenmu, main),
    R('muromachi-1', '室町幕府（北朝）', '室町幕府（北朝）', '室町幕府（北朝）', 'Muromachi shogunate (Northern Court)', 1336, 1361, J.muromachi, minus(main, yoshino)),
    R('muromachi-2', '室町幕府（北朝）', '室町幕府（北朝）', '室町幕府（北朝）', 'Muromachi shogunate (Northern Court)', 1361, 1372, J.muromachi, minus(main, yoshino, kyushu)),
    R('muromachi-3', '室町幕府（北朝）', '室町幕府（北朝）', '室町幕府（北朝）', 'Muromachi shogunate (Northern Court)', 1372, 1392, J.muromachi, minus(main, yoshino)),
    R('south-1', '南朝', '南朝', '南朝', 'Southern Court', 1336, 1361, J.southCourt, yoshino),
    R('south-2', '南朝', '南朝', '南朝', 'Southern Court', 1361, 1372, J.southCourt, union(yoshino, kyushu)),
    R('south-3', '南朝', '南朝', '南朝', 'Southern Court', 1372, 1392, J.southCourt, yoshino),
    R('muromachi-4', '室町幕府', '室町幕府', '室町幕府', 'Muromachi shogunate', 1392, 1467, J.muromachi, main),
    R('sengoku-1', '战国大名割据', '戰國大名割據', '戦国大名', 'Sengoku daimyo', 1467, 1568, J.sengoku, main),
    R('oda', '织田政权', '織田政權', '織田政権', 'Oda regime', 1568, 1582, J.oda, and(main, ODA)),
    R('sengoku-2', '战国大名割据', '戰國大名割據', '戦国大名', 'Sengoku daimyo', 1568, 1582, J.sengoku, minus(main, ODA)),
    R('toyotomi-1', '丰臣政权', '豐臣政權', '豊臣政権', 'Toyotomi regime', 1582, 1587, J.toyotomi, minus(west, kyushu)),
    R('toyotomi-2', '丰臣政权', '豐臣政權', '豊臣政権', 'Toyotomi regime', 1587, 1590, J.toyotomi, west),
    R('sengoku-3', '战国大名割据', '戰國大名割據', '戦国大名', 'Sengoku daimyo', 1582, 1587, J.sengoku, union(minus(main, west), kyushu)),
    R('sengoku-4', '战国大名割据', '戰國大名割據', '戦国大名', 'Sengoku daimyo', 1587, 1590, J.sengoku, minus(main, west)),
    R('toyotomi-3', '丰臣政权', '豐臣政權', '豊臣政権', 'Toyotomi regime', 1590, 1600, J.toyotomi, main),
    R('tokugawa-0', '德川氏', '德川氏', '徳川氏', 'Tokugawa', 1600, 1603, J.tokugawa, main),
    R('edo-1', '江户幕府', '江戶幕府', '江戸幕府', 'Tokugawa shogunate', 1603, 1604, J.tokugawa, main),
    R('edo-2', '江户幕府', '江戶幕府', '江戸幕府', 'Tokugawa shogunate', 1604, 1868, J.tokugawa, union(main, matsumae)),
    R('meiji', '明治政府', '明治政府', '明治政府', 'Meiji government', 1868, 1869, J.meiji, union(main, matsumae)),
    R('ezo-1', '虾夷地', '蝦夷地', '蝦夷地', 'Ezo', 250, 1604, J.ezo, ezo),
    R('ezo-2', '虾夷地', '蝦夷地', '蝦夷地', 'Ezo', 1604, 1869, J.ezo, minus(ezo, MATSUMAE)),
    R('sanzan', '琉球（三山）', '琉球（三山）', '琉球（三山）', 'Ryukyu (Three Kingdoms)', 1314, 1429, J.ryukyu, ryukyu),
    R('ryukyu', '琉球王国', '琉球王國', '琉球王国', 'Ryukyu Kingdom', 1429, 1879, J.ryukyu, ryukyu),
  ];
}

// ---------- 朝鲜半岛 ----------
const K = {
  gojoseon: '#8c6d3f', samhan: '#b8a98a', han: '#c0504d', buyeo: '#7d8f5a', goguryeo: '#3f7cac',
  baekje: '#d08a3c', silla: '#c9a227', gaya: '#9a6fb0', tamna: '#6fa8a0', tang: '#c0504d',
  balhae: '#5b8f7b', hubaekje: '#d08a3c', taebong: '#7a6bb0', goryeo: '#4a90a4', yuan: '#9a8f7a',
  joseon: '#4a7a5c', empire: '#a24a6a',
};
const kNorth = (lat) => poly([[115, lat], [140, lat], [140, 50], [115, 50]]);
const kSouth = (lat) => poly([[115, 30], [140, 30], [140, lat], [115, lat]]);
// 古朝鲜（晚期，约前 4–前 2 世纪）：辽东以东到大同江流域。中心和范围在学界有很大争议，这里只是示意
const GOJOSEON = poly([[121.8, 40.0], [122.6, 41.6], [124.5, 42.4], [126.6, 41.7], [127.4, 40.2], [126.7, 38.9], [125.1, 37.8], [124.2, 38.4], [124.6, 39.8], [123.0, 39.5]]);
// 乐浪郡等汉郡县（以今平壤一带为中心的通说；位置亦有异说）
const LELANG = poly([[124.2, 37.6], [124.2, 40.0], [126.0, 40.2], [127.0, 39.3], [126.8, 37.8], [125.5, 37.6]]);
// 夫余（松花江流域，近似）
const BUYEO = poly([[123.5, 42.8], [123.5, 45.6], [127.5, 46.0], [128.8, 44.5], [127.8, 42.8]]);
// 小白山脉一线以西（马韩—百济方向），以东为辰韩、弁韩—新罗、伽倻方向
const WEST = poly([[123.5, 33.8], [127.55, 33.8], [127.55, 34.9], [127.7, 35.4], [127.9, 35.9], [128.0, 36.5], [127.9, 37.0], [127.6, 37.5], [127.4, 38.4], [123.5, 38.4]]);
const BAEKJE_CORE = poly([[126.4, 37.0], [126.4, 37.8], [127.4, 37.8], [127.5, 37.0]]); // 汉江下游（汉城时期）
const SILLA_CORE = poly([[128.8, 35.5], [128.8, 36.2], [129.6, 36.2], [129.6, 35.5]]); // 庆州一带
const GAYA = poly([[127.6, 34.8], [127.6, 35.8], [128.3, 36.0], [128.8, 35.6], [129.0, 35.1], [128.6, 34.7]]); // 洛东江以西
const JEJU_BOX = poly([[125.9, 33.0], [127.1, 33.0], [127.1, 33.7], [125.9, 33.7]]);
// 统一新罗北界：大同江—元山湾一线（735 年唐承认大同江以南归新罗；此前大致在临津江一线，这里不细分）
const USILLA_BOX = poly([[123.5, 33], [131.5, 33], [131.5, 39.0], [127.4, 39.15], [125.75, 39.0], [125.0, 38.7], [123.5, 38.7]]);
// 高丽 993 年后的北界：取得鸭绿江下游以东（江东六州）后，大致沿日后千里长城一线，从鸭绿江口斜向东海岸
const GOR_B = poly([[123.5, 30], [131.5, 30], [131.5, 39.7], [128.5, 39.75], [127.5, 39.85], [126.5, 40.1], [125.5, 40.4], [124.6, 40.5], [123.5, 40.6]]);
// 元朝直辖：双城总管府（东北，1258–1356）、东宁府（西北，1270–1290）
const SSANGSEONG = poly([[127.0, 38.9], [129.8, 38.9], [129.8, 40.2], [127.0, 40.2]]);
const DONGNYEONG = poly([[123.5, 38.4], [127.0, 38.4], [127.0, 41], [123.5, 41]]);
// 高丽末（1356 年收复双城后）与朝鲜初的北界；15 世纪 30–40 年代设四郡六镇后扩展到鸭绿江、图们江
const LATE_N = poly([[123.5, 40.6], [126.5, 40.6], [127.5, 40.3], [129.0, 40.8], [131.5, 40.8], [131.5, 45], [123.5, 45]]);

async function koreaRegimes() {
  // 原始轮廓先做轻度简化：完整精度的海岸线在多次裁切时会触发 polygon-clipping 的浮点精度错误
  const base = async (y, n) => simplify(await shape(y, n), 0.004, 0);
  const pen = await base(1800, 'Korea'); // 半岛与济州岛的海岸线
  const jeju = and(pen, JEJU_BOX);
  const main = minus(pen, JEJU_BOX);
  const kog300 = await base(300, 'Koguryo');
  const kog600 = await base(600, 'Koguryo');
  const bal900 = await base(900, 'Balhae');
  const land = union(pen, kog600, bal900);
  const kogAll = and(land, union(kog300, kog600));
  const west = and(main, WEST);
  const east = minus(main, WEST);
  const bj4 = minus(west, kNorth(36.9)); // 553 年后的百济
  const usilla = and(main, USILLA_BOX);
  const se = minus(and(main, kSouth(36.6)), WEST); // 后三国时期的新罗
  const hubaekje = and(west, kSouth(36.4));
  const north936 = minus(usilla, hubaekje, se); // 泰封—高丽
  const gorA = and(main, kSouth(39.7));
  const gorB = and(main, GOR_B);
  const ss = and(gorB, SSANGSEONG);
  const dn = and(gorB, DONGNYEONG);
  const gorLate = minus(pen, LATE_N);
  const R = (id, zh, hant, ja, en, from, to, color, g) => [id, zh, hant, ja, en, from, to, color, g];
  const goguryeo = (id, from, to, g) => R(id, '高句丽', '高句麗', '高句麗', 'Goguryeo', from, to, K.goguryeo, g);
  const baekje = (id, from, to, g) => R(id, '百济', '百濟', '百済', 'Baekje', from, to, K.baekje, g);
  const silla = (id, from, to, g) => R(id, '新罗', '新羅', '新羅', 'Silla', from, to, K.silla, g);
  const goryeo = (id, from, to, g) => R(id, '高丽', '高麗', '高麗', 'Goryeo', from, to, K.goryeo, g);
  return [
    R('gojoseon', '古朝鲜（范围有争议）', '古朝鮮（範圍有爭議）', '古朝鮮（範囲に諸説）', 'Gojoseon (extent disputed)', -300, -108, K.gojoseon, and(land, GOJOSEON)),
    R('samhan-0', '三韩', '三韓', '三韓', 'Samhan', -300, -57, K.samhan, and(main, kSouth(37.6))),
    R('lelang', '乐浪郡等（汉郡县）', '樂浪郡等（漢郡縣）', '楽浪郡など（漢の郡県）', 'Lelang and other Han commanderies', -108, 313, K.han, and(land, LELANG)),
    R('buyeo', '夫余', '夫餘', '夫余', 'Buyeo', -200, 494, K.buyeo, minus(BUYEO, kog300, kog600)),
    R('mahan-1', '马韩', '馬韓', '馬韓', 'Mahan', -57, -18, K.samhan, and(west, kSouth(37.6))),
    R('mahan-2', '马韩', '馬韓', '馬韓', 'Mahan', -18, 350, K.samhan, minus(and(west, kSouth(37.6)), BAEKJE_CORE)),
    R('jinhan-1', '辰韩、弁韩', '辰韓、弁韓', '辰韓・弁韓', 'Jinhan and Byeonhan', -57, 42, K.samhan, minus(and(east, kSouth(37.0)), SILLA_CORE)),
    R('jinhan-2', '辰韩、弁韩', '辰韓、弁韓', '辰韓・弁韓', 'Jinhan and Byeonhan', 42, 350, K.samhan, minus(and(east, kSouth(37.0)), SILLA_CORE, GAYA)),
    goguryeo('goguryeo-1', -37, 313, minus(and(land, kog300), LELANG, kSouth(38.6))),
    goguryeo('goguryeo-2', 313, 404, minus(union(and(land, kog300), and(land, LELANG)), kSouth(38.0))),
    goguryeo('goguryeo-3', 404, 475, minus(kogAll, kSouth(38.0))),
    goguryeo('goguryeo-4', 475, 551, minus(kogAll, kSouth(37.0))),
    goguryeo('goguryeo-5', 551, 668, minus(kogAll, kSouth(37.9))),
    baekje('baekje-1', -18, 350, and(main, BAEKJE_CORE)),
    baekje('baekje-2', 350, 475, minus(west, kNorth(38.0))),
    baekje('baekje-3', 475, 553, minus(west, kNorth(37.0))),
    baekje('baekje-4', 553, 660, bj4),
    silla('silla-1', -57, 350, and(main, SILLA_CORE)),
    silla('silla-2', 350, 553, minus(and(east, kSouth(37.0)), GAYA)),
    silla('silla-3', 553, 562, minus(and(main, kSouth(37.9)), bj4, GAYA)),
    silla('silla-4', 562, 668, minus(and(main, kSouth(37.9)), bj4)),
    R('gaya', '伽倻', '伽倻', '伽耶', 'Gaya confederacy', 42, 562, K.gaya, and(main, GAYA)),
    R('tamna', '耽罗', '耽羅', '耽羅', 'Tamna', 400, 1105, K.tamna, jeju),
    R('ungjin', '唐（熊津都督府）', '唐（熊津都督府）', '唐（熊津都督府）', 'Tang (Ungjin Commandery)', 660, 671, K.tang, bj4),
    R('andong', '唐（安东都护府）', '唐（安東都護府）', '唐（安東都護府）', 'Tang (Protectorate General to Pacify the East)', 668, 698, K.tang, minus(kogAll, usilla)),
    R('usilla-1', '新罗（统一新罗）', '新羅（統一新羅）', '新羅（統一新羅）', 'Unified Silla', 668, 671, K.silla, minus(usilla, bj4)),
    R('usilla-2', '新罗（统一新罗）', '新羅（統一新羅）', '新羅（統一新羅）', 'Unified Silla', 671, 892, K.silla, usilla),
    R('balhae', '渤海', '渤海', '渤海', 'Balhae', 698, 926, K.balhae, minus(bal900, usilla)),
    R('hubaekje', '后百济', '後百濟', '後百済', 'Later Baekje', 892, 936, K.hubaekje, hubaekje),
    silla('silla-late', 892, 935, se),
    R('gungye-0', '豪族割据', '豪族割據', '豪族の割拠', 'Regional strongmen', 892, 901, K.samhan, north936),
    R('taebong', '泰封（后高句丽）', '泰封（後高句麗）', '泰封（後高句麗）', 'Taebong (Later Goguryeo)', 901, 918, K.taebong, north936),
    goryeo('goryeo-0', 918, 935, north936),
    goryeo('goryeo-0b', 935, 936, union(north936, se)),
    goryeo('goryeo-1', 936, 993, gorA),
    goryeo('goryeo-2', 993, 1105, gorB),
    goryeo('goryeo-3', 1105, 1258, union(gorB, jeju)),
    goryeo('goryeo-4', 1258, 1270, minus(union(gorB, jeju), ss)),
    goryeo('goryeo-5', 1270, 1273, minus(union(gorB, jeju), ss, dn)),
    goryeo('goryeo-6', 1273, 1290, minus(gorB, ss, dn)),
    goryeo('goryeo-7', 1290, 1294, minus(gorB, ss)),
    goryeo('goryeo-8', 1294, 1356, minus(union(gorB, jeju), ss)),
    goryeo('goryeo-9', 1356, 1392, gorLate),
    R('ssangseong', '元（双城总管府）', '元（雙城總管府）', '元（双城総管府）', 'Yuan (Ssangseong Prefecture)', 1258, 1356, K.yuan, ss),
    R('dongnyeong', '元（东宁府）', '元（東寧府）', '元（東寧府）', 'Yuan (Dongnyeong Prefecture)', 1270, 1290, K.yuan, dn),
    R('tamna-yuan', '元（耽罗总管府）', '元（耽羅總管府）', '元（耽羅総管府）', 'Yuan (Tamna)', 1273, 1294, K.yuan, jeju),
    R('joseon-1', '朝鲜王朝', '朝鮮王朝', '朝鮮王朝', 'Joseon', 1392, 1450, K.joseon, gorLate),
    R('joseon-2', '朝鲜王朝', '朝鮮王朝', '朝鮮王朝', 'Joseon', 1450, 1897, K.joseon, pen),
    R('empire', '大韩帝国', '大韓帝國', '大韓帝国', 'Korean Empire', 1897, 1910, K.empire, pen),
  ];
}

// ---------- 美洲 ----------
const A = {
  maya: '#5b8f7b', aztec: '#b5803a', inca: '#a86a3d', andes: '#8d9a6a', native: '#6f8f4e',
  spain: '#c9a227', portugal: '#4f9a6b', britain: '#b5513f', france: '#5b7fc7', dutch: '#d4793a', russia: '#7a7f8c',
  usa: '#35589a', mexico: '#3f8f6a', canada: '#c0687a', brazil: '#4f9a6b', haiti: '#8a4fa0', colombia: '#d0a040',
  peru: '#b0607a', bolivia: '#8a9a4b', chile: '#6f6fb0', plata: '#5fa8c7', paraguay: '#9a8f7a', uruguay: '#3e9bb3',
  central: '#a3728c', venezuela: '#cf8f5a', ecuador: '#7fa64a', cuba: '#a24a6a',
};
// 密西西比河（自河口向北到源头一带），用来分开路易斯安那与东部
const MISSISSIPPI = [[-89.2, 29.0], [-91.0, 30.2], [-91.5, 31.2], [-91.0, 33.0], [-90.0, 35.0], [-89.2, 37.0], [-90.2, 38.8], [-91.4, 40.4], [-90.3, 41.8], [-91.2, 43.5], [-92.8, 44.8], [-94.2, 46.4], [-95.2, 47.4], [-95.2, 49.6]];
// 大陆分水岭（北纬 49 度到 42 度），路易斯安那与俄勒冈的分界
const DIVIDE = [[-114.0, 49.6], [-113.0, 46.0], [-110.5, 44.4], [-109.0, 42.0]];
// 路易斯安那购地：南界大致按 1819 年《亚当斯—奥尼斯条约》
const LOUISIANA = poly([...MISSISSIPPI, ...DIVIDE, [-106.4, 40.0], [-106.0, 38.0], [-100.0, 37.9], [-100.0, 34.5], [-97.0, 33.8], [-94.5, 33.6], [-94.0, 33.0], [-93.9, 31.0], [-93.7, 29.0]]);
const EAST = poly([...MISSISSIPPI, [-60, 49.6], [-60, 23], [-89.2, 23]]);
const FLORIDA = poly([[-87.5, 31.0], [-85.0, 31.0], [-84.8, 30.7], [-82.0, 30.5], [-81.0, 30.8], [-79.0, 30.8], [-79.0, 24.0], [-87.5, 24.0]]);
const TEXAS = poly([[-94.0, 33.6], [-97.0, 33.9], [-100.0, 34.5], [-100.0, 36.5], [-103.0, 36.5], [-103.0, 32.0], [-106.6, 32.0], [-106.6, 31.6], [-104.6, 29.3], [-103.1, 28.7], [-102.4, 29.6], [-101.3, 29.4], [-99.6, 27.4], [-99.1, 26.2], [-97.0, 25.6], [-93.5, 29.0]]);
const OREGON = poly([[-126, 42.0], [-126, 49.6], ...DIVIDE]);
// 十三殖民地：阿巴拉契亚山脉以东
const COLONIES = poly([[-79.5, 30.8], [-82.0, 30.8], [-84.0, 34.6], [-82.0, 36.6], [-80.0, 38.6], [-78.8, 41.0], [-76.0, 42.4], [-74.2, 44.0], [-71.5, 45.0], [-70.3, 46.0], [-69.0, 47.6], [-66.5, 47.6], [-66.5, 43.0], [-75, 34]]);
const VIRGINIA = poly([[-78.5, 36.6], [-78.0, 38.6], [-75.5, 39.4], [-74.8, 37.0], [-75.5, 36.4]]);
const NEW_ENGLAND = poly([[-73.0, 41.0], [-72.8, 43.0], [-70.5, 43.8], [-69.3, 43.6], [-69.5, 41.0]]);
const NEW_NETHERLAND = poly([[-75.6, 39.4], [-75.0, 41.5], [-74.6, 43.0], [-73.2, 43.0], [-73.0, 41.0], [-72.5, 40.4], [-74.2, 38.6]]);
// 新法兰西核心：圣劳伦斯河与五大湖
const ST_LAWRENCE = poly([[-79.5, 43.8], [-79.5, 47.5], [-72.0, 49.0], [-65.0, 51.0], [-60.0, 50.6], [-60.5, 48.5], [-64.8, 48.0], [-69.2, 47.3], [-71.5, 45.0], [-75.0, 44.8]]);
const LAKES = poly([[-95.2, 48.0], [-95.0, 50.0], [-84.0, 50.0], [-78.0, 48.5], [-65.0, 52.0], [-57.0, 52.0], [-60.0, 48.3], [-64.5, 47.8], [-69.0, 47.6], [-71.5, 45.0], [-74.8, 44.8], [-79.2, 43.0], [-83.4, 41.5], [-88.0, 45.5]]);
const ATLANTIC_CA = poly([[-69.0, 47.6], [-64.5, 47.8], [-60.0, 48.3], [-59.0, 52.0], [-52.0, 52.0], [-52.0, 46.0], [-60.0, 42.5], [-67.5, 43.5], [-68.5, 46.0]]);
const HAUDENOSAUNEE = poly([[-79.0, 42.0], [-79.0, 43.4], [-76.2, 43.7], [-74.6, 43.2], [-74.8, 42.2], [-76.5, 41.8]]);
const COMANCHERIA = poly([[-103.5, 37.8], [-99.0, 37.8], [-97.8, 34.5], [-98.3, 30.6], [-100.5, 30.2], [-103.0, 32.5]]);
const INCA_CORE = poly([[-76.0, -11.0], [-70.0, -11.0], [-69.5, -16.5], [-76.0, -16.5]]);
const PANAMA = poly([[-83.2, 6.8], [-83.2, 10.0], [-77.3, 10.0], [-77.3, 8.4], [-77.9, 7.2], [-78.5, 6.8]]);
const BOX = (x0, y0, x1, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

async function americasRegimes() {
  // 先简化再运算：大陆轮廓点很多，直接运算既慢又容易出错
  const base = async (y, n) => simplify(await shape(y, n), 0.04, 0.02);
  const us = await base(1880, 'United States of America');
  const usC = and(us, BOX(-126, 23, -60, 49.6));
  const alaska = and(us, BOX(-172, 50, -128, 72));
  const florida = and(usC, FLORIDA);
  const louisiana = and(usC, LOUISIANA);
  const texas = minus(and(usC, TEXAS), louisiana);
  const oregon = minus(and(usC, OREGON), louisiana);
  const east = minus(and(usC, EAST), florida, louisiana);
  const cession = minus(usC, louisiana, texas, oregon, east, florida);
  const canadaAll = and(await base(1880, 'Canada'), BOX(-142, 41, -50, 72));
  const canadaS = and(canadaAll, BOX(-142, 41, -50, 60));
  const atlanticCa = and(canadaAll, ATLANTIC_CA);
  const lakes = minus(and(canadaAll, LAKES), atlanticCa);
  const rupert = minus(and(canadaAll, await base(1715, "Rupert's Land")), lakes, atlanticCa);
  const haud = and(usC, HAUDENOSAUNEE);
  const com = and(usC, COMANCHERIA);
  const colonies = minus(and(usC, COLONIES), haud);

  const M = {};
  for (const n of ['Mexico', 'Guatemala', 'Honduras', 'Nicaragua', 'Costa Rica', 'El Salvador', 'Colombia', 'Venezuela', 'Ecuador', 'Peru', 'Bolivia', 'Chile', 'Argentina', 'Paraguay', 'Uruguay', 'Dutch Guiana', 'British Guiana', 'French Guiana', 'Dominican Republic', 'Haiti', 'Spain']) M[n] = await base(1880, n);
  const brazil = await base(1880, 'Kingdom of Brazil');
  const cubaPr = and(M.Spain, BOX(-86, 17, -64, 24));
  const cuba = and(cubaPr, BOX(-86, 19, -73.5, 24));
  const pr = and(cubaPr, BOX(-68, 17, -64, 19));
  const hisp = union(M['Dominican Republic'], M.Haiti);
  const central = union(M.Guatemala, M.Honduras, M.Nicaragua, M['Costa Rica'], M['El Salvador']);
  const gran = union(M.Colombia, M.Venezuela, M.Ecuador);
  const mapuche = await base(1783, 'Mapuche');
  const chile = minus(M.Chile, mapuche);
  const arg = minus(M.Argentina, mapuche);
  const guianas = union(M['Dutch Guiana'], M['British Guiana'], M['French Guiana']);
  const cone = [mapuche, guianas];

  const nsp1530 = await base(1530, 'Viceroyalty of New Spain');
  const nsp1600 = await base(1600, 'Viceroyalty of New Spain');
  const nsp1715 = minus(await base(1715, 'Viceroyalty of New Spain'), louisiana, com);
  const peru1600 = minus(await base(1600, 'Viceroyalty of Peru'), ...cone);
  const peru1715 = minus(await base(1715, 'Viceroyalty of Peru'), ...cone);
  const brazil1600 = await base(1600, 'Portuguese Brazil');
  const brazil1715 = minus(await base(1715, 'Viceroyalty of Brazil'), guianas);
  const mexNorth = minus(union(cession, texas), com);
  const spainSouth = union(gran, M.Peru, M.Bolivia, chile, arg, M.Paraguay, M.Uruguay);
  const spainNorth = union(M.Mexico, central, mexNorth);
  const dutchBrazil = await base(1650, 'Dutch Brazil');

  const frLouisiana = minus(union(louisiana, minus(east, and(usC, COLONIES))), haud, com);
  const out = [];
  const R = (id, zh, hant, ja, en, from, to, color, g) => out.push([id, zh, hant, ja, en, from, to, color, g]);
  // 原住民的国家
  R('maya', '玛雅诸城邦', '馬雅諸城邦', 'マヤ諸都市', 'Maya city-states', 250, 900, A.maya, await base(500, 'Maya states'));
  R('maya-post', '玛雅诸城邦', '馬雅諸城邦', 'マヤ諸都市', 'Maya city-states', 900, 1524, A.maya, await base(1400, 'Maya city-states'));
  R('tiwanaku', '蒂瓦纳库', '蒂瓦納庫', 'ティワナク', 'Tiwanaku', 600, 1000, A.andes, await base(900, 'Tiahuanaco Empire'));
  R('wari', '瓦里', '瓦里', 'ワリ', 'Wari', 600, 1000, A.inca, await base(900, 'Huari Empire'));
  R('aztec', '阿兹特克', '阿茲特克', 'アステカ', 'Aztec Empire', 1428, 1521, A.aztec, await base(1500, 'Aztec Empire'));
  const inca = await base(1500, 'Inca Empire');
  R('inca-1', '印加', '印加', 'インカ', 'Inca Empire', 1438, 1471, A.inca, and(inca, INCA_CORE));
  R('inca-2', '印加', '印加', 'インカ', 'Inca Empire', 1471, 1533, A.inca, inca);
  R('haudenosaunee', '易洛魁联盟', '易洛魁聯盟', 'イロコイ連邦', 'Haudenosaunee (Iroquois)', 1600, 1779, A.native, haud);
  R('comanche', '科曼奇', '科曼奇', 'コマンチ', 'Comanche', 1750, 1875, A.native, com);
  R('mapuche', '马普切', '馬普切', 'マプチェ', 'Mapuche', 1598, 1883, A.native, mapuche);
  // 西班牙
  const S = (id, f, t, g) => R(id, '西班牙', '西班牙', 'スペイン', 'Spain', f, t, A.spain, g);
  const islands = union(cubaPr, hisp);
  S('spain-1', 1493, 1521, islands);
  S('spain-2', 1521, 1533, union(islands, nsp1530));
  S('spain-3', 1533, 1598, union(islands, nsp1530, peru1600, florida));
  S('spain-4', 1598, 1697, union(islands, nsp1600, peru1600, florida));
  S('spain-5', 1697, 1763, minus(union(cubaPr, M['Dominican Republic'], nsp1715, peru1715, florida), brazil1715));
  const sp1763 = union(cubaPr, M['Dominican Republic'], spainNorth, spainSouth);
  S('spain-6', 1763, 1783, union(sp1763, minus(louisiana, com)));
  S('spain-7', 1783, 1803, union(sp1763, minus(louisiana, com), florida));
  S('spain-8', 1803, 1811, union(sp1763, florida));
  S('spain-9', 1811, 1816, minus(union(sp1763, florida), M.Paraguay));
  S('spain-10', 1816, 1818, union(cubaPr, M['Dominican Republic'], spainNorth, florida, gran, M.Peru, M.Bolivia, chile));
  S('spain-11', 1818, 1819, union(cubaPr, M['Dominican Republic'], spainNorth, florida, gran, M.Peru, M.Bolivia));
  S('spain-12', 1819, 1821, union(cubaPr, M['Dominican Republic'], spainNorth, florida, M.Ecuador, M.Peru, M.Bolivia));
  S('spain-13', 1821, 1825, union(cubaPr, M.Bolivia));
  S('spain-14', 1825, 1898, cubaPr);
  // 葡萄牙与巴西
  const P = (id, f, t, g) => R(id, '葡萄牙', '葡萄牙', 'ポルトガル', 'Portugal', f, t, A.portugal, g);
  P('portugal-1', 1532, 1630, brazil1600);
  P('portugal-2', 1630, 1654, minus(brazil1600, dutchBrazil));
  P('portugal-3', 1654, 1697, brazil1600);
  P('portugal-4', 1697, 1763, brazil1715);
  P('portugal-5', 1763, 1822, brazil);
  R('brazil-1', '巴西帝国', '巴西帝國', 'ブラジル帝国', 'Empire of Brazil', 1822, 1828, A.brazil, union(brazil, M.Uruguay));
  R('brazil-2', '巴西帝国', '巴西帝國', 'ブラジル帝国', 'Empire of Brazil', 1828, 1889, A.brazil, brazil);
  R('brazil-3', '巴西', '巴西', 'ブラジル', 'Brazil', 1889, 1920, A.brazil, brazil);
  // 荷兰
  const D = (id, f, t, g) => R(id, '荷兰', '荷蘭', 'オランダ', 'Netherlands', f, t, A.dutch, g);
  D('dutch-nn', 1624, 1664, and(usC, NEW_NETHERLAND));
  D('dutch-brazil', 1630, 1654, dutchBrazil);
  D('dutch-guiana-1', 1667, 1814, union(M['Dutch Guiana'], M['British Guiana']));
  D('dutch-guiana-2', 1814, 1920, M['Dutch Guiana']);
  // 法国
  const F = (id, f, t, g) => R(id, '法国', '法國', 'フランス', 'France', f, t, A.france, g);
  F('france-1', 1608, 1682, and(canadaAll, ST_LAWRENCE));
  F('france-2', 1682, 1713, union(lakes, atlanticCa, frLouisiana));
  F('france-3', 1713, 1763, union(lakes, frLouisiana));
  F('france-sd', 1697, 1804, M.Haiti);
  F('france-guiana', 1667, 1920, M['French Guiana']);
  // 英国
  const B = (id, f, t, g) => R(id, '英国', '英國', 'イギリス', 'Britain', f, t, A.britain, g);
  B('britain-1', 1607, 1664, minus(union(and(usC, VIRGINIA), and(usC, NEW_ENGLAND)), NEW_NETHERLAND));
  B('britain-2', 1664, 1713, union(colonies, rupert));
  B('britain-3', 1713, 1763, union(colonies, rupert, atlanticCa));
  B('britain-4', 1763, 1776, minus(union(east, florida, lakes, atlanticCa, rupert), haud));
  B('britain-5', 1776, 1783, minus(union(minus(east, colonies), florida, lakes, atlanticCa, rupert), haud));
  B('britain-6', 1783, 1821, union(lakes, atlanticCa, rupert));
  B('britain-7', 1821, 1867, canadaS);
  B('britain-8', 1867, 1871, minus(canadaS, lakes, atlanticCa));
  B('britain-guiana', 1814, 1920, M['British Guiana']);
  R('canada-1', '加拿大', '加拿大', 'カナダ', 'Canada', 1867, 1871, A.canada, union(lakes, atlanticCa));
  R('canada-2', '加拿大', '加拿大', 'カナダ', 'Canada', 1871, 1920, A.canada, canadaAll);
  R('russia', '俄国', '俄國', 'ロシア', 'Russia', 1799, 1867, A.russia, alaska);
  // 美国
  const U = (id, f, t, g) => R(id, '美国', '美國', 'アメリカ合衆国', 'United States', f, t, A.usa, g);
  const u1803 = union(east, minus(louisiana, com));
  const u1819 = union(u1803, florida);
  const u1845 = union(u1819, minus(texas, com));
  const u1846 = union(u1845, oregon);
  U('usa-1', 1776, 1783, colonies);
  U('usa-2', 1783, 1803, east);
  U('usa-3', 1803, 1821, u1803);
  U('usa-4', 1821, 1845, u1819);
  U('usa-5', 1845, 1846, u1845);
  U('usa-6', 1846, 1848, u1846);
  U('usa-7', 1848, 1867, minus(usC, com));
  U('usa-8', 1867, 1875, union(minus(usC, com), alaska));
  U('usa-9', 1875, 1898, union(usC, alaska));
  U('usa-10', 1898, 1920, union(usC, alaska, pr));
  // 拉丁美洲各国
  R('haiti-1', '海地', '海地', 'ハイチ', 'Haiti', 1804, 1822, A.haiti, M.Haiti);
  R('haiti-2', '海地', '海地', 'ハイチ', 'Haiti', 1822, 1844, A.haiti, hisp);
  R('haiti-3', '海地', '海地', 'ハイチ', 'Haiti', 1844, 1920, A.haiti, M.Haiti);
  R('dominican', '多米尼加', '多明尼加', 'ドミニカ共和国', 'Dominican Republic', 1844, 1920, A.central, M['Dominican Republic']);
  const X = (id, f, t, g) => R(id, '墨西哥', '墨西哥', 'メキシコ', 'Mexico', f, t, A.mexico, g);
  X('mexico-1', 1821, 1823, spainNorth);
  X('mexico-2', 1823, 1836, union(M.Mexico, mexNorth));
  X('mexico-3', 1836, 1848, union(M.Mexico, minus(cession, com)));
  X('mexico-4', 1848, 1920, M.Mexico);
  R('texas', '得克萨斯共和国', '德克薩斯共和國', 'テキサス共和国', 'Republic of Texas', 1836, 1845, A.venezuela, minus(texas, com));
  R('central-1', '中美洲联邦', '中美洲聯邦', '中央アメリカ連邦', 'Central American Federation', 1823, 1841, A.central, central);
  R('central-2', '中美洲各国', '中美洲各國', '中央アメリカ諸国', 'Central American states', 1841, 1920, A.central, central);
  R('gran-1', '大哥伦比亚', '大哥倫比亞', '大コロンビア', 'Gran Colombia', 1819, 1821, A.colombia, union(M.Colombia, M.Venezuela));
  R('gran-2', '大哥伦比亚', '大哥倫比亞', '大コロンビア', 'Gran Colombia', 1821, 1831, A.colombia, gran);
  R('colombia-1', '哥伦比亚', '哥倫比亞', 'コロンビア', 'Colombia', 1831, 1903, A.colombia, M.Colombia);
  R('colombia-2', '哥伦比亚', '哥倫比亞', 'コロンビア', 'Colombia', 1903, 1920, A.colombia, minus(M.Colombia, PANAMA));
  R('panama', '巴拿马', '巴拿馬', 'パナマ', 'Panama', 1903, 1920, A.cuba, and(M.Colombia, PANAMA));
  R('venezuela', '委内瑞拉', '委內瑞拉', 'ベネズエラ', 'Venezuela', 1831, 1920, A.venezuela, M.Venezuela);
  R('ecuador', '厄瓜多尔', '厄瓜多', 'エクアドル', 'Ecuador', 1831, 1920, A.ecuador, M.Ecuador);
  R('peru', '秘鲁', '秘魯', 'ペルー', 'Peru', 1821, 1920, A.peru, M.Peru);
  R('bolivia', '玻利维亚', '玻利維亞', 'ボリビア', 'Bolivia', 1825, 1920, A.bolivia, M.Bolivia);
  R('paraguay', '巴拉圭', '巴拉圭', 'パラグアイ', 'Paraguay', 1811, 1920, A.paraguay, M.Paraguay);
  R('uruguay', '乌拉圭', '烏拉圭', 'ウルグアイ', 'Uruguay', 1828, 1920, A.uruguay, M.Uruguay);
  R('plata-1', '拉普拉塔联合省', '拉布拉他聯合省', 'リオ・デ・ラ・プラタ連合州', 'United Provinces of the Río de la Plata', 1816, 1822, A.plata, union(arg, M.Uruguay));
  R('plata-2', '阿根廷', '阿根廷', 'アルゼンチン', 'Argentina', 1822, 1885, A.plata, arg);
  R('argentina', '阿根廷', '阿根廷', 'アルゼンチン', 'Argentina', 1885, 1920, A.plata, await base(1900, 'Argentina'));
  R('chile-1', '智利', '智利', 'チリ', 'Chile', 1818, 1884, A.chile, chile);
  R('chile-2', '智利', '智利', 'チリ', 'Chile', 1884, 1920, A.chile, await base(1900, 'Chile'));
  R('cuba-us', '古巴（美国占领）', '古巴（美國佔領）', 'キューバ（アメリカ占領下）', 'Cuba (US occupation)', 1898, 1902, A.usa, cuba);
  R('cuba', '古巴', '古巴', 'キューバ', 'Cuba', 1902, 1920, A.cuba, cuba);
  return out;
}

// ---------- 琉球 ----------
const RY = {
  anji: '#a89a7a', hokuzan: '#5b8f7b', chuzan: '#c66a9a', nanzan: '#d08a3c', sakishima: '#8a9a6b',
  kingdom: '#c66a9a', satsuma: '#4a7a5c', han: '#9a6fb0', japan: '#c0504d',
};
const box = (x0, y0, x1, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
// 冲绳本岛三山的大致分界：山北与中山约在恩纳一带，中山与山南约在那霸以南
const RY_NORTH_OF = poly([[127.2, 26.52], [128.0, 26.42], [128.6, 26.42], [128.6, 27.25], [127.2, 27.25]]);
const RY_SOUTH_OF = box(127.3, 25.9, 128.1, 26.185);
// 与那国岛（原始数据没有，手绘近似）
const YONAGUNI = poly([[122.935, 24.445], [122.98, 24.435], [123.04, 24.455], [123.035, 24.47], [122.97, 24.472], [122.935, 24.46]]);
// 萨摩藩：萨摩、大隅和日向西南部，以及种子岛、屋久岛（范围近似）
const RY_SATSUMA = poly([[129.6, 30.1], [131.3, 30.1], [131.35, 31.3], [131.45, 31.85], [131.1, 32.0], [130.7, 32.15], [130.1, 32.2], [129.6, 32.2]]);

async function ryukyuRegimes() {
  const all = await unnamedWithin(800, [122.5, 24, 131.6, 29.5]);
  const okinawa = and(all, box(126.5, 25.9, 128.5, 27.2)); // 冲绳群岛
  const amamiSouth = and(all, box(128.4, 27.2, 129.06, 28.0)); // 冲永良部、德之岛
  const amamiNorth = and(all, box(129.06, 28.0, 130.2, 28.7)); // 奄美大岛、加计吕麻
  const amami = union(amamiSouth, amamiNorth);
  const sakishima = and(all, box(123.3, 24, 125.6, 25.0)); // 宫古、八重山（不含与那国）
  const north = and(okinawa, RY_NORTH_OF);
  const south = and(okinawa, RY_SOUTH_OF);
  const center = minus(okinawa, RY_NORTH_OF, RY_SOUTH_OF);
  const satsuma = and(await shape(1800, 'Japan'), RY_SATSUMA);
  const R = (id, zh, hant, ja, en, from, to, color, g) => [id, zh, hant, ja, en, from, to, color, g];
  const anji = (id, from, to, g) => R(id, '各地按司', '各地按司', '各地の按司', 'Local lords (aji)', from, to, RY.anji, g);
  const saki = (id, from, to, g) => R(id, '先岛的首领', '先島的首領', '先島の首長', 'Sakishima chiefs', from, to, RY.sakishima, g);
  const king = (id, from, to, g) => R(id, '琉球王国', '琉球王國', '琉球王国', 'Ryukyu Kingdom', from, to, RY.kingdom, g);
  const sats = (id, from, to, g) => R(id, '萨摩藩', '薩摩藩', '薩摩藩', 'Satsuma Domain', from, to, RY.satsuma, g);
  const jp = (id, from, to, g) => R(id, '日本', '日本', '日本', 'Japan', from, to, RY.japan, g);
  return [
    anji('anji-1', 1100, 1322, union(okinawa, amami)),
    anji('anji-2', 1322, 1429, amami),
    anji('anji-3', 1429, 1466, amamiNorth),
    saki('saki-1', 1100, 1500, union(sakishima, YONAGUNI)),
    saki('saki-2', 1500, 1522, YONAGUNI),
    R('hokuzan', '山北（北山）', '山北（北山）', '山北（北山）', 'Hokuzan', 1322, 1416, RY.hokuzan, north),
    R('chuzan-1', '中山', '中山', '中山', 'Chūzan', 1322, 1416, RY.chuzan, center),
    R('chuzan-2', '中山', '中山', '中山', 'Chūzan', 1416, 1429, RY.chuzan, union(center, north)),
    R('nanzan', '山南（南山）', '山南（南山）', '山南（南山）', 'Nanzan', 1322, 1429, RY.nanzan, south),
    king('king-1', 1429, 1466, union(okinawa, amamiSouth)),
    king('king-2', 1466, 1500, union(okinawa, amami)),
    king('king-3', 1500, 1522, union(okinawa, amami, sakishima)),
    king('king-4', 1522, 1609, union(okinawa, amami, sakishima, YONAGUNI)),
    king('king-5', 1609, 1872, union(okinawa, sakishima, YONAGUNI)),
    sats('satsuma-1', 1603, 1609, satsuma),
    sats('satsuma-2', 1609, 1871, union(satsuma, amami)),
    R('ryukyu-han', '琉球藩', '琉球藩', '琉球藩', 'Ryukyu Domain', 1872, 1879, RY.han, union(okinawa, sakishima, YONAGUNI)),
    jp('japan-1', 1871, 1879, union(satsuma, amami)),
    jp('japan-2', 1879, 1946, union(satsuma, all, YONAGUNI)),
  ];
}

// ---------- 越南 ----------
const VN = {
  auLac: '#a89a7a', nanyue: '#5b8f7b', china: '#c98f4a', viet: '#c0504d', ho: '#a86a3d', mac: '#8a6bb0', trinh: '#c0504d', nguyen: '#4f7fbf',
  tayson: '#d4a536', cham: '#3e9bb3', khmer: '#7fa64a', hill: '#b3ad9b', france: '#6f7fa0', japan: '#7a5c8a', drv: '#c0504d',
};
// 纬度带：越南的南界沿海岸一段一段推进，用关隘的纬度作近似分界
const vBand = (lat0, lat1) => box(101, lat0, 110.5, lat1);
// 中部高地（各高地民族的地区，阮朝以前很少直接统治）与西北山地（傣族等首领的地区）
const VN_HIGHLANDS = poly([[106.0, 16.0], [107.2, 16.0], [107.9, 15.3], [108.55, 14.4], [108.7, 13.3], [108.55, 12.3], [108.2, 11.6], [107.3, 11.75], [106.6, 12.2], [106.0, 13.0]]);
const VN_NORTHWEST = poly([[105.2, 23.6], [104.6, 22.6], [104.9, 21.6], [105.0, 20.9], [104.6, 20.2], [103.5, 19.2], [101, 19.2], [101, 23.6]]);

async function vietnamRegimes() {
  const annam = await shape(1815, 'Annam');
  const cochin = await shape(1815, 'Cochin China');
  const cambodia = await shape(1815, 'Cambodia');
  const all = union(annam, cochin);
  const highlands = and(all, VN_HIGHLANDS);
  const northwest = and(all, VN_NORTHWEST);
  const low = minus(all, highlands, northwest); // 平原与沿海
  const north = and(low, vBand(18.0, 24)); // 横山以北
  const quang1 = and(low, vBand(16.9, 18.0)); // 广平、广治北部：1069 年取得
  const quang2 = and(low, vBand(16.2, 16.9)); // 顺化一带：1306 年取得
  const center = and(low, vBand(13.65, 16.2)); // 海云岭到虬蒙岭：1471 年
  const phuYen = and(low, vBand(12.85, 13.65)); // 富安：1611 年
  const khanhHoa = and(low, box(107.6, 11.8, 110.5, 12.85)); // 庆和：1653 年
  const south = and(low, union(vBand(8, 11.8), box(101, 11.8, 107.6, 12.85)));
  const panduranga = and(south, box(107.6, 10, 110, 11.8)); // 宾童龙：1832 年
  const giaDinh = and(south, poly([[105.9, 10.35], [106.9, 10.15], [107.6, 10.15], [107.6, 12.85], [105.4, 12.85], [105.4, 11.0]])); // 嘉定、边和、定祥
  const mekong = minus(south, panduranga, giaDinh); // 湄公河三角洲西部
  const nanyueNorth = minus(await shape('bc200', 'Nan-Yue'), all);
  const macArea = and(north, vBand(20.15, 24));
  const leArea = minus(north, macArea);
  const trinhArea = union(north, and(quang1, vBand(17.7, 18.0)));
  const lordsTop = union(and(quang1, vBand(16.9, 17.7)), quang2);
  const R = (id, zh, hant, ja, en, from, to, color, g) => [id, zh, hant, ja, en, from, to, color, g];
  const cham = (id, from, to, ...g) => R(id, '占婆', '占婆', 'チャンパ', 'Champa', from, to, VN.cham, union(...g));
  const khmer = (id, from, to, ...g) => R(id, '高棉（柬埔寨）', '高棉（柬埔寨）', 'クメール（カンボジア）', 'Khmer (Cambodia)', from, to, VN.khmer, union(...g));
  const daiViet = (id, from, to, ...g) => R(id, '大越', '大越', '大越', 'Đại Việt', from, to, VN.viet, union(...g));
  const lords = (id, from, to, ...g) => R(id, '阮主（广南）', '阮主（廣南）', '阮氏（広南国）', 'Nguyễn lords', from, to, VN.nguyen, union(...g));
  const hill = (id, from, to, g) => R(id, '高地各族', '高地各族', '高地の諸民族', 'Highland peoples', from, to, VN.hill, g);
  const nw = (id, from, to, g) => R(id, '西北各族', '西北各族', '北西部の諸民族', 'Northwestern peoples', from, to, VN.hill, g);
  const nguyen = (id, from, to, ...g) => R(id, '阮朝', '阮朝', '阮朝', 'Nguyễn dynasty', from, to, VN.nguyen, union(...g));
  const colony = (id, from, to, ...g) => R(id, '南圻（法国殖民地）', '南圻（法國殖民地）', 'コーチシナ（仏領植民地）', 'French Cochinchina', from, to, '#4a5f8f', union(...g));
  return [
    R('au-lac', '瓯雒', '甌雒', '甌雒（オーラック）', 'Âu Lạc', -257, -179, VN.auLac, north),
    R('nanyue-1', '南越', '南越', '南越', 'Nanyue', -204, -179, VN.nanyue, nanyueNorth),
    R('nanyue-2', '南越', '南越', '南越', 'Nanyue', -179, -111, VN.nanyue, union(nanyueNorth, north, quang1)),
    R('han-1', '汉朝（交趾等郡）', '漢朝（交趾等郡）', '漢（交趾などの郡）', 'Han (Jiaozhi and other commanderies)', -111, 192, VN.china, union(north, quang1, quang2)),
    R('han-2', '汉朝（交州）', '漢朝（交州）', '漢（交州）', 'Han (Jiaozhou)', 192, 226, VN.china, north),
    R('wu-chen', '吴、晋、南朝（交州）', '吳、晉、南朝（交州）', '呉・晋・南朝（交州）', 'Wu, Jin and Southern Dynasties (Jiaozhou)', 226, 544, VN.china, north),
    R('van-xuan', '万春（前李朝）', '萬春（前李朝）', '万春（前李朝）', 'Vạn Xuân', 544, 602, VN.ho, north),
    R('sui-tang', '隋、唐（安南）', '隋、唐（安南）', '隋・唐（安南）', 'Sui and Tang (Annan)', 602, 905, VN.china, north),
    R('tinh-hai', '静海军（地方自治）', '靜海軍（地方自治）', '静海軍（地方の自立勢力）', 'Tĩnh Hải (autonomous)', 905, 939, VN.auLac, north),
    R('ngo', '吴朝与十二使君', '吳朝與十二使君', '呉朝と十二使君', 'Ngô dynasty and the Twelve Warlords', 939, 968, VN.viet, north),
    R('dai-co-viet', '大瞿越', '大瞿越', '大瞿越', 'Đại Cồ Việt', 968, 1054, VN.viet, north),
    daiViet('dai-viet-1', 1054, 1069, north),
    daiViet('dai-viet-2', 1069, 1306, north, quang1),
    daiViet('dai-viet-3', 1306, 1400, north, quang1, quang2),
    R('ho', '大虞（胡朝）', '大虞（胡朝）', '大虞（胡朝）', 'Đại Ngu (Hồ dynasty)', 1400, 1407, VN.ho, union(north, quang1, quang2)),
    R('ming', '明朝（交趾）', '明朝（交趾）', '明（交趾）', 'Ming (Jiaozhi)', 1407, 1428, VN.china, union(north, quang1, quang2)),
    daiViet('dai-viet-4', 1428, 1471, north, quang1, quang2),
    daiViet('dai-viet-5', 1471, 1527, north, northwest, quang1, quang2, center),
    R('mac', '莫朝', '莫朝', '莫朝', 'Mạc dynasty', 1527, 1592, VN.mac, union(macArea, northwest)),
    R('le-south', '后黎朝（复国势力）', '後黎朝（復國勢力）', '後黎朝（復興勢力）', 'Lê loyalists', 1533, 1592, VN.viet, union(leArea, quang1, quang2, center)),
    R('le-1592', '后黎朝', '後黎朝', '後黎朝', 'Lê dynasty', 1592, 1600, VN.viet, union(north, northwest, quang1, quang2, center)),
    R('trinh', '郑主（后黎朝）', '鄭主（後黎朝）', '鄭氏（後黎朝）', 'Trịnh lords (Lê dynasty)', 1600, 1786, VN.trinh, union(trinhArea, northwest)),
    lords('lords-1', 1600, 1611, lordsTop, center),
    lords('lords-2', 1611, 1653, lordsTop, center, phuYen),
    lords('lords-3', 1653, 1698, lordsTop, center, phuYen, khanhHoa),
    lords('lords-4', 1698, 1757, lordsTop, center, phuYen, khanhHoa, giaDinh),
    lords('lords-5', 1757, 1777, lordsTop, center, phuYen, khanhHoa, giaDinh, mekong),
    R('tay-son-1', '西山朝', '西山朝', '西山朝', 'Tây Sơn', 1777, 1786, VN.tayson, union(lordsTop, center, phuYen, khanhHoa, giaDinh, mekong)),
    R('tay-son-2', '西山朝', '西山朝', '西山朝', 'Tây Sơn', 1786, 1788, VN.tayson, union(trinhArea, northwest, lordsTop, center, phuYen, khanhHoa, giaDinh, mekong)),
    R('tay-son-3', '西山朝', '西山朝', '西山朝', 'Tây Sơn', 1788, 1802, VN.tayson, union(trinhArea, northwest, lordsTop, center, phuYen, khanhHoa)),
    R('nguyen-anh', '阮福映（嘉定）', '阮福映（嘉定）', '阮福暎（嘉定）', 'Nguyễn Ánh (Gia Định)', 1788, 1802, VN.nguyen, union(giaDinh, mekong)),
    nguyen('nguyen-1', 1802, 1832, minus(all, highlands, panduranga)),
    nguyen('nguyen-2', 1832, 1862, minus(all, highlands)),
    nguyen('nguyen-3', 1862, 1867, minus(all, highlands, giaDinh)),
    nguyen('nguyen-4', 1867, 1883, minus(all, highlands, giaDinh, mekong)),
    R('linyi', '林邑', '林邑', '林邑', 'Linyi', 192, 600, VN.cham, union(quang1, quang2, center)),
    cham('champa-1', 600, 1069, quang1, quang2, center, phuYen, khanhHoa, panduranga),
    cham('champa-2', 1069, 1306, quang2, center, phuYen, khanhHoa, panduranga),
    cham('champa-3', 1306, 1471, center, phuYen, khanhHoa, panduranga),
    cham('champa-4', 1471, 1611, phuYen, khanhHoa, panduranga),
    cham('champa-5', 1611, 1653, khanhHoa, panduranga),
    cham('champa-6', 1653, 1832, panduranga),
    R('funan', '扶南', '扶南', '扶南', 'Funan', 100, 627, VN.auLac, union(cambodia, giaDinh, mekong)),
    khmer('khmer-1', 627, 1698, cambodia, giaDinh, mekong),
    khmer('khmer-2', 1698, 1757, cambodia, mekong),
    khmer('khmer-3', 1757, 1863, cambodia),
    nw('northwest', -111, 1471, northwest),
    hill('highlands', -111, 1893, highlands),
    colony('cochin-1', 1862, 1867, giaDinh),
    colony('cochin-2', 1867, 1940, giaDinh, mekong),
    R('protectorate-1', '中圻、北圻（法国保护国）', '中圻、北圻（法國保護國）', 'アンナン・トンキン（仏保護国）', 'Annam and Tonkin (French protectorates)', 1883, 1893, VN.france, minus(all, highlands, giaDinh, mekong)),
    R('protectorate-2', '中圻、北圻（法国保护国）', '中圻、北圻（法國保護國）', 'アンナン・トンキン（仏保護国）', 'Annam and Tonkin (French protectorates)', 1893, 1940, VN.france, minus(all, giaDinh, mekong)),
    R('cambodia-fr', '柬埔寨（法国保护国）', '柬埔寨（法國保護國）', 'カンボジア（仏保護国）', 'Cambodia (French protectorate)', 1863, 1940, '#8f9a7a', cambodia),
    R('japan', '法属印度支那（日军进驻）', '法屬印度支那（日軍進駐）', '仏領インドシナ（日本軍進駐）', 'French Indochina under Japanese occupation', 1940, 1945, VN.japan, union(all, cambodia)),
    R('drv', '越南（宣布独立）', '越南（宣布獨立）', 'ベトナム（独立宣言）', 'Vietnam (independence declared)', 1945, 1946, VN.drv, all),
  ];
}

// ---------- 菲律宾 ----------
const PH = {
  early: '#a89a7a', luzon: '#c98f4a', visaya: '#d4a536', butuan: '#8a7a3f', sulu: '#3e9bb3', magui: '#5b8f7b', hill: '#b3ad9b',
  spain: '#c0504d', britain: '#8a6bb0', republic: '#4f7fbf', us: '#6f7fa0', commonwealth: '#5f8fc0', japan: '#7a5c8a',
};
// 原数据没有的岛屿（近似轮廓）
const PH_CEBU = poly([[123.35, 9.45], [123.45, 9.45], [123.68, 10.0], [123.95, 10.28], [124.05, 10.6], [124.05, 11.25], [123.93, 11.2], [123.8, 10.6], [123.6, 10.3], [123.38, 9.95]]);
const PH_BOHOL = poly([[123.8, 9.7], [124.0, 9.6], [124.4, 9.65], [124.6, 9.85], [124.55, 10.05], [124.3, 10.15], [124.0, 10.05], [123.85, 9.9]]);
const PH_LEYTE = poly([[124.4, 10.95], [124.4, 11.35], [124.55, 11.55], [124.85, 11.45], [125.02, 11.2], [125.02, 10.75], [125.2, 10.3], [125.15, 10.1], [124.98, 10.05], [124.8, 10.2], [124.78, 10.75]]);
const PH_MASBATE = poly([[123.2, 12.55], [123.35, 12.45], [123.75, 12.2], [124.05, 11.85], [123.95, 11.8], [123.65, 12.0], [123.3, 11.95], [123.25, 12.1], [123.5, 12.2], [123.15, 12.45]]);
const PH_SULU_ISLES = [
  [[121.85, 6.6], [121.95, 6.72], [122.2, 6.7], [122.3, 6.55], [122.15, 6.4], [121.9, 6.42]], // 巴西兰
  [[120.88, 5.95], [120.95, 6.07], [121.2, 6.07], [121.42, 6.0], [121.3, 5.9], [121.05, 5.87]], // 霍洛
  [[119.8, 5.1], [119.9, 5.25], [120.15, 5.22], [120.22, 5.12], [120.0, 5.05]], // 塔威塔威
].map(poly);

async function philippinesRegimes() {
  const base = and(await shape(1900, 'Philippines'), box(116, 4.5, 127, 21));
  const suluIsles = union(...PH_SULU_ISLES);
  const extra = [PH_CEBU, PH_BOHOL, PH_LEYTE, PH_MASBATE];
  const all = union(base, suluIsles, ...extra);
  const palawan = and(base, poly([[116.5, 8.0], [116.5, 9.6], [118.6, 11.6], [120.0, 11.6], [120.0, 10.4], [118.8, 9.2], [117.6, 8.0]]));
  const palawanNorth = and(palawan, box(116, 10.1, 121, 12));
  const palawanSouth = minus(palawan, palawanNorth);
  const luzonAll = and(minus(base, palawan), box(119, 12.05, 124.25, 19)); // 吕宋与民都洛（萨马岛西北角之外）
  const cordillera = and(luzonAll, poly([[120.55, 16.2], [120.95, 16.1], [121.3, 16.6], [121.45, 17.3], [121.35, 18.1], [120.95, 18.25], [120.75, 17.6], [120.6, 16.9]]));
  const luzon = minus(luzonAll, cordillera);
  const mindanao = and(base, box(121.5, 5, 127, 9.9));
  const negrosTail = and(mindanao, box(121.5, 9.0, 123.4, 9.9)); // 内格罗斯岛南端也落在这个范围
  const mind = minus(mindanao, negrosTail);
  const visayas = minus(union(base, ...extra), palawan, luzonAll, mind);
  const north = and(mind, poly([[123.2, 8.75], [123.6, 8.15], [124.0, 8.1], [124.7, 8.3], [125.2, 8.55], [125.6, 8.3], [125.95, 8.0], [126.1, 7.6], [127, 7.6], [127, 10], [123.2, 10]]));
  const butuan = and(north, box(125.1, 8.0, 127, 10));
  const zamboanga = and(mind, box(121.5, 6.5, 122.45, 7.5));
  const davao = minus(and(mind, box(125.25, 5.2, 127, 7.6)), north);
  const magui = minus(and(mind, poly([[122.45, 5], [122.45, 7.9], [123.5, 7.9], [124.0, 7.6], [124.8, 7.5], [125.0, 6.9], [125.25, 6.4], [125.25, 5]])), north);
  const interior = minus(mind, north, zamboanga, davao, magui);
  const manila = and(luzon, box(120.6, 14.2, 121.15, 14.85));
  const moroSouth = union(zamboanga, suluIsles, palawanSouth);
  const R = (id, zh, hant, ja, en, from, to, color, ...g) => [id, zh, hant, ja, en, from, to, color, union(...g)];
  const spain = (id, from, to, ...g) => R(id, '西班牙属菲律宾', '西班牙屬菲律賓', 'スペイン領フィリピン', 'Spanish Philippines', from, to, PH.spain, ...g);
  const lumad = (id, from, to, ...g) => R(id, '棉兰老内陆各族', '民答那峨內陸各族', 'ミンダナオ内陸の諸民族', 'Peoples of inland Mindanao', from, to, PH.hill, ...g);
  const sulu = (id, from, to, ...g) => R(id, '苏禄苏丹国', '蘇祿蘇丹國', 'スールー王国', 'Sultanate of Sulu', from, to, PH.sulu, ...g);
  return [
    R('early', '南岛语族各社群', '南島語族各社群', 'オーストロネシア系の諸社会', 'Austronesian-speaking communities', -2200, 900, PH.early, all),
    R('luzon-polities', '吕宋各政权（汤都、马尼拉等）', '呂宋各政權（湯都、馬尼拉等）', 'ルソンの諸政権（トンド、マニラなど）', 'Luzon polities (Tondo, Maynila and others)', 900, 1571, PH.luzon, luzon),
    R('visayan-polities', '米沙鄢各政权（宿务等）', '維薩亞斯各政權（宿霧等）', 'ビサヤの諸政権（セブなど）', 'Visayan polities (Cebu and others)', 900, 1565, PH.visaya, visayas),
    R('butuan', '蒲端', '蒲端', 'ブトゥアン', 'Butuan', 1001, 1609, PH.butuan, butuan),
    lumad('mindanao-1', 900, 1001, mind),
    lumad('mindanao-2', 1001, 1520, minus(mind, butuan)),
    lumad('mindanao-3', 1520, 1609, minus(mind, butuan, magui)),
    lumad('mindanao-4', 1609, 1848, interior, davao),
    lumad('mindanao-5', 1848, 1901, interior),
    R('south-early', '苏禄与巴拉望各社群', '蘇祿與巴拉望各社群', 'スールーとパラワンの諸社会', 'Communities of Sulu and Palawan', 900, 1457, PH.early, suluIsles, palawan),
    sulu('sulu-1', 1457, 1622, suluIsles, zamboanga, palawan),
    sulu('sulu-2', 1622, 1635, suluIsles, zamboanga, palawanSouth),
    sulu('sulu-3', 1635, 1663, suluIsles, palawanSouth),
    sulu('sulu-4', 1663, 1718, suluIsles, zamboanga, palawanSouth),
    sulu('sulu-5', 1718, 1878, suluIsles, palawanSouth),
    R('maguindanao', '马京达瑙苏丹国', '馬京達瑙蘇丹國', 'マギンダナオ王国', 'Sultanate of Maguindanao', 1520, 1888, PH.magui, magui),
    R('cordillera', '科迪勒拉山地各族', '科迪勒拉山地各族', 'コルディリェーラの諸民族', 'Cordillera peoples', 900, 1901, PH.hill, cordillera),
    spain('spain-1', 1565, 1571, visayas),
    spain('spain-2', 1571, 1609, visayas, luzon),
    spain('spain-3', 1609, 1622, visayas, luzon, north),
    spain('spain-4', 1622, 1635, visayas, luzon, north, palawanNorth),
    spain('spain-5', 1635, 1663, visayas, luzon, north, palawanNorth, zamboanga),
    spain('spain-6', 1663, 1718, visayas, luzon, north, palawanNorth),
    spain('spain-7', 1718, 1762, visayas, luzon, north, palawanNorth, zamboanga),
    spain('spain-8', 1762, 1764, visayas, minus(luzon, manila), north, palawanNorth, zamboanga),
    R('britain', '英国占领区（马尼拉）', '英國佔領區（馬尼拉）', 'イギリス占領地（マニラ）', 'British-occupied Manila', 1762, 1764, PH.britain, manila),
    spain('spain-9', 1764, 1848, visayas, luzon, north, palawanNorth, zamboanga),
    spain('spain-10', 1848, 1878, visayas, luzon, north, palawanNorth, zamboanga, davao),
    spain('spain-11', 1878, 1888, visayas, luzon, north, palawan, zamboanga, davao, suluIsles),
    spain('spain-12', 1888, 1898, visayas, luzon, north, palawan, zamboanga, davao, suluIsles, magui),
    R('republic-1898', '菲律宾第一共和国', '菲律賓第一共和國', 'フィリピン第一共和国', 'First Philippine Republic', 1898, 1901, PH.republic, minus(luzon, manila), visayas, north),
    R('us-manila', '美国占领区', '美國佔領區', 'アメリカ占領地', 'US-occupied areas', 1898, 1901, PH.us, manila, moroSouth, palawanNorth, davao, magui),
    R('us', '美国属地', '美國屬地', 'アメリカ領', 'US territory', 1901, 1935, PH.us, all),
    R('commonwealth-1', '菲律宾自治邦（美国属地）', '菲律賓自治邦（美國屬地）', 'フィリピン・コモンウェルス（米領）', 'Commonwealth of the Philippines', 1935, 1942, PH.commonwealth, all),
    R('japan', '日本占领', '日本佔領', '日本軍の占領', 'Japanese occupation', 1942, 1945, PH.japan, all),
    R('commonwealth-2', '菲律宾自治邦（美国属地）', '菲律賓自治邦（美國屬地）', 'フィリピン・コモンウェルス（米領）', 'Commonwealth of the Philippines', 1945, 1946, PH.commonwealth, all),
    R('republic-1946', '菲律宾共和国', '菲律賓共和國', 'フィリピン共和国', 'Republic of the Philippines', 1946, 1947, PH.republic, all),
  ];
}

// ---------- 泰国 ----------
const TH = {
  dvaravati: '#a89a7a', khmer: '#7fa64a', srivijaya: '#c9a227', sukhothai: '#d4793a', lanna: '#8a6bb0', ayutthaya: '#c0504d', burma: '#8a7a3f',
  lao: '#3e9bb3', patani: '#5b8f7b', siam: '#4f7fbf', vassal: '#9db8dc', france: '#6f7fa0', britain: '#b0708a', thai: '#4f7fbf',
};
async function thailandRegimes() {
  const siam1815 = await shape(1815, 'Rattanakosin Kingdom');
  const siam1900 = await shape(1900, 'Rattanakosin Kingdom');
  const cambodia1815 = await shape(1815, 'Cambodia');
  const malaya = and(await shape(1815, 'Malaya'), box(99.4, 4.0, 103.6, 7.2)); // 吉打、玻璃市、吉兰丹、登嘉楼
  const laos = minus(siam1815, siam1900, cambodia1815, malaya, box(100, 10, 104.5, 13.9)); // 去掉柬埔寨西南角的碎块
  const cambodiaAll = minus(cambodia1815, siam1900);
  const battambang = and(cambodiaAll, poly([[101.8, 15], [101.8, 12.3], [103.2, 12.35], [103.9, 12.9], [104.4, 13.2], [104.6, 15]])); // 马德望、暹粒、诗梳风
  const cambodia = minus(cambodiaAll, battambang);
  const lanna = and(siam1900, poly([[96, 21.5], [96, 17.6], [99.2, 17.5], [100.2, 17.7], [101.2, 17.9], [101.4, 21.5]]));
  const isan = and(minus(siam1900, lanna), poly([[101.25, 18.6], [101.2, 16.4], [101.4, 14.7], [102.0, 14.15], [103.2, 14.1], [106, 14.0], [106, 18.6]]));
  const sukho = and(minus(siam1900, lanna, isan), box(96, 16.0, 101.3, 18.6));
  const patani = and(siam1900, box(100.4, 5, 103, 7.0));
  const penin = and(minus(siam1900, patani), box(97, 5, 101.2, 11.2));
  const central = minus(siam1900, lanna, isan, sukho, patani, penin);
  const R = (id, zh, hant, ja, en, from, to, color, ...g) => [id, zh, hant, ja, en, from, to, color, union(...g)];
  const khmer = (id, from, to, ...g) => R(id, '高棉（柬埔寨）', '高棉（柬埔寨）', 'クメール（カンボジア）', 'Khmer (Cambodia)', from, to, TH.khmer, ...g);
  const lanNa = (id, from, to) => R(id, '兰纳', '蘭納', 'ラーンナー', 'Lan Na', from, to, TH.lanna, lanna);
  const ayu = (id, from, to, ...g) => R(id, '阿瑜陀耶', '阿瑜陀耶', 'アユタヤ', 'Ayutthaya', from, to, TH.ayutthaya, ...g);
  const siam = (id, from, to, ...g) => R(id, '暹罗（曼谷王朝）', '暹羅（曼谷王朝）', 'シャム（チャクリー朝）', 'Siam (Chakri dynasty)', from, to, TH.siam, ...g);
  const vassal = (id, from, to, ...g) => R(id, '暹罗的属国', '暹羅的屬國', 'シャムの属国', 'Tributaries of Siam', from, to, TH.vassal, ...g);
  const french = (id, from, to, ...g) => R(id, '法属印度支那', '法屬印度支那', '仏領インドシナ', 'French Indochina', from, to, TH.france, ...g);
  const british = (id, from, to) => R(id, '英属马来亚', '英屬馬來亞', 'イギリス領マラヤ', 'British Malaya', from, to, TH.britain, malaya);
  const thai = (id, from, to, ...g) => R(id, '泰国', '泰國', 'タイ', 'Thailand', from, to, TH.thai, ...g);
  return [
    R('dvaravati', '堕罗钵底', '墮羅缽底', 'ドヴァーラヴァティー', 'Dvaravati', 600, 1000, TH.dvaravati, central, sukho, isan),
    R('haripunjaya', '哈利班超', '哈利班超', 'ハリプンチャイ', 'Haripunjaya', 750, 1292, TH.dvaravati, lanna),
    khmer('khmer-1', 802, 1000, cambodiaAll),
    khmer('khmer-2', 1000, 1238, cambodiaAll, isan, central, sukho),
    khmer('khmer-3', 1238, 1351, cambodiaAll, isan, central),
    khmer('khmer-4', 1351, 1431, cambodiaAll, isan),
    khmer('khmer-5', 1431, 1794, cambodiaAll),
    R('peninsula', '半岛诸邦（室利佛逝势力圈）', '半島諸邦（室利佛逝勢力圈）', '半島の諸国（シュリーヴィジャヤの勢力圏）', 'Peninsular states (Srivijayan sphere)', 700, 1292, TH.srivijaya, penin, patani, malaya),
    R('sukhothai', '素可泰', '素可泰', 'スコータイ', 'Sukhothai', 1238, 1438, TH.sukhothai, sukho),
    lanNa('lanna-1', 1292, 1558),
    R('lanna-burma', '兰纳（缅甸属地）', '蘭納（緬甸屬地）', 'ラーンナー（ビルマの支配下）', 'Lan Na (under Burma)', 1558, 1775, TH.burma, lanna),
    R('nakhon', '那空是贪玛叻', '那空是貪瑪叻', 'ナコーンシータンマラート', 'Nakhon Si Thammarat', 1292, 1351, TH.srivijaya, penin),
    R('malay', '北大年与马来各邦', '北大年與馬來各邦', 'パタニとマレー諸国', 'Patani and the Malay states', 1292, 1785, TH.patani, patani, malaya),
    R('lao', '澜沧', '瀾滄', 'ラーンサーン', 'Lan Xang', 1353, 1707, TH.lao, laos),
    R('lao-states', '老挝三国', '寮國三王國', 'ラオス三王国', 'Three Lao kingdoms', 1707, 1779, TH.lao, laos),
    ayu('ayutthaya-1', 1351, 1431, central, penin),
    ayu('ayutthaya-2', 1431, 1438, central, penin, isan),
    ayu('ayutthaya-3', 1438, 1569, central, penin, isan, sukho),
    R('ayutthaya-vassal', '阿瑜陀耶（缅甸属国）', '阿瑜陀耶（緬甸屬國）', 'アユタヤ（ビルマの属国）', 'Ayutthaya (Burmese vassal)', 1569, 1584, TH.burma, central, penin, isan, sukho),
    ayu('ayutthaya-4', 1584, 1767, central, penin, isan, sukho),
    R('thonburi', '吞武里王朝', '吞武里王朝', 'トンブリー朝', 'Thonburi', 1767, 1782, TH.sukhothai, central, penin, isan, sukho),
    R('thonburi-vassal', '吞武里的属国', '吞武里的屬國', 'トンブリー朝の属国', 'Tributaries of Thonburi', 1775, 1782, '#e6b48a', lanna),
    R('thonburi-lao', '吞武里的属国', '吞武里的屬國', 'トンブリー朝の属国', 'Tributaries of Thonburi', 1779, 1782, '#e6b48a', laos),
    siam('siam-1', 1782, 1794, central, penin, isan, sukho),
    siam('siam-2', 1794, 1893, central, penin, isan, sukho, battambang),
    siam('siam-3', 1893, 1907, central, penin, isan, sukho, battambang, lanna, patani),
    siam('siam-4', 1907, 1939, central, penin, isan, sukho, lanna, patani),
    vassal('vassal-1', 1782, 1785, lanna, laos),
    vassal('vassal-2', 1785, 1893, lanna, laos, patani, malaya),
    vassal('vassal-3', 1893, 1909, malaya),
    khmer('khmer-6', 1794, 1863, cambodia),
    french('french-1', 1863, 1893, cambodia),
    french('french-2', 1893, 1907, cambodia, laos),
    french('french-3', 1907, 1941, cambodia, laos, battambang),
    french('french-4', 1941, 1946, cambodia, laos),
    french('french-5', 1946, 1947, cambodia, laos, battambang),
    british('british-1', 1909, 1943),
    british('british-2', 1945, 1947),
    thai('thailand-1', 1939, 1941, siam1900),
    thai('thailand-2', 1941, 1943, siam1900, battambang),
    thai('thailand-3', 1943, 1945, siam1900, battambang, malaya),
    thai('thailand-4', 1945, 1946, siam1900, battambang),
    thai('thailand-5', 1946, 1947, siam1900),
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
function simplify(multi, tol, minArea) {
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
// tol / minArea：简化容差和最小保留面积（平方度）。日本的岛屿较小，用更细的参数
const LAYERS = [
  {
    name: 'china',
    regimes: chinaRegimes,
    view: [[78, 17], [132, 50]],
    tol: 0.04,
    minArea: 0.15,
    note: 'China-related polities corrected, Three Kingdoms / Song–Jin / Western Xia boundaries drawn by hand',
  },
  {
    name: 'japan',
    regimes: japanRegimes,
    view: [[126, 26], [146, 45.5]],
    tol: 0.02,
    minArea: 0.004,
    note: 'only coastlines taken from the source; who held power in each period, the Northern/Southern Courts, Sengoku, Emishi, Ezo and Northern Fujiwara areas drawn by hand',
  },
  {
    name: 'korea',
    regimes: koreaRegimes,
    view: [[119, 32.5], [134, 46.5]],
    tol: 0.02,
    minArea: 0.004,
    note: 'coastline and Goguryeo/Balhae outlines taken from the source; Gojoseon, Han commanderies, Three Kingdoms, Gaya, Tang protectorates, Later Three Kingdoms, Goryeo frontiers, Yuan-held areas and Joseon expansion drawn by hand',
  },
  {
    name: 'americas',
    regimes: americasRegimes,
    view: [[-128, -52], [-36, 54]],
    labelSize: 12,
    bandFrom: 1400,
    tol: 0.08,
    minArea: 0.25,
    note: 'country outlines and viceroyalties taken from the source; New France, Louisiana, the Thirteen Colonies, US expansion steps, Haudenosaunee and Comanche areas drawn by hand; colonial areas show claims, not effective control',
  },
  {
    name: 'ryukyu',
    regimes: ryukyuRegimes,
    view: [[122.6, 23.8], [131.6, 32.2]],
    tol: 0.004,
    minArea: 0.0003,
    note: 'only coastlines taken from the source (Yonaguni drawn by hand; many small islands missing); the Three Kingdoms divisions, the order in which islands joined the kingdom and the Satsuma area drawn by hand',
  },
  {
    name: 'vietnam',
    regimes: vietnamRegimes,
    view: [[101.4, 8.2], [110.2, 23.6]],
    labelSize: 12,
    tol: 0.02,
    minArea: 0.01,
    note: 'outlines of Vietnam, Cambodia and Nanyue taken from the source; the successive southern borders, the Mạc–Lê and Trịnh–Nguyễn lines, the Central Highlands and the northwest drawn by hand',
  },
  {
    name: 'philippines',
    regimes: philippinesRegimes,
    view: [[116.6, 4.8], [127, 19]],
    labelSize: 12,
    bandFrom: 900,
    tol: 0.02,
    minArea: 0.01,
    note: 'outlines of Luzon, Mindanao and six other islands taken from the source; Cebu, Leyte, Bohol, Masbate and the Sulu islands, and all areas of control, drawn by hand',
  },
  {
    name: 'thailand',
    regimes: thailandRegimes,
    view: [[97, 5], [108, 21]],
    labelSize: 12,
    tol: 0.02,
    minArea: 0.02,
    note: 'outlines of Siam, Cambodia and Malaya taken from the source; early polities, tributary areas and ceded territories divided by hand',
  },
];
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const layer of LAYERS) {
  const features = [];
  for (const [id, zh, hant, ja, en, from, to, color, geom] of await layer.regimes()) {
    const coords = simplify(geom, layer.tol, layer.minArea);
    if (!coords.length) throw new Error(`${layer.name}/${id} 简化后为空`);
    const props = { id, zh, hant, ja, en, from, to, color };
    features.push({ type: 'Feature', properties: { ...props, role: 'area' }, geometry: { type: 'MultiPolygon', coordinates: coords } });
    features.push({ type: 'Feature', properties: { ...props, role: 'label' }, geometry: { type: 'Point', coordinates: labelPoint(coords) } });
  }
  const out = {
    type: 'FeatureCollection',
    // 许可说明随文件一起分发（GPL-3.0 要求衍生作品同样以 GPL-3.0 提供并注明来源）
    license: 'GPL-3.0',
    licenseUrl: 'https://www.gnu.org/licenses/gpl-3.0.html',
    attribution:
      'Derived from historical-basemaps by André Ourednik and contributors (https://github.com/aourednik/historical-basemaps, GPL-3.0), ' +
      `commit ${COMMIT}. Revised by historyvisualizer.com: ${layer.note}; simplified. Borders are approximate. ` +
      'Generated by https://github.com/zhengxr566/history-visualizer/blob/main/scripts/build-territories.mjs',
    // 时间地图的初始视野
    view: layer.view,
    // 可选：标注字号（范围大、政权多的地图用小字，并避免重叠）
    ...(layer.labelSize ? { labelSize: layer.labelSize } : {}),
    // 可选：政权并立图从哪一年画起
    ...(layer.bandFrom ? { bandFrom: layer.bandFrom } : {}),
    features,
  };
  const file = path.join(OUT_DIR, `${layer.name}.geojson`);
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`wrote ${file}: ${features.length / 2} regimes, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}
