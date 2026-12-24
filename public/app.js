import { ADS_CONFIG, gateContent, mountAd, openDirectLink } from './ads-config.js';
import { startHero } from './hero.js';
import { afterLoad } from './shell.js';

const S = JSON.parse(document.getElementById('strings').textContent);
const $ = (id) => document.getElementById(id);
// 백엔드 주소에서 직접 열었거나 개발 중이면 같은 서버를 쓴다.
const API = /^(localhost|127\.0\.0\.1|.*\.onrender\.com)$/.test(location.hostname) ? '' : S.api;
const HISTORY_KEY = 'tubefetch_history';
const HISTORY_MAX = 8;

const form = $('form');
const input = $('url');
const submit = $('submit');
const message = $('message');
const result = $('result');

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);

/** 영상 제목처럼 밖에서 온 글자는 항상 textContent로만 넣는다. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== ''));
  return node;
}

function formatSize(bytes) {
  const mb = bytes / 1048576;
  if (mb >= 1000) return fill(S.unitGb, { n: (mb / 1024).toLocaleString(S.lang, { maximumFractionDigits: 1 }) });
  return fill(S.unit, { n: mb.toLocaleString(S.lang, { maximumFractionDigits: mb < 10 ? 1 : 0 }) });
}

function formatDuration(seconds) {
  const s = Math.round(seconds);
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(API + path, options);
  } catch (err) {
    throw Object.assign(new Error('offline'), { code: err.name === 'AbortError' ? 'aborted' : 'offline' });
  }
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok || (res.status !== 204 && !body)) throw Object.assign(new Error('request'), { code: body?.code || 'failed' });
  return body;
}
const post = (path, data, signal) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal });

const errorText = (code) => S.errors[code] || S.errors.failed;

// ---------------------------------------------------------------------------
// 안내 문구
// ---------------------------------------------------------------------------
function say(title, text = '', { error = false, retry = null, waiting = false } = {}) {
  message.className = `message${error ? ' is-error' : ''}`;
  message.replaceChildren(el('strong', { textContent: title }), text ? el('p', { textContent: text }) : '',
    waiting ? el('div', { className: 'bar is-waiting' }, el('i')) : '',
    retry ? el('button', { type: 'button', className: 'ghost', textContent: S.retry, onclick: retry }) : '');
  message.hidden = false;
}
const hush = () => { message.hidden = true; };

const RETRYABLE = new Set(['blocked', 'busy', 'offline', 'failed', 'rate_limited', 'restricted']);
function sayError(code) {
  const [title, text] = errorText(code);
  say(title, text, { error: true, retry: RETRYABLE.has(code) ? () => form.requestSubmit() : null });
  input.setAttribute('aria-invalid', String(code === 'empty' || code === 'invalid_url'));
}

// ---------------------------------------------------------------------------
// 링크 찾기
// ---------------------------------------------------------------------------
let lookup = null;
let serverAwake = false;

/** "제목 https://..." 처럼 공유 문구가 섞여 있어도 주소만 골라낸다. */
function extractUrl(text) {
  const found = text.trim().match(/https?:\/\/[^\s<>"']+/i)?.[0];
  if (found) return found;
  const bare = text.trim();
  return /^[\w-]+(\.[\w-]+)+\/\S+$/.test(bare) ? `https://${bare}` : bare;
}
const isLink = (text) => /^https?:\/\/[^\s/]+\.[^\s/]+/i.test(text);

/** 버튼은 하나다. 칸이 비어 있으면 붙여넣기, 주소가 있으면 찾기를 한다. */
const canPaste = Boolean(navigator.clipboard?.readText);
function syncForm() {
  $('clear').hidden = !input.value;
  submit.textContent = input.value || !canPaste ? S.find : S.paste;
}

async function linkFromClipboard() {
  try {
    const text = extractUrl(await navigator.clipboard.readText());
    return isLink(text) ? text : '';
  } catch {
    return ''; // 붙여넣기를 허락하지 않았다
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = extractUrl(input.value) || (canPaste ? await linkFromClipboard() : '');
  input.removeAttribute('aria-invalid');
  if (!url) { sayError('empty'); input.focus(); return; }
  if (!isLink(url)) { sayError('invalid_url'); return; }
  input.value = url;
  syncForm();

  lookup?.abort();
  const mine = (lookup = new AbortController());
  submit.disabled = true;
  input.blur(); // 휴대폰 자판을 내려야 진행 상황이 보인다
  document.body.classList.add('has-result');
  scrollTo({ top: 0 });
  say(S.loading, serverAwake ? S.usual : S.waking, { waiting: true });
  showResultAd();
  try {
    const info = await post('/api/info', { url }, mine.signal);
    if (lookup !== mine) return;
    hush();
    showResult(info, url);
  } catch (err) {
    if (lookup !== mine || err.code === 'aborted') return;
    if (err.code === 'blocked') loadSites();
    // 앞서 찾은 영상이 없으면 첫 화면으로 돌아간다.
    document.body.classList.toggle('has-result', !result.hidden);
    sayError(err.code);
  } finally {
    if (lookup === mine) {
      lookup = null;
      submit.disabled = false;
    }
  }
});

input.addEventListener('input', syncForm);
input.addEventListener('paste', () => setTimeout(() => { if (isLink(extractUrl(input.value))) form.requestSubmit(); }));
$('clear').addEventListener('click', () => { input.value = ''; syncForm(); hush(); input.focus(); });

// 찾는 동안에도 광고가 보인다. 잇달아 찾을 때마다 새로 부르지는 않는다.
let adShownAt = 0;
function showResultAd() {
  if (Date.now() - adShownAt < 20000) return;
  adShownAt = Date.now();
  mountAd($('adResult'))();
}

// ---------------------------------------------------------------------------
// 결과
// ---------------------------------------------------------------------------
function describe(o) {
  if (o.tooLarge) return S.row.tooLarge;
  if (o.id === 'mp3') return S.row.mp3;
  if (o.id === 'm4a') return S.row.m4a;
  if (!o.codec) return S.row.video;
  return o.codec === 'H.264' ? `H.264, ${S.row.h264}` : fill(S.row.newer, { codec: o.codec });
}

function nameOf(o) {
  if (o.kind === 'audio') return o.id === 'mp3' ? 'MP3' : 'M4A';
  if (!o.p) return S.row.original;
  return `MP4 ${o.p}p${o.fps > 30 ? o.fps : ''}`;
}

const sizeOf = (o) => (o.bytes ? fill(S.approx, { size: formatSize(o.bytes) }) : '');

function thumbnail(info) {
  const box = el('div', { className: 'thumb' });
  if (info.thumbnail) {
    // 인스타그램처럼 다른 사이트에서 그림을 여는 것을 막는 곳이 있다. 그때는 빈 칸만 남긴다.
    box.append(el('img', { src: info.thumbnail, alt: '', referrerPolicy: 'no-referrer', onerror() { this.remove(); } }));
  }
  if (info.duration) box.append(el('time', { textContent: formatDuration(info.duration) }));
  return box;
}

const isTouch = matchMedia('(pointer: coarse)').matches;
const playsHevc = isTouch && document.createElement('video').canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"') !== '';

/** 큰 버튼 두 개에 넣을 형식. 이 기기에서 열리는 것 중 1080p까지의 가장 좋은 화질과 MP3다. */
function recommend(outputs) {
  const ready = outputs.filter((o) => !o.tooLarge);
  const videos = ready.filter((o) => o.kind === 'video');
  const usual = videos.filter((o) => !(o.p > 1080));
  const opens = (o) => !o.codec || o.codec === 'H.264' || (playsHevc && o.codec === 'HEVC');
  return {
    video: usual.find(opens) || usual[0] || videos.at(-1),
    audio: ready.find((o) => o.id === 'mp3') || ready.find((o) => o.kind === 'audio')
  };
}

const DOWNLOAD_ICON = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
// 진행 상황은 결과가 바뀌어도 남는다. 받는 도중에 다른 영상을 찾아도 취소 버튼이 있어야 한다.
const jobs = el('div', { className: 'jobs' });

function choice(label, o, main, start) {
  const button = el('button', { type: 'button', className: `choice${main ? ' primary' : ''}` },
    el('span', {}, el('b', { textContent: label }), el('small', { textContent: [nameOf(o), sizeOf(o)].filter(Boolean).join(', ') })));
  button.insertAdjacentHTML('beforeend', DOWNLOAD_ICON);
  button.addEventListener('click', () => start(o, button));
  return button;
}

function outputRow(o, start) {
  const button = el('button', { type: 'button', className: 'secondary', textContent: S.get, disabled: o.tooLarge });
  button.setAttribute('aria-label', `${nameOf(o)} ${S.get}`);
  button.addEventListener('click', () => start(o, button));
  return el('li', { className: 'output' },
    el('div', {}, el('strong', { textContent: nameOf(o) }), el('span', { textContent: describe(o) })),
    el('span', { className: 'size', textContent: sizeOf(o) }), button);
}

function showResult(info, url) {
  const title = info.title || S.untitled;
  const heading = el('h2', { textContent: title, tabIndex: -1 });
  const meta = el('p', { className: 'meta' },
    ...[info.uploader, info.views ? fill(S.views, { n: info.views.toLocaleString(S.lang) }) : '', info.uploaded].filter(Boolean).map((t) => el('span', { textContent: t })));

  const start = async (o, button) => {
    if (needsGate(o) && !(await openGate())) return;
    startJob(o, title, url, button);
  };
  const { video, audio } = recommend(info.outputs);
  const rest = info.outputs.filter((o) => o !== video && o !== audio);
  jobs.querySelectorAll('.is-error').forEach((box) => box.remove());

  result.replaceChildren(
    el('div', { className: 'info' }, thumbnail(info), el('div', {}, heading, meta)),
    el('div', {},
      el('div', { className: 'choices' }, video ? choice(S.getVideo, video, true, start) : '', audio ? choice(S.getAudio, audio, !video, start) : ''),
      jobs,
      rest.length ? el('details', { className: 'more', open: innerWidth > 1000 || !(video || audio) },
        el('summary', { textContent: S.more }), el('ul', { className: 'outputs' }, ...rest.map((o) => outputRow(o, start)))) : ''));
  result.hidden = false;
  scrollTo({ top: 0 });
  heading.focus({ preventScroll: true });
  remember({ url, title, thumbnail: info.thumbnail });
}

// ---------------------------------------------------------------------------
// 내려받기: 서버가 파일을 준비하는 동안 진행률을 보여 주고, 다 되면 저장을 시작한다
// ---------------------------------------------------------------------------
const isIos = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function startJob(o, title, url, button) {
  const key = `${o.id} ${url}`;
  const same = [...jobs.children].find((box) => box.dataset.key === key);
  if (same?.classList.contains('is-running')) return;
  same?.remove();
  button.disabled = true;

  const label = el('b', { role: 'status', textContent: S.job.queued });
  const detail = el('span');
  const stop = el('button', { type: 'button', className: 'ghost', textContent: S.job.cancel });
  const head = el('i');
  const bar = el('div', { className: 'bar', role: 'progressbar', 'aria-label': nameOf(o), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, head);
  const hint = el('p', { className: 'job-hint', hidden: true });
  const box = el('div', { className: 'job is-running' },
    el('p', { className: 'job-name', textContent: `${title} (${nameOf(o)})` }),
    el('div', { className: 'job-line' }, label, detail, stop), bar, hint);
  box.dataset.key = key;
  jobs.append(box);
  box.scrollIntoView({ block: 'nearest' });

  let id = null;
  let events = null;
  let over = false;
  let failures = 0;

  const finish = () => {
    over = true;
    box.classList.remove('is-running');
    events?.close();
    button.disabled = false;
  };
  const dismiss = () => {
    finish();
    if (id) fetch(`${API}/api/jobs/${id}`, { method: 'DELETE', keepalive: true }).catch(() => {});
    box.remove();
    button.focus();
  };
  stop.addEventListener('click', dismiss);

  const showFailure = (code) => {
    const [title, text] = errorText(code);
    box.classList.add('is-error');
    label.textContent = title;
    detail.textContent = '';
    bar.remove();
    hint.textContent = text;
    hint.hidden = false;
    stop.textContent = S.job.close;
    stop.className = 'ghost';
  };
  const fail = (code) => {
    if (over) return;
    finish();
    showFailure(code);
  };

  const save = () => {
    const link = el('a', { href: `${API}/api/jobs/${id}/file`, download: '' });
    document.body.append(link);
    link.click();
    link.remove();
  };

  // 파일이 지워진 뒤에 주소로 바로 가면 사이트를 떠나 오류 화면만 보게 된다. 남아 있는지 먼저 묻는다.
  const saveAgain = async () => {
    try {
      await request(`/api/jobs/${id}`);
      save();
    } catch (err) {
      stop.removeEventListener('click', saveAgain);
      stop.addEventListener('click', dismiss);
      showFailure(err.code);
    }
  };

  const render = (job) => {
    if (over) return;
    if (job.state === 'error') return fail(job.code);
    head.style.transform = `translateX(${Math.max(job.percent, 1) - 100}%)`;
    bar.setAttribute('aria-valuenow', String(job.percent));
    if (job.state === 'ready') {
      finish();
      label.textContent = S.job.ready;
      detail.textContent = formatSize(job.bytes);
      hint.textContent = isIos && o.kind === 'video' ? S.job.readyIos : S.job.readyHint;
      bar.remove();
      hint.hidden = false;
      stop.textContent = S.job.again;
      stop.className = 'secondary';
      stop.removeEventListener('click', dismiss);
      stop.addEventListener('click', saveAgain);
      return save();
    }
    if (label.textContent !== S.job[job.state]) label.textContent = S.job[job.state];
    const left = job.eta ? fill(job.eta < 90 ? S.job.left : S.job.leftMin, { n: job.eta < 90 ? job.eta : Math.round(job.eta / 60) }) : '';
    detail.textContent = job.state === 'queued' ? '' : [`${job.percent}%`, job.speed ? `${formatSize(job.speed)}/s` : '', left].filter(Boolean).join(' · ');
  };

  post('/api/jobs', { url, output: o.id }).then((job) => {
    id = job.id;
    if (over) return void fetch(`${API}/api/jobs/${id}`, { method: 'DELETE' }).catch(() => {});
    render(job);
    events = new EventSource(`${API}/api/jobs/${id}/events`);
    events.onmessage = (e) => { failures = 0; render(JSON.parse(e.data)); };
    events.onerror = () => {
      // 끊기면 브라우저가 다시 잇고 서버가 지금 상태를 보내 준다. 작업이 사라졌을 때만 닫힌다.
      if (events.readyState === EventSource.CLOSED) fail('gone');
      else if (++failures > 8) fail('offline');
    };
  }, (err) => fail(err.code));
}

// ---------------------------------------------------------------------------
// 광고 창: 1080p 이상과 MP3. 보여 줄 광고가 없으면 기다리게 하지 않는다
// ---------------------------------------------------------------------------
const gate = $('gate');
const needsGate = (o) => o.id === 'mp3' || o.p >= 1080;

function openGate() {
  const ad = gateContent();
  if (!ad) return Promise.resolve(true);
  return new Promise((resolve) => {
    let left = ADS_CONFIG.gate.seconds;
    const wait = $('gateWait');
    const tell = () => { wait.textContent = fill(S.ad.wait, { n: left }); };
    const done = (go) => {
      clearInterval(timer);
      gate.onclose = $('gateSkip').onclick = $('gateCancel').onclick = null;
      gate.close();
      $('gateAd').replaceChildren();
      resolve(go);
    };
    const timer = setInterval(() => { if (--left <= 0) done(true); else tell(); }, 1000);
    tell();
    $('gateAd').replaceChildren(ad);
    $('gateSkip').onclick = () => { openDirectLink(); done(true); };
    $('gateCancel').onclick = () => done(false);
    gate.onclose = () => done(false);
    gate.showModal();
  });
}

// ---------------------------------------------------------------------------
// 최근 받은 영상 (이 브라우저에만 저장)
// ---------------------------------------------------------------------------
function readHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY));
    // 예전 형식에는 주소가 없어 다시 열 수 없다.
    return Array.isArray(list) ? list.filter((h) => /^https?:\/\//.test(h?.url)) : [];
  } catch {
    return [];
  }
}

function writeHistory(list) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch { /* 저장이 막힌 브라우저 */ }
  renderHistory();
}
const remember = (item) => writeHistory([item, ...readHistory().filter((h) => h.url !== item.url)].slice(0, HISTORY_MAX));

function renderHistory() {
  const list = readHistory();
  $('history').hidden = !list.length;
  $('historyList').replaceChildren(...list.map(({ url, title, thumbnail: src }) => el('li', {}, el('button', {
    type: 'button',
    onclick() { input.value = url; syncForm(); form.requestSubmit(); }
  },
  /^https:\/\//.test(src) ? el('img', { src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror() { this.replaceWith(el('span', { className: 'blank' })); } }) : el('span', { className: 'blank' }),
  el('b', { textContent: title })))));
}
$('historyClear').addEventListener('click', () => writeHistory([]));

// ---------------------------------------------------------------------------
// 사이트별 안내. 서버를 막고 있는 사이트는 링크를 넣기 전에 알려 준다
// ---------------------------------------------------------------------------
async function loadSites() {
  const list = $('sites');
  const { platforms } = await request('/api/status').then((status) => { serverAwake = true; return status; }, () => ({ platforms: {} }));
  for (const item of list.children) {
    const blocked = platforms[item.dataset.site]?.ok === false;
    item.classList.toggle('is-blocked', blocked);
    item.querySelector('span').textContent = blocked ? list.dataset.blocked : list.dataset.help;
  }
  return Object.keys(platforms).length;
}

// ---------------------------------------------------------------------------
// 시작
// ---------------------------------------------------------------------------
syncForm();
renderHistory();
// 카카오톡 같은 앱은 안에 든 브라우저로 링크를 여는데, 거기서는 내려받기가 막힌 경우가 많다.
$('inApp').hidden = !/KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|musical_ly|BytedanceWebview/i.test(navigator.userAgent);
// 쉬던 서버는 첫 요청에 1분쯤 걸린다. 링크를 복사하는 사이에 미리 깨워 둔다.
loadSites().then((known) => { if (!known) setTimeout(loadSites, 15000); });
afterLoad(() => startHero($('stage')).catch((err) => console.warn('hero:', err)));
