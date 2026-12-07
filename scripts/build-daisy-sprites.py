"""Build public/game/daisy.png from the 3x-upscaled source sprites.

Frames (each 32x43 after scaling): 0 idle, 1 blink, 2-5 munch, 6 happy (eyes closed), 7-10 running.
Run: python scripts/build-daisy-sprites.py
"""
from PIL import Image, ImageDraw

SRC_IDLE = 'public/pixel-assets/daisy_hamster.png'
SRC_MUNCH = 'Assets/munching_hamster_chesse.gif'
SCALE = 3
CROP = (12, 4, 52, 58)  # native-pixel box that holds the hamster in every frame
CROP_W, CROP_H = CROP[2] - CROP[0], CROP[3] - CROP[1]


def native(img):
    img = img.convert('RGBA')
    px = img.load()
    out = Image.new('RGBA', (img.width // SCALE, img.height // SCALE))
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x * SCALE + 1, y * SCALE + 1]
            # drop the soft ground shadow (semi-transparent); the scene draws its own
            shadow = abs(r - 214) < 12 and abs(g - 198) < 14 and abs(b - 192) < 12  # opaque GIF shadow
            out.putpixel((x, y), (r, g, b, 255) if a > 200 and not shadow else (0, 0, 0, 0))
    return out.crop(CROP)


def lum(c):
    return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]


def eye_boxes(frame):
    """Find the two eyes: dark opaque pixels in the upper face area."""
    px = frame.load()
    pts = [(x, y) for y in range(12, 26) for x in range(4, 30)
           if px[x, y][3] and lum(px[x, y]) < 60]
    left = [p for p in pts if p[0] < 16]
    right = [p for p in pts if p[0] >= 16]
    box = lambda ps: (min(p[0] for p in ps), min(p[1] for p in ps), max(p[0] for p in ps), max(p[1] for p in ps))
    return [box(left), box(right)]


def close_eyes(frame, happy=False):
    f = frame.copy()
    px = f.load()
    for (x0, y0, x1, y1) in eye_boxes(frame):
        fur = px[x0, y0 - 2]
        for y in range(y0 - 1, y1 + 2):
            for x in range(x0 - 1, x1 + 2):
                c = px[x, y]
                if c[3] and (lum(c) < 60 or (c[0] > 200 and c[1] > 200 and c[2] > 200) or abs(c[0]-c[2]) < 25 and lum(c) < 140):
                    px[x, y] = fur
        ink = (43, 26, 22, 255)
        mid = (y0 + y1) // 2 + 1
        if happy:  # ^ ^
            cx = (x0 + x1) // 2
            for dx in range(-2, 3):
                px[cx + dx, mid - (2 - abs(dx)) // 1 + 1] = ink
        else:
            for x in range(x0, x1 + 1):
                px[x, mid] = ink
    return f


idle = native(Image.open(SRC_IDLE))
frames = [idle, close_eyes(idle)]
gif = Image.open(SRC_MUNCH)
for i in range(gif.n_frames):
    gif.seek(i)
    frames.append(native(gif.copy()))
frames.append(close_eyes(idle, happy=True))

# The room is 256x144, so Daisy is scaled to 32x43 to match its pixel size.
OUT_W, OUT_H = 32, 43


def scaled(frame):
    small = frame.resize((OUT_W, OUT_H), Image.BOX)
    px = small.load()
    for y in range(OUT_H):
        for x in range(OUT_W):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a > 110 else (0, 0, 0, 0)
    return small


def wheel_stride(base, step):
    """Keep the original face, free the forepaws and roll her hips over each planted foot."""
    pose = Image.new('RGBA', base.size)
    body = base.copy()
    ink = ImageDraw.Draw(body)
    # Paint the cream bib behind the biscuit, using her own belly and muzzle colours.
    ink.polygon([(8,22),(14,22),(16,25),(17,28),(15,31),(12,33),(8,32),(7,28)],
                fill=base.getpixel((13,34)))
    ink.line([(8,23),(8,26),(7,28)], fill=base.getpixel((9,34)))
    ink.line([(10,22),(13,22)], fill=base.getpixel((14,21)))
    lx, ly, rx, ry = [(-4,0,2,-2), (-1,-2,3,0), (3,-2,-4,0), (2,0,-1,-2)][step]
    for y in range(39):
        lean = -2 if y < 24 else round(-2 + (y - 24) / 4)
        pose.alpha_composite(body.crop((0,y,OUT_W,y+1)), (lean,y+1))
    # Two little bent forelegs tuck or reach on opposing half strides.
    reach = [-2, 0, 2, 0][step]
    ink = ImageDraw.Draw(pose)
    for x,y,k in [(5,28,reach),(16,29,-reach)]:
        ink.line([(x+2,y-2),(x+1,y),(x-1+k,y+1)], fill='#9d6249', width=3)
        ink.line([(x,y),(x-2+k,y+1)], fill='#df9b87', width=2)
        ink.point((x-2+k,y),fill='#f2bc9e')
    for left, right, dx, dy in [(0, 14, lx, ly), (14, OUT_W, rx, ry)]:
        heel = 10 if left == 0 else 21
        ink.line([(heel+1,37),(heel+dx,39+dy)], fill='#9e684e', width=3)
        paw = base.crop((left, 39, right, OUT_H))
        pose.alpha_composite(paw, (left + dx, 39 + dy))
    return pose


poses = [scaled(frame) for frame in frames]
poses.extend(wheel_stride(poses[0], step) for step in range(4))
sheet = Image.new('RGBA', (OUT_W * len(poses), OUT_H))
for i, pose in enumerate(poses):
    sheet.paste(pose, (i * OUT_W, 0))
sheet.save('public/game/daisy.png', optimize=True)
print('frames', len(poses), 'size', CROP_W, CROP_H, 'eyes', eye_boxes(idle))

# portrait for the dialogue box and panels: head and shoulders
idle.crop((0, 2, CROP_W, 2 + 40)).save('public/game/daisy-face.png', optimize=True)
