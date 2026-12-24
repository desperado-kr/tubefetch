// 첫 화면의 정지 이미지, 공유용 그림, 아이콘을 실제 화면에서 찍어 만든다.
//   node site/build-images.mjs <playwright 경로> [서버 주소]
// 서버(npm start)를 켠 상태에서 실행한다. PNG를 WebP와 JPG로 바꾸는 데 ffmpeg를 쓴다.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = await import(pathToFileURL(path.resolve(process.argv[2], 'index.mjs')));
const base = process.argv[3] || 'http://localhost:3000';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-images-'));
const convert = (from, to, ...options) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, ...options, path.join(root, to)]);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function scene(viewport, css) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce', locale: 'ko-KR' });
  const page = await context.newPage();
  await page.route(/highrevenueformat|profitableratecpm/, (r) => r.abort());
  await page.goto(`${base}/`);
  await page.waitForSelector('.hero-stage.is-live');
  await page.addStyleTag({ content: css });
  await page.waitForTimeout(1200);
  return page;
}

const only = 'html,body{background:transparent!important}.site-header,.hero-grid>*{visibility:hidden}.hero-stage img{display:none}';
for (const [name, viewport] of [['poster', { width: 1440, height: 884 }], ['poster-small', { width: 390, height: 844 }]]) {
  const page = await scene(viewport, only);
  const file = path.join(temp, `${name}.png`);
  await page.locator('.hero-stage').screenshot({ path: file, omitBackground: true });
  convert(file, `media/${name}.webp`, '-vf', `scale=${name === 'poster' ? 1920 : 780}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', '80', '-pix_fmt', 'yuva420p');
}

const og = await scene({ width: 1200, height: 630 }, `.site-header,.scene-controls,.hero-copy>*{display:none!important}.hero-stage img{display:none}
.hero{margin:0;padding:0;height:630px}.hero-copy::before{content:"TubeFetch";font:700 84px/1 var(--display);letter-spacing:-.03em}.hero-copy::after{content:"MP4, MP3, M4A";display:block;margin-top:24px;color:var(--secondary);font:500 32px/1.3 var(--font)}
.hero-grid{min-height:630px}`);
await og.waitForTimeout(500);
await og.screenshot({ path: path.join(temp, 'og.png') });
convert(path.join(temp, 'og.png'), 'media/og.jpg', '-vf', 'scale=1200:630:flags=lanczos', '-q:v', '3');

const icon = await (await browser.newContext()).newPage();
for (const size of [96, 180]) {
  await icon.setViewportSize({ width: size, height: size });
  await icon.setContent(`<style>body{margin:0}</style><img src="${base}/favicon.svg" width="${size}" height="${size}">`);
  await icon.waitForFunction(() => document.images[0].complete);
  await icon.screenshot({ path: path.join(root, `icon-${size}.png`), omitBackground: size === 96 });
}
await browser.close();
fs.rmSync(temp, { recursive: true });
