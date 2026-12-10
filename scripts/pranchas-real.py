"""Monta pranchas a partir das capturas reais, sem alterar o conteúdo de cada quadro."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import sys
import shutil

folder = Path(sys.argv[1])
raw = Path(sys.argv[2])
raw.mkdir(parents=True, exist_ok=True)
font_path = Path('C:/Windows/Fonts/segoeui.ttf')
font = ImageFont.truetype(str(font_path), 21) if font_path.exists() else ImageFont.load_default(size=21)
names = [('holanda', 'Holanda Dourada'), ('egito', 'Egito'), ('oriental', 'Oriente'), ('brasil', 'Brasil'), ('inverno', 'Inverno Nórdico'), ('chamonix', 'Alpes'), ('provenca', 'Provença'), ('novainglaterra', 'Nova Inglaterra'), ('capadocia', 'Capadócia')]
for file in folder.glob('*.jpg'):
    if file.name.startswith('prancha-'):
        continue
    image = Image.open(file)
    if max(image.size) > 1600:
        shutil.copy2(file, raw / file.name)
        image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        image.save(file, quality=93)

for time, label in [('day', 'Dia'), ('night', 'Noite')]:
    if not (folder / f'r3-holanda-{time}.jpg').exists():
        continue
    board = Image.new('RGB', (1599, 1026), '#e9e4d9')
    draw = ImageDraw.Draw(board)
    for i, (theme, name) in enumerate(names):
        file = folder / f'r3-{theme}-{time}.jpg'
        if not file.exists():
            continue
        image = Image.open(file).resize((533, 300), Image.Resampling.LANCZOS)
        x, y = (i % 3) * 533, (i // 3) * 342
        draw.text((x + 10, y + 8), f'{name} · {label}', font=font, fill='#24383f')
        board.paste(image, (x, y + 39))
    board.save(folder / f'prancha-{time}.jpg', quality=94)

for scene in ['noite-panorama', 'noite-vila', 'noite-rasante', 'dia-vila', 'noite-ultra', 'noite-webgl']:
    before, after = folder / f'antes-{scene}.jpg', folder / f'depois-{scene}.jpg'
    if not before.exists() or not after.exists():
        continue
    board = Image.new('RGB', (1600, 490), '#e9e4d9')
    draw = ImageDraw.Draw(board)
    for x, file, label in [(0, before, 'Luz anterior · diorama'), (800, after, 'Luz atual · #206')]:
        draw.text((x + 12, 8), label, font=font, fill='#24383f')
        board.paste(Image.open(file).resize((800, 450), Image.Resampling.LANCZOS), (x, 40))
    board.save(folder / f'prancha-{scene}.jpg', quality=94)
