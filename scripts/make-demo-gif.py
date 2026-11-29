#!/usr/bin/env python3
"""Turn the frames recorded by tests/e2e/record-demo.spec.ts into the README GIF.

Usage:
    python3 scripts/make-demo-gif.py [frames_dir] [output.gif] [width]

Defaults: test-results/demo-frames, docs/resources/terraForge-quick-demo.gif,
1200 px wide, at most one frame per 120 ms (MIN_FRAME_MS). Needs Pillow (pip install pillow).

Frames are named <index>_<ms since start>.png; each frame is shown until the
next one was taken, so the GIF plays at the speed it was recorded. One palette
is shared by every frame and nothing is dithered, so unchanged areas stay
identical and the GIF stores only what changes from frame to frame.
"""
import os
import sys

from PIL import Image, ImageChops

frames_dir = sys.argv[1] if len(sys.argv) > 1 else "test-results/demo-frames"
out_path = sys.argv[2] if len(sys.argv) > 2 else "docs/resources/terraForge-quick-demo.gif"
width = int(sys.argv[3]) if len(sys.argv) > 3 else 1200

# At most one frame per MIN_FRAME_MS: smoother adds a lot of size for little.
MIN_FRAME_MS = int(os.environ.get("MIN_FRAME_MS", "120"))

names = sorted(f for f in os.listdir(frames_dir) if f.endswith(".png"))
if not names:
    sys.exit(f"no frames in {frames_dir}")
kept: list[str] = []
for n in names:
    t = int(n.split("_")[1].split(".")[0])
    if not kept or t - int(kept[-1].split("_")[1].split(".")[0]) >= MIN_FRAME_MS:
        kept.append(n)
names = kept
times = [int(n.split("_")[1].split(".")[0]) for n in names]


def load(name: str) -> Image.Image:
    im = Image.open(os.path.join(frames_dir, name)).convert("RGB")
    h = round(im.height * width / im.width)
    return im.resize((width, h), Image.LANCZOS)


# A shared palette from a spread of frames, so colours don't shift between them.
# Weighted to the end, where the coloured toolpath is on screen.
sample_idx = sorted({round((i / 23) ** 0.6 * (len(names) - 1)) for i in range(24)})
samples = [load(names[i]) for i in sample_idx]
w, h = samples[0].size
mosaic = Image.new("RGB", (w, h * len(samples)))
for i, s in enumerate(samples):
    mosaic.paste(s, (0, i * h))
palette = mosaic.quantize(colors=255, method=Image.Quantize.FASTOCTREE)

frames: list[Image.Image] = []
durations: list[int] = []
previous = None
for i, name in enumerate(names):
    shown = (times[i + 1] - times[i]) if i + 1 < len(names) else 2500
    q = load(name).quantize(palette=palette, dither=Image.Dither.NONE)
    if previous is not None and ImageChops.difference(q.convert("RGB"), previous).getbbox() is None:
        durations[-1] += shown  # identical: show the last frame for longer
        continue
    frames.append(q)
    durations.append(shown)
    previous = q.convert("RGB")

# GIF delays are in hundredths of a second, and browsers slow anything under 20 ms.
durations = [max(20, round(d / 10) * 10) for d in durations]
frames[0].save(
    out_path,
    save_all=True,
    append_images=frames[1:],
    duration=durations,
    loop=0,
    optimize=False,
    disposal=1,
)
total = sum(durations) / 1000
size = os.path.getsize(out_path) / 1e6
print(f"{out_path}: {len(frames)} frames, {total:.1f} s, {w}x{h}, {size:.1f} MB")
