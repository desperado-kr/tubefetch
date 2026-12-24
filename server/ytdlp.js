// yt-dlp 실행 파일을 준비하고 실행한다. 프로세스를 띄우는 곳은 여기뿐이다.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { EXTRACTORS } from './media.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const RELEASE = 'https://github.com/yt-dlp/yt-dlp-nightly-builds/releases/latest/download';
const ASSET = isWindows ? 'yt-dlp.exe' : process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
const MAX_AGE_DAYS = 7;
const MAX_STDERR = 64 * 1024;
const MAX_STDOUT = 16 * 1024 * 1024;
// yt-dlp는 영상 사이트의 스크립트를 실행한다. 쿠키와 프록시 비밀번호가 든 환경 변수는 넘기지 않는다.
const childEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('YTDLP_')));

const bundled = path.join(root, 'bin', isWindows ? 'yt-dlp.exe' : 'yt-dlp');
let binary = process.env.YTDLP_PATH || (fs.existsSync(bundled) ? bundled : null);
let version = null;
let preparing = null;

export const ytDlpVersion = () => version;

/** "2026.08.30.232658" 같은 버전에서 며칠 지났는지 센다. */
export function ageInDays(v, now = Date.now()) {
  const m = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(v || '');
  return m ? (now - Date.UTC(+m[1], +m[2] - 1, +m[3])) / 86400000 : Infinity;
}

/** 공식 체크섬과 맞는 파일만 받아들인다. */
export async function downloadBinary(target) {
  const sums = await fetch(`${RELEASE}/SHA2-256SUMS`, { signal: AbortSignal.timeout(20000) });
  if (!sums.ok) throw new Error(`checksums HTTP ${sums.status}`);
  const expected = (await sums.text()).split('\n').map((l) => l.trim().split(/\s+/)).find(([, name]) => name === ASSET)?.[0];
  if (!expected) throw new Error(`no checksum for ${ASSET}`);

  const res = await fetch(`${RELEASE}/${ASSET}`, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`binary HTTP ${res.status}`);
  const partial = `${target}.${process.pid}.part`;
  const hash = crypto.createHash('sha256');
  try {
    await pipeline(
      Readable.fromWeb(res.body),
      async function* tap(source) { for await (const chunk of source) { hash.update(chunk); yield chunk; } },
      fs.createWriteStream(partial, { mode: 0o755 })
    );
    if (hash.digest('hex') !== expected) throw new Error('checksum mismatch');
    fs.renameSync(partial, target);
    if (!isWindows) fs.chmodSync(target, 0o755);
  } finally {
    fs.rmSync(partial, { force: true });
  }
  return target;
}

const versionOf = async (file) => (await exec(file, ['--version'], { timeoutMs: 60000 })).stdout.trim() || null;

async function installLatest() {
  // 새 파일이 실제로 돌아가는지 본 다음 bin/의 것을 바꾼다. 그래야 다음에 켤 때 다시 받지 않는다.
  fs.mkdirSync(path.dirname(bundled), { recursive: true });
  const fresh = await downloadBinary(bundled.replace(/yt-dlp(?=\.exe$|$)/, 'yt-dlp-new'));
  const v = await versionOf(fresh);
  if (!v) throw new Error('downloaded binary does not run');
  fs.renameSync(fresh, bundled);
  console.log(`[YTDLP] ${version || 'none'} -> ${v}`);
  binary = bundled;
  version = v;
}

/** 실행할 파일의 경로. 아무것도 없을 때만 기다리게 하고, 실패하면 다음 요청이 다시 시도한다. */
export async function ytDlpPath() {
  if (binary) return binary;
  preparing ??= installLatest().finally(() => { preparing = null; });
  try {
    await preparing;
  } catch (err) {
    console.warn('[YTDLP] download failed, trying system yt-dlp:', err.message);
  }
  return binary || 'yt-dlp';
}

/**
 * 배포할 때 받은 yt-dlp는 다음 배포까지 그대로다. 영상 사이트가 바뀌면 오래된 버전부터 고장 나므로
 * 서버가 켜질 때 나이를 확인하고 일주일이 넘었으면 뒤에서 새로 받는다. 그동안은 있던 것을 쓴다.
 */
export async function refreshYtDlp() {
  version = await versionOf(await ytDlpPath());
  if (process.env.YTDLP_PATH || ageInDays(version) <= MAX_AGE_DAYS) return;
  try {
    await installLatest();
  } catch (err) {
    console.warn(`[YTDLP] update failed, keeping ${version}: ${err.message}`);
  }
}

// 쿠키에는 살아 있는 로그인 세션이 들어 있다. 임시 파일 청소 대상이 아닌 폴더에 본인만 읽게 둔다.
let cookieFile;
export function getCookieFile() {
  if (cookieFile !== undefined) return cookieFile;
  cookieFile = null;
  const mounted = process.env.YTDLP_COOKIES_PATH;
  if (mounted && fs.existsSync(mounted)) return (cookieFile = mounted);

  // 대시보드가 탭을 공백으로 바꾸면 yt-dlp가 거부하므로 base64를 권한다.
  const raw = process.env.YTDLP_COOKIES_B64 ? Buffer.from(process.env.YTDLP_COOKIES_B64, 'base64').toString('utf8') : process.env.YTDLP_COOKIES || '';
  if (!raw.trim()) return null;
  try {
    const dir = path.join(os.tmpdir(), 'tubefetch_secure');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const target = path.join(dir, 'cookies.txt');
    fs.writeFileSync(target, raw.endsWith('\n') ? raw : `${raw}\n`, { mode: 0o600 });
    fs.chmodSync(target, 0o600);
    cookieFile = target;
  } catch (err) {
    console.warn('[COOKIES] could not write cookie file:', err.message);
  }
  return cookieFile;
}

function commonArgs(useCookies) {
  const args = ['--ignore-config', '--use-extractors', EXTRACTORS, '--no-playlist', '--playlist-items', '1', '--no-warnings', '--retries', '3', '--socket-timeout', '20',
    '--js-runtimes', 'node', '--remote-components', 'ejs:github'];
  const cookies = useCookies && getCookieFile();
  if (cookies) args.push('--cookies', cookies);
  if (process.env.YTDLP_PROXY) args.push('--proxy', process.env.YTDLP_PROXY);
  if (process.env.YTDLP_POT_BASE_URL) args.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${process.env.YTDLP_POT_BASE_URL}`);
  if (process.env.YTDLP_EXTRACTOR_ARGS) args.push('--extractor-args', process.env.YTDLP_EXTRACTOR_ARGS);
  return args;
}

function killTree(child) {
  if (isWindows && child.pid) spawn('taskkill', ['/pid', String(child.pid), '/f', '/t']).on('error', () => {});
  else child.kill('SIGTERM');
}

function exec(command, args, { onLine, signal, timeoutMs }) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve({ ok: false, stdout: '', stderr: 'aborted' });
    // 테스트에서는 실행 파일 대신 Node 스크립트를 가리킬 수 있다.
    const child = /\.m?js$/.test(command) ? spawn(process.execPath, [command, ...args], { env: childEnv }) : spawn(command, args, { env: childEnv });
    let stdout = '';
    let stderr = '';
    let pending = '';
    let timedOut = false;

    const stop = () => killTree(child);
    const timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    signal?.addEventListener('abort', stop, { once: true });
    const finish = (result) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      resolve(result);
    };

    // 한글이 청크 경계에서 깨지지 않도록 스트림 단계에서 디코딩한다.
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      if (!onLine) {
        if (stdout.length + chunk.length > MAX_STDOUT) return stop();
        return void (stdout += chunk);
      }
      const lines = (pending + chunk).split('\n');
      pending = lines.pop();
      lines.forEach(onLine);
    });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { if (stderr.length < MAX_STDERR) stderr += chunk; });
    child.on('error', (err) => finish({ ok: false, stdout, stderr: `${stderr}\n${err.message}` }));
    child.on('close', (code) => finish({ ok: code === 0 && !timedOut, stdout, stderr: timedOut ? `${stderr}\ntimed out` : stderr, timedOut }));
  });
}

export async function runYtDlp(args, { useCookies = false, timeoutMs = 45000, ...options } = {}) {
  return exec(await ytDlpPath(), [...commonArgs(useCookies), ...args], { timeoutMs, ...options });
}

export function probeBinary(command) {
  return new Promise((resolve) => {
    const child = spawn(command, ['-version'], { stdio: 'ignore' });
    child.on('error', () => resolve(false));
    child.on('close', (code) => resolve(code === 0));
  });
}
