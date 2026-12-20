// "薄"节点：没有"影响"(significance) 和"背景"(background) 的节点，只有一两句简介。
// 这些节点页仍然可以访问，但加 noindex、不进 sitemap，免得大量相似的短页面拉低全站在搜索引擎中的评价。
// 补上 significance 或 background 后，下次构建会自动恢复收录。
// 同一规则用在两处：NodePage（数据来自 astro:content）和 astro.config.mjs 的 sitemap 过滤（直接读 YAML 文件）。
import { readdirSync, readFileSync } from 'node:fs';

/** @param {{ significance?: string, background?: string }} d */
export function isThinNode(d) {
  return !d.significance && !d.background;
}

/** 读取 src/content/nodes/ 下所有薄节点的 id（供 astro.config.mjs 使用） */
export function thinNodeIds(dir = new URL('../content/nodes/', import.meta.url)) {
  return new Set(
    readdirSync(dir)
      .filter((f) => f.endsWith('.yaml'))
      .filter((f) => !/^(significance|background):/m.test(readFileSync(new URL(f, dir), 'utf8')))
      .map((f) => f.slice(0, -'.yaml'.length)),
  );
}
