"""앱 아이콘·아이폰 시작 이미지 생성. 실행: python3 scripts/make_assets.py
원본: assets-src/chorong-cutout.png (배경 지운 초롱이 사진)
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public'
BIRD = Image.open(ROOT / 'assets-src' / 'chorong-cutout.png').convert('RGBA')

BG_TOP = (255, 233, 241)
BG_BOTTOM = (255, 205, 224)
CREAM = (255, 246, 249)
PINK = (255, 107, 158)
LINE = (255, 184, 207)


def heart_points(cx, cy, w, n=240):
    """하트 곡선 점 목록. w = 하트 폭"""
    s = w / 34
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * s, cy - y * s))
    return pts


def vertical_blend(size, top, bottom):
    w, h = size
    grad = Image.new('RGB', (1, h))
    for y in range(h):
        k = y / max(1, h - 1)
        grad.putpixel((0, y), tuple(round(top[i] + (bottom[i] - top[i]) * k) for i in range(3)))
    return grad.resize((w, h))


def dots(img, step, r, color=(255, 255, 255, 120)):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    w, h = img.size
    for j, y in enumerate(range(step // 2, h, step)):
        off = step // 2 if j % 2 else 0
        for x in range(off, w + step, step):
            d.ellipse((x - r, y - r, x + r, y + r), fill=color)
    img.alpha_composite(layer)


def soft_shadow(img, shape_pts, offset, blur, color):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).polygon([(x + offset[0], y + offset[1]) for x, y in shape_pts], fill=color)
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(blur)))


def small_heart(img, cx, cy, w, fill, angle=0):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    pts = heart_points(cx, cy, w)
    if angle:
        a = math.radians(angle)
        pts = [(cx + (x - cx) * math.cos(a) - (y - cy) * math.sin(a), cy + (x - cx) * math.sin(a) + (y - cy) * math.cos(a)) for x, y in pts]
    d = ImageDraw.Draw(layer)
    d.polygon(pts, fill=fill, outline=(255, 255, 255, 255), width=max(2, int(w / 10)))
    img.alpha_composite(layer)


def tape(img, cx, cy, w, h, angle, color):
    layer = Image.new('RGBA', (w, h), color)
    d = ImageDraw.Draw(layer)
    for x in range(-h, w, h // 2):
        d.polygon([(x, h), (x + h // 4, h), (x + h // 4 + h, 0), (x + h, 0)], fill=(255, 255, 255, 90))
    layer = layer.rotate(angle, expand=True, resample=Image.BICUBIC)
    img.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)))


def leaf(img, cx, cy, size, angle):
    """연두 깃털"""
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((size * 0.32, 0, size * 0.68, size), fill=(189, 235, 201, 255), outline=(255, 255, 255, 255), width=max(2, size // 14))
    d.line((size / 2, size * 0.12, size / 2, size * 0.98), fill=(110, 190, 140, 255), width=max(2, size // 18))
    layer = layer.rotate(angle, expand=True, resample=Image.BICUBIC)
    img.alpha_composite(layer, (int(cx - layer.width / 2), int(cy - layer.height / 2)))


def icon(size, content_scale=1.0):
    S = size * 2  # 2배로 그린 뒤 줄여서 계단 현상 제거
    img = vertical_blend((S, S), BG_TOP, BG_BOTTOM).convert('RGBA')
    dots(img, int(S / 11), max(2, int(S / 150)))
    k = content_scale
    c = S / 2
    def p(v):  # 중심 기준 비율 → 좌표
        return c + (v - 0.5) * S * k

    hw = S * 0.86 * k
    hcx, hcy = c, p(0.55)
    heart = heart_points(hcx, hcy, hw)
    soft_shadow(img, heart, (0, S * 0.02 * k), S * 0.025 * k, (227, 75, 129, 70))
    d = ImageDraw.Draw(img)
    d.polygon(heart, fill=(255, 255, 255, 255))
    d.line(heart + [heart[0]], fill=LINE + (255,), width=max(2, int(S * 0.012 * k)), joint='curve')

    tape(img, p(0.22), p(0.25), int(S * 0.24 * k), int(S * 0.07 * k), 28, (255, 201, 219, 235))

    bh = int(S * 0.63 * k)
    bird = BIRD.resize((round(BIRD.width * bh / BIRD.height), bh), Image.LANCZOS)
    # 새 아래 그림자
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse((p(0.36), p(0.83), p(0.62), p(0.88)), fill=(227, 75, 129, 60))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(S * 0.012 * k)))
    img.alpha_composite(bird, (int(p(0.52) - bird.width / 2), int(p(0.86) - bh)))

    small_heart(img, p(0.80), p(0.20), S * 0.13 * k, PINK + (255,), -14)
    small_heart(img, p(0.89), p(0.36), S * 0.07 * k, (255, 168, 197, 255), 12)
    leaf(img, p(0.15), p(0.70), int(S * 0.12 * k), 35)
    return img.resize((size, size), Image.LANCZOS).convert('RGB')


def make_splash(pw, ph, ratio):
    w, h = pw * ratio, ph * ratio
    img = Image.new('RGBA', (w, h), CREAM + (255,))
    dots(img, 18 * ratio, max(1, round(1.2 * ratio)), (255, 143, 182, 42))
    hw = min(pw * 0.62, 260) * ratio  # index.html 스플래시와 같은 크기
    heart = heart_points(w / 2, h * 0.44, hw)
    soft_shadow(img, heart, (0, 8 * ratio), 12 * ratio, (255, 125, 168, 46))
    d = ImageDraw.Draw(img)
    d.polygon(heart, fill=(255, 255, 255, 255))
    d.line(heart + [heart[0]], fill=(255, 217, 230, 255), width=max(2, round(2 * ratio)), joint='curve')
    return img.convert('RGB')


DEVICES = [
    (440, 956, 3), (430, 932, 3), (402, 874, 3), (393, 852, 3), (390, 844, 3),
    (428, 926, 3), (375, 812, 3), (414, 896, 3), (414, 896, 2), (375, 667, 2),
]


def main():
    (PUBLIC / 'icons').mkdir(exist_ok=True)
    (PUBLIC / 'splash').mkdir(exist_ok=True)
    big = icon(1024)
    big.save(ROOT / 'assets-src' / 'icon-1024.png')
    for s, name in [(512, 'icons/icon-512.png'), (192, 'icons/icon-192.png'), (32, 'icons/favicon-32.png'), (180, 'apple-touch-icon.png')]:
        (big if s == 1024 else icon(s)).save(PUBLIC / name, optimize=True)
    icon(512, content_scale=0.8).save(PUBLIC / 'icons/icon-512-maskable.png', optimize=True)
    icon(64).save(PUBLIC / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    links = []
    for pw, ph, r in DEVICES:
        name = f'splash/splash-{pw}x{ph}@{r}x.png'
        make_splash(pw, ph, r).save(PUBLIC / name, optimize=True)
        links.append(
            f'<link rel="apple-touch-startup-image" href="/{name}" media="(device-width: {pw}px) and (device-height: {ph}px) '
            f'and (-webkit-device-pixel-ratio: {r}) and (orientation: portrait)" />'
        )
    (ROOT / 'assets-src' / 'splash-links.html').write_text('\n'.join(links) + '\n')
    print('완료: 아이콘 6종, 시작 이미지', len(DEVICES), '장')


if __name__ == '__main__':
    main()
