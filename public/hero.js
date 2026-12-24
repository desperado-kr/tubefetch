// 첫 화면의 영상 덩어리.
//
// 영상 28초를 프레임 순서대로 쌓은 직육면체다. 앞면은 지금 프레임, 윗면과 옆면은 모든 프레임의
// 가장자리 한 줄을 시간 순서로 이어 붙인 실제 단면이라 재생하면 앞으로 흘러온다.
// 바닥의 막대는 같은 영상의 소리 크기다. 형식 버튼은 파일에 무엇이 남는지 보여 준다.
//
// WebGL2가 없거나 데이터 절약 모드면 아무것도 하지 않고 정지 이미지를 그대로 둔다.

const W = 3.2;
const H = 1.8;
const LENGTH = 15;
const UNITS_PER_SECOND = 1.25;
const HOME_SECOND = 5.2;
const YAW = -0.62;
const PITCH = 0.3;

const VERTEX = `#version 300 es
in vec3 aPos; in vec2 aUv;
uniform mat4 uView; uniform vec3 uScale; uniform vec3 uOffset;
out vec2 vUv; out float vDepth;
void main() {
  vUv = aUv; vDepth = -aPos.z;
  gl_Position = uView * vec4(aPos * uScale + uOffset, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv; in float vDepth;
uniform int uKind; uniform sampler2D uTex; uniform sampler2D uTc;
uniform float uTime; uniform float uSeconds; uniform float uFade; uniform float uLight;
uniform float uAmp; uniform vec3 uInk; uniform vec3 uAccent; uniform float uAudio;
out vec4 color;
void main() {
  float far = 1.0 - smoothstep(${(LENGTH * 0.32).toFixed(1)}, ${(LENGTH * 0.98).toFixed(1)}, vDepth);
  float time = uTime + vDepth / ${UNITS_PER_SECOND.toFixed(2)};
  if (uKind == 0) {
    vec3 c = texture(uTex, vUv).rgb;
    vec2 t = (vUv - vec2(0.03, 0.875)) / vec2(0.27, 0.085);
    if (t.x > 0.0 && t.x < 1.0 && t.y > 0.0 && t.y < 1.0) { vec4 k = texture(uTc, t); c = mix(c, k.rgb, k.a); }
    color = vec4(c, 1.0) * uFade;
  } else if (uKind == 1) {
    vec3 c = texture(uTex, vec2(fract(time / uSeconds), vUv.y)).rgb;
    float f = time * 5.0; float w = fwidth(f);
    float seam = (1.0 - smoothstep(0.0, 1.4, abs(fract(f) - 0.5) / max(w, 1e-4))) * (1.0 - smoothstep(0.08, 0.3, w));
    c = c * uLight * (1.0 - seam * 0.2);
    color = vec4(c, 1.0) * far * uFade;
  } else if (uKind == 2) {
    float bar = time * 15.0; float w = fwidth(bar);
    float level = texture(uTex, vec2(fract((floor(bar) + 0.5) / 15.0 / uSeconds), 0.5)).r;
    float body = mix(smoothstep(0.5, 0.5 - w, abs(fract(bar) - 0.5) + 0.16), 0.68, smoothstep(0.25, 0.6, w));
    float y = abs(vUv.y - 0.5) * 2.0;
    float inside = 1.0 - smoothstep(level * uAmp, level * uAmp + fwidth(y) * 1.5, y);
    float a = body * inside * far * mix(0.42, 0.95, uAudio);
    color = vec4(mix(uInk, uAccent, uAudio), 1.0) * a;
  } else if (uKind == 3) {
    float d = max(abs(vUv.x - 0.5) * 2.0 - 0.62, 0.0) / 0.38;
    float e = smoothstep(0.0, 0.05, vUv.y);
    color = vec4(0.0, 0.0, 0.0, pow(1.0 - clamp(d, 0.0, 1.0), 2.0) * 0.34 * far * uFade * e);
  } else {
    color = vec4(uInk, 1.0) * uFade * far;
  }
}`;

// 각 면은 z=0이 지금, -LENGTH가 미래다.
const plane = (points, uvs) => [0, 1, 2, 2, 1, 3].flatMap((i) => [...points[i], ...uvs[i]]);
const x = W / 2;
const y = H / 2;
const SURFACES = {
  front: plane([[-x, y, 0], [x, y, 0], [-x, -y, 0], [x, -y, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]]),
  top: plane([[-x, y, 0], [x, y, 0], [-x, y, -LENGTH], [x, y, -LENGTH]], [[0, 0], [0, 1], [0, 0], [0, 1]]),
  side: plane([[x, y, 0], [x, -y, 0], [x, y, -LENGTH], [x, -y, -LENGTH]], [[0, 0], [0, 1], [0, 0], [0, 1]]),
  wave: plane([[0, 1, 0], [0, -1, 0], [0, 1, -LENGTH], [0, -1, -LENGTH]], [[0, 0], [0, 1], [0, 0], [0, 1]]),
  floor: plane([[-x * 1.5, 0, 0.5], [x * 1.5, 0, 0.5], [-x * 1.5, 0, -LENGTH], [x * 1.5, 0, -LENGTH]], [[0, 0], [1, 0], [0, 1], [1, 1]])
};
const EDGES = [[-x, y, 0], [x, y, 0], [x, y, 0], [x, -y, 0], [x, -y, 0], [-x, -y, 0], [-x, -y, 0], [-x, y, 0],
  [-x, y, 0], [-x, y, -LENGTH], [x, y, 0], [x, y, -LENGTH], [x, -y, 0], [x, -y, -LENGTH]].flatMap((p) => [...p, 0, 0]);

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

function viewMatrix(aspect, yaw, pitch, frame) {
  const f = 1 / Math.tan(frame.fov / 2);
  const [near, far] = [0.1, 60];
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const projection = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, frame.shiftX, frame.shiftY, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
  const rotateX = new Float32Array([1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, -frame.distance, 1]);
  const rotateY = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]);
  return multiply(projection, multiply(rotateX, rotateY));
}

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

const hex = (value) => [1, 3, 5].map((i) => parseInt(value.trim().slice(i, i + 2), 16) / 255);

export async function startHero(stage) {
  const canvas = stage.querySelector('canvas');
  const panel = document.querySelector('.hero-panel');

  // 형식 설명은 3D 없이도 바뀌어야 한다.
  let onMode = () => {};
  const modes = [...panel.querySelectorAll('[data-mode]')];
  for (const button of modes) {
    button.addEventListener('click', () => {
      for (const b of modes) b.setAttribute('aria-pressed', String(b === button));
      for (const text of panel.querySelectorAll('[data-for]')) text.hidden = text.dataset.for !== button.dataset.mode;
      onMode(button.dataset.mode);
    });
  }

  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl || navigator.connection?.saveData) return;

  const [topImage, sideImage, clip] = await Promise.all([
    loadImage('/media/slice-top.webp'), loadImage('/media/slice-side.webp'), fetch('/media/clip.json').then((r) => r.json())
  ]);

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);
  const u = Object.fromEntries(['uView', 'uScale', 'uOffset', 'uKind', 'uTex', 'uTc', 'uTime', 'uSeconds', 'uFade', 'uLight', 'uAmp', 'uInk', 'uAccent', 'uAudio']
    .map((name) => [name, gl.getUniformLocation(program, name)]));

  const meshes = Object.fromEntries(Object.entries({ ...SURFACES, edges: EDGES }).map(([name, data]) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    for (const [attribute, size, offset] of [['aPos', 3, 0], ['aUv', 2, 12]]) {
      const location = gl.getAttribLocation(program, attribute);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 20, offset);
    }
    return [name, { vao, count: data.length / 5 }];
  }));

  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (source, { mip = false, repeat = false } = {}) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    return t;
  };
  const topTexture = texture(topImage, { mip: true, repeat: true });
  const sideTexture = texture(sideImage, { mip: true, repeat: true });
  const levels = new Uint8Array(clip.level.length * 4);
  clip.level.forEach((v, i) => levels.fill(Math.round(v * 255), i * 4, i * 4 + 4));
  const waveTexture = texture(new ImageData(new Uint8ClampedArray(levels), clip.level.length, 1), { repeat: true });
  gl.bindTexture(gl.TEXTURE_2D, waveTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  const frameTexture = texture(null);
  const codeTexture = texture(null);

  // 화면에 박히는 타임코드
  const code = document.createElement('canvas');
  code.width = 316;
  code.height = 60;
  const pen = code.getContext('2d', { willReadFrequently: true });
  const pad = (n) => String(n).padStart(2, '0');
  const timecode = (t) => `00:00:${pad(Math.floor(t))}:${pad(Math.floor((t % 1) * clip.fps))}`;
  let drawnCode = '';
  const drawCode = (text) => {
    if (text === drawnCode) return;
    drawnCode = text;
    pen.clearRect(0, 0, 316, 60);
    pen.fillStyle = 'rgba(0,0,0,.62)';
    pen.fillRect(0, 0, 316, 60);
    pen.fillStyle = '#f4f4f4';
    pen.font = '500 40px "IBM Plex Mono", monospace';
    pen.textBaseline = 'middle';
    pen.fillText(text, 26, 32);
    gl.bindTexture(gl.TEXTURE_2D, codeTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, code);
  };

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
  for (const [src, type] of [['/media/clip.webm', 'video/webm; codecs="vp9"'], ['/media/clip.mp4', 'video/mp4']]) {
    video.append(Object.assign(document.createElement('source'), { src, type }));
  }
  await new Promise((resolve, reject) => {
    video.addEventListener('loadeddata', resolve, { once: true });
    video.lastElementChild.addEventListener('error', reject, { once: true });
    // 아이폰은 재생을 시작해야 영상을 읽어 온다. 움직임을 줄인 설정이면 아래에서 다시 멈춘다.
    video.play().catch(() => {});
  });

  const range = panel.querySelector('input[type="range"]');
  const playButton = panel.querySelector('[data-play]');
  const clock = panel.querySelector('[data-clock]');
  range.max = String(clip.seconds);

  let wanted = null;
  const seek = (t) => {
    wanted = ((t % clip.seconds) + clip.seconds) % clip.seconds;
    if (!video.seeking) { video.currentTime = wanted; wanted = null; }
  };
  video.addEventListener('seeked', () => {
    if (wanted !== null) seek(wanted);
    draw();
  });

  // 형식별 목표값: 크기 비율, 화면이 남아 있는 정도, 소리만 보는 정도
  const TARGETS = { v1080: [1, 1, 0], v720: [2 / 3, 1, 0], mp3: [1, 0.05, 1] };
  let target = TARGETS.v1080;
  const now = { scale: 1, picture: 1, audio: 0, yaw: 0, pitch: 0, in: still ? 1 : 0 };
  const lean = { yaw: 0, pitch: 0 };
  let theme;
  const readTheme = () => {
    const css = getComputedStyle(document.documentElement);
    theme = { ink: hex(css.getPropertyValue('--text')), accent: hex(css.getPropertyValue('--accent')) };
  };
  readTheme();
  new MutationObserver(() => { readTheme(); draw(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  const frame = { fov: 0.5, distance: 11, shiftX: 0, shiftY: 0 };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = stage;
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    const wide = w > 1000;
    if (wide) {
      // 앞면의 왼쪽 모서리를 글이 끝나는 자리에 맞춘다. 언어와 화면 너비가 달라도 겹치지 않는다.
      Object.assign(frame, { distance: 9.9, shiftX: 0, shiftY: -0.17 });
      const m = viewMatrix(w / h, YAW, PITCH, frame);
      const cornerX = (py) => (m[0] * -x + m[4] * py + m[12]) / (m[3] * -x + m[7] * py + m[15]);
      const textEnd = document.querySelector('.hero-copy').getBoundingClientRect().right - stage.getBoundingClientRect().left;
      frame.shiftX = Math.min(cornerX(y), cornerX(-y)) - (((textEnd + 4) / w) * 2 - 1);
    } else {
      Object.assign(frame, { distance: 8.2 * Math.max(1, 1.45 / (w / h)), shiftX: 0.34, shiftY: 0.02 });
    }
    draw();
  };

  const surface = (mesh, kind, { tex, scale = [1, 1, 1], offset = [0, 0, 0], fade = 1, light = 1, amp = 1, lines = false } = {}) => {
    gl.bindVertexArray(meshes[mesh].vao);
    gl.uniform1i(u.uKind, kind);
    gl.uniform3fv(u.uScale, scale);
    gl.uniform3fv(u.uOffset, offset);
    gl.uniform1f(u.uFade, fade);
    gl.uniform1f(u.uLight, light);
    gl.uniform1f(u.uAmp, amp);
    if (tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }
    gl.drawArrays(lines ? gl.LINES : gl.TRIANGLES, 0, meshes[mesh].count);
  };

  function draw() {
    const t = video.currentTime;
    drawCode(timecode(t));
    if (video.readyState >= 2) {
      gl.bindTexture(gl.TEXTURE_2D, frameTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    }
    if (document.activeElement !== range || !video.paused) range.value = String(t);
    clock.textContent = timecode(t);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(u.uView, false, viewMatrix(canvas.width / canvas.height, YAW + now.yaw, PITCH + now.pitch, frame));
    gl.uniform1i(u.uTex, 0);
    gl.uniform1i(u.uTc, 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, codeTexture);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uSeconds, clip.seconds);
    gl.uniform3fv(u.uInk, theme.ink);
    gl.uniform3fv(u.uAccent, theme.accent);
    gl.uniform1f(u.uAudio, now.audio);

    const s = now.scale;
    const drop = -(1 - s) * y;
    const scale = [s, s, 1];
    const at = [0, drop, 0];
    const picture = now.picture * now.in;
    // 뒤에서 앞으로 그린다. 면이 서로 가리지 않는 순서라 깊이 버퍼가 필요 없다.
    surface('floor', 3, { offset: [0, -y - 0.01, 0], scale: [s, 1, 1], fade: picture });
    surface('top', 1, { tex: topTexture, scale, offset: at, fade: picture });
    surface('side', 1, { tex: sideTexture, scale, offset: at, fade: picture, light: 0.8 });
    surface('front', 0, { tex: frameTexture, scale, offset: at, fade: picture });
    const ghost = Math.max(1 - (s - 2 / 3) * 3, now.audio);
    if (ghost > 0.01) surface('edges', 4, { fade: ghost * 0.42 * now.in, lines: true });
    const a = now.audio;
    surface('wave', 2, {
      tex: waveTexture, amp: 1,
      scale: [1, 0.2 + a * 0.62, 1], offset: [(x + 0.42) * (1 - a), -y * (1 - a) + 0.2 * (1 - a), 0]
    });
  }

  let visible = true;
  let last = performance.now();
  let looping = false;
  const settled = () => Math.abs(now.scale - target[0]) + Math.abs(now.picture - target[1]) + Math.abs(now.audio - target[2]) +
    Math.abs(now.yaw - lean.yaw) + Math.abs(now.pitch - lean.pitch) + (1 - now.in) < 0.004;
  const tick = (time) => {
    const k = still ? 1 : 1 - Math.exp(-(time - last) / 130);
    last = time;
    now.scale += (target[0] - now.scale) * k;
    now.picture += (target[1] - now.picture) * k;
    now.audio += (target[2] - now.audio) * k;
    now.yaw += (lean.yaw - now.yaw) * k * 0.6;
    now.pitch += (lean.pitch - now.pitch) * k * 0.6;
    now.in += (1 - now.in) * k * 0.5;
    draw();
    looping = visible && (!video.paused || !settled());
    if (looping) requestAnimationFrame(tick);
  };
  const wake = () => {
    if (looping || !visible) return;
    looping = true;
    last = performance.now();
    requestAnimationFrame(tick);
  };

  let wantsPlay = !still;
  const syncPlayback = () => {
    if (wantsPlay && visible) video.play().then(wake, () => { wantsPlay = false; label(); });
    else video.pause();
    label();
  };
  const label = () => {
    playButton.dataset.state = wantsPlay ? 'playing' : 'paused';
    playButton.setAttribute('aria-label', wantsPlay ? playButton.dataset.pause : playButton.dataset.play);
  };
  playButton.addEventListener('click', () => { wantsPlay = !wantsPlay; syncPlayback(); });

  onMode = (mode) => { target = TARGETS[mode]; wake(); };
  onMode(modes.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.mode);

  range.addEventListener('input', () => { wantsPlay = false; syncPlayback(); seek(Number(range.value)); });

  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, t: video.currentTime, resume: wantsPlay };
    stage.setPointerCapture(e.pointerId);
    wantsPlay = false;
    syncPlayback();
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag) seek(drag.t - (e.clientX - drag.x) / 70);
    if (e.pointerType !== 'mouse' || still) return;
    const box = stage.getBoundingClientRect();
    lean.yaw = ((e.clientX - box.left) / box.width - 0.5) * -0.16;
    lean.pitch = ((e.clientY - box.top) / box.height - 0.5) * 0.12;
    wake();
  });
  const release = () => {
    if (!drag) return;
    wantsPlay = drag.resume;
    drag = null;
    syncPlayback();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => { lean.yaw = lean.pitch = 0; wake(); });

  let inView = true;
  const checkVisible = () => {
    const value = inView && !document.hidden;
    if (value === visible) return;
    visible = value;
    syncPlayback();
    wake();
  };
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; checkVisible(); }).observe(stage);
  document.addEventListener('visibilitychange', checkVisible);
  canvas.addEventListener('webglcontextlost', () => { stage.classList.remove('is-live'); video.pause(); });

  new ResizeObserver(resize).observe(stage);
  seek(HOME_SECOND);
  resize();
  stage.classList.add('is-live');
  panel.classList.add('is-live');
  document.fonts?.load('500 40px "IBM Plex Mono"').then(() => { drawnCode = ''; draw(); });
  syncPlayback();
  wake();
}
