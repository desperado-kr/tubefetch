// 모든 페이지에서 쓰는 작은 동작: 밝기 바꾸기, 언어 메뉴 닫기, 다른 언어 안내, 광고.
import { loadSocialBar, mountPageAds } from './ads-config.js';

/** 본문이 다 그려진 다음에 실행한다. */
export function afterLoad(fn) {
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 500));
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });
}

if (document.querySelector('[data-ad]')) {
  const loaders = mountPageAds();
  afterLoad(() => { loaders.forEach((load) => load()); loadSocialBar(); });
}

document.querySelector('[data-theme-toggle]').addEventListener('click', () => {
  const root = document.documentElement;
  const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = theme;
  try { localStorage.setItem('tubefetch_theme', theme); } catch { /* 저장이 막힌 브라우저 */ }
});

const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

const langs = document.querySelector('.langs');
document.addEventListener('click', (e) => { if (!langs.contains(e.target)) langs.open = false; });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !langs.open) return;
  langs.open = false;
  langs.querySelector('summary').focus();
});

// 브라우저 언어로 된 페이지가 있으면 알려만 준다. 자동으로 옮기면 검색 로봇이 한국어 페이지를 읽지 못한다.
const hints = document.getElementById('languages');
if (hints) {
  const languages = JSON.parse(hints.textContent);
  const here = document.documentElement.lang.split('-')[0];
  const wanted = (navigator.languages || [navigator.language]).map((l) => l.toLowerCase().split('-')[0]).find((l) => languages[l]);
  let dismissed = true;
  try { dismissed = localStorage.getItem('tubefetch_lang_hint') === here; } catch { /* 저장이 막혀 있으면 매번 뜨므로 띄우지 않는다 */ }
  if (wanted && wanted !== here && !dismissed) {
    const { text, go, close, href } = languages[wanted];
    const bar = document.createElement('section');
    bar.setAttribute('aria-label', text);
    bar.className = 'lang-hint';
    bar.lang = wanted;
    const wrap = Object.assign(document.createElement('div'), { className: 'wrap' });
    const link = Object.assign(document.createElement('a'), { href, textContent: go });
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-button' });
    button.setAttribute('aria-label', close);
    button.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    button.addEventListener('click', () => {
      bar.remove();
      localStorage.setItem('tubefetch_lang_hint', here);
    });
    wrap.append(text, link, button);
    bar.append(wrap);
    header.before(bar);
  }
}
