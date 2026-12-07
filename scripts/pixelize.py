"""Turn a generated "pixel-art style" image into real pixel art on an exact grid.

Each output pixel is the median colour of the centre of its cell in the source (so soft edges
and JPEG-like noise between cells are ignored), then the image is reduced to a fixed palette
without dithering.

    python scripts/pixelize.py art/source/room-ai.png out.png --size 256x144 --colors 64

Used for the room and the house (sources in art/source/, generated with Antigravity's
image-generator from art/source/style-reference.png). After pixelizing, the result was edited
(wallpaper, floor planks, clock without hands) and split into layers in art/*.aseprite, which
is the source of truth; do not overwrite those files from this script.
"""
import argparse

import numpy as np
from PIL import Image


def pixelize(path, gw, gh, colors):
    src = np.asarray(Image.open(path).convert('RGB'))
    h, w = src.shape[:2]
    out = np.zeros((gh, gw, 3), dtype=np.uint8)
    sx, sy = w / gw, h / gh
    for j in range(gh):
        for i in range(gw):
            x0, x1 = int(i * sx), max(int(i * sx) + 1, int((i + 1) * sx))
            y0, y1 = int(j * sy), max(int(j * sy) + 1, int((j + 1) * sy))
            cx0, cx1 = x0 + (x1 - x0) // 4, max(x0 + (x1 - x0) // 4 + 1, x1 - (x1 - x0) // 4)
            cy0, cy1 = y0 + (y1 - y0) // 4, max(y0 + (y1 - y0) // 4 + 1, y1 - (y1 - y0) // 4)
            out[j, i] = np.median(src[cy0:cy1, cx0:cx1].reshape(-1, 3), axis=0)
    img = Image.fromarray(out)
    return img.quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--size', default='256x144')
    ap.add_argument('--colors', type=int, default=64)
    a = ap.parse_args()
    gw, gh = map(int, a.size.lower().split('x'))
    pixelize(a.src, gw, gh, a.colors).save(a.out)
    print('saved', a.out)
