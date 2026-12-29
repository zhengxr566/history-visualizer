import { getCollection, type CollectionEntry } from 'astro:content';
import { shortYear, type Lang } from './i18n';

type WeeklyData = CollectionEntry<'weekly'>['data'];

export interface Issue {
  id: string;
  /** 期号，从 1 开始，按中文原文的发布顺序编号 */
  issue: number;
  lang: Lang;
  /** 当前语言的专题数据；结构字段（节点、日期、因果链节点）来自中文原文 */
  data: WeeklyData;
  /** 用于 render() 的正文条目 */
  body: CollectionEntry<'weekly'> | CollectionEntry<'jaWeekly'>;
  /** 有哪些语言版本 */
  langs: Lang[];
}

let cache: Promise<Record<Lang, Issue[]>> | undefined;

/** 已发布的专题，最新的在前。开发模式下也显示草稿。日语只列出已翻译的专题。 */
export async function getWeeklies(lang: Lang = 'zh'): Promise<Issue[]> {
  cache ??= (async () => {
    const all = await getCollection('weekly', ({ data }) => import.meta.env.DEV || !data.draft);
    all.sort((a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime() || (a.id < b.id ? 1 : -1)); // 同一天发布的按文件名排序
    const jaEntries = await getCollection('jaWeekly');
    const ja = new Map(jaEntries.map((e) => [e.id, e]));
    const ids = new Set((await getCollection('weekly')).map((e) => e.id));
    const orphans = jaEntries.filter((e) => !ids.has(e.id)).map((e) => e.id);
    if (orphans.length) throw new Error(`ja/weekly 中的翻译找不到对应专题：${orphans.join(', ')}`);

    const zhIssues: Issue[] = all.map((entry, i) => ({
      id: entry.id,
      issue: all.length - i,
      lang: 'zh',
      data: entry.data,
      body: entry,
      langs: [
        ...(entry.data.hideSimplified ? [] : (['zh'] as const)),
        'zh-hant' as const,
        ...(ja.has(entry.id) ? (['ja'] as const) : []),
      ],
    }));
    const jaIssues: Issue[] = zhIssues.flatMap((z) => {
      const t = ja.get(z.id);
      if (!t) return [];
      const src = z.data;
      if (t.data.periods.length && t.data.periods.length !== src.periods.length) {
        throw new Error(`ja/weekly/${z.id}：时期数量（${t.data.periods.length}）与原文（${src.periods.length}）不一致`);
      }
      if (t.data.chains.length !== src.chains.length) {
        throw new Error(`ja/weekly/${z.id}：因果链数量（${t.data.chains.length}）与原文（${src.chains.length}）不一致`);
      }
      return [
        {
          ...z,
          lang: 'ja' as const,
          body: t,
          data: {
            ...src,
            title: t.data.title,
            headline: t.data.headline,
            summary: t.data.summary,
            keyQuestion: t.data.keyQuestion ?? src.keyQuestion,
            takeaways: t.data.takeaways.length ? t.data.takeaways : src.takeaways,
            chains: src.chains.map((c, i) => ({ ...c, title: t.data.chains[i].title, analysis: t.data.chains[i].analysis })),
            perspectives: t.data.perspectives.length ? t.data.perspectives : src.perspectives,
            periods: src.periods.map((p, i) => ({ ...p, title: t.data.periods[i]?.title ?? p.title })),
          },
        },
      ];
    });
    // 繁体中文与简体内容相同，页面输出时转换
    const hantIssues: Issue[] = zhIssues.map((z) => ({ ...z, lang: 'zh-hant' as const }));
    // hideSimplified 的专题只有繁体和日语页面（期号仍按全部专题编号）
    return { zh: zhIssues.filter((z) => z.langs.includes('zh')), 'zh-hant': hantIssues, ja: jaIssues };
  })();
  return (await cache)[lang];
}

/** 一组年份字符串的跨度，例如 "1497–2023" */
export function yearSpan(dates: (string | undefined)[], lang: Lang): string {
  const ys = dates
    .filter((d): d is string => Boolean(d))
    .map((d) => (d.startsWith('-') ? -Number(d.slice(1).split('-')[0]) : Number(d.split('-')[0])));
  if (!ys.length) return '';
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  return min === max ? shortYear(min, lang) : `${shortYear(min, lang)}–${shortYear(max, lang)}`;
}
