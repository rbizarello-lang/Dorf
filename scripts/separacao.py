# Conta da separação ilha × entorno para scripts/separacao.mjs: L* médio (CIELAB, D65) dentro e fora da máscara da ilha.
# Uso: python3 -I scripts/separacao.py <captura.png> <cantos.json> <densidade>
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ANEL = 6  # px CSS em volta da ilha que não contam para nenhum dos dois lados

png, js, dsf = sys.argv[1], sys.argv[2], float(sys.argv[3])
img = np.asarray(Image.open(png).convert('RGB'), dtype=np.float64) / 255.0
h, w = img.shape[:2]
lin = np.where(img <= 0.04045, img / 12.92, ((img + 0.055) / 1.055) ** 2.4)
y = lin @ np.array([0.2126, 0.7152, 0.0722])
f = np.where(y > (6 / 29) ** 3, np.cbrt(y), y / (3 * (6 / 29) ** 2) + 4 / 29)
L = 116 * f - 16

mask = Image.new('L', (w, h), 0)
draw = ImageDraw.Draw(mask)
for hexa in json.load(open(js))['isle']:
    draw.polygon([(x * dsf, yy * dsf) for x, yy in hexa], fill=255)
ring = int(round(ANEL * dsf)) * 2 + 1
inner = np.asarray(mask.filter(ImageFilter.MinFilter(ring))) > 0
outer = np.asarray(mask.filter(ImageFilter.MaxFilter(ring))) == 0
isle, around = float(L[inner].mean()), float(L[outer].mean())
print(json.dumps({'isle': isle, 'around': around, 'sep': isle - around, 'isleShare': float(inner.mean())}))
