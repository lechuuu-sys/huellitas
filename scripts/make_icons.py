"""Genera los iconos PNG de la PWA (huella estilizada) sin dependencias externas salvo Pillow."""
from PIL import Image, ImageDraw
import os, sys
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'public')
def icon(size, rounded=True):
    S = 4; n = size * S
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    k = n / 512
    if rounded: d.rounded_rectangle([0, 0, n, n], radius=int(112 * k), fill='#9CAF88')
    else: d.rectangle([0, 0, n, n], fill='#9CAF88')
    cream = '#FBF5E6'
    def ell(cx, cy, rx, ry): d.ellipse([(cx - rx) * k, (cy - ry) * k, (cx + rx) * k, (cy + ry) * k], fill=cream)
    ell(256, 318, 92, 78); ell(142, 226, 40, 50); ell(214, 158, 40, 52); ell(298, 158, 40, 52); ell(370, 226, 40, 50)
    d.ellipse([(256 - 26) * k, (300) * k, (256 + 26) * k, (352) * k], fill='#D98E6A')
    return im.resize((size, size), Image.LANCZOS)
icon(192).save(os.path.join(out, 'icon-192.png'))
icon(512).save(os.path.join(out, 'icon-512.png'))
icon(180, rounded=False).convert('RGB').save(os.path.join(out, 'apple-touch-icon.png'))
print('iconos generados')
