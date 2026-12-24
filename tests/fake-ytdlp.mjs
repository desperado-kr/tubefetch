// 테스트용 가짜 yt-dlp. 영상 사이트에 접속하지 않고, 주소에 적힌 대로 성공하거나 실패한다.
import fs from 'node:fs';

const args = process.argv.slice(2);
if (args.includes('--version')) { console.log('2026.01.02.030405'); process.exit(0); }
const url = args.at(-1);
const flag = (name) => new URL(url).searchParams.get(name);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (process.env.FAKE_LOG) fs.appendFileSync(process.env.FAKE_LOG, `${JSON.stringify(args)}\n`);

const ERRORS = {
  bot: "ERROR: [youtube] x: Sign in to confirm you're not a bot.",
  age: 'ERROR: [youtube] x: Sign in to confirm your age. This video may be inappropriate for some users.',
  private: 'ERROR: [youtube] x: Private video. Sign in if you have been granted access',
  gone: 'ERROR: [youtube] x: Video unavailable',
  unsupported: `ERROR: Unsupported URL: ${url}`
};
if (flag('androidOnly') && !args.includes('youtube:player_client=android')) { console.error(ERRORS.bot); process.exit(1); }
if (flag('error')) { console.error(ERRORS[flag('error')]); process.exit(1); }

if (args.includes('--dump-single-json')) {
  await sleep(Number(flag('wait') || 60));
  console.log(JSON.stringify({
    id: 'x1', title: flag('title') || '한글 제목 / 테스트', uploader: '채널', duration: Number(flag('duration') || 60), view_count: 1234, upload_date: '20260102',
    thumbnails: [{ url: 'https://img.example.com/s.jpg', width: 100 }, { url: 'https://img.example.com/l.jpg', width: 900 }],
    formats: flag('empty') ? [] : [
      { format_id: 'a', vcodec: 'none', acodec: 'mp4a.40.2', abr: 128, filesize: 1000000 },
      { format_id: 'v', width: 1920, height: 1080, fps: 30, vcodec: 'avc1.64', acodec: 'none', filesize: Number(flag('bytes') || 9000000) }
    ]
  }));
  process.exit(0);
}

const target = args[args.indexOf('-o') + 1].replace('%(ext)s', args.includes('mp3') ? 'mp3' : args.includes('m4a') ? 'm4a' : 'mp4');
const line = (done) => console.log(`TF|${done}|100|NA|50000|3`);
if (flag('downloadError')) { fs.writeFileSync(`${target}.part`, 'x'); console.error(ERRORS[flag('downloadError')]); process.exit(1); }
if (flag('skip')) { console.log('[download] File is larger than max-filesize (2 bytes > 1 bytes). Aborting.'); process.exit(0); }
fs.writeFileSync(`${target}.part`, 'x');
for (const pass of [1, 2]) {
  console.log(`[download] Destination: part${pass}`);
  for (const done of [10, 60, 100]) { line(done); await sleep(Number(flag('slow') || 5)); }
}
console.log('[Merger] Merging formats');
fs.rmSync(`${target}.part`);
fs.writeFileSync(target, `file:${args[args.indexOf('-f') + 1]}`);
