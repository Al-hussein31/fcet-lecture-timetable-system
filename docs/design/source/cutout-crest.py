# Cut the crest out of its dark mockup background: flood-fill "dark, grey" pixels from the crop edges.
import sys
from collections import deque
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB").crop((300, 200, 960, 780))
w, h = im.size; px = im.load()
def bg(p):
    r, g, b = p; mx, mn = max(p), min(p)
    return mx < 120 and (mx - mn) < 40
mask = Image.new("L", (w, h), 255); m = mask.load()
q = deque([(x, 0) for x in range(w)] + [(x, h-1) for x in range(w)] + [(0, y) for y in range(h)] + [(w-1, y) for y in range(h)])
seen = set()
while q:
    x, y = q.popleft()
    if (x, y) in seen or not (0 <= x < w and 0 <= y < h): continue
    seen.add((x, y))
    if not bg(px[x, y]): continue
    m[x, y] = 0
    q.extend([(x+1, y), (x-1, y), (x, y+1), (x, y-1)])
mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
rgba = im.convert("RGBA"); rgba.putalpha(mask)
rgba = rgba.crop(rgba.getbbox())
rgba.save(out); print(rgba.size)
# preview on white and on navy
for name, col in (("white", (255,255,255)), ("navy", (24,40,71))):
    bgim = Image.new("RGBA", rgba.size, col + (255,)); bgim.alpha_composite(rgba)
    bgim.convert("RGB").save(out.replace(".png", f"-on-{name}.png"))
