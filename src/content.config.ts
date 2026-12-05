import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { NODE_KINDS, RELATION_TYPES } from './lib/constants';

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
        note: z.string().optional(),
        confidence: z.enum(['confirmed', 'debated']).default('confirmed'),
        source: z.url().optional(),
      }),
    ),
  }),
});

/** 每周专题：Markdown 正文 + 头部元数据 */
const weekly = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/weekly' }),
  schema: z.object({
    title: z.string(),
    headline: z.string(),
    publishDate: z.coerce.date(),
    summary: z.string(),
    focus: z.string(),
    nodes: z.array(z.string()).min(1),
    draft: z.boolean().default(false),
  }),
});

export const collections = { nodes, relations, weekly };
