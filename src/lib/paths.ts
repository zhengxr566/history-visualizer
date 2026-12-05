// 动态路由的 getStaticPaths，中文页和日语页共用。
import { getCollection } from 'astro:content';
import type { Lang } from './i18n';
import { getWeeklies } from './weekly';

export async function weeklyPaths(lang: Lang) {
  const weeklies = await getWeeklies(lang);
  return weeklies.map((entry, i) => ({
    params: { slug: entry.id },
    props: { entry, newer: weeklies[i - 1], older: weeklies[i + 1] },
  }));
}

export async function nodePaths() {
  const nodes = await getCollection('nodes');
  return nodes.map((entry) => ({ params: { id: entry.id }, props: { entry } }));
}
