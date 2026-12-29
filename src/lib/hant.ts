// 简体 → 繁体（台湾正体，含常用词汇转换，如“软件→軟體”）。只在服务端使用：词典较大，不要被浏览器端代码导入。
// 繁体页面不单独维护内容：页面先用简体渲染，再由 src/middleware.ts 整体转换。
import * as OpenCC from 'opencc-js';

const convert = OpenCC.Converter({ from: 'cn', to: 'twp' });

/** OpenCC 词典对本站用语转换不当的修正，按顺序替换 */
const FIXES: [RegExp, string][] = [
  [/一箇/g, '一個'], // “一个中国”被误切成“一箇”
  [/釋出/g, '發布'], // “发布”在台湾也常写作“發布”，“釋出”多指释放
  [/臺/g, '台'], // 台湾日常写法用“台”（台灣、台積電）
  [/型別/g, '類型'], // “类型”被转成程序术语“型別”
  [/IP 地址/g, 'IP 位址'], // 台湾说“IP 位址”
  [/伙伴/g, '夥伴'],
  [/朝鮮戰爭/g, '韓戰'], // 台湾通称“韓戰”
  // 人名、地名的台湾译法
  [/佩[裡里]/g, '培里'], // “里”还会被误转成“裡”
  [/傑斐遜/g, '傑佛遜'],
  [/特朗普/g, '川普'],
  [/肯尼迪/g, '甘迺迪'],
  [/得克薩斯/g, '德克薩斯'],
  [/新奧爾良/g, '紐奧良'],
  [/蒙特利爾/g, '蒙特婁'],
  [/聖多明戈/g, '聖多明哥'],
  [/瑪雅/g, '馬雅'],
  [/裡格/g, '里格'], // 旧时长度单位 league
  [/裡約熱內盧/g, '里約熱內盧'],
  [/首裡/g, '首里'], // 琉球王都
  [/嚮明/g, '向明'], // “向明朝”的“向”被误转成“嚮”
  [/徵服/g, '征服'],
  [/津梁鍾/g, '津梁鐘'],
  [/謝花升/g, '謝花昇'],
  [/幹預/g, '干預'], [/阮嶽/g, '阮岳'], [/徵日/g, '征日'],
  // 菲律宾地名的台湾通行译名
  [/宿務/g, '宿霧'], [/棉蘭老/g, '民答那峨'], [/米沙鄢/g, '維薩亞斯'], [/萊特(?=島|灣|獲|、)/g, '雷伊泰'], [/達沃/g, '納卯'], [/馬裡韋萊斯/g, '馬里韋萊斯'], [/入侵併/g, '入侵並'],
  [/曆史/g, '歷史'], // “两国历史”会被误切成“國曆”
];

/**
 * OpenCC 的台湾词典偏重电脑用语，会把一般词汇误换成术语（“扩展”→“擴充套件”、“对象”→“物件”、“支持”→“支援”）。
 * 转换前先把这些词换成占位符，转换后再填入正确的繁体，避免事后替换误伤（例如原文本来就写“支援”）。
 * 按顺序匹配：较长的词放在前面，防止跨词误切（“安全局势”里含有“全局”）。
 */
const TERMS: [string, string][] = [
  ['安全局势', '安全局勢'],
  ['引导', '引導'],
  ['通信使', '通信使'],
  ['程序代码', '程式碼'],
  ['扩展', '擴展'],
  ['对象', '對象'],
  ['支持', '支持'],
  ['循环', '循環'],
  ['设置', '設置'],
  ['保存', '保存'],
  ['连接', '連接'],
  ['进程', '進程'],
  ['程序', '程序'],
  ['权限', '權限'],
  ['全局', '全局'],
  ['局部', '局部'],
  ['默认', '默認'],
];
const TERM_RE = new RegExp(TERMS.map(([w]) => w).join('|'), 'g');
const TERM_INDEX = new Map(TERMS.map(([w], i) => [w, i]));
const PUA = 0xe000; // 私用区字符作占位符，OpenCC 不会改动

/** 不转换的片段：<!--nohant-->…<!--/nohant-->（例如语言切换按钮上的“简体中文”） */
const KEEP = /<!--nohant-->([\s\S]*?)<!--\/nohant-->/g;

export function toHant(text: string): string {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(KEEP)) {
    out += convertPart(text.slice(last, m.index)) + m[1];
    last = m.index! + m[0].length;
  }
  return out + convertPart(text.slice(last));
}

function convertPart(s: string): string {
  if (!s) return s;
  let r = convert(s.replace(TERM_RE, (w) => String.fromCharCode(PUA + TERM_INDEX.get(w)!)));
  r = r.replace(/[\ue000-\ue0ff]/g, (c) => TERMS[c.charCodeAt(0) - PUA]?.[1] ?? c);
  for (const [re, to] of FIXES) r = r.replace(re, to);
  return r;
}
