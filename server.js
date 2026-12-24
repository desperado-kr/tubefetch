import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { clientIp, createBudget, createLimiter, createRateLimit } from './server/limits.js';
import {
  MAX_DURATION_SECONDS, MAX_FILE_BYTES, OUTPUT_ID, buildOutputs, cacheKeyOf, classifyFailure, downloadArgs, extOf,
  isSupported, normalizeMediaUrl, platformOf, safeFilename
} from './server/media.js';
import { getCookieFile, probeBinary, refreshYtDlp, runYtDlp, ytDlpVersion } from './server/ytdlp.js';
import { SITE } from './site/config.mjs';

const __filename = fileURLToPath(import.meta.url);
const publicDir = path.join(path.dirname(__filename), 'public');
const tempDir = path.join(os.tmpdir(), 'tubefetch_temp');
const PORT = process.env.PORT || 3000;
fs.mkdirSync(tempDir, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('query parser', false); // 주소 뒤의 값은 쓰지 않는다. 쓰지 않는 해석기를 공격 통로로 남기지 않는다.

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'"
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // 같은 화면이 백엔드 주소로도 열린다. 검색에는 실제 사이트 주소만 나오게 한다.
  if (req.hostname.endsWith('.onrender.com')) res.set('X-Robots-Tag', 'noindex');
  next();
});

// 우리 사이트에서 온 요청인지. 다른 사이트가 이 서버를 자기 것처럼 붙여 쓰면 전송량이 그쪽으로 나간다.
const ORIGINS = new Set([SITE, ...(process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean)]);
const isOurs = (req) => {
  const origin = req.get('origin') || '';
  return ORIGINS.has(origin) || origin.endsWith(`://${req.get('host')}`);
};
app.use(cors((req, done) => done(null, { origin: isOurs(req), methods: ['GET', 'POST', 'DELETE'], maxAge: 86400 })));
app.use('/api', createRateLimit({ windowMs: 60000, max: 120 }), (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || isOurs(req)) return next();
  fail(res, 'forbidden');
});
app.use(express.json({ limit: '4kb' }));

// 화면은 Vercel이 보낸다. 백엔드 주소로 그림과 글꼴을 되풀이해 받아 가면 전송량만 줄어든다.
if (process.env.RENDER) {
  app.use((req, res, next) => (req.path.startsWith('/api/') ? next() : res.redirect(302, SITE + req.path)));
}
app.use(express.static(publicDir));

// ---------------------------------------------------------------------------
// 오류 응답. 화면은 code를 보고 자기 언어로 안내한다. error는 API를 직접 부르는 사람용이다.
// ---------------------------------------------------------------------------
const ERRORS = {
  invalid_url: [400, '올바른 영상 주소(http/https)를 입력해 주세요.'],
  invalid_output: [400, '받을 수 없는 형식입니다.'],
  too_long: [400, '3시간이 넘는 영상은 받을 수 없습니다.'],
  too_large: [400, '500MB가 넘는 파일은 받을 수 없습니다. 더 낮은 화질을 골라 주세요.'],
  too_many: [429, '동시에 두 개까지만 준비할 수 있습니다.'],
  rate_limited: [429, '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'],
  quota: [429, '하루에 보낼 수 있는 양을 다 썼습니다. 24시간 안에 다시 열립니다.'],
  forbidden: [403, '이 사이트의 화면에서만 쓸 수 있습니다.'],
  gone: [410, '파일이 지워졌습니다. 다시 준비해 주세요.'],
  not_found: [404, '영상을 찾을 수 없습니다.'],
  restricted: [422, '로그인해야 볼 수 있거나 비공개인 영상입니다.'],
  unsupported: [422, '이 사이트는 지원하지 않습니다.'],
  no_media: [422, '이 주소에는 받을 수 있는 영상이 없습니다.'],
  blocked: [502, '영상 사이트가 이 서버의 요청을 막고 있습니다.'],
  failed: [502, '영상 정보를 가져오지 못했습니다.'],
  busy: [503, '요청이 몰려 있습니다. 잠시 후 다시 시도해 주세요.']
};

function fail(res, code) {
  const [status, error] = ERRORS[code] || ERRORS.failed;
  res.status(status).json({ code, error });
}

// ---------------------------------------------------------------------------
// 영상 정보
// ---------------------------------------------------------------------------
const INFO_TTL_MS = Number(process.env.INFO_CACHE_TTL_MS) || 3 * 60 * 60 * 1000;
const INFO_MAX = 500;
const infoCache = new Map();
const inFlight = new Map();
const infoLimiter = createLimiter(Number(process.env.MAX_CONCURRENT_EXTRACTIONS) || 2, 25);
// 막힌 유튜브는 답이 오기까지 1분 가까이 걸린다. 유튜브가 자리를 모두 차지하면 틱톡 방문자까지 기다린다.
const youtubeLimiter = createLimiter(Math.max(1, infoLimiter.max - 1), 25);
const downloadLimiter = createLimiter(Number(process.env.MAX_CONCURRENT_DOWNLOADS) || 2, 15);

/** 플랫폼마다 마지막으로 성공했는지 막혔는지. 화면의 "지금 되는 곳"이 이 값을 쓴다. */
const platformStatus = new Map();
function notePlatform(platform, ok) {
  if (platform !== 'other') platformStatus.set(platform, { ok, at: new Date().toISOString() });
}

/** 유튜브는 영상이 아니라 서버 주소를 막는다. 막힌 것을 확인하면 한동안은 다시 묻지 않고 바로 알린다. */
const YOUTUBE_PAUSE_MS = Number(process.env.YOUTUBE_PAUSE_MS ?? 10 * 60 * 1000);
let youtubePausedUntil = 0;
const isPaused = (platform) => platform === 'youtube' && Date.now() < youtubePausedUntil;
const blockedError = () => Object.assign(new Error('blocked'), { code: 'blocked' });

function cachedInfo(key) {
  const hit = infoCache.get(key);
  if (!hit) return null;
  infoCache.delete(key);
  if (Date.now() > hit.expiresAt) return null;
  infoCache.set(key, hit);
  return hit.info;
}

/**
 * 앱이 만드는 공유 링크 가운데 yt-dlp가 모르는 모양이 있다. 진짜 주소로 한 번만 따라간다.
 * 어디로 보내는지는 상대가 정하므로, 아는 사이트가 아니면 따라가지 않는다.
 */
const SHARE_LINK = /^https?:\/\/((www\.)?instagram\.com\/share\/|m\.tiktok\.com\/v\/)/i;
async function followShareLink(url) {
  if (!SHARE_LINK.test(url)) return url;
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
    await res.body?.cancel();
    const next = normalizeMediaUrl(new URL(res.headers.get('location') || url, url).href);
    return next && platformOf(next) === platformOf(url) ? next : url;
  } catch {
    return url;
  }
}

/** 유튜브가 기본 방식을 막았을 때 안드로이드 앱 방식으로는 열리는 영상이 있어 한 번 더 시도한다. */
async function runForPlatform(platform, options, url, runOptions) {
  const args = [...options, '--', await followShareLink(url)];
  const first = await runYtDlp(args, { useCookies: platform === 'youtube', ...runOptions });
  if (first.ok || platform !== 'youtube' || runOptions?.signal?.aborted || classifyFailure(first.stderr) !== 'blocked') return first;
  const second = await runYtDlp(['--extractor-args', 'youtube:player_client=android', ...args], runOptions);
  return second.ok ? second : first;
}

function toInfo(raw, platform) {
  // 인스타그램 여러 장 게시물처럼 목록으로 오면 영상이 있는 첫 항목을 쓴다.
  const data = raw.formats || !Array.isArray(raw.entries) ? raw : { ...raw, ...raw.entries.find((e) => e?.formats) };
  const thumb = [...(data.thumbnails || [])].sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url || data.thumbnail || '';
  const d = /^(\d{4})(\d{2})(\d{2})$/.exec(data.upload_date || '');
  return {
    id: String(data.id || ''),
    platform,
    title: data.title || '',
    uploader: data.uploader || data.channel || '',
    duration: data.duration || 0,
    views: data.view_count || 0,
    uploaded: d ? `${d[1]}-${d[2]}-${d[3]}` : '',
    thumbnail: normalizeMediaUrl(thumb) || '',
    outputs: buildOutputs(data)
  };
}

/**
 * 같은 영상을 동시에 여러 명이 물어봐도 영상 사이트에는 한 번만 묻는다.
 * gone은 기다리던 사람이 모두 떠났을 때 쓴다. 아직 줄에 있으면 빠지고, 이미 시작했으면 끝까지 해서 저장해 둔다.
 */
function loadInfo(url) {
  const key = cacheKeyOf(url);
  if (inFlight.has(key)) return inFlight.get(key);
  const platform = platformOf(url);
  const gone = new AbortController();

  if (isPaused(platform)) throw blockedError();

  const extract = () => infoLimiter.run(async () => {
    // 줄을 서 있는 동안 앞사람이 막힌 것을 확인했을 수 있다.
    if (isPaused(platform)) throw blockedError();
    console.log(`[EXTRACT] ${platform} ${url}`);
    const result = await runForPlatform(platform, ['--dump-single-json'], url);
    let raw = null;
    if (result.ok) {
      try { raw = JSON.parse(result.stdout); } catch { /* 아래에서 실패로 처리한다 */ }
    }
    if (!raw) {
      const code = classifyFailure(result.stderr);
      console.error(`[EXTRACT] ${platform} ${code}: ${result.stderr.trim().slice(-400)}`);
      if (code === 'blocked') {
        notePlatform(platform, false);
        if (platform === 'youtube') youtubePausedUntil = Date.now() + YOUTUBE_PAUSE_MS;
      }
      throw Object.assign(new Error(code), { code });
    }
    notePlatform(platform, true);
    const info = toInfo(raw, platform);
    if (!info.outputs.length) throw Object.assign(new Error('no_media'), { code: 'no_media' });
    infoCache.set(key, { info, expiresAt: Date.now() + INFO_TTL_MS });
    while (infoCache.size > INFO_MAX) infoCache.delete(infoCache.keys().next().value);
    return info;
  }, gone.signal);
  const result = (platform === 'youtube' ? youtubeLimiter.run(extract, gone.signal) : extract()).finally(() => inFlight.delete(key));
  const lookup = { result, gone, waiting: 0 };
  inFlight.set(key, lookup);
  return lookup;
}

const LOOKUPS_PER_VISITOR = 3;
const lookupsOf = new Map();
app.post('/api/info', createRateLimit({ windowMs: 60000, max: 30 }), async (req, res) => {
  const url = normalizeMediaUrl(req.body?.url);
  if (!url) return fail(res, 'invalid_url');
  if (!isSupported(url)) return fail(res, 'unsupported');
  const cached = cachedInfo(cacheKeyOf(url));
  if (cached) return res.json({ ...cached, cached: true });

  // 한 사람이 서로 다른 링크로 줄을 다 채우지 못하게 한다.
  const visitor = clientIp(req);
  const mine = lookupsOf.get(visitor) || 0;
  if (mine >= LOOKUPS_PER_VISITOR) return fail(res, 'rate_limited');
  lookupsOf.set(visitor, mine + 1);
  try {
    const lookup = loadInfo(url);
    lookup.waiting++;
    res.on('close', () => { if (!res.writableEnded && --lookup.waiting === 0) lookup.gone.abort(); });
    res.json({ ...await lookup.result, cached: false });
  } catch (err) {
    if (!err.code) console.error('[INFO]', err);
    fail(res, err.code || 'failed');
  } finally {
    const left = lookupsOf.get(visitor) - 1;
    if (left) lookupsOf.set(visitor, left);
    else lookupsOf.delete(visitor);
  }
});

// ---------------------------------------------------------------------------
// 다운로드 작업: 준비 시작(POST) -> 진행률(SSE) -> 파일 받기(GET)
//
// 준비와 전송을 나눠야 준비가 길어져도 연결이 끊기지 않고, 실패했을 때 이유를 화면에 보여 줄 수 있다.
// ---------------------------------------------------------------------------
const FILE_TTL_MS = 10 * 60 * 1000;
const ABANDONED_MS = Number(process.env.ABANDONED_MS) || 45 * 1000;
const PER_VISITOR = 2;
const MAX_READY_BYTES = Number(process.env.MAX_READY_BYTES) || 3 * 1024 ** 3;
const MAX_JOBS = 100;
const jobs = new Map();

/** Render 무료 요금제는 한 달에 5GB까지 내보낸다. 넘으면 월말까지 꺼지거나, 카드를 등록했다면 요금이 붙는다. */
const MB = 1024 ** 2;
const transfer = createBudget({
  windowMs: 24 * 3600 * 1000,
  total: (Number(process.env.DAILY_TRANSFER_MB) || 1024) * MB,
  perVisitor: (Number(process.env.VISITOR_TRANSFER_MB) || 500) * MB
});
// 끊겨서 다시 받는 것은 되지만, 준비된 파일 하나를 끝없이 되풀이해 받을 수는 없다.
const RESEND_SLACK = Number(process.env.RESEND_SLACK_BYTES ?? 8 * MB);
const sendCap = (job) => job.bytes * 4 + RESEND_SLACK;
const isSpent = (job) => job.sent >= sendCap(job) || (job.sent >= job.bytes && transfer.isEmpty(job.owner));

/** 미리 잡아 둔 양보다 더 보낸 만큼만 한도에서 더 뺀다. */
function countBytes(job, res) {
  const write = res.write;
  res.write = (chunk, ...rest) => {
    const extra = job.sent + chunk.length - Math.max(job.sent, job.charged);
    job.sent += chunk.length;
    if (extra > 0) transfer.charge(job.owner, extra);
    if (job.sent > sendCap(job)) return void res.destroy();
    return write.call(res, chunk, ...rest);
  };
}

const isActive = (job) => job.state === 'queued' || job.state === 'working' || job.state === 'converting';
const snapshot = ({ id, state, percent, speed, eta, bytes, filename, code }) => ({ id, state, percent, speed, eta, bytes, filename, code });

function update(job, patch) {
  // 취소한 뒤에도 끝나 가는 프로세스가 한두 줄 더 내보낸다. 닫힌 연결에 쓰면 서버가 멈춘다.
  if (!jobs.has(job.id)) return;
  Object.assign(job, patch);
  const message = `data: ${JSON.stringify(snapshot(job))}\n\n`;
  for (const listener of job.listeners) listener.write(message);
}

function jobFiles(job) {
  try {
    return fs.readdirSync(tempDir).filter((f) => f.startsWith(`${job.id}.`));
  } catch {
    return []; // 운영체제가 임시 폴더를 비운 경우
  }
}

function removeFiles(job) {
  for (const f of jobFiles(job)) {
    // 윈도우에서는 쓰는 중인 파일을 지울 수 없다. 프로세스가 끝난 뒤 runJob이 한 번 더 지운다.
    try { fs.rmSync(path.join(tempDir, f), { force: true }); } catch { /* 아래에서 다시 지운다 */ }
  }
}

function removeJob(job) {
  clearTimeout(job.timer);
  job.abort.abort();
  removeFiles(job);
  if (!jobs.delete(job.id)) return;
  // 보내지 않은 만큼은 한도에 돌려준다.
  const unsent = Math.max(0, job.charged - job.sent);
  job.charged -= unsent;
  transfer.charge(job.owner, -unsent);
  for (const listener of job.listeners) listener.end();
  job.listeners.clear();
}

/** 찾아가지 않은 파일이 디스크를 채우지 않도록 오래된 것부터 지운다. */
function trimReadyFiles(newest) {
  const ready = [...jobs.values()].filter((j) => j.state === 'ready');
  let total = ready.reduce((sum, j) => sum + j.bytes, 0);
  for (const job of ready) {
    if (total <= MAX_READY_BYTES) return;
    if (job === newest) continue;
    total -= job.bytes;
    removeJob(job);
  }
}

function expireIn(job, ms) {
  clearTimeout(job.timer);
  job.timer = setTimeout(() => removeJob(job), ms).unref();
}

/** 두 번에 나눠 받는 영상(화면 + 소리)도 막대가 한 번만 차도록 구간을 나눠 센다. */
function progressReader(job) {
  let pass = 0;
  return (line) => {
    if (line.startsWith('[download] Destination:')) pass++;
    // 두 경우 모두 yt-dlp는 정상 종료하고 파일만 만들지 않는다.
    if (line.includes('does not pass filter')) job.skipped = 'too_long';
    if (line.includes('larger than max-filesize')) job.skipped = 'too_large';
    if (/^\[(Merger|ExtractAudio|VideoRemuxer)\]/.test(line)) return update(job, { state: 'converting', percent: 97, speed: 0, eta: 0 });
    if (!line.startsWith('TF|') || job.state === 'converting') return;
    const [, done, total, estimate, speed, eta] = line.split('|').map((v) => Number(v) || 0);
    const ratio = total || estimate ? Math.min(1, done / (total || estimate)) : 0;
    const percent = Math.round(pass > 1 ? 85 + ratio * 11 : ratio * 85);
    if (percent > job.percent || !job.speed) update(job, { state: 'working', percent: Math.max(job.percent, percent), speed, eta });
  };
}

async function runJob(job) {
  try {
    await downloadLimiter.run(async () => {
      if (job.abort.signal.aborted) return;
      update(job, { state: 'working' });
      fs.mkdirSync(tempDir, { recursive: true });
      const result = await runForPlatform(job.platform, [
        '--newline', '--progress',
        '--progress-template', 'download:TF|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s',
        '--max-filesize', String(MAX_FILE_BYTES),
        '--match-filter', `duration <=? ${MAX_DURATION_SECONDS}`,
        ...downloadArgs(job.output, job.platform),
        '-o', path.join(tempDir, `${job.id}.%(ext)s`)
      ], job.url, { signal: job.abort.signal, timeoutMs: 8 * 60 * 1000, onLine: progressReader(job) });
      if (job.abort.signal.aborted) return removeFiles(job);

      const file = jobFiles(job).find((f) => f === `${job.id}.${extOf(job.output)}`);
      if (!result.ok || !file) {
        const code = job.skipped || classifyFailure(result.stderr);
        console.error(`[JOB] ${job.platform} ${job.output} ${code}: ${result.stderr.trim().slice(-400)}`);
        if (code === 'blocked') notePlatform(job.platform, false);
        removeFiles(job);
        throw Object.assign(new Error(code), { code });
      }
      job.file = path.join(tempDir, file);
      const bytes = fs.statSync(job.file).size;
      if (bytes > MAX_FILE_BYTES) {
        removeFiles(job);
        throw Object.assign(new Error('too_large'), { code: 'too_large' });
      }
      transfer.charge(job.owner, bytes - job.charged);
      job.charged = bytes;
      update(job, { state: 'ready', percent: 100, bytes });
      expireIn(job, FILE_TTL_MS);
      trimReadyFiles(job);
    }, job.abort.signal);
  } catch (err) {
    if (!err.code) console.error('[JOB]', err);
    if (jobs.has(job.id)) {
      update(job, { state: 'error', code: err.code || 'failed' });
      expireIn(job, 60 * 1000);
    }
  }
}

app.post('/api/jobs', createRateLimit({ windowMs: 60000, max: 8 }), (req, res) => {
  const url = normalizeMediaUrl(req.body?.url);
  if (!url) return fail(res, 'invalid_url');
  if (!isSupported(url)) return fail(res, 'unsupported');
  const output = String(req.body?.output || '');
  if (!OUTPUT_ID.test(output)) return fail(res, 'invalid_output');

  if (isPaused(platformOf(url))) return fail(res, 'blocked');

  const info = cachedInfo(cacheKeyOf(url));
  const chosen = info?.outputs.find((o) => o.id === output);
  if (info && !chosen) return fail(res, 'invalid_output');
  if (info?.duration > MAX_DURATION_SECONDS) return fail(res, 'too_long');
  if (chosen?.tooLarge) return fail(res, 'too_large');

  const owner = clientIp(req);
  if ([...jobs.values()].filter((j) => j.owner === owner && isActive(j)).length >= PER_VISITOR) return fail(res, 'too_many');
  if (jobs.size >= MAX_JOBS || (downloadLimiter.active >= downloadLimiter.max && downloadLimiter.queued >= 15)) return fail(res, 'busy');
  const charged = chosen?.bytes || 0;
  if (!transfer.take(owner, charged)) return fail(res, 'quota');

  const job = {
    id: crypto.randomUUID(), owner, url, output, platform: platformOf(url),
    filename: `${safeFilename(info?.title)}.${extOf(output)}`,
    state: 'queued', percent: 0, speed: 0, eta: 0, bytes: 0, code: null, file: null, charged, sent: 0,
    listeners: new Set(), abort: new AbortController(), timer: null
  };
  jobs.set(job.id, job);
  expireIn(job, ABANDONED_MS);
  runJob(job);
  res.status(202).json(snapshot(job));
});

app.param('jobId', (req, res, next, id) => {
  req.job = jobs.get(id);
  if (!req.job) return fail(res, 'gone');
  next();
});

app.get('/api/jobs/:jobId', (req, res) => {
  if (req.job.state === 'ready' && isSpent(req.job)) return fail(res, 'quota');
  res.json(snapshot(req.job));
});

app.delete('/api/jobs/:jobId', (req, res) => {
  removeJob(req.job);
  res.status(204).end();
});

app.get('/api/jobs/:jobId/events', (req, res) => {
  const { job } = req;
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write(`retry: 2000\ndata: ${JSON.stringify(snapshot(job))}\n\n`);
  // 연결만 잔뜩 여는 것을 막는다. 다시 이은 사람이 막히지 않도록 오래된 쪽을 끊는다.
  if (job.listeners.size >= 3) [...job.listeners][0].end();
  job.listeners.add(res);
  if (isActive(job)) clearTimeout(job.timer);

  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 20000);
  res.on('close', () => {
    clearInterval(heartbeat);
    job.listeners.delete(res);
    // 창을 닫은 사람의 작업을 끝까지 돌리면 다른 사람이 기다린다.
    if (!job.listeners.size && jobs.has(job.id) && isActive(job)) expireIn(job, ABANDONED_MS);
  });
});

app.get('/api/jobs/:jobId/file', (req, res) => {
  const { job } = req;
  if (job.state !== 'ready') return fail(res, 'gone');
  if (isSpent(job)) return fail(res, 'quota');
  countBytes(job, res);
  res.setTimeout(2 * 60 * 1000, () => res.destroy()); // 받지 않으면서 연결만 붙잡는 경우
  res.download(job.file, job.filename, (err) => {
    // 이어받기와 다시 받기를 위해 잠깐 남겨 둔다. 아이폰은 앞의 몇 바이트만 먼저 물어보므로
    // 일부만 보낸 응답(206)을 다 받은 것으로 치면 안 된다.
    if (!err && res.statusCode === 200 && jobs.has(job.id)) expireIn(job, 2 * 60 * 1000);
  });
});

// ---------------------------------------------------------------------------
// 상태
// ---------------------------------------------------------------------------
app.get('/api/status', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ platforms: Object.fromEntries(platformStatus) });
});

let binaries = null;
app.get('/api/health', async (req, res) => {
  binaries ??= Promise.all([probeBinary('ffmpeg'), probeBinary('ffprobe')]);
  const [ffmpeg, ffprobe] = await binaries;
  // 누구나 볼 수 있는 주소다. 서버 설정은 여기 대신 켜질 때 기록에 남긴다.
  res.json({
    ok: true, ytdlp_version: ytDlpVersion(), ffmpeg, ffprobe, platforms: Object.fromEntries(platformStatus),
    transfer_mb_today: Math.round(transfer.used / MB),
    extractions: { active: infoLimiter.active, queued: infoLimiter.queued, max: infoLimiter.max },
    downloads: { active: downloadLimiter.active, queued: downloadLimiter.queued, max: downloadLimiter.max }
  });
});

app.use('/api', (req, res) => res.status(404).json({ code: 'not_found', error: '없는 주소입니다.' }));
app.use((req, res) => res.status(404).sendFile(path.join(publicDir, '404.html')));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error('[SERVER]', err);
  res.status(status).json({ code: 'failed', error: '요청을 처리하지 못했습니다.' });
});

// ---------------------------------------------------------------------------
// 시작
// ---------------------------------------------------------------------------
if (process.env.NODE_ENV !== 'test' && process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  // 이전에 꺼지면서 남은 임시 파일은 주인이 없다.
  for (const f of fs.readdirSync(tempDir)) fs.rmSync(path.join(tempDir, f), { force: true, recursive: true });
  // 요청을 조금씩 흘려 보내며 연결을 붙잡는 공격은 30초 안에 끊는다.
  // 반대로 Render의 중계 서버가 다시 쓰는 연결은 먼저 끊으면 방문자가 502를 본다.
  const timeouts = { headersTimeout: 15000, requestTimeout: 25000, keepAliveTimeout: 120000, connectionsCheckingInterval: 5000 };
  http.createServer(timeouts, app).listen(PORT, () => {
    console.log(`TubeFetch: http://localhost:${PORT} (node ${process.version}, cookies ${getCookieFile() ? 'on' : 'off'}, proxy ${process.env.YTDLP_PROXY ? 'on' : 'off'})`);
  });
  refreshYtDlp().then(() => {
    // 유튜브는 클라우드 서버를 자주 막는다. 방문자가 헛걸음하지 않도록 켜질 때 한 번 확인해 둔다.
    if (process.env.RENDER) loadInfo('https://www.youtube.com/watch?v=jNQXAC9IVRw').result.catch(() => {});
  });
}

export default app;
