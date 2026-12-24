// npm install 뒤에 yt-dlp 실행 파일을 bin/에 받아 둔다. --force를 붙이면 있어도 새로 받는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadBinary } from '../server/ytdlp.js';

const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin');
const target = path.join(bin, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
// 공식 실행 파일은 17MB가 넘는다. 이보다 작으면 받다 만 파일이다.
const installed = fs.existsSync(target) && fs.statSync(target).size > 10 * 1024 * 1024;

if (installed && !process.argv.includes('--force')) {
  console.log('yt-dlp is already installed');
} else {
  try {
    fs.mkdirSync(bin, { recursive: true });
    await downloadBinary(target);
    console.log(`yt-dlp installed: ${target}`);
  } catch (err) {
    // 여기서 실패해도 서버가 첫 요청에서 다시 받으므로 설치를 멈추지 않는다.
    console.warn(`yt-dlp download failed: ${err.message}`);
  }
}
