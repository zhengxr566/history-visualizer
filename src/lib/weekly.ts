import { getCollection } from 'astro:content';

/** 已发布的每周专题，最新的在前。开发模式下也显示草稿。 */
export async function getWeeklies() {
  const all = await getCollection('weekly', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime());
}

export function formatPublishDate(d: Date): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}
