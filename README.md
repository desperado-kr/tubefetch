# TubeFetch

영상 링크를 MP4, MP3, M4A 파일로 저장하는 웹 도구입니다. 화면은 Vercel, 영상 처리는 Render에서 돌아갑니다.

- 사이트: https://tubefetch-rho.vercel.app
- 백엔드: https://tubefetch-0u2r.onrender.com (`/api/health`에서 상태 확인)

## 내 컴퓨터에서 실행

Node.js 22 이상과 ffmpeg가 필요합니다.

```bash
npm install
npm start
```

`http://localhost:3000`을 엽니다. 윈도우에서는 `start.bat`을 더블클릭해도 됩니다.

ffmpeg가 없으면 MP3와 고화질 MP4를 만들 수 없습니다. 윈도우에서는 `winget install Gyan.FFmpeg`로 설치합니다.

## 고칠 때

| 바꿀 것 | 파일 | 그다음 할 일 |
|---|---|---|
| 문구 | `site/content/ko.mjs` 등 언어별 파일 | `npm run build` |
| 도메인, 검색 확인 코드 | `site/config.mjs` | `npm run build` |
| 광고 | `public/ads-config.js` | 주소 끝에 `?ads=preview`를 붙여 자리 확인 |
| 화면 모양 | `public/style.css`, `site/template.mjs` | 틀을 고쳤으면 `npm run build` |

`public/` 안의 HTML, `sitemap.xml`, `robots.txt`, `llms.txt`는 빌드 결과라 직접 고치지 않습니다. 고친 뒤에는 `npm test`로 확인합니다.

자세한 구조와 운영 방법은 [HANDOFF.md](HANDOFF.md)에 있습니다.
