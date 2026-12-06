// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://historyvisualizer.com',
  trailingSlash: 'ignore',
  integrations: [
    // 生成 sitemap-index.xml，中文页面与 /ja/ 页面互相标注 hreflang
    sitemap({
      i18n: {
        defaultLocale: 'zh',
        locales: { zh: 'zh-CN', ja: 'ja' },
      },
    }),
  ],
});
