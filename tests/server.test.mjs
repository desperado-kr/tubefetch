import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

// 켜 둔 개발 서버의 임시 폴더를 건드리지 않도록 테스트만의 폴더를 쓴다.
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-test-'));
Object.assign(process.env, { TEMP: sandbox, TMP: sandbox, TMPDIR: sandbox });
const log = path.join(sandbox, 'calls.log');
Object.assign(process.env, {
  NODE_ENV: 'test', FAKE_LOG: log, ABANDONED_MS: '400', YOUTUBE_PAUSE_MS: '0', MAX_READY_BYTES: '30',
  EXTRA_HOSTS: 'video.example.com', RESEND_SLACK_BYTES: '0',
  YTDLP_PATH: path.join(path.dirname(fileURLToPath(import.meta.url)), 'fake-ytdlp.mjs')
});
const { default: app } = await import('../server.js');
const { clientIp, createBudget, createLimiter, networkOf } = await import('../server/limits.js');
const tempDir = path.join(os.tmpdir(), 'tubefetch_temp');

let server;
let base;
let visitor = 0;
before(async () => {
  server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.closeAllConnections(); server.close(); });

const video = (query = '') => `https://video.example.com/watch?n=${Math.random()}${query && `&${query}`}`;
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const callsFor = (url) => calls().filter((a) => a.at(-1) === url);
const post = async (route, body, headers = {}) => {
  const res = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'cf-connecting-ip': `v${++visitor}`, ...headers }, body: JSON.stringify(body) });
  return { status: res.status, headers: res.headers, body: await res.json() };
};
async function follow(id) {
  const res = await fetch(`${base}/api/jobs/${id}/events`);
  const seen = [];
  let buffer = '';
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    for (let i; (i = buffer.indexOf('\n\n')) >= 0; buffer = buffer.slice(i + 2)) {
      const data = buffer.slice(0, i).match(/^data: (.*)$/m);
      if (data) seen.push(JSON.parse(data[1]));
    }
    if (['ready', 'error'].includes(seen.at(-1)?.state)) break;
  }
  return seen;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('영상 정보: 형식 목록을 만들고 두 번째부터는 저장해 둔 것을 쓴다', async () => {
  const url = video();
  const first = await post('/api/info', { url });
  assert.equal(first.status, 200);
  assert.equal(first.body.title, '한글 제목 / 테스트');
  assert.equal(first.body.thumbnail, 'https://img.example.com/l.jpg');
  assert.equal(first.body.uploaded, '2026-01-02');
  assert.deepEqual(first.body.outputs.map((o) => o.id), ['v1080', 'mp3', 'm4a']);
  assert.equal(first.body.cached, false);
  assert.equal((await post('/api/info', { url })).body.cached, true);
  assert.equal(callsFor(url).length, 1);
});

test('같은 영상을 동시에 여섯 번 물어도 사이트에는 한 번만 묻는다', async () => {
  const url = video('wait=200');
  const all = await Promise.all(Array.from({ length: 6 }, () => post('/api/info', { url })));
  assert.ok(all.every((r) => r.status === 200));
  assert.equal(callsFor(url).length, 1);
});

test('실패 원인마다 다른 코드를 준다', async () => {
  const cases = { bot: [502, 'blocked'], private: [422, 'restricted'], gone: [404, 'not_found'], unsupported: [422, 'unsupported'] };
  for (const [error, [status, code]] of Object.entries(cases)) {
    const r = await post('/api/info', { url: video(`error=${error}`) });
    assert.deepEqual([r.status, r.body.code], [status, code]);
    assert.ok(r.body.error);
  }
  assert.equal((await post('/api/info', { url: video('empty=1') })).body.code, 'no_media');
  for (const url of ['', 'http://127.0.0.1/', '--exec=x', { a: 1 }]) assert.equal((await post('/api/info', { url })).body.code, 'invalid_url');
});

test('실패는 저장하지 않고 플랫폼 상태에 남긴다', async () => {
  const url = 'https://www.youtube.com/watch?v=aaaaaaaaaaa&error=bot';
  await post('/api/info', { url });
  let { platforms } = await (await fetch(`${base}/api/status`)).json();
  assert.equal(platforms.youtube.ok, false);
  assert.equal((await post('/api/info', { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' })).status, 200);
  ({ platforms } = await (await fetch(`${base}/api/status`)).json());
  assert.equal(platforms.youtube.ok, true);
  assert.equal(platforms.other, undefined);
});

test('내려받기: 진행률이 뒤로 가지 않고, 파일을 제목으로 받을 수 있다', async () => {
  const url = video('slow=40');
  await post('/api/info', { url });
  const created = await post('/api/jobs', { url, output: 'v1080' });
  assert.equal(created.status, 202);
  const seen = await follow(created.body.id);
  const percents = seen.map((s) => s.percent);
  assert.deepEqual(percents, [...percents].sort((a, b) => a - b));
  assert.ok(seen.some((s) => s.state === 'converting'));
  assert.equal(seen.at(-1).state, 'ready');

  const file = await fetch(`${base}/api/jobs/${created.body.id}/file`);
  assert.equal(file.headers.get('content-type'), 'video/mp4');
  assert.ok(decodeURIComponent(file.headers.get('content-disposition')).includes('한글 제목 테스트.mp4'));
  assert.equal(await file.text(), 'file:bv*+ba/b');
  const part = await fetch(`${base}/api/jobs/${created.body.id}/file`, { headers: { Range: 'bytes=0-3' } });
  assert.deepEqual([part.status, await part.text()], [206, 'file']);
});

test('다 된 뒤에 접속해도 결과를 알 수 있다', async () => {
  const { body } = await post('/api/jobs', { url: video(), output: 'mp3' });
  const state = async () => (await (await fetch(`${base}/api/jobs/${body.id}`)).json()).state;
  while ((await state()) !== 'ready') await wait(20);
  assert.deepEqual((await follow(body.id)).map((s) => s.state), ['ready']);
});

test('준비에 실패하면 이유를 알리고 받다 만 파일을 지운다', async () => {
  const blocked = await post('/api/jobs', { url: video('downloadError=bot'), output: 'v1080' });
  assert.equal((await follow(blocked.body.id)).at(-1).code, 'blocked');
  const large = await post('/api/jobs', { url: video('skip=1'), output: 'v1080' });
  assert.equal((await follow(large.body.id)).at(-1).code, 'too_large');
  assert.equal((await fetch(`${base}/api/jobs/${blocked.body.id}/file`)).status, 410);
  assert.deepEqual(fs.readdirSync(tempDir).filter((f) => f.startsWith(blocked.body.id)), []);
});

test('받을 수 없는 요청은 시작하지 않는다', async () => {
  const long = video('duration=12000');
  await post('/api/info', { url: long });
  assert.equal((await post('/api/jobs', { url: long, output: 'v1080' })).body.code, 'too_long');
  const large = video('bytes=3000000000');
  await post('/api/info', { url: large });
  assert.equal((await post('/api/jobs', { url: large, output: 'v1080' })).body.code, 'too_large');
  assert.equal((await post('/api/jobs', { url: large, output: 'v720' })).body.code, 'invalid_output');
  assert.equal((await post('/api/jobs', { url: video(), output: '-f x' })).body.code, 'invalid_output');
  assert.equal((await post('/api/jobs', { url: 'http://10.0.0.1/', output: 'mp3' })).body.code, 'invalid_url');
});

test('취소하거나 창을 닫으면 작업과 파일이 사라진다', async () => {
  const filesOf = (id) => fs.readdirSync(tempDir).filter((f) => f.startsWith(id));
  const cancelled = (await post('/api/jobs', { url: video('slow=3000'), output: 'v1080' })).body.id;
  await wait(300);
  assert.equal((await fetch(`${base}/api/jobs/${cancelled}`, { method: 'DELETE', headers: { Origin: base } })).status, 204);
  assert.equal((await fetch(`${base}/api/jobs/${cancelled}`)).status, 410);

  const abandoned = (await post('/api/jobs', { url: video('slow=3000'), output: 'v1080' })).body.id;
  await wait(900);
  assert.equal((await fetch(`${base}/api/jobs/${abandoned}`)).status, 410);
  await wait(300);
  assert.deepEqual([...filesOf(cancelled), ...filesOf(abandoned)], []);
});

test('진행 중에 취소해도 서버가 멈추지 않는다', async () => {
  const { body } = await post('/api/jobs', { url: video('slow=15'), output: 'v1080' });
  const events = await fetch(`${base}/api/jobs/${body.id}/events`);
  const reader = events.body.getReader();
  await reader.read();
  await fetch(`${base}/api/jobs/${body.id}`, { method: 'DELETE', headers: { Origin: base } });
  await wait(400);
  assert.equal((await fetch(`${base}/api/status`)).status, 200);
  await reader.cancel();
});

test('임시 폴더가 사라져도 다음 작업은 된다', async () => {
  fs.rmSync(tempDir, { recursive: true, force: true });
  const { body } = await post('/api/jobs', { url: video(), output: 'm4a' });
  assert.equal((await follow(body.id)).at(-1).state, 'ready');
});

test('찾아가지 않은 파일이 한도를 넘으면 오래된 것부터 지운다', async () => {
  const ids = [];
  for (let i = 0; i < 4; i++) {
    const { body } = await post('/api/jobs', { url: video(), output: 'v1080' });
    await follow(body.id);
    ids.push(body.id);
  }
  const states = await Promise.all(ids.map(async (id) => (await fetch(`${base}/api/jobs/${id}`)).status));
  assert.deepEqual([states[0], states.at(-1)], [410, 200]);
});

test('유튜브가 기본 방식을 막으면 안드로이드 방식으로 한 번 더 시도한다', async () => {
  const url = 'https://www.youtube.com/watch?v=bbbbbbbbbbb&androidOnly=1';
  assert.equal((await post('/api/info', { url })).status, 200);
  assert.equal(callsFor(url).length, 2);
  const { body } = await post('/api/jobs', { url, output: 'mp3' });
  assert.equal((await follow(body.id)).at(-1).state, 'ready');
});

test('느린 유튜브 조회가 몰려도 다른 사이트는 기다리지 않는다', async () => {
  const slow = ['ddddddddddd', 'eeeeeeeeeee'].map((v) => post('/api/info', { url: `https://www.youtube.com/watch?v=${v}&wait=1500` }));
  await wait(100);
  const started = Date.now();
  assert.equal((await post('/api/info', { url: video() })).status, 200);
  assert.ok(Date.now() - started < 1200);
  assert.deepEqual((await Promise.all(slow)).map((r) => r.status), [200, 200]);
});

test('유튜브가 막힌 것을 확인하면 한동안 다시 묻지 않고 바로 알린다', async () => {
  process.env.YOUTUBE_PAUSE_MS = '60000';
  const { default: paused } = await import('../server.js?paused');
  process.env.YOUTUBE_PAUSE_MS = '0';
  const own = await new Promise((resolve) => { const s = paused.listen(0, () => resolve(s)); });
  const ask = async (route, body) => {
    const res = await fetch(`http://127.0.0.1:${own.address().port}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${own.address().port}` }, body: JSON.stringify(body) });
    return [res.status, (await res.json()).code];
  };
  try {
    const other = 'https://www.youtube.com/watch?v=ggggggggggg';
    // 나이 제한은 그 영상만의 문제라 유튜브 전체를 쉬게 하면 안 된다.
    assert.deepEqual(await ask('/api/info', { url: 'https://www.youtube.com/watch?v=hhhhhhhhhhh&error=age' }), [422, 'restricted']);
    assert.deepEqual(await ask('/api/info', { url: 'https://www.youtube.com/watch?v=fffffffffff&error=bot' }), [502, 'blocked']);
    assert.deepEqual(await ask('/api/info', { url: other }), [502, 'blocked']);
    assert.deepEqual(await ask('/api/jobs', { url: other, output: 'mp3' }), [502, 'blocked']);
    assert.equal(callsFor(other).length, 0);
    assert.equal((await ask('/api/info', { url: video() }))[0], 200);
  } finally {
    own.closeAllConnections();
    own.close();
  }
});

test('한 사람이 서버를 독차지하지 못한다', async () => {
  const me = { 'cf-connecting-ip': 'greedy' };
  const slow = () => ({ url: video('slow=2000'), output: 'v1080' });
  const jobs = [await post('/api/jobs', slow(), me), await post('/api/jobs', slow(), me)];
  assert.equal((await post('/api/jobs', slow(), me)).body.code, 'too_many');
  const other = await post('/api/jobs', slow());
  assert.equal(other.status, 202);
  for (const { body } of [...jobs, other]) await fetch(`${base}/api/jobs/${body.id}`, { method: 'DELETE', headers: { Origin: base } });
});

test('요청 한도는 방문자마다 따로 센다', async () => {
  const from = (ip) => post('/api/info', { url: '' }, { 'cf-connecting-ip': ip, 'x-test-ratelimit': '1' });
  let limited;
  for (let i = 0; i < 31; i++) limited = await from('a');
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'rate_limited');
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal((await from('b')).status, 400);
});

test('다른 사이트의 화면이나 화면 없는 요청은 받지 않는다', async () => {
  const url = video();
  for (const Origin of ['https://copycat.example', 'https://tubefetch-rho.vercel.app.copycat.example', 'null', '']) {
    const res = await post('/api/info', { url }, { Origin });
    assert.deepEqual([res.status, res.body.code, res.headers.get('access-control-allow-origin')], [403, 'forbidden', null]);
  }
  const ours = await post('/api/info', { url }, { Origin: 'https://tubefetch-rho.vercel.app' });
  assert.deepEqual([ours.status, ours.headers.get('access-control-allow-origin')], [200, 'https://tubefetch-rho.vercel.app']);
});

test('아는 사이트의 주소만 연다', async () => {
  for (const url of ['https://example.com/a.mp4', 'https://tiktok.com.evil.example/x', 'https://evil.example/?u=tiktok.com', 'https://nottiktok.com/x']) {
    assert.equal((await post('/api/info', { url })).body.code, 'unsupported');
    assert.equal((await post('/api/jobs', { url, output: 'mp3' })).body.code, 'unsupported');
    assert.equal(callsFor(url).length, 0);
  }
  const url = video();
  await post('/api/info', { url });
  const args = callsFor(url)[0];
  assert.match(args[args.indexOf('--use-extractors') + 1], /-generic/);
});

test('앱의 공유 링크는 진짜 주소로 바꾸고, 다른 곳으로 보내면 따라가지 않는다', async () => {
  const real = globalThis.fetch;
  const jump = { good: 'https://www.instagram.com/reel/AAA/?igsh=1', inner: 'http://169.254.169.254/latest', other: 'https://evil.example/x' };
  globalThis.fetch = (url, options) => {
    const code = /instagram\.com\/share\/reel\/(\w+)/.exec(url)?.[1];
    return code ? Promise.resolve(new Response(null, { status: 302, headers: { location: jump[code] } })) : real(url, options);
  };
  try {
    for (const code of Object.keys(jump)) await post('/api/info', { url: `https://www.instagram.com/share/reel/${code}` });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(callsFor(jump.good).length, 1);
  assert.equal(callsFor(jump.inner).length + callsFor(jump.other).length, 0);
});

test('한 사람이 조회 줄을 다 채우지 못한다', async () => {
  const me = { 'cf-connecting-ip': 'flood' };
  const mine = Array.from({ length: 5 }, () => post('/api/info', { url: video('wait=300') }, me));
  const codes = (await Promise.all(mine)).map((r) => r.status);
  assert.deepEqual([codes.filter((c) => c === 200).length, codes.filter((c) => c === 429).length], [3, 2]);
  assert.equal((await post('/api/info', { url: video() }, me)).status, 200);
});

test('줄을 서다 떠난 사람의 영상은 찾지 않는다', async () => {
  const busy = [post('/api/info', { url: video('wait=500') }), post('/api/info', { url: video('wait=500') })];
  await wait(50);
  const url = video();
  const leave = new AbortController();
  const left = fetch(`${base}/api/info`, { method: 'POST', signal: leave.signal, headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ url }) });
  await wait(50);
  leave.abort();
  await assert.rejects(left);
  await Promise.all(busy);
  await wait(100);
  assert.equal(callsFor(url).length, 0);
  assert.equal((await post('/api/info', { url })).status, 200);
});

test('준비된 파일 하나를 끝없이 되풀이해 받을 수 없다', async () => {
  const { body } = await post('/api/jobs', { url: video(), output: 'v1080' });
  await follow(body.id);
  const file = () => fetch(`${base}/api/jobs/${body.id}/file`).then(async (r) => [r.status, (await r.text()).length]);
  for (let i = 0; i < 4; i++) assert.deepEqual(await file(), [200, 'file:bv*+ba/b'.length]);
  assert.equal((await file())[0], 429);
  assert.equal((await (await fetch(`${base}/api/jobs/${body.id}`)).json()).code, 'quota');
});

test('하루 전송량을 넘는 파일은 준비하지 않고, 보내지 않은 만큼은 돌려준다', async () => {
  const me = { 'cf-connecting-ip': 'heavy' };
  const ask = async (bytes) => {
    const url = video(`bytes=${bytes}&slow=500`);
    await post('/api/info', { url });
    return (await post('/api/jobs', { url, output: 'v1080' }, me)).body;
  };
  const first = await ask(400 * 1024 ** 2);
  assert.equal(first.state, 'queued');
  assert.equal((await ask(200 * 1024 ** 2)).code, 'quota');
  await fetch(`${base}/api/jobs/${first.id}`, { method: 'DELETE', headers: { Origin: base } });
  const again = await ask(200 * 1024 ** 2);
  assert.equal(again.state, 'queued');
  await fetch(`${base}/api/jobs/${again.id}`, { method: 'DELETE', headers: { Origin: base } });
});

test('전송량 한도는 방문자별과 전체를 함께 센다', () => {
  const budget = createBudget({ windowMs: 60000, total: 100, perVisitor: 60 });
  assert.equal(budget.take('a', 50), true);
  assert.equal(budget.take('a', 20), false);
  assert.equal(budget.take('b', 50), true);
  assert.equal(budget.take('c', 0), false);
  budget.charge('b', -50);
  assert.equal(budget.take('c', 40), true);
  assert.equal(budget.used, 90);
});

test('IPv6는 회선 단위로 묶고, 방문자 주소는 짧은 표기와 긴 표기를 같게 본다', () => {
  assert.equal(networkOf('2001:db8:1:2:aaaa::1'), networkOf('2001:0db8:0001:0002:bbbb:cccc:dddd:eeee'));
  assert.notEqual(networkOf('2001:db8:1:2::1'), networkOf('2001:db8:1:3::1'));
  assert.equal(networkOf('::1'), '0:0:0:0::/64');
  assert.equal(networkOf('::ffff:192.0.2.7'), '192.0.2.7');
  assert.equal(clientIp({ headers: { 'cf-connecting-ip': '192.0.2.7' }, ip: '10.0.0.1' }), '192.0.2.7');
});

test('줄이 가득 차 거절된 요청이 다른 사람의 자리를 풀지 않는다', async () => {
  const limiter = createLimiter(1, 1);
  let open;
  const first = limiter.run(() => new Promise((r) => { open = r; }));
  const second = limiter.run(async () => 'second');
  await assert.rejects(limiter.run(async () => {}), { code: 'busy' });
  assert.deepEqual([limiter.active, limiter.queued], [1, 1]);
  open();
  await first;
  assert.equal(await second, 'second');
  assert.deepEqual([limiter.active, limiter.queued], [0, 0]);
});

test('화면, 보안 헤더, 없는 주소', async () => {
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('x-powered-by'), null);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await fetch(`${base}/en`)).url, `${base}/en/`);
  const missing = await fetch(`${base}/nope`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /<h1>없는 페이지입니다/);
  assert.equal((await fetch(`${base}/api/nope`)).headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal((await post('/api/info', { url: 'A'.repeat(8 * 1024) })).status, 413);
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'self'/);

  const robots = await new Promise((resolve) => http.get(`${base}/`, { headers: { Host: 'tubefetch-0u2r.onrender.com' } }, (res) => { res.resume(); resolve(res.headers['x-robots-tag']); }));
  assert.equal(robots, 'noindex');
  assert.equal(home.headers.get('x-robots-tag'), null);
});

test('상태 주소는 비밀 값을 내보내지 않는다', async () => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  for (const key of ['cookies_configured', 'proxy_configured', 'node', 'arch']) assert.ok(!(key in health));
  assert.ok(!JSON.stringify(health).includes(tempDir));
});
