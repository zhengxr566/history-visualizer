// 繁体中文页面（/zh-hant/）：页面用简体内容渲染，在这里整体转换为繁体。
// 静态构建时同样执行，输出的 HTML 已经是繁体。
import { defineMiddleware } from 'astro:middleware';
import { toHant } from './lib/hant';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const res = await next();
  if (!/^\/zh-hant(\/|$)/.test(ctx.url.pathname)) return res;
  const type = res.headers.get('content-type');
  if (type && !type.includes('text/html')) return res;
  const html = await res.text();
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  return new Response(toHant(html), { status: res.status, statusText: res.statusText, headers });
});
