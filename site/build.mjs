// site/content의 문구로 public/의 HTML, 사이트맵, robots.txt, llms.txt를 만든다.
// `node site/build.mjs --check`는 파일을 쓰지 않고, 만들어 둔 결과가 최신인지만 확인한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_LANG, GUIDES, LANGS, LOCALE, SITE, UPDATED } from './config.mjs';
import { MARK, guidePage, guidePath, homePage, homePath, notFoundPage } from './template.mjs';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const contents = Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, (await import(`./content/${l}.mjs`)).default])));

export const pages = [
  { pathFor: homePath, render: homePage },
  ...GUIDES.map((slug) => ({ pathFor: (l) => guidePath(l, slug), render: (c, l) => guidePage(c, l, slug) }))
];

const files = new Map();
for (const page of pages) for (const lang of LANGS) files.set(`${page.pathFor(lang).slice(1)}index.html`, page.render(contents, lang));
files.set('404.html', notFoundPage(contents));

files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.flatMap((page) => LANGS.map((lang) => `<url><loc>${SITE}${page.pathFor(lang)}</loc><lastmod>${UPDATED}</lastmod>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${LOCALE[l].tag}" href="${SITE}${page.pathFor(l)}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${page.pathFor('en')}"/></url>`)).join('\n')}
</urlset>
`);

// 이름을 적은 로봇은 * 규칙을 물려받지 않는다. 그래서 모두 같은 묶음에 넣는다.
const BOTS = ['*', 'Googlebot', 'Yeti', 'Bingbot', 'Daumoa', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot'];
files.set('robots.txt', `${BOTS.map((b) => `User-agent: ${b}`).join('\n')}
Allow: /
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`);

const { ko, en } = contents;
files.set('llms.txt', `# TubeFetch

> ${en.home.description}

${ko.home.description}

## Facts

${en.faq.items.map(([q, a]) => `- ${q} ${a}`).join('\n')}

## File sizes for one 10 min 35 s video

${en.formats.rows.map(([name, contains, size, use]) => `- ${name}: ${size}. ${contains}. ${use}.`).join('\n')}

${en.formats.note} (${en.formats.source})

## Pages

${LANGS.map((l) => `- [${LOCALE[l].name}](${SITE}${homePath(l)}): ${contents[l].home.title}`).join('\n')}

## Guides

${GUIDES.flatMap((slug) => ['en', DEFAULT_LANG].map((l) => `- [${contents[l].guides[slug].h1}](${SITE}${guidePath(l, slug)}): ${contents[l].guides[slug].description}`)).join('\n')}
`);

files.set('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 30 30"><rect x="-3" y="-3" width="30" height="30" rx="6" fill="#161617"/><g color="#ededee">${MARK}</g></svg>
`);

const check = process.argv.includes('--check');
const stale = [];
for (const [name, body] of files) {
  const target = path.join(out, name);
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null;
  if (current === body) continue;
  stale.push(name);
  if (check) continue;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, body);
}
console.log(check ? (stale.length ? `stale: ${stale.join(', ')}` : `${files.size} files up to date`) : `${files.size} files, ${stale.length} written`);
if (check && stale.length) process.exitCode = 1;
