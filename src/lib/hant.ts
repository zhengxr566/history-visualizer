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
];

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
  let r = convert(s);
  for (const [re, to] of FIXES) r = r.replace(re, to);
  return r;
}
