// 링크 검증, 플랫폼 판별, 받을 수 있는 형식 계산, 실패 원인 분류.
// 네트워크나 프로세스를 건드리지 않는 순수 함수만 둔다.
import { isIP } from 'node:net';

export const MAX_DURATION_SECONDS = 3 * 3600;
export const MAX_FILE_BYTES = 500 * 1024 ** 2;
const MAX_URL_LENGTH = 2048;

function isPrivateIPv4(ip) {
  const [a, b, c] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113);
}

export function isRestrictedHost(hostname) {
  // URL 파서가 0x7f000001, 2130706433, 0177.0.0.1 같은 표기를 이미 점 네 개로 바꿔 준다.
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host) return true;
  const kind = isIP(host);
  if (kind === 4) return isPrivateIPv4(host);
  // 공개 영상 사이트를 IPv6 숫자 주소로 여는 경우는 없으므로 통째로 막는다.
  // ::ffff:127.0.0.1 같은 우회 표기를 하나씩 쫓지 않아도 된다.
  if (kind === 6) return true;
  if (!host.includes('.')) return true;
  return /\.(local|internal|localhost|arpa|lan|home)$/.test(host);
}

/** yt-dlp 인자로 들어가는 모든 사용자 입력은 여기를 지난다. 결과는 항상 http(s)로 시작한다. */
export function normalizeMediaUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && !['80', '443', '8080', '8443'].includes(parsed.port)) return null;
  if (isRestrictedHost(parsed.hostname)) return null;
  return parsed.toString();
}

const onHost = (url, ...domains) => {
  const host = new URL(url).hostname.toLowerCase();
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
};

export function platformOf(url) {
  if (onHost(url, 'youtube.com', 'youtu.be', 'youtube-nocookie.com')) return 'youtube';
  if (onHost(url, 'tiktok.com')) return 'tiktok';
  if (onHost(url, 'instagram.com')) return 'instagram';
  return 'other';
}

/**
 * 아는 사이트만 연다. 아무 주소나 받으면 이 서버가 남의 파일을 대신 받아 주는 통로가 되고,
 * 내부 주소로 넘기는 링크에도 속는다. 사이트를 늘리려면 EXTRA_HOSTS에 도메인을 쉼표로 적는다.
 */
const EXTRA_HOSTS = (process.env.EXTRA_HOSTS || '').toLowerCase().split(',').map((h) => h.trim()).filter(Boolean);
export const EXTRACTORS = EXTRA_HOSTS.length ? 'default,-generic' : 'youtube.*,tiktok.*,vm\\.tiktok,instagram.*';
export const isSupported = (url) => platformOf(url) !== 'other' || onHost(url, ...EXTRA_HOSTS);

/** 같은 영상의 여러 주소 표기(youtu.be, shorts, m.youtube.com)를 한 키로 모은다. */
export function cacheKeyOf(url) {
  const id = platformOf(url) === 'youtube' && url.match(/(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/)?.[1];
  return id ? `yt:${id}` : url;
}

// 코덱을 알려 주지 않는 사이트가 있다. 'none'이라고 밝힌 것만 없는 것으로 본다.
const hasVideo = (f) => f.vcodec !== 'none' && Boolean(f.vcodec || f.height || f.width);
const hasAudio = (f) => f.acodec !== 'none' && Boolean(f.acodec || hasVideo(f));
const isH264 = (f) => /^(avc|h264)/.test(f.vcodec || '');
const isAac = (f) => /^(mp4a|aac)/.test(f.acodec || '');

/** 세로 영상 1080x1920도 "1080p"다. 높이가 아니라 짧은 변으로 부른다. */
const shortSide = (f) => (f.width && f.height ? Math.min(f.width, f.height) : f.height || f.width || 0);

function bytesOf(f, duration) {
  if (!f) return 0;
  return f.filesize || f.filesize_approx || (f.tbr && duration ? Math.round((f.tbr * 1000 * duration) / 8) : 0);
}

function codecName(vcodec = '') {
  if (/^(avc|h264)/.test(vcodec)) return 'H.264';
  if (/^(hev|hvc|h265|bytevc1)/.test(vcodec)) return 'HEVC';
  if (/^av01/.test(vcodec)) return 'AV1';
  if (/^vp0?9/.test(vcodec)) return 'VP9';
  return '';
}

const largest = (list, by) => list.reduce((best, f) => (!best || by(f) > by(best) ? f : best), null);

/**
 * 화면에 보여 줄 형식 목록. 실제로 존재하는 화질만 넣고 크기는 원본 정보로 추정한다.
 * 크기를 모르면 0으로 두고 화면에서 표시하지 않는다.
 */
export function buildOutputs(data) {
  const formats = Array.isArray(data.formats) ? data.formats : [];
  const duration = data.duration || 0;
  const videos = formats.filter((f) => hasVideo(f) && shortSide(f) > 0);
  // 5.1채널 소리는 용량만 크고 휴대폰에서는 오히려 작게 들린다. 스테레오가 있으면 그것을 쓴다.
  const allAudio = formats.filter((f) => hasAudio(f) && !hasVideo(f));
  const stereo = allAudio.filter((f) => !(f.audio_channels > 2));
  const audioOnly = stereo.length ? stereo : allAudio;
  const bestAac = largest(audioOnly.filter(isAac), (f) => f.abr || f.tbr || 0);

  const sides = [...new Set(videos.map(shortSide))].filter((p) => p <= 2160).sort((a, b) => b - a);
  const picks = [sides[0]];
  for (const cap of [1080, 720]) {
    const next = sides.find((p) => p <= cap);
    if (next && !picks.includes(next) && picks.at(-1) > cap) picks.push(next);
  }

  // HEVC나 AV1만 있는 고화질은 못 여는 기기가 있다. H.264로 받을 수 있는 가장 높은 화질을 꼭 끼워 둔다.
  const compatible = sides.find((p) => videos.some((f) => shortSide(f) === p && isH264(f)));
  if (compatible && !picks.includes(compatible) && !videos.some((f) => picks.includes(shortSide(f)) && isH264(f))) picks.push(compatible);

  const outputs = picks.filter(Boolean).map((p) => {
    const same = videos.filter((f) => shortSide(f) === p);
    const h264 = same.filter(isH264);
    // 다운로드할 때와 같은 우선순위. 스트리밍용 형식은 최고 비트레이트만 알려 줘서 크기가 부풀려진다.
    const video = largest(h264.length ? h264 : same, (f) => (f.filesize || f.filesize_approx ? 1e9 : 0) + (f.tbr || 0));
    const bytes = bytesOf(video, duration);
    return {
      id: `v${p}`, kind: 'video', p, ext: 'mp4', fps: Math.round(video.fps || 0), codec: codecName(video.vcodec),
      bytes: bytes && !hasAudio(video) ? bytes + bytesOf(bestAac || audioOnly[0], duration) : bytes
    };
  });

  // 영상 정보가 전혀 없는 단일 파일 링크(직접 mp4 주소)는 원본 그대로 받는다.
  if (!outputs.length && !audioOnly.length) {
    return formats.length || data.url ? [{ id: 'v0', kind: 'video', p: 0, ext: 'mp4', fps: 0, codec: '', bytes: bytesOf(formats.at(-1), duration) }] : [];
  }

  if (formats.some(hasAudio)) {
    outputs.push({ id: 'mp3', kind: 'audio', ext: 'mp3', bytes: Math.round(duration * 40000) });
    if (formats.some(isAac)) {
      outputs.push({ id: 'm4a', kind: 'audio', ext: 'm4a', bytes: bytesOf(bestAac, duration) || Math.round(duration * 16000) });
    }
  }
  return outputs.map((o) => ({ ...o, tooLarge: o.bytes > MAX_FILE_BYTES }));
}

export const OUTPUT_ID = /^(v\d{1,4}|mp3|m4a)$/;
export const extOf = (outputId) => (outputId === 'mp3' || outputId === 'm4a' ? outputId : 'mp4');

export function downloadArgs(outputId, platform) {
  // TikTok의 소리 전용 형식은 영상에 깔린 원곡이라 목소리가 빠져 있다. 합쳐진 파일에서 뽑는다.
  const mixed = platform === 'tiktok';
  if (outputId === 'mp3') {
    return ['-f', mixed ? 'b/ba' : 'ba/b', '-S', 'channels:2', '-x', '--audio-format', 'mp3', '--audio-quality', '320K'];
  }
  if (outputId === 'm4a') {
    const aac = mixed ? 'b[acodec^=mp4a]/b[acodec^=aac]/ba[acodec^=mp4a]' : 'ba[acodec^=mp4a]/ba[acodec^=aac]/ba[ext=m4a]/b[acodec^=mp4a]/b[acodec^=aac]';
    return ['-f', aac, '-S', 'channels:2', '-x', '--audio-format', 'm4a'];
  }
  const p = Number(outputId.slice(1));
  // res는 짧은 변 기준이라 세로 영상에도 맞는다. 같은 화질이면 어디서나 열리는 H.264와 AAC를 고른다.
  const sort = p ? ['-S', `res:${p},vcodec:h264,channels:2,acodec:aac`] : [];
  return ['-f', 'bv*+ba/b', ...sort, '--merge-output-format', 'mp4', '--remux-video', 'mp4'];
}

/** yt-dlp 오류를 화면에서 번역할 수 있는 코드로 바꾼다. */
export function classifyFailure(text) {
  const t = String(text || '');
  if (/not a bot|failed to extract any player response|HTTP Error 4(03|29)|too many requests/i.test(t)) return 'blocked';
  if (/rate-?limit|login required|log ?in|private|members-only|confirm your age|age-restricted|account credentials|cookies/i.test(t)) return 'restricted';
  // 아는 사이트지만 영상 페이지가 아닌 경우다. 기한이 지난 짧은 링크도 첫 화면으로 넘어가 여기에 걸린다.
  if (/no suitable extractor/i.test(t)) return 'no_media';
  if (/unsupported url/i.test(t)) return 'unsupported';
  if (/unavailable|removed|does not exist|no video|HTTP Error 4(04|10)|failed to resolve|getaddrinfo/i.test(t)) return 'not_found';
  return 'failed';
}

export function safeFilename(title) {
  const clean = String(title ?? '')
    .replace(/[/\\?%*:|"<>]/g, ' ')
    // 제어 문자, 폭 없는 문자, 글자 방향을 뒤집어 확장자를 속이는 문자
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '');
  // 글자 단위로 잘라야 이모지가 반쪽으로 남지 않는다.
  return [...clean].slice(0, 100).join('').trim() || 'video';
}
