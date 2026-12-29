import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { MECHANISMS, NODE_KINDS, RELATION_TYPES, STRENGTHS } from './lib/constants';

/**
 * 日期写成字符串："1869"、"1869-11"、"1869-11-17"，公元前用负号："-0221"。
 * YAML 里务必加引号，否则会被解析成 Date 对象。
 */
const historicalDate = z
  .string()
  .regex(/^-?\d{1,4}(-\d{2}(-\d{2})?)?$/, '日期格式应为 YYYY、YYYY-MM 或 YYYY-MM-DD');

const source = z.object({
  title: z.string(),
  url: z.url(),
});

/** 知识图谱节点：一个文件 = 一个节点，文件名即 id（例如 suez-crisis.yaml → suez-crisis） */
const nodes = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml}', base: './src/content/nodes' }),
  schema: z.object({
    kind: z.enum(NODE_KINDS),
    title: z.object({ zh: z.string(), en: z.string() }),
    start: historicalDate.optional(),
    end: historicalDate.optional(),
    location: z
      .object({
        name: z.string(),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .optional(),
    summary: z.string(),
    /** 历史意义：为什么值得关注、对后世的影响（1–3 句） */
    significance: z.string().optional(),
    /** 深度背景：可多段，段落之间空一行 */
    background: z.string().optional(),
    /** 关键事实：短句列表，便于快速浏览 */
    keyFacts: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    /** Wikidata QID，用于去重和以后自动补全数据。不确定时宁可留空。 */
    wikidata: z
      .string()
      .regex(/^Q\d+$/)
      .optional(),
    sources: z.array(source).min(1, '每个节点至少需要一个来源'),
  }),
});

/** 关系：每个文件包含一组关系，通常按专题或主题分文件 */
const relations = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml}', base: './src/content/relations' }),
  schema: z.object({
    relations: z.array(
      z.object({
        from: z.string(),
        to: z.string(),
        type: z.enum(RELATION_TYPES),
        /** 一句话说明 */
        note: z.string().optional(),
        /** 深度分析：这条关系的作用机制、证据和局限 */
        analysis: z.string().optional(),
        /** 作用维度：政治、经济、军事…… */
        mechanisms: z.array(z.enum(MECHANISMS)).default([]),
        /** 作用强度：直接 / 促成 / 背景性 */
        strength: z.enum(STRENGTHS).optional(),
        confidence: z.enum(['confirmed', 'debated']).default('confirmed'),
        source: z.url().optional(),
      }),
    ),
  }),
});

/** 专题：Markdown 正文 + 头部元数据 */
const weekly = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/weekly' }),
  schema: z.object({
    title: z.string(),
    headline: z.string(),
    /** 实际发布日期，不能写未来的日期（留一天余量，避免构建服务器的时区差异） */
    publishDate: z.coerce.date().refine((d) => d.getTime() <= Date.now() + 86400000, { message: 'publishDate 不能晚于今天' }),
    summary: z.string(),
    focus: z.string(),
    nodes: z.array(z.string()).min(1),
    /** 本期要回答的核心问题 */
    keyQuestion: z.string().optional(),
    /** 本期要点：3–5 条结论 */
    takeaways: z.array(z.string()).default([]),
    /** 关键因果链：相邻节点之间必须有关系（构建时校验） */
    chains: z
      .array(z.object({ title: z.string(), nodes: z.array(z.string()).min(2), analysis: z.string() }))
      .default([]),
    /** 多方视角：不同立场如何看待这件事 */
    perspectives: z.array(z.object({ label: z.string(), view: z.string() })).default([]),
    /** 时间地图的时期分段：按起始年份升序，每段到下一段开始为止（可与正文的"层"对应） */
    periods: z
      .array(z.object({ title: z.string(), from: z.number().int() }))
      .default([])
      .refine((ps) => ps.every((p, i) => i === 0 || p.from > ps[i - 1].from), { message: 'periods 必须按 from 升序排列' }),
    /** 时间地图的疆域图层：public/territories/<名称>.geojson（由 scripts/build-territories.mjs 生成） */
    territories: z.string().regex(/^[a-z0-9-]+$/).optional(),
    /** 涉及中共敏感话题：不生成简体中文专题页，也不在简体首页和专题列表中出现（繁体、日语照常；节点页和知识网络不受影响） */
    hideSimplified: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

// ───────────── 日语翻译 ─────────────
// 翻译与原文分开存放，结构字段（日期、坐标、节点列表、关系类型等）只在中文原文中维护。
// 缺少翻译的条目在日语页面上回退显示中文。

/** 节点翻译：文件名与 src/content/nodes/ 中的节点 id 相同 */
const jaNodes = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml}', base: './src/content/ja/nodes' }),
  schema: z.object({
    title: z.string(),
    /** 地点名称的翻译 */
    location: z.string().optional(),
    summary: z.string(),
    significance: z.string().optional(),
    background: z.string().optional(),
    keyFacts: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
  }),
});

/** 关系翻译：按 from + to 与原关系对应 */
const jaRelations = defineCollection({
  loader: glob({ pattern: '**/*.{yaml,yml}', base: './src/content/ja/relations' }),
  schema: z.object({
    relations: z.array(
      z.object({ from: z.string(), to: z.string(), note: z.string().optional(), analysis: z.string().optional() }),
    ),
  }),
});

/** 专题翻译：文件名与 src/content/weekly/ 中的专题相同；chains 按顺序对应原文 */
const jaWeekly = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/ja/weekly' }),
  schema: z.object({
    title: z.string(),
    headline: z.string(),
    summary: z.string(),
    keyQuestion: z.string().optional(),
    takeaways: z.array(z.string()).default([]),
    chains: z.array(z.object({ title: z.string(), analysis: z.string() })).default([]),
    perspectives: z.array(z.object({ label: z.string(), view: z.string() })).default([]),
    /** 时期标题，按原文顺序 */
    periods: z.array(z.object({ title: z.string() })).default([]),
  }),
});

export const collections = { nodes, relations, weekly, jaNodes, jaRelations, jaWeekly };
