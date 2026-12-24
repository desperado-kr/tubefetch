# TubeFetch 인수인계

## 구조

```
server.js            API: 영상 정보, 다운로드 작업, 상태
server/media.js      링크 검증, 받을 수 있는 형식 계산, 오류 분류
server/ytdlp.js      yt-dlp 준비, 갱신, 실행
server/limits.js     동시 실행 수, 방문자별 요청 수, 하루 전송량 한도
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

창을 닫으면 45초 뒤 작업을 멈춘다. 한 사람이 동시에 두 개까지, 영상은 3시간, 파일은 500MB까지다.

영상 주소를 방문자에게 바로 넘기는 방식은 쓰지 않는다. 유튜브 주소에는 조회한 서버의 IP가 서명되어 있어 다른 IP에서 열면 거절되고, 틱톡 주소도 403이 나온다(2026-12-24 확인). 그래서 모든 파일이 Render를 거친다.

## 전송량과 방어

Render 무료 요금제는 한 달에 5GB까지 내보낸다. 넘으면 카드가 등록되어 있을 때는 1GB에 0.15달러가 붙고, 없으면 다음 달까지 서버가 꺼진다. 사용량은 Render 대시보드에서 본다. 서버는 한 달 합계를 기억하지 못한다(쉬다가 다시 켜지면 0부터 센다). 하루에 몰아 쓰는 것만 막는다.

| 막는 것 | 한도 | 바꾸는 곳 |
|---|---|---|
| 하루 전체 전송량 | 1GB | `DAILY_TRANSFER_MB` |
| 한 사람의 하루 전송량 | 500MB | `VISITOR_TRANSFER_MB` |
| 한 파일을 되풀이해 받기 | 크기의 4배 | `server.js` |
| 한 사람의 요청 | 전체 1분 120번, 찾기 30번, 준비 8번 | `server.js` |
| 한 사람이 동시에 | 찾기 3개, 준비 2개 | `server.js` |

- 준비를 시작할 때 파일 크기만큼 한도에서 미리 빼고, 보내지 않으면 돌려준다.
- 방문자는 Cloudflare가 넣는 주소로 구분한다. IPv6는 회선(/64) 단위로 묶는다.
- `site/config.mjs`의 `SITE`에서 온 요청만 받는다. 다른 주소도 허용하려면 `ALLOWED_ORIGINS`에 `https://주소`를 쉼표로 적는다.
- 틱톡, 인스타그램, 유튜브 주소만 연다. 사이트를 늘리려면 `EXTRA_HOSTS`에 도메인을 쉼표로 적는다. 아무 주소나 열게 하면 남의 파일을 대신 받아 주는 통로가 된다.
- 백엔드 주소로 화면을 열면 사이트로 넘긴다. 전송량을 아끼기 위해서다.

사이트에 공격이 몰리면 Vercel 프로젝트의 Firewall에서 Attack Mode를 켠다(무료). 백엔드는 Render가 앞단에서 기본 방어를 한다.

## 유튜브

유튜브는 데이터센터에서 온 요청을 자주 막는다. 막히면 첫 화면의 유튜브 칸에 "지금 막힘"이라고 나온다. Render의 Environment에 아래 중 하나를 넣으면 풀릴 수 있다.

| 변수 | 내용 |
|---|---|
| `YTDLP_COOKIES_B64` | 로그인한 계정의 cookies.txt를 base64로 바꾼 값. 계정이 정지될 수 있으니 주 계정은 쓰지 않는다 |
| `YTDLP_PROXY` | 프록시 주소. 영상 파일까지 프록시를 지나므로 요금은 전송량만큼 나온다 |

그 밖에 `MAX_CONCURRENT_EXTRACTIONS`(기본 2), `MAX_CONCURRENT_DOWNLOADS`(기본 2), `YOUTUBE_PAUSE_MS`(유튜브가 막힌 것을 확인한 뒤 다시 묻지 않는 시간, 기본 10분), `YTDLP_POT_BASE_URL`, `YTDLP_EXTRACTOR_ARGS`를 쓸 수 있다. `STREAM_SIGNING_SECRET`은 더 이상 필요 없다.

서버가 켜질 때 yt-dlp가 7일 넘게 오래됐으면 새로 받아 쓴다.

## 광고

`public/ads-config.js`의 값만 채우면 된다. 비어 있는 자리는 화면에 나오지 않는다.

- 자리를 볼 때는 주소 끝에 `?ads=preview`를 붙인다. 실제 광고 대신 자리 이름과 크기가 나온다. 내 광고를 직접 자주 띄우면 무효 노출로 잡힐 수 있다.
- `banners.gate.key` 또는 `gate.html`: 1080p 이상과 MP3를 받기 전 5초 광고 창. 지금 비어 있어 창이 뜨지 않는다.
- `banners.topMobile.key`: 휴대폰용 320x50. 728x90 배너는 휴대폰에서 잘려서 PC에만 나온다.
- `banners.middle.key`: 자주 묻는 질문 위의 300x250.
- 자리마다 key를 따로 받는다. 같은 key를 두 자리에 넣지 않는다.
- `affiliates`: 내 추적 주소가 있는 제휴 링크.

## 검색

- 언어마다 주소가 따로 있다: `/`, `/en/`, `/ja/`, `/zh/`, `/es/`. 안내 글은 `/guide/` 아래에 있다.
- 구글 서치 콘솔, 네이버 서치어드바이저, Bing에서 받은 확인 코드는 `site/config.mjs`의 `VERIFICATION`에 넣고 `npm run build`를 실행한다.
- 도메인을 바꾸면 `site/config.mjs`의 `SITE`를 고치고 다시 빌드한다.
- 문구를 고쳐 새 한글이 생기면 테스트가 알려 준다. `site/build-fonts.mjs` 맨 위의 설명대로 글꼴을 다시 만든다.

## 배포

GitHub `main`에 올리면 Vercel과 Render가 각각 배포한다. 화면과 API가 함께 바뀐 경우 둘 다 끝날 때까지 몇 분 동안 다운로드가 되지 않을 수 있다.
