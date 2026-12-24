// 사이트 전체 설정. 도메인을 바꾸면 여기만 고치고 `npm run build`를 다시 실행한다.
export const SITE = 'https://tubefetch-rho.vercel.app';
export const API = 'https://tubefetch-0u2r.onrender.com';

// 검색 등록 도구에서 받은 확인 코드. 비워 두면 태그를 넣지 않는다.
export const VERIFICATION = { google: '', naver: '', bing: '' };

export const PUBLISHED = '2026-12-24';
export const UPDATED = '2026-12-24';

export const LANGS = ['ko', 'en', 'ja', 'zh', 'es'];
export const DEFAULT_LANG = 'ko';
export const GUIDES = ['tiktok', 'instagram', 'youtube', 'mp3-m4a'];

export const LOCALE = {
  ko: { tag: 'ko', og: 'ko_KR', name: '한국어' },
  en: { tag: 'en', og: 'en_US', name: 'English' },
  ja: { tag: 'ja', og: 'ja_JP', name: '日本語' },
  zh: { tag: 'zh-Hans', og: 'zh_CN', name: '简体中文' },
  es: { tag: 'es', og: 'es_ES', name: 'Español' }
};

// Big Buck Bunny(10분 35초, YouTube 공식 게시본)를 각 형식으로 받을 때의 크기.
// 2026-12-24에 yt-dlp 2026.12.22로 확인했다. MP3는 320kbps x 635초로 계산한 값이다.
export const SAMPLE = { v1080: 279, v720: 162, mp3: 24, m4a: 10 };
