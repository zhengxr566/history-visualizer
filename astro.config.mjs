// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://historyvisualizer.com',
  trailingSlash: 'ignore',
  integrations: [
    // 生成 sitemap-index.xml，简体、/zh-hant/ 繁体与 /ja/ 日语页面互相标注 hreflang
    sitemap({
      i18n: {
        defaultLocale: 'zh',
        locales: { zh: 'zh-CN', 'zh-hant': 'zh-Hant', ja: 'ja' },
      },
    }),
  ],
});
