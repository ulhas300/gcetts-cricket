"""Regenerates icons/<mode>/res/* (Android launcher icons + splash) from assets/*. Needs Pillow: pip install pillow
   usage: python3 tools/make_icons.py"""
from PIL import Image, ImageChops, ImageDraw, ImageFont
import os, shutil

SRC = {'viewer': ('assets/viewer-logo-source.png', None),
       'controller': ('assets/controller-logo-source.jpg', 1295)}   # 1295 = crop off the stock-photo footer bar

def load(path, crop_h):
    im = Image.open(path).convert('RGBA')
    if crop_h: im = im.crop((0, 0, im.width, crop_h))
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
    flat = Image.alpha_composite(bg, im).convert('RGB')
    box = ImageChops.difference(flat, Image.new('RGB', flat.size, (255, 255, 255))).point(lambda v: 255 if v > 12 else 0).getbbox()
    return flat.crop(box)

def canvas(logo, size, frac, bgcolor=(255, 255, 255, 255)):
    c = Image.new('RGBA', (size, size), bgcolor)
    s = size * frac / max(logo.size)
    l = logo.resize((max(1, round(logo.width * s)), max(1, round(logo.height * s))), Image.LANCZOS)
    c.paste(l, ((size - l.width) // 2, (size - l.height) // 2))
    return c

LEG = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
FG  = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}

for mode, (path, ch) in SRC.items():
    logo = load(path, ch)
    root = f'icons/{mode}/res'
    shutil.rmtree(f'icons/{mode}', ignore_errors=True)
    for d in LEG:
        os.makedirs(f'{root}/mipmap-{d}', exist_ok=True)
        sq = canvas(logo, LEG[d] * 4, 0.84).resize((LEG[d], LEG[d]), Image.LANCZOS)
        sq.convert('RGB').save(f'{root}/mipmap-{d}/ic_launcher.png')
        m = Image.new('L', (LEG[d] * 4,) * 2, 0); ImageDraw.Draw(m).ellipse((0, 0, LEG[d] * 4 - 1, LEG[d] * 4 - 1), fill=255)
        rd = canvas(logo, LEG[d] * 4, 0.70); rd.putalpha(m)
        rd.resize((LEG[d], LEG[d]), Image.LANCZOS).save(f'{root}/mipmap-{d}/ic_launcher_round.png')
        canvas(logo, FG[d] * 2, 0.60).resize((FG[d], FG[d]), Image.LANCZOS).save(f'{root}/mipmap-{d}/ic_launcher_foreground.png')
    os.makedirs(f'{root}/values', exist_ok=True)
    open(f'{root}/values/cricket_icon_bg.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="cricket_icon_bg">#FFFFFF</color>\n</resources>\n')
    os.makedirs(f'{root}/mipmap-anydpi-v26', exist_ok=True)
    ad = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/cricket_icon_bg"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n'
    for n in ('ic_launcher.xml', 'ic_launcher_round.xml'): open(f'{root}/mipmap-anydpi-v26/{n}', 'w').write(ad)
    os.makedirs(f'icons/{mode}/web', exist_ok=True)
    for name, z in (('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512), ('favicon.png', 64)):
        canvas(logo, z * 4, 0.84).resize((z, z), Image.LANCZOS).convert('RGB').save(f'icons/{mode}/web/{name}')
    sp = canvas(logo, 2000, 0.30)
    dr = ImageDraw.Draw(sp)
    def font(sz):
        for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'):
            if os.path.exists(f): return ImageFont.truetype(f, sz)
        return ImageFont.load_default()
    for txt, sz, y, col in (('GCETTS Cricket', 110, 1330, (15, 90, 58)), ('1st Year', 70, 1460, (95, 99, 104)), ('By Ulhas Mondal', 64, 1560, (26, 115, 232))):
        f = font(sz); w = dr.textlength(txt, font=f); dr.text(((2000 - w) / 2, y), txt, font=f, fill=col)
    sp.convert('RGB').save(f'icons/{mode}/splash.png')
    canvas(logo, 1024, 0.84).convert('RGB').save(f'icons/{mode}/icon-1024.png')
    print(mode, logo.size)
