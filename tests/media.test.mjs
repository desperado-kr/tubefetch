import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildOutputs, cacheKeyOf, classifyFailure, downloadArgs, normalizeMediaUrl, platformOf, safeFilename } from '../server/media.js';
import { ageInDays } from '../server/ytdlp.js';

test('내부망, 메타데이터 서버, 명령줄 옵션으로 읽힐 값은 받지 않는다', () => {
  for (const bad of ['', '   ', null, 42, ['https://a.com'], '--update-to=x/y@z', '-o/tmp/x', 'javascript:alert(1)', 'file:///etc/passwd', 'ftp://a.com/x',
    'http://localhost:3000', 'http://127.0.0.1', 'http://127.1/', 'http://169.254.169.254/latest', 'http://metadata.google.internal/', 'http://10.0.0.1', 'http://192.168.1.1',
    'http://172.16.0.1', 'http://100.64.0.1', 'http://0.0.0.0', 'http://0x7f000001/', 'http://2130706433/', 'http://0177.0.0.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/',
    'http://redis/', 'http://localhost./', 'http://db.internal/', 'https://user:pw@example.com/', 'https://example.com:5432/', `https://example.com/${'a'.repeat(3000)}`]) {
    assert.equal(normalizeMediaUrl(bad), null, String(bad).slice(0, 60));
  }
  assert.equal(normalizeMediaUrl('  https://youtu.be/abc  '), 'https://youtu.be/abc');
  assert.equal(normalizeMediaUrl('http://172.32.0.1/v.mp4'), 'http://172.32.0.1/v.mp4');
});

test('플랫폼은 도메인으로만 판별한다', () => {
  assert.equal(platformOf('https://m.youtube.com/watch?v=1'), 'youtube');
  assert.equal(platformOf('https://vm.tiktok.com/abc/'), 'tiktok');
  assert.equal(platformOf('https://www.instagram.com/reel/abc/'), 'instagram');
  assert.equal(platformOf('https://youtube.com.evil.net/watch?v=1'), 'other');
  assert.equal(platformOf('https://evil.net/?u=tiktok.com'), 'other');
});

test('같은 유튜브 영상은 주소가 달라도 한 번만 조회한다', () => {
  const keys = ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?si=x', 'https://m.youtube.com/watch?feature=shared&v=dQw4w9WgXcQ', 'https://www.youtube.com/shorts/dQw4w9WgXcQ'].map(cacheKeyOf);
  assert.deepEqual(new Set(keys), new Set(['yt:dQw4w9WgXcQ']));
  assert.equal(cacheKeyOf('https://example.com/?v=dQw4w9WgXcQ'), 'https://example.com/?v=dQw4w9WgXcQ');
});

const audio = (o) => ({ vcodec: 'none', acodec: 'mp4a.40.2', abr: 128, ...o });

test('세로 영상은 짧은 변으로 부르고, H.264가 있는 화질을 빼놓지 않는다', () => {
  const out = buildOutputs({ duration: 24, formats: [
    { width: 1080, height: 1920, vcodec: 'h265', acodec: 'aac', filesize: 3e6 },
    { width: 720, height: 1280, vcodec: 'h265', acodec: 'aac', filesize: 2e6 },
    { width: 576, height: 1024, vcodec: 'h264', acodec: 'aac', filesize: 1e6 }
  ] });
  assert.deepEqual(out.map((o) => [o.id, o.codec]), [['v1080', 'HEVC'], ['v720', 'HEVC'], ['v576', 'H.264'], ['mp3', undefined], ['m4a', undefined]]);
});

test('용량은 화면과 소리를 더하고, 5.1채널 소리는 쓰지 않는다', () => {
  const out = buildOutputs({ duration: 100, formats: [
    { width: 3840, height: 2160, vcodec: 'vp9', acodec: 'none', filesize: 2e9 },
    { width: 1920, height: 1080, vcodec: 'avc1', acodec: 'none', tbr: 9000 },
    { width: 1920, height: 1080, vcodec: 'avc1', acodec: 'none', filesize: 5e6, tbr: 400 },
    audio({ filesize: 1e6, audio_channels: 2 }), audio({ filesize: 9e6, abr: 380, audio_channels: 6 })
  ] });
  const by = Object.fromEntries(out.map((o) => [o.id, o]));
  assert.equal(by.v1080.bytes, 6e6);
  assert.equal(by.m4a.bytes, 1e6);
  assert.equal(by.mp3.bytes, 4e6);
  assert.equal(by.v2160.tooLarge, true);
  assert.equal(by.v1080.tooLarge, false);
});

test('소리 없는 영상, 코덱을 모르는 파일, 영상 없는 페이지', () => {
  assert.deepEqual(buildOutputs({ duration: 5, formats: [{ width: 640, height: 360, vcodec: 'avc1', acodec: 'none' }] }).map((o) => o.id), ['v360']);
  assert.deepEqual(buildOutputs({ formats: [{ format_id: '0', url: 'https://a.com/v.mp4', ext: 'mp4' }] }).map((o) => o.id), ['v0']);
  assert.deepEqual(buildOutputs({ formats: [] }), []);
  assert.deepEqual(buildOutputs({}), []);
});

test('틱톡 소리는 배경 음악이 아니라 영상에서 뽑는다', () => {
  assert.equal(downloadArgs('mp3', 'tiktok')[1], 'b/ba');
  assert.equal(downloadArgs('mp3', 'youtube')[1], 'ba/b');
  assert.ok(downloadArgs('v720', 'tiktok').some((a) => a.startsWith('res:720,vcodec:h264')));
  assert.ok(!downloadArgs('v0', 'other').includes('-S'));
});

test('오류 원인을 구분한다', () => {
  const cases = [
    ["Sign in to confirm you're not a bot", 'blocked'], ['Failed to extract any player response', 'blocked'], ['HTTP Error 429: Too Many Requests', 'blocked'],
    ['Private video. Sign in if you have been granted access', 'restricted'], ['Requested content is not available, rate-limit reached or login required', 'restricted'],
    ['HTTP Error 403: Forbidden', 'blocked'], ['Sign in to confirm your age. This video may be inappropriate for some users.', 'restricted'], ['HTTP Error 404: Not Found', 'not_found'],
    ['Unsupported URL: https://a.com', 'unsupported'], ['Video unavailable', 'not_found'], ['No video could be found in this tweet', 'not_found'],
    ['something 4290 strange', 'failed'], ['', 'failed']
  ];
  for (const [text, code] of cases) assert.equal(classifyFailure(text), code, text);
});

test('파일 이름에 위험한 글자를 남기지 않는다', () => {
  assert.equal(safeFilename('../../etc/passwd'), 'etc passwd');
  assert.equal(safeFilename('a\u202egpj.exe\u0000'), 'agpj.exe');
  assert.equal(safeFilename('강남 스타일: "뮤직비디오"?'), '강남 스타일 뮤직비디오');
  assert.equal(safeFilename('🐸'.repeat(150)), '🐸'.repeat(100));
  assert.equal(safeFilename('...'), 'video');
  assert.equal(safeFilename(undefined), 'video');
});

test('yt-dlp 버전의 나이', () => {
  assert.equal(Math.floor(ageInDays('2026.08.30.232658', Date.UTC(2026, 11, 24))), 116);
  assert.equal(ageInDays('stable'), Infinity);
});
