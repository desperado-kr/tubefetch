// 광고 설정. 광고 네트워크에서 받은 값은 ADS_CONFIG에만 넣으면 된다.
// 값이 비어 있는 자리는 화면에 나오지 않는다. 보여 줄 광고가 없는데 기다리게 하지도 않는다.
//
// 자리 확인: 주소 끝에 ?ads=preview를 붙이면 실제 광고 대신 자리와 크기가 나온다.
// 내 사이트의 광고를 직접 자주 띄우면 무효 노출로 잡힐 수 있으니 배치를 볼 때는 이 주소를 쓴다.

export const ADS_CONFIG = {
  // Adsterra > Websites > Add unit에서 만든 배너의 32자리 key.
  // 자리마다 따로 발급받은 key를 넣는다. 같은 key가 한 페이지에 두 번 나오면 안 된다.
  banners: {
    // 첫 화면 바로 아래, 안내 글의 머리말 아래. 넓은 화면은 top, 휴대폰은 topMobile을 쓴다.
    top: { key: 'a32ecf32dad36eb94fff29440474d54b', width: 728, height: 90 },
    topMobile: { key: '', width: 320, height: 50 },
    // 영상을 찾고 받는 동안 보이는 자리. 안내 글에서는 본문 중간에 나온다.
    result: { key: '5cfe9f9d3dd1586eac073102dca2c9bd', width: 300, height: 250 },
    // 첫 화면의 자주 묻는 질문 위
    middle: { key: '', width: 300, height: 250 },
    // 1080p 이상과 MP3를 받기 전에 나오는 광고 창
    gate: { key: '', width: 300, height: 250 }
  },

  // Adsterra Social Bar의 스크립트 주소. 화면 위에 스스로 막대를 그린다.
  socialBarScriptUrl: 'https://pl31323997.profitableratecpmnetwork.com/78/ef/02/78ef023d7e0b85749b0fa9394e296f01.js',

  // 광고 창. banners.gate.key나 아래 html(Monetag 등에서 받은 코드) 중 하나를 채워야 나온다.
  gate: { enabled: true, seconds: 5, html: '' },

  // Direct Link(SmartLink) 주소. 광고 창에서 '바로 받기'를 누를 때 새 탭으로 연다. 10분에 한 번만 연다.
  directLinkUrl: '',

  // 제휴 링크. 제휴 프로그램에서 받은 내 추적 주소가 있을 때만 넣는다. 추적 주소가 없으면 수익이 생기지 않는다.
  // 예: { url: 'https://...?aff_id=...', brand: 'Example', text: { ko: '한 줄 소개', en: 'One line' } }
  affiliates: []
};

const PREVIEW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('ads') === 'preview';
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
  Object.assign(frame, { width, height, title: 'Advertisement', scrolling: 'no', loading: 'lazy' });
  // 광고 차단기를 쓰면 이름표와 빈 칸만 남는다. 못 불러온 자리는 접는다.
  frame.addEventListener('adfail', () => { const box = frame.closest('[data-ad]'); if (box) box.hidden = true; });
  const load = () => {
    frame.srcdoc = `<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}</style>` +
      `<script>atOptions=${JSON.stringify({ key, format: 'iframe', height, width, params: {} })}<\/script>` +
      `<script src="https://www.highrevenueformat.com/${key}/invoke.js" onerror="frameElement.dispatchEvent(new Event('adfail'))"><\/script>`;
  };
  return { node: frame, load };
}

function sample(name) {
  const slot = ADS_CONFIG.banners[name];
  const node = document.createElement('div');
  node.className = 'ad-sample';
  Object.assign(node.style, { width: `${slot.width}px`, height: `${slot.height}px` });
  node.textContent = `${name} ${slot.width}×${slot.height} ${usable(slot) ? '코드 있음' : '코드 없음'}`;
  return { node, load() {} };
}

function affiliate() {
  const list = ADS_CONFIG.affiliates.filter((a) => httpsUrl(a.url));
  if (!list.length) return null;
  const pick = list[Math.floor(Math.random() * list.length)];
  const node = document.createElement('a');
  Object.assign(node, { href: httpsUrl(pick.url), target: '_blank', rel: 'sponsored noopener' });
  node.textContent = `${pick.brand}: ${pick.text[document.documentElement.lang.split('-')[0]] || pick.text.en || ''}`;
  return { node, load() {} };
}

function creative(name) {
  if (PREVIEW) return sample(name);
  return usable(ADS_CONFIG.banners[name]) ? banner(ADS_CONFIG.banners[name]) : affiliate();
}

/** 자리를 먼저 잡고, 광고를 불러오는 함수를 돌려준다. 나중에 끼어들면 읽던 글이 밀린다. */
export function mountAd(box) {
  let name = box.dataset.ad;
  // 728px 배너는 좁은 자리에서 잘린다. 들어갈 너비가 있을 때만 쓴다.
  if (name === 'top' && box.parentElement.clientWidth < ADS_CONFIG.banners.top.width) name = 'topMobile';
  const ad = creative(name);
  if (!ad) return () => {};
  const label = document.createElement('p');
  label.className = 'fine';
  label.textContent = box.dataset.adLabel;
  box.replaceChildren(label, ad.node);
  box.hidden = false;
  return ad.load;
}

export const mountPageAds = () => [...document.querySelectorAll('[data-ad]:not([data-ad-later])')].map(mountAd);

/** 광고 창에 넣을 내용. 없으면 null이고, 그때는 창을 띄우지 않는다. */
export function gateContent() {
  if (!ADS_CONFIG.gate.enabled) return null;
  if (ADS_CONFIG.gate.html && !PREVIEW) {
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
  const ad = creative('gate');
  ad?.load();
  return ad?.node ?? null;
}

export function openDirectLink() {
  const url = httpsUrl(ADS_CONFIG.directLinkUrl);
  if (!url || PREVIEW) return;
  const last = Number(sessionStorage.getItem('tubefetch_directlink') || 0);
  if (Date.now() - last < 10 * 60 * 1000) return;
  sessionStorage.setItem('tubefetch_directlink', String(Date.now()));
  window.open(url, '_blank', 'noopener');
}

export function loadSocialBar() {
  const url = httpsUrl(ADS_CONFIG.socialBarScriptUrl);
  if (url && !PREVIEW) document.body.append(Object.assign(document.createElement('script'), { src: url, async: true }));
}
