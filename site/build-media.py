"""첫 화면에 쓰는 영상 조각과 시간 단면을 만든다.

원본: Big Buck Bunny (sunflower, 1080p30), (c) 2008 Blender Foundation, CC BY 3.0
https://download.blender.org/demo/movies/BBB/bbb_sunflower_1080p_30fps_normal.mp4.zip

사용법: python site/build-media.py <원본.mp4>   (ffmpeg, numpy, Pillow 필요)
"""
import json, pathlib, subprocess, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "media"
START, SECONDS, FPS, W, H = 5.0, 28.0, 30, 640, 360
cut = ["-ss", str(START), "-t", str(SECONDS), "-i", SRC]
ff = ["ffmpeg", "-v", "error", "-y"]

raw = subprocess.run([*ff, *cut, "-an", "-vf", f"fps={FPS},scale={W}:{H}:flags=lanczos", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], stdout=subprocess.PIPE, check=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
n = len(frames)
# 가로축은 시간. 윗면은 각 프레임의 맨 윗줄, 옆면은 각 프레임의 맨 오른쪽 줄이다.
Image.fromarray(frames[:, 1, :, :].transpose(1, 0, 2)).save(OUT / "slice-top.webp", quality=82, method=6)
Image.fromarray(frames[:, :, W - 2, :].transpose(1, 0, 2)).save(OUT / "slice-side.webp", quality=82, method=6)

pcm = subprocess.run([*ff, *cut, "-vn", "-map", "0:a:0", "-ac", "1", "-ar", "24000", "-f", "s16le", "-"], stdout=subprocess.PIPE, check=True).stdout
audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
step = 24000 // FPS
rms = np.array([np.sqrt(np.mean(audio[i * step:(i + 1) * step] ** 2) + 1e-12) if len(audio) > i * step else 0 for i in range(n)])
level = np.clip((20 * np.log10(rms / rms.max() + 1e-6) + 42) / 42, 0.02, 1)
(OUT / "clip.json").write_text(json.dumps({"start": START, "seconds": n / FPS, "fps": FPS, "level": [round(float(v), 3) for v in level]}, separators=(",", ":")))

scale = ["-an", "-vf", f"fps={FPS},scale={W}:{H}:flags=lanczos", "-pix_fmt", "yuv420p"]
# 끌어서 시간을 옮길 때 바로 반응하도록 키프레임을 1초마다 둔다.
subprocess.run([*ff, *cut, *scale, "-c:v", "libx264", "-preset", "veryslow", "-crf", "33", "-g", "30", "-movflags", "+faststart", str(OUT / "clip.mp4")], check=True)
subprocess.run([*ff, *cut, *scale, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "50", "-g", "30", "-row-mt", "1", "-cpu-used", "2", str(OUT / "clip.webm")], check=True)
print(n, "frames", {p.name: p.stat().st_size for p in OUT.iterdir()})
