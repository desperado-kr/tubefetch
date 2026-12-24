import { API, DEFAULT_LANG, GUIDES, LANGS, LOCALE, PUBLISHED, SAMPLE, SITE, UPDATED, VERIFICATION } from './config.mjs';

export const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

export const homePath = (lang) => (lang === DEFAULT_LANG ? '/' : `/${lang}/`);
export const guidePath = (lang, slug) => `${homePath(lang)}guide/${slug}/`;

// lucide 아이콘 (ISC). 모두 18px, 선 굵기 1.5로 쓴다.
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  play: '<path d="M6 4v16l14-8z"/>',
  pause: '<path d="M7 4v16M17 4v16"/>',
  plus: '<path d="M5 12h14M12 5v14"/>'
};
const icon = (name, cls = '') => `<svg class="icon${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

// 프레임 세 장이 겹친 모양. 첫 화면의 영상 덩어리를 줄인 것이다.
export const MARK = '<path d="M9 4h11a1 1 0 0 1 1 1v9" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".45"/><path d="M6 7h11a1 1 0 0 1 1 1v9" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".7"/><rect x="2" y="10" width="13" height="10" rx="1.4" fill="currentColor"/>';
const mark = `<svg class="mark" viewBox="0 0 24 24" aria-hidden="true">${MARK}</svg>`;

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('tubefetch_theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`;

function head({ lang, title, description, path, pathFor, type = 'website', schema, preload = '', robots }) {
  const url = SITE + path;
  const image = `${SITE}/media/og.jpg`;
  const verify = [['google-site-verification', VERIFICATION.google], ['naver-site-verification', VERIFICATION.naver], ['msvalidate.01', VERIFICATION.bing]]
    .filter(([, v]) => v).map(([n, v]) => `<meta name="${n}" content="${esc(v)}">`);
  return `<!doctype html>
<html lang="${LOCALE[lang].tag}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${robots || 'index, follow, max-image-preview:large, max-snippet:-1'}">
${[...verify,
    ...(pathFor ? [`<link rel="canonical" href="${url}">`,
      ...LANGS.map((l) => `<link rel="alternate" hreflang="${LOCALE[l].tag}" href="${SITE}${pathFor(l)}">`),
      `<link rel="alternate" hreflang="x-default" href="${SITE}${pathFor('en')}">`,
      `<meta property="og:type" content="${type}">`, '<meta property="og:site_name" content="TubeFetch">',
      `<meta property="og:title" content="${esc(title.replace(/ \| TubeFetch$/, ''))}">`, `<meta property="og:description" content="${esc(description)}">`,
      `<meta property="og:url" content="${url}">`, `<meta property="og:image" content="${image}">`,
      '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
      `<meta property="og:locale" content="${LOCALE[lang].og}">`,
      ...LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${LOCALE[l].og}">`),
      '<meta name="twitter:card" content="summary_large_image">'] : [])].join('\n')}
<meta name="theme-color" content="#f1f1f2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#161617" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icon-96.png" sizes="96x96" type="image/png">
<link rel="apple-touch-icon" href="/icon-180.png">
<link rel="preload" href="/fonts/text-latin.woff2" as="font" type="font/woff2" crossorigin>
${lang === 'ko' ? '<link rel="preload" href="/fonts/display-ko.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="/fonts/text-ko.woff2" as="font" type="font/woff2" crossorigin>\n' : ''}${preload}<link rel="stylesheet" href="/style.css">
<script>${THEME_SCRIPT}</script>
${schema ? `<script type="application/ld+json">${json(schema)}</script>\n` : ''}</head>`;
}

function header(c, lang, pathFor) {
  const home = homePath(lang);
  return `<body>
<a class="skip" href="#main">${esc(c.ui.skip)}</a>
<header class="site-header">
<div class="wrap">
<a class="brand" href="${home}">${mark}<span>TubeFetch</span></a>
<nav class="site-nav" aria-label="${esc(c.ui.menu)}">
<a href="${home}#how">${esc(c.ui.nav.how)}</a>
<a href="${home}#formats">${esc(c.ui.nav.formats)}</a>
<a href="${home}#faq">${esc(c.ui.nav.faq)}</a>
</nav>
<details class="langs">
<summary aria-label="${esc(c.ui.language)}: ${LOCALE[lang].name}">${icon('globe')}<span>${LOCALE[lang].name}</span></summary>
<ul>
${LANGS.map((l) => `<li><a href="${pathFor(l)}" lang="${LOCALE[l].tag}" hreflang="${LOCALE[l].tag}"${l === lang ? ' aria-current="true"' : ''}>${LOCALE[l].name}</a></li>`).join('\n')}
</ul>
</details>
<button class="icon-button" type="button" data-theme-toggle aria-label="${esc(c.ui.theme)}">${icon('sun', 'on-dark')}${icon('moon', 'on-light')}</button>
</div>
</header>
`;
}

function footer(c, lang) {
  const film = '<a href="https://peach.blender.org/" rel="noopener">Big Buck Bunny</a>';
  const license = '<a href="https://creativecommons.org/licenses/by/3.0/" rel="license noopener">CC BY 3.0</a>';
  return `<footer class="site-footer">
<div class="wrap">
<div>
<p class="brand">${mark}<span>TubeFetch</span></p>
<p>${esc(c.footer.line)}</p>
</div>
<nav aria-label="${esc(c.guide.label)}">
${GUIDES.map((slug) => `<a href="${guidePath(lang, slug)}">${esc(c.guides[slug].name)}</a>`).join('\n')}
</nav>
<p class="fine">${esc(c.footer.clip).replace('{link}', film).replace('{license}', license)}<br>${esc(c.footer.ads)}</p>
</div>
</footer>
`;
}

const table = ({ caption, head: h, rows, numeric }) => `<div class="table-scroll" tabindex="0"${caption ? '' : ' role="group"'}>
<table>
${caption ? `<caption>${esc(caption)}</caption>\n` : ''}<thead><tr>${h.map((t) => (t ? `<th scope="col">${esc(t)}</th>` : '<td></td>')).join('')}</tr></thead>
<tbody>
${rows.map(([first, ...rest]) => `<tr><th scope="row">${esc(first)}</th>${rest.map((t, i) => `<td${numeric === i ? ' class="num"' : ''}>${esc(t)}</td>`).join('')}</tr>`).join('\n')}
</tbody>
</table>
</div>`;

const guideRows = (c, lang, slugs) => `<ul class="guide-rows">
${slugs.map((slug) => `<li><a href="${guidePath(lang, slug)}"><strong>${esc(c.guides[slug].name)}</strong><span>${esc(c.guides[slug].teaser)}</span>${icon('arrow')}</a></li>`).join('\n')}
</ul>`;

/** 다른 언어 사용자에게 알려 줄 문구. 자동으로 옮기지 않아야 검색 로봇이 각 언어를 따로 읽는다. */
const languageHints = (contents, pathFor) => Object.fromEntries(LANGS.map((l) => [l, { text: contents[l].ui.otherLang, go: contents[l].ui.otherLangGo, close: contents[l].ui.close, href: pathFor(l) }]));

export function homePage(contents, lang) {
  const c = contents[lang];
  const url = SITE + homePath(lang);
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'TubeFetch', url: `${SITE}/`, inLanguage: LANGS.map((l) => LOCALE[l].tag) },
      {
        '@type': 'WebApplication', '@id': `${SITE}/#app`, name: 'TubeFetch', url, description: c.home.description, inLanguage: LOCALE[lang].tag,
        applicationCategory: 'MultimediaApplication', operatingSystem: 'Any', browserRequirements: 'JavaScript',
        isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        featureList: c.formats.rows.map(([name, contains, , use]) => `${name}: ${contains} (${use})`), dateModified: UPDATED
      },
      { '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: LOCALE[lang].tag, mainEntity: c.faq.items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
    ]
  };
  const p = c.ui.panel;
  const size = { v1080: SAMPLE.v1080, v720: SAMPLE.v720, mp3: SAMPLE.mp3 };
  const unit = (n) => c.app.unit.replace('{n}', n);
  const strings = { lang: LOCALE[lang].tag, api: API, ...c.app, close: c.ui.close };

  return `${head({ lang, title: c.home.title, description: c.home.description, path: homePath(lang), pathFor: homePath, schema })}
${header(c, lang, homePath)}<main id="main">
<section class="hero" id="hero">
<div class="hero-stage" id="stage">
<picture><source media="(max-width: 1000px)" srcset="/media/poster-small.webp" width="780" height="600"><img src="/media/poster.webp" width="1440" height="884" alt="${esc(c.ui.alt)}" fetchpriority="high"></picture>
<canvas aria-hidden="true"></canvas>
</div>
<div class="wrap hero-grid">
<div class="hero-copy">
<h1>${c.home.h1.map((t) => `<span>${esc(t)}</span>`).join(' ')}</h1>
<p class="hero-sub">${esc(c.home.sub)}</p>
<form id="form" class="link-form" novalidate>
<label class="sr" for="url">${esc(c.ui.inputLabel)}</label>
<div class="field">
<input id="url" name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(c.ui.placeholder)}" aria-describedby="message">
<button type="button" class="ghost" id="paste">${esc(c.ui.paste)}</button>
<button type="button" class="icon-button" id="clear" aria-label="${esc(c.ui.clear)}" hidden>${icon('x')}</button>
</div>
<button type="submit" class="primary" id="submit">${esc(c.ui.submit)}</button>
</form>
<div id="message" class="message" role="status" hidden></div>
<p class="platforms" id="platforms" data-title="${esc(c.ui.statusTitle)}" data-ok="${esc(c.ui.statusOk)}" data-blocked="${esc(c.ui.statusBlocked)}" hidden></p>
</div>
<div class="hero-panel" role="group" aria-label="${esc(p.label)}">
<div class="modes">
${['v1080', 'v720', 'mp3'].map((m) => `<button type="button" data-mode="${m}" aria-pressed="${m === 'v1080'}">${esc(p[m])}</button>`).join('\n')}
</div>
${['v1080', 'v720', 'mp3'].map((m) => `<p class="mode-text" data-for="${m}"${m === 'v1080' ? '' : ' hidden'}><strong>${unit(size[m])}</strong>${esc(p[`${m}Text`])}</p>`).join('\n')}
<div class="transport">
<button type="button" class="icon-button" data-play="${esc(p.play)}" data-pause="${esc(p.pause)}" data-state="paused" aria-label="${esc(p.play)}">${icon('play', 'on-paused')}${icon('pause', 'on-playing')}</button>
<input type="range" min="0" max="28" step="0.04" value="5.2" aria-label="${esc(p.time)}">
<output data-clock>00:00:05:06</output>
</div>
<p class="fine">${esc(p.note)}</p>
</div>
</div>
</section>

<section class="wrap result" id="result" hidden></section>
<div class="wrap ad" id="adResult" hidden></div>

<section class="wrap history" id="history" hidden>
<div class="history-head"><h2>${esc(c.app.history.title)}</h2><button type="button" class="ghost" id="historyClear">${esc(c.app.history.clear)}</button></div>
<ul id="historyList"></ul>
</section>

<div class="wrap ad" id="adTop" hidden></div>

<section class="wrap section" id="how">
<h2>${esc(c.how.title)}</h2>
<ol class="steps">
${c.how.steps.map(([t, d]) => `<li><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join('\n')}
</ol>
<h3 class="rows-title">${esc(c.how.guidesTitle)}</h3>
${guideRows(c, lang, GUIDES.filter((g) => g !== 'mp3-m4a'))}
</section>

<section class="wrap section" id="formats">
<h2>${esc(c.formats.title)}</h2>
${table({ caption: c.formats.caption, head: c.formats.head, rows: c.formats.rows, numeric: 1 })}
<div class="formats-note">
<p>${esc(c.formats.note)} <a href="${guidePath(lang, 'mp3-m4a')}">${esc(c.guides['mp3-m4a'].name)}</a></p>
<p class="fine">${esc(c.formats.source)}</p>
</div>
</section>

<section class="wrap section faq" id="faq">
<h2>${esc(c.faq.title)}</h2>
<div>
${c.faq.items.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}>
<summary><h3>${esc(q)}</h3>${icon('plus')}</summary>
<p>${esc(a)}</p>
</details>`).join('\n')}
</div>
</section>
</main>
${footer(c, lang)}<dialog class="gate" id="gate" aria-labelledby="gateTitle">
<p class="gate-head"><strong id="gateTitle">${esc(c.app.ad.title)}</strong><span id="gateWait"></span></p>
<div id="gateAd"></div>
<div class="gate-actions"><button type="button" class="ghost" id="gateCancel">${esc(c.app.ad.cancel)}</button><button type="button" class="primary" id="gateSkip" autofocus>${esc(c.app.ad.skip)}</button></div>
</dialog>
<script type="application/json" id="strings">${json(strings)}</script>
<script type="application/json" id="languages">${json(languageHints(contents, homePath))}</script>
<script type="module" src="/app.js"></script>
</body>
</html>
`;
}

export function guidePage(contents, lang, slug) {
  const c = contents[lang];
  const g = c.guides[slug];
  const path = guidePath(lang, slug);
  const pathFor = (l) => guidePath(l, slug);
  const url = SITE + path;
  const org = { '@type': 'Organization', name: 'TubeFetch', url: `${SITE}/`, logo: `${SITE}/icon-180.png` };
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', '@id': `${url}#article`, headline: g.h1, description: g.description, mainEntityOfPage: url, inLanguage: LOCALE[lang].tag,
        datePublished: PUBLISHED, dateModified: UPDATED, image: `${SITE}/media/og.jpg`, author: org, publisher: org
      },
      {
        '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'TubeFetch', item: SITE + homePath(lang) },
          { '@type': 'ListItem', position: 2, name: g.name, item: url }]
      }
    ]
  };
  const section = (s) => `<section>
<h2>${esc(s.h)}</h2>
${s.steps ? `<ol>\n${s.steps.map((t) => `<li>${esc(t)}</li>`).join('\n')}\n</ol>\n` : ''}${s.table ? `${table(s.table)}\n` : ''}${(s.p || []).map((t) => `<p>${esc(t)}</p>`).join('\n')}
</section>`;
  const date = new Date(`${UPDATED}T00:00:00Z`).toLocaleDateString(LOCALE[lang].tag, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

  return `${head({ lang, title: g.title, description: g.description, path, pathFor, type: 'article', schema })}
${header(c, lang, pathFor)}<main id="main" class="wrap guide">
<article>
<nav class="crumbs" aria-label="${esc(`${c.guide.home}, ${g.name}`)}"><a href="${homePath(lang)}">${esc(c.guide.home)}</a><span aria-hidden="true">/</span><span>${esc(g.name)}</span></nav>
<h1>${esc(g.h1)}</h1>
<p class="lead">${esc(g.lead)}</p>
<p class="fine"><time datetime="${UPDATED}">${esc(c.guide.updated.replace('{date}', date))}</time></p>
${g.sections.map(section).join('\n')}
<p><a class="primary" href="${homePath(lang)}">${esc(c.guide.try)}</a></p>
</article>
<aside>
<h2>${esc(c.guide.more)}</h2>
${guideRows(c, lang, GUIDES.filter((s) => s !== slug))}
</aside>
</main>
${footer(c, lang)}<script type="application/json" id="languages">${json(languageHints(contents, pathFor))}</script>
<script type="module" src="/shell.js"></script>
</body>
</html>
`;
}

export function notFoundPage(contents) {
  const c = contents[DEFAULT_LANG];
  const e = contents.en;
  return `${head({ lang: DEFAULT_LANG, title: `${c.notFound.title} | TubeFetch`, description: c.notFound.text, path: '/404.html', robots: 'noindex' })}
${header(c, DEFAULT_LANG, homePath)}<main id="main" class="wrap guide">
<article>
<h1>${esc(c.notFound.title)}</h1>
<p class="lead">${esc(c.notFound.text)}</p>
<p><a class="primary" href="/">${esc(c.notFound.go)}</a></p>
<p class="fine" lang="en">${esc(e.notFound.title)}. <a href="/en/">${esc(e.notFound.go)}</a></p>
</article>
</main>
${footer(c, DEFAULT_LANG)}<script type="module" src="/shell.js"></script>
</body>
</html>
`;
}
