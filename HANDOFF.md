# TubeFetch 인수인계

## 구조

```
server.js            API: 영상 정보, 다운로드 작업, 상태
server/media.js      링크 검증, 받을 수 있는 형식 계산, 오류 분류
server/ytdlp.js      yt-dlp 준비, 갱신, 실행
server/limits.js     동시 실행 수와 방문자별 요청 한도
public/              그대로 배포되는 화면. HTML은 빌드 결과다
  app.js             링크 찾기, 결과, 다운로드, 광고 창
  hero.js            첫 화면의 3D 영상 덩어리 (WebGL2, 외부 라이브러리 없음)
  shell.js           밝기, 언어 메뉴
  ads-config.js      광고 설정
site/                화면을 만드는 원본
  content/*.mjs      5개 언어 문구
  template.mjs       HTML 틀, 검색 정보, 구조화 데이터
  build.mjs          npm run build
  build-*.{py,mjs}   영상 조각, 글꼴, 이미지를 다시 만들 때만 쓴다
tests/               npm test. 가짜 yt-dlp로 돌아서 인터넷이 필요 없다
```

## 다운로드가 진행되는 순서

1. `POST /api/info` 영상 정보와 실제로 있는 형식 목록. 3시간 동안 저장해 둔다.
2. `POST /api/jobs` 준비 시작. 작업 번호를 돌려준다.
3. `GET /api/jobs/:id/events` 진행률(SSE). 끊겼다 다시 이어도 지금 상태부터 받는다.
4. `GET /api/jobs/:id/file` 파일. 준비된 뒤 10분, 받은 뒤 2분이 지나면 지운다.

창을 닫으면 45초 뒤 작업을 멈춘다. 한 사람이 동시에 두 개까지, 영상은 3시간, 파일은 1.5GB까지다.

영상 주소를 방문자에게 바로 넘기는 방식은 쓰지 않는다. 유튜브 주소에는 조회한 서버의 IP가 서명되어 있어 다른 IP에서 열면 거절되고, 틱톡 주소도 403이 나온다(2026-12-24 확인). 그래서 모든 파일이 Render를 거친다. Render 요금제의 전송량 한도를 확인해야 한다.

## 유튜브

유튜브는 데이터센터에서 온 요청을 자주 막는다. 막히면 화면에 "서버가 막혀 있음"이라고 나온다. Render의 Environment에 아래 중 하나를 넣으면 풀릴 수 있다.

| 변수 | 내용 |
|---|---|
| `YTDLP_COOKIES_B64` | 로그인한 계정의 cookies.txt를 base64로 바꾼 값. 계정이 정지될 수 있으니 주 계정은 쓰지 않는다 |
| `YTDLP_PROXY` | 프록시 주소. 영상 파일까지 프록시를 지나므로 요금은 전송량만큼 나온다 |

그 밖에 `MAX_CONCURRENT_EXTRACTIONS`(기본 2), `MAX_CONCURRENT_DOWNLOADS`(기본 2), `YOUTUBE_PAUSE_MS`(유튜브가 막힌 것을 확인한 뒤 다시 묻지 않는 시간, 기본 10분), `YTDLP_POT_BASE_URL`, `YTDLP_EXTRACTOR_ARGS`를 쓸 수 있다. `STREAM_SIGNING_SECRET`은 더 이상 필요 없다.

서버가 켜질 때 yt-dlp가 7일 넘게 오래됐으면 새로 받아 쓴다.

## 광고

`public/ads-config.js`의 값만 채우면 된다. 비어 있는 자리는 화면에 나오지 않는다.

- `banners.gate.key` 또는 `gate.html`: 1080p 이상과 MP3를 받기 전 5초 광고 창. 지금 비어 있어 창이 뜨지 않는다.
- `banners.topMobile.key`: 휴대폰용 320x50. 728x90 배너는 휴대폰에서 잘려서 PC에만 나온다.
- `affiliates`: 내 추적 주소가 있는 제휴 링크.

## 검색

- 언어마다 주소가 따로 있다: `/`, `/en/`, `/ja/`, `/zh/`, `/es/`. 안내 글은 `/guide/` 아래에 있다.
- 구글 서치 콘솔, 네이버 서치어드바이저, Bing에서 받은 확인 코드는 `site/config.mjs`의 `VERIFICATION`에 넣고 `npm run build`를 실행한다.
- 도메인을 바꾸면 `site/config.mjs`의 `SITE`를 고치고 다시 빌드한다.
- 문구를 고쳐 새 한글이 생기면 테스트가 알려 준다. `site/build-fonts.mjs` 맨 위의 설명대로 글꼴을 다시 만든다.

## 배포

GitHub `main`에 올리면 Vercel과 Render가 각각 배포한다. 화면과 API가 함께 바뀐 경우 둘 다 끝날 때까지 몇 분 동안 다운로드가 되지 않을 수 있다.
