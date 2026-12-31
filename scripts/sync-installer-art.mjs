#!/usr/bin/env node
// 把 M6GA-Installer 的插图合成一个 SVG，颜色换成 CSS 变量，跟随网站的浅色和深色。
//
//     node scripts/sync-installer-art.mjs <M6GA-Installer 目录>
//
// 插图由 M6GA-Installer 的 scripts/art.py 生成。

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = join(process.argv[2] ?? '.', 'assets', 'art');
const to = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'images', 'installer', 'art.svg');

/** 浅色版的颜色对应的变量，见 assets/css/installer.css。 */
const COLORS = {
  '#FFFFFF': 'body', '#E4E9E1': 'shade', '#59625A': 'line', '#B9C1B6': 'soft', '#CFD7CC': 'screen',
  '#F2BE0C': 'key', '#1F2421': 'ink', '#3B8557': 'ok', '#22A94F': 'lamp', '#D2452F': 'red',
};

/** 桌面版没有、只在网页里用的插图。 */
const OWN = {
  'icon-theme': `<symbol id="icon-theme" viewBox="0 0 20 20"><rect x="2.5" y="4" width="15" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.5 7.5h15" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="7" cy="11.8" r="1.7" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M11 10.5h4M11 13h2.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></symbol>`,
  'no-themes': `<symbol id="no-themes" viewBox="0 0 120 84"><g fill="none" stroke="var(--art-line)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><rect x="34" y="10" width="68" height="46" rx="6" stroke="var(--art-soft)" stroke-dasharray="5 4"/><rect x="18" y="24" width="68" height="48" rx="6" fill="var(--art-body)"/><path d="M18 35H86" stroke="var(--art-soft)"/><circle cx="25" cy="29.6" r="1.6" fill="var(--art-key)" stroke="none"/><path d="M31 29.6H46" stroke="var(--art-soft)"/><rect x="25" y="42" width="24" height="23" rx="3" fill="var(--art-key)" stroke="none"/><path d="M30 58L35 51L39 56L41.5 53L45 58" stroke="var(--art-ink)"/><path d="M57 45H79M57 53.5H74M57 62H77"/></g></symbol>`,
};

const symbols = [];
for (const file of (await readdir(from)).sort()) {
  const [, name] = /^(.+)-light\.svg$|^(icon-.+)\.svg$/.exec(file)?.filter(Boolean) ?? [];
  if (!name) continue;
  const [, box, inner] = /viewBox="([^"]+)">([^]*)<\/svg>/.exec(await readFile(join(from, file), 'utf8'));
  const painted = inner.replace(/#[0-9A-F]{6}/gi, (c) => {
    if (name.startsWith('icon-')) return 'currentColor';
    return `var(--art-${COLORS[c.toUpperCase()] ?? (() => { throw new Error(`${file} 有未知颜色 ${c}`); })()})`;
  });
  symbols.push(`<symbol id="${name}" viewBox="${box}">${painted}</symbol>`);
}
symbols.push(...Object.values(OWN));
await writeFile(to, `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join('\n')}\n</svg>\n`);
console.log(`${symbols.length} 张`);
