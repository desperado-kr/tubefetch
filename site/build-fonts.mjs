// 화면에 실제로 나오는 글자만 남긴 글꼴을 만든다. 문구를 고쳐 새 글자가 생기면 다시 실행한다.
//   npm i --prefix <임시 폴더> subset-font @sun-typeface/suit @fontsource/ibm-plex-mono
//   SUITE-Variable.woff2는 https://github.com/sun-typeface/SUITE 에서 받아 같은 폴더에 둔다.
//   node site/build-fonts.mjs <임시 폴더>
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const source = path.resolve(process.argv[2]);
const subsetFont = createRequire(path.join(source, 'package.json'))('subset-font');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'fonts');
fs.mkdirSync(out, { recursive: true });

const file = (...p) => fs.readFileSync(path.join(source, ...p));
const suit = file('node_modules/@sun-typeface/suit/fonts/variable/woff2/SUIT-Variable.woff2');
const suite = file('SUITE-Variable.woff2');
const mono = file('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2');

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('');
const latin = range(0x20, 0x7e) + range(0xa0, 0xff) + '–—‘’“”•…€™←→×';
const pages = fs.readdirSync(path.join(root, 'public'), { recursive: true }).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(path.join(root, 'public', f), 'utf8')).join('');
const hangul = [...new Set(pages.match(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/g))].sort().join('');
// KS X 1001 완성형 2,350자. 어떤 영상 제목이 올지 모르므로 제목용으로만 따로 둔다.
const decoder = new TextDecoder('euc-kr');
const ksx = range(0, 24).split('').map((_, i) => decoder.decode(Uint8Array.from({ length: 188 }, (__, j) => (j % 2 ? 0xa1 + (j >> 1) : 0xb0 + i)))).join('');

const jobs = {
  'text-latin': [suit, latin, { wght: { min: 400, max: 700 } }],
  'text-ko': [suit, hangul, { wght: { min: 400, max: 700 } }],
  'display-latin': [suite, latin, { wght: 700 }],
  'display-ko': [suite, hangul, { wght: 700 }],
  'title-ko': [suit, ksx, { wght: 600 }],
  mono: [mono, range(0x20, 0x7e) + '×·', undefined]
};
for (const [name, [font, text, variationAxes]] of Object.entries(jobs)) {
  const data = await subsetFont(font, text, { targetFormat: 'woff2', variationAxes });
  fs.writeFileSync(path.join(out, `${name}.woff2`), data);
  console.log(name, [...text].length, 'chars', `${(data.length / 1024).toFixed(0)}KB`);
}
fs.writeFileSync(path.join(out, 'LICENSE.txt'), `SUIT and SUITE by SUNN, IBM Plex Mono by IBM. Subset for this site.\n\n${file('SUITE-LICENSE').toString().trim()}\n`);
fs.writeFileSync(path.join(root, 'site', 'glyphs.txt'), hangul);
console.log('hangul used', hangul.length);
