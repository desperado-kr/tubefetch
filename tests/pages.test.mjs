import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADS_CONFIG } from '../public/ads-config.js';
import { GUIDES, LANGS, LOCALE, SITE } from '../site/config.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const read = (f) => fs.readFileSync(path.join(pub, f), 'utf8');
const contents = Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, (await import(`../site/content/${l}.mjs`)).default])));
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const fileOf = (url) => `${new URL(url, SITE).pathname.slice(1)}index.html`;
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const all = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

test('public/은 site/의 내용으로 만든 최신 결과다', () => {
  execFileSync(process.execPath, [path.join(root, 'site/build.mjs'), '--check']);
});

test('모든 언어가 같은 항목을 갖고, 빈 문구가 없다', () => {
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
  const keys = flat(contents.ko).map(([k]) => k);
  for (const lang of LANGS) {
    const entries = flat(contents[lang]);
    assert.deepEqual(entries.map(([k]) => k), keys, lang);
    for (const [k, v] of entries) assert.ok(typeof v === 'string' && (v.trim() || k.includes('table.head')), `${lang} ${k}`);
    for (const [k, v] of entries) assert.deepEqual((v.match(/\{\w+\}/g) || []).sort(), (flat(contents.ko).find(([x]) => x === k)[1].match(/\{\w+\}/g) || []).sort(), `${lang} ${k}`);
  }
});

test('사이트맵에 모든 언어의 모든 페이지가 있고 실제 파일이 있다', () => {
  assert.equal(urls.length, LANGS.length * (1 + GUIDES.length));
  assert.equal(new Set(urls).size, urls.length);
  for (const url of urls) assert.ok(fs.existsSync(path.join(pub, fileOf(url))), url);
});

test('검색 정보: 제목, 설명, 대표 주소, 언어 연결', () => {
  const titles = new Set();
  for (const url of urls) {
    const html = read(fileOf(url));
    const lang = LANGS.find((l) => new URL(url).pathname.startsWith(`/${l}/`)) || 'ko';
    const [title] = all(html, /<title>([^<]+)<\/title>/g);
    const [description] = all(html, /<meta name="description" content="([^"]+)"/g);
    titles.add(title);
    assert.ok(html.startsWith(`<!doctype html>\n<html lang="${LOCALE[lang].tag}">`), url);
    assert.ok([...decode(title)].length <= 75, `${url} title`);
    assert.ok([...decode(description)].length >= 50 && [...decode(description)].length <= 170, `${url} description ${description.length}`);
    assert.equal(all(html, /<h1[ >]/g).length, 1, `${url} h1`);
    assert.deepEqual(all(html, /<link rel="canonical" href="([^"]+)"/g), [url]);
    const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(alternates.map(([l]) => l), [...LANGS.map((l) => LOCALE[l].tag), 'x-default']);
    for (const [, href] of alternates) assert.ok(urls.includes(href), href);
    assert.ok(alternates.some(([l, href]) => l === LOCALE[lang].tag && href === url), url);
    assert.doesNotMatch(html, /여기에_|XXXX|0000000|\bTODO\b|[Ll]orem|undefined|\[object|\{\w+\}(?![^<]*<\/script>)/, url);
  }
  assert.equal(titles.size, urls.length);
});

test('구조화 데이터가 화면의 질문과 답과 같다', () => {
  for (const url of urls) {
    const html = read(fileOf(url));
    const [raw] = all(html, /<script type="application\/ld\+json">([\s\S]+?)<\/script>/g);
    const graph = JSON.parse(raw)['@graph'];
    const faq = graph.find((n) => n['@type'] === 'FAQPage');
    if (!faq) { assert.ok(graph.some((n) => n['@type'] === 'Article') && graph.some((n) => n['@type'] === 'BreadcrumbList'), url); continue; }
    const visible = decode(html.replace(/<script[\s\S]+?<\/script>/g, ''));
    for (const q of faq.mainEntity) assert.ok(visible.includes(q.name) && visible.includes(q.acceptedAnswer.text), q.name);
  }
});

test('안쪽 링크와 파일이 모두 있다', () => {
  for (const f of [...urls.map(fileOf), '404.html']) {
    const html = read(f);
    for (const ref of [...all(html, /(?:href|src|srcset)="(\/[^"#]*)[^"]*"/g)]) {
      const target = ref.endsWith('/') ? `${ref}index.html` : ref;
      assert.ok(fs.existsSync(path.join(pub, target)), `${f} -> ${ref}`);
    }
    for (const anchor of all(html, /href="#([^"]+)"/g)) assert.ok(html.includes(`id="${anchor}"`), `${f} #${anchor}`);
  }
  const home = read('index.html');
  for (const id of ['how', 'formats', 'faq']) assert.ok(home.includes(`id="${id}"`));
});

test('robots.txt와 llms.txt', () => {
  const robots = read('robots.txt');
  assert.equal(robots.charCodeAt(0), 'U'.charCodeAt(0));
  assert.match(robots, /^Disallow: \/api\/$/m);
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`));
  assert.equal(robots.trim().split('\n\n').length, 2);
  const llms = read('llms.txt');
  assert.ok(llms.startsWith('# TubeFetch\n'));
  for (const link of all(llms, /\]\((https:[^)]+)\)/g)) assert.ok(urls.includes(link), link);
});

test('화면에 쓴 한글이 모두 글꼴에 들어 있다', () => {
  const glyphs = new Set(fs.readFileSync(path.join(root, 'site/glyphs.txt'), 'utf8'));
  const used = new Set([...urls.map(fileOf), '404.html'].flatMap((f) => read(f).match(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/g) || []));
  assert.deepEqual([...used].filter((c) => !glyphs.has(c)), [], 'node site/build-fonts.mjs를 다시 실행하세요');
});

test('광고 자리마다 다른 key를 쓴다', () => {
  const keys = Object.values(ADS_CONFIG.banners).map((b) => b.key).filter(Boolean);
  assert.equal(new Set(keys).size, keys.length);
  for (const key of keys) assert.match(key, /^[a-f0-9]{32}$/);
  for (const a of ADS_CONFIG.affiliates) assert.match(a.url, /^https:\/\/.+[?/]/);
});
