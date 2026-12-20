// /ads.txt：声明哪些广告商有权在本站销售广告位。ID 在 src/lib/constants.ts 的 ADSENSE_PUB_ID 中填写。
import type { APIRoute } from 'astro';
import { ADSENSE_PUB_ID } from '../lib/constants';

export const GET: APIRoute = () => {
  const body = ADSENSE_PUB_ID
    ? `google.com, ${ADSENSE_PUB_ID}, DIRECT, f08c47fec0942fa0\n`
    : '# historyvisualizer.com: no authorized ad sellers yet.\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
