// @ts-check
import { rename, rmdir } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { thinNodeIds } from './src/lib/thin-nodes.mjs';

const thin = thinNodeIds();

// Astro 只把根目录的 404 输出为 404.html；子目录的会变成 ja/404/index.html。
// Cloudflare Pages 只认 404.html，这里在构建后改名。
/** @type {import('astro').AstroIntegration} */
const localized404 = {
  name: 'localized-404',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      for (const l of ['zh-hant', 'ja']) {
        await rename(new URL(`${l}/404/index.html`, dir), new URL(`${l}/404.html`, dir));
        await rmdir(new URL(`${l}/404/`, dir));
      }
    },
  },
};

export default defineConfig({
  site: 'https://historyvisualizer.com',
  trailingSlash: 'ignore',
  integrations: [
    localized404,
    // 生成 sitemap-index.xml，简体、/zh-hant/ 繁体与 /ja/ 日语页面互相标注 hreflang
    sitemap({
      // 内容太少的节点页不进 sitemap（页面本身也带 noindex），见 src/lib/thin-nodes.mjs
      filter: (page) => {
        if (/\/404\/?$/.test(page)) return false;
        const m = page.match(/\/node\/([^/]+)\/?$/);
        return !(m && thin.has(m[1]));
      },
      i18n: {
        defaultLocale: 'zh',
        locales: { zh: 'zh-CN', 'zh-hant': 'zh-Hant', ja: 'ja' },
      },
    }),
  ],
});
