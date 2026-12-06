// 从 public/favicon.svg 的图形生成各尺寸图标：favicon.ico、apple-touch-icon.png、icon-192/512.png。
// 改了图标设计后运行：node scripts/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const pub = new URL('../public/', import.meta.url);
const tab = readFileSync(new URL('favicon.svg', pub));

// 主屏幕 / 应用图标：满版底色（系统会自己切圆角），图形缩在中间安全区内（适配 maskable 圆形裁切）
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0c0c0d"/><stop offset="1" stop-color="#e0492f"/></linearGradient></defs>
<rect width="32" height="32" fill="#fafaf9"/>
<g transform="translate(16 15.5) scale(0.8) translate(-16 -15)">
<path d="M7 21 13 12 19 18 25 9" fill="none" stroke="url(#g)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="7" cy="21" r="2.4" fill="#0c0c0d"/><circle cx="25" cy="9" r="2.4" fill="#e0492f"/>
</g></svg>`;

const png = (svg, size) => sharp(Buffer.from(svg), { density: (72 * size) / 32 * 2 }).resize(size, size).png().toBuffer();

for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  writeFileSync(new URL(name, pub), await png(tile, size));
}

// favicon.ico：内嵌 16/32/48 三个 PNG
const sizes = [16, 32, 48];
const imgs = await Promise.all(sizes.map((s) => png(tab, s)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s, e);
  header.writeUInt8(s, e + 1);
  header.writeUInt16LE(1, e + 4); // planes
  header.writeUInt16LE(32, e + 6); // bpp
  header.writeUInt32LE(imgs[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += imgs[i].length;
});
writeFileSync(new URL('favicon.ico', pub), Buffer.concat([header, ...imgs]));
console.log('icons written');
