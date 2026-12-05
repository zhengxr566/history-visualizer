import { getCollection } from 'astro:content';

/** 已发布的每周专题，最新的在前。开发模式下也显示草稿。每期附带期号（从 1 开始）。 */
export async function getWeeklies() {
  const all = await getCollection('weekly', ({ data }) => import.meta.env.DEV || !data.draft);
  all.sort((a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime());
  return all.map((entry, i) => Object.assign(entry, { issue: all.length - i }));
}

export function formatPublishDate(d: Date): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 期号显示："第 001 期" */
export function formatIssue(n: number): string {
  return `第 ${String(n).padStart(3, '0')} 期`;
}

/** 一组年份字符串的跨度，例如 "1497–2023" */
export function yearSpan(dates: (string | undefined)[]): string {
  const ys = dates
    .filter((d): d is string => Boolean(d))
    .map((d) => (d.startsWith('-') ? -Number(d.slice(1).split('-')[0]) : Number(d.split('-')[0])));
  if (!ys.length) return '';
  const f = (y: number) => (y < 0 ? `前${-y}` : String(y));
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  return min === max ? f(min) : `${f(min)}–${f(max)}`;
}
