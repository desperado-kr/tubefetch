// 광고 설정. 광고 네트워크에서 받은 값은 ADS_CONFIG에만 넣으면 된다.
// 값이 비어 있는 자리는 화면에 나오지 않는다. 보여 줄 광고가 없는데 기다리게 하지도 않는다.

export const ADS_CONFIG = {
  // Adsterra > Websites > Add unit에서 만든 배너의 32자리 key.
  // 자리마다 따로 발급받은 key를 넣는다. 같은 key를 두 곳에 쓰면 노출이 중복으로 잡힌다.
  banners: {
    top: { key: 'a32ecf32dad36eb94fff29440474d54b', width: 728, height: 90 },
    topMobile: { key: '', width: 320, height: 50 },
    result: { key: '5cfe9f9d3dd1586eac073102dca2c9bd', width: 300, height: 250 },
    gate: { key: '', width: 300, height: 250 }
  },

  // Adsterra Social Bar의 스크립트 주소. 화면 아래에 스스로 막대를 그린다.
  socialBarScriptUrl: 'https://pl31323997.profitableratecpmnetwork.com/78/ef/02/78ef023d7e0b85749b0fa9394e296f01.js',

  // 1080p 이상과 MP3를 받기 전에 나오는 광고 창.
  // banners.gate.key나 아래 html(Monetag 등에서 받은 코드) 중 하나를 채워야 나온다.
  gate: { enabled: true, seconds: 5, html: '' },

  // Direct Link(SmartLink) 주소. 광고 창에서 '바로 받기'를 누를 때 새 탭으로 연다. 10분에 한 번만 연다.
  directLinkUrl: '',

  // 제휴 링크. 제휴 프로그램에서 받은 내 추적 주소가 있을 때만 넣는다. 추적 주소가 없으면 수익이 생기지 않는다.
  // 예: { url: 'https://...?aff_id=...', brand: 'Example', text: { ko: '한 줄 소개', en: 'One line' } }
  affiliates: []
};

const KEY = /^[a-f0-9]{32}$/i;
const usable = (slot) => Boolean(slot && KEY.test(slot.key));

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** 배너마다 iframe을 따로 쓴다. 네트워크 스크립트가 전역 변수와 document.write를 쓰기 때문이다. */
function banner({ key, width, height }) {
  const frame = document.createElement('iframe');
  Object.assign(frame, { width, height, title: 'Advertisement', scrolling: 'no' });
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}</style>` +
    `<script>atOptions=${JSON.stringify({ key, format: 'iframe', height, width, params: {} })}<\/script>` +
    `<script src="https://www.highrevenueformat.com/${key}/invoke.js"><\/script>`;
  return frame;
}

function affiliate(lang) {
  const list = ADS_CONFIG.affiliates.filter((a) => httpsUrl(a.url));
  if (!list.length) return null;
  const pick = list[Math.floor(Math.random() * list.length)];
  const link = document.createElement('a');
  Object.assign(link, { href: httpsUrl(pick.url), target: '_blank', rel: 'sponsored noopener' });
  link.textContent = `${pick.brand}: ${pick.text[lang] || pick.text.en || ''}`;
  return link;
}

function show(container, node, label) {
  if (!node || container.childElementCount) return;
  const tag = document.createElement('p');
  tag.className = 'fine';
  tag.textContent = label;
  container.append(tag, node);
  container.hidden = false;
}

export function mountTop(container, label, lang) {
  const { top, topMobile } = ADS_CONFIG.banners;
  // 728px 배너는 좁은 화면에서 잘린다. 들어갈 자리가 있을 때만 넣는다.
  const slot = innerWidth >= 768 ? top : topMobile;
  show(container, usable(slot) ? banner(slot) : affiliate(lang), label);
}

export function mountResult(container, label, lang) {
  const { result } = ADS_CONFIG.banners;
  show(container, usable(result) ? banner(result) : affiliate(lang), label);
}

/** 광고 창에 넣을 내용. 없으면 null이고, 그때는 창을 띄우지 않는다. */
export function gateContent(lang) {
  if (!ADS_CONFIG.gate.enabled) return null;
  if (ADS_CONFIG.gate.html) {
    const box = document.createElement('div');
    box.innerHTML = ADS_CONFIG.gate.html;
    for (const old of box.querySelectorAll('script')) {
      const script = document.createElement('script');
      for (const { name, value } of old.attributes) script.setAttribute(name, value);
      script.textContent = old.textContent;
      old.replaceWith(script);
    }
    return box;
  }
  return usable(ADS_CONFIG.banners.gate) ? banner(ADS_CONFIG.banners.gate) : affiliate(lang);
}

export function openDirectLink() {
  const url = httpsUrl(ADS_CONFIG.directLinkUrl);
  if (!url) return;
  const last = Number(sessionStorage.getItem('tubefetch_directlink') || 0);
  if (Date.now() - last < 10 * 60 * 1000) return;
  sessionStorage.setItem('tubefetch_directlink', String(Date.now()));
  window.open(url, '_blank', 'noopener');
}

export function loadSocialBar() {
  const url = httpsUrl(ADS_CONFIG.socialBarScriptUrl);
  if (url) document.body.append(Object.assign(document.createElement('script'), { src: url, async: true }));
}
