"""Maquetes A7, segunda coleção. Executar com blender -b --factory-startup -P paisagens.py.
Medidas finais no espaço do mundo. Eixo vertical Z. Frente em -Y.
Malhas de perto e de longe, com a escala definida na tabela de marcos.
"""

import json
import math

from hashlib import sha256
from math import pi, sin, cos
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

# As medidas são as da segunda coleção (A6 em e8b6d6d). Não dependem do jogo instalado.
HOUSE = {
    "egito": 0.5023200091123581,
    "brasil": 0.55473601770401,
    "chamonix": 0.6220671665668488,
    "oriental": 0.5534255955219269,
    "provenca": 0.6115200026035309,
    "novainglaterra": 0.6289919729232789,
}
if not bpy.app.background:
    raise RuntimeError("Execute com blender -b --factory-startup para preservar a cena aberta.")
out = Path(__file__).resolve().parents[2] / ".cache" / "paisagens-a7"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
near = True
gold = "dca846"
pale = "ffe4a0"
ink = "282734"
dark = "3d3031"
wood = "734332"
oak = "a56137"
snow = "e4f0ef"
cream = "ffedcc"
stone = "d6ba8e"
trim = "f5dba4"
red = "ae492b"
brick = "ae563b"
slate = "3c4857"
teal = "347274"
green = "285048"
blue = "346389"
glow = "ffcc70"


def linear(h):
    return [((c / 255 + 0.055) / 1.055) ** 2.4 if c > 10 else c / 3294.6 for c in bytes.fromhex(h)]


def face(v, c):
    ids = []
    for p in v:
        k = tuple(round(x, 6) for x in p)
        if k not in cache:
            cache[k] = len(verts)
            verts.append(k)
        if cache[k] not in ids:
            ids.append(cache[k])
    if len(ids) >= 3:
        faces.append(ids)
        colors.append(c)


def skin(rings, cs, caps=True):
    if isinstance(cs, str):
        cs = [cs]
    if caps:
        face(rings[0][::-1], cs[0])
        face(rings[-1], cs[-1])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for j in range(len(a)):
            face([a[j - 1], a[j], b[j], b[j - 1]], cs[min(i, len(cs) - 1)])


def turn(p, a, x, y):
    u, v, z = p
    return (x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z)


def rect(x, y, z, w, d, h, c, b=0, a=0):
    if b and near:
        b = min(w * 0.24, d * 0.24, b)
        p = [
            (-w / 2 + b, -d / 2),
            (w / 2 - b, -d / 2),
            (w / 2, -d / 2 + b),
            (w / 2, d / 2 - b),
            (w / 2 - b, d / 2),
            (-w / 2 + b, d / 2),
            (-w / 2, d / 2 - b),
            (-w / 2, -d / 2 + b),
        ]
    else:
        p = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    skin([[turn((u, v, t), a, x, y) for u, v in p] for t in [z, z + h]], c)


def lathe(x, y, profile, c, n=8, aspect=1, rot=0):
    skin(
        [
            [
                (x + r * cos(a), y + aspect * r * sin(a), z)
                for a in (rot + 2 * pi * (i + 0.5) / n for i in range(n))
            ]
            for z, r in profile
        ],
        c,
    )


def post(x, y, z, h, r, c, n=6):
    lathe(x, y, [(z, r), (z + h, r)], c, n)


def rod(p, q, w, c, w2=None, n=4):
    d = (Vector(q) - Vector(p)).normalized()
    u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.94 else Vector((0, 1, 0))).normalized()
    v = d.cross(u)
    skin(
        [
            [Vector(t) + r * (u * cos(a) + v * sin(a)) for a in (2 * pi * (i + 0.5) / n for i in range(n))]
            for t, r in [(p, w), (q, w if w2 is None else w2)]
        ],
        c,
    )


def hip(x, y, z, w, d, h, t, cs, curve=False, flare=0):
    rings = []
    for s in [0, 0.12, 0.53, 1] if curve and near else [0, 1]:
        W = (1 - s) * w / 2 + s * t / 2
        D = (1 - s) * d / 2 + s * (max(0.001, (d - w + t) / 2))
        if t == 0 and d < w:
            D = (1 - s) * d / 2
        a = z + h * (s**1.32 if curve else s)
        rings.append(
            [
                (x + xx * W, y + yy * D, a + (1 - s) ** 6 * flare * abs(yy))
                for xx, yy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
            ]
        )
    skin(rings, cs)


def gable(x, y, z, w, d, h, c, edge, axis=0):
    # Cumeeira, testeiras e as duas águas do telhado.
    for j in [-1, 1]:

        def p(u, v, f):
            return turn((u, v, f), axis, x, y)

        skin(
            [
                [p(u, -d / 2, k), p(u, d / 2, k), p(u, d / 2, k + 0.19), p(u, -d / 2, k + 0.19)]
                for u, k in [(0, z + h), (j * w / 2, z)]
            ],
            c,
        )
        if near:
            rod(p(j * w / 2, -d / 2 - 0.04, z), p(0, -d / 2 - 0.04, z + h), 0.125, edge)
    if near:
        rod(p(0, -d / 2 - 0.13, z + h + 0.16), p(0, d / 2 + 0.13, z + h + 0.16), 0.144, edge)


def endwall(x, y, z, w, d, h, c, a=0):
    skin(
        [
            [turn((u, v, t), a, x, y) for u, t in [(-w / 2, z), (w / 2, z), (0, z + h)]]
            for v in [-d / 2, d / 2]
        ],
        c,
    )


def arch(x, y, z, r, h, c, a=0, depth=0.10):
    # O vão é de arco pleno, com a face da frente avançando para fora da fachada.
    n = 8 if near else 4
    path = [(-r, 0), (r, 0)] + [(r * cos(i * pi / n), h - r + r * sin(i * pi / n)) for i in range(n + 1)]
    skin([[turn((u, v, z + t), a, x, y) for u, t in path] for v in [0, -depth]], c)


def window(x, y, z, w, h, frame=cream, a=0, lit=glow):
    if near:
        arch(x, y, z, w / 2 + 0.1, h + 0.16, frame, a, 0.11)
        arch(x, y, z + 0.1, w / 2, h - 0.04, lit, a, 0.17)
        if w > 0.47:
            X, Y, _ = turn((0, -0.19, 0), a, x, y)
            rect(X, Y, z + 0.1, 0.064, 0.06, h - 0.08, frame, 0, a)
            rect(X, Y, z + h * 0.63, w, 0.062, 0.07, frame, 0, a)
    else:
        rect(x, y, z, w, 0.16, h, lit, 0, a)


def door(x, y, z, w, h, frame):
    if not near:
        rect(x, y - 0.03, z, w, 0.24, h, dark)
        return
    arch(x, y, z, w / 2 + 0.22, h + 0.28, frame, 0, 0.16)
    arch(x, y, z, w / 2, h, dark, 0, 0.21)
    if near:
        arch(x, y - 0.2, z, w * 0.39, h - 0.15, wood, 0, 0.06)
        rect(x, y - 0.27, z, 0.055, 0.04, h - 0.17, dark)
        for t in [0.3, 1.12]:
            rect(x, y - 0.29, z + t, w * 0.65, 0.03, 0.055, gold)
        rect(x, y - 0.33, z - 0.03, w + 0.64, 0.68, 0.14, stone, 0.06)


def cross(x, y, z, k, c=gold):
    rect(x, y, z, 0.13 * k, 0.13 * k, 1.12 * k, c)
    rect(x, y, z + 0.69 * k, 0.75 * k, 0.13 * k, 0.12 * k, c)


def ball(x, y, z, r, c):
    lathe(
        x,
        y,
        [(z - r, 0), (z - 0.51 * r, 0.86 * r), (z, r), (z + 0.51 * r, 0.86 * r), (z + r, 0)],
        c,
        8 if near else 5,
    )


sand = "e6bd80"
alabaster = "fff3d7"
lapis = "244b79"
ochre = "b67944"
cal = "f9efda"
tile = "b8472c"
basalt = "64606a"
cobalt = "2f6687"
copper = "41827c"
lacquer = "b33521"
bark = "513637"
roof = "39445a"


def taper(x, y, levels, colors):
    skin(
        [
            [(x + u * w / 2, y + v * d / 2, z) for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
            for z, w, d in levels
        ],
        colors,
    )


def disk(x, y, z, r, c, d=0.07, n=12):
    rod((x, y, z), (x, y - d, z), r, c, n=n if near else 6)


def wing(y, z, w):
    for s in [-1, 1]:
        skin(
            [
                [
                    (x * s * w, Y, z + h * w)
                    for x, h in [(0.1, 0), (0.5, 0.064), (0.48, 0.013), (0.28, -0.032), (0.07, -0.053)]
                ]
                for Y in [y, y - 0.065]
            ],
            lapis,
        )
        if near:
            for i in range(7):
                x = 0.106 + i * 0.052
                rod(
                    (x * s * w, y - 0.08, z + w * (0.074 * x - 0.047)),
                    ((x + 0.017) * s * w, y - 0.08, z + w * (0.151 * x - 0.03)),
                    0.035,
                    gold,
                )
    disk(0, y - 0.05, z, w * 0.099, gold)
    if near:
        disk(0, y - 0.12, z, w * 0.071, tile)


def papyrus(x, y, z, h):
    lathe(
        x,
        y,
        [
            (z, 0.34),
            (z + 0.18, 0.33),
            (z + 0.27, 0.25),
            (z + h - 0.66, 0.19),
            (z + h - 0.42, 0.25),
            (z + h - 0.19, 0.38),
            (z + h, 0.38),
        ],
        [stone, cream, sand, lapis, teal, gold],
        8,
    )


def pilone():
    # Portal vazado para o lintel projetar sombra sobre a soleira.
    for s in [-1, 1]:
        x = s * 2.42
        taper(
            x,
            -0.51,
            [
                (0, 3.44, 2.81),
                (0.42, 3.37, 2.72),
                (6.12, 2.68, 1.94),
                (6.28, 2.74, 2.02),
                (6.64, 3.12, 2.4),
                (6.8, 3.12, 2.4),
            ],
            [ochre, sand, lapis, trim, ochre],
        )
        if near:
            for k in [-1, 1]:
                rod((x + k * 1.69, -1.9, 0.34), (x + k * 1.34, -1.49, 6.13), 0.098, trim, n=6)
            for j in range(7):
                rect(x + (j - 3) * 0.379, -1.55, 5.57, 0.265, 0.075, 0.37, lapis if j % 2 else teal)
            for j in range(2):
                z = 1.47 + j * 1.87
                for k in range(2):
                    X = x + (k - 0.5) * 0.88
                    for a in [-1, 1]:
                        rod(
                            (X, -1.884 + z * 0.069, z),
                            (X + 0.28 * a, -1.88 + z * 0.069, z + 0.79),
                            0.076,
                            ochre,
                        )
                    disk(X, -1.83 + z * 0.069, z + 0.95, 0.175, ochre)
        # Cada obelisco tem base larga e piramídio dourado.
        X = 1.49 * s
        rect(X, -2.81, 0, 0.94, 0.99, 0.48, ochre, 0.08)
        taper(X, -2.81, [(0.48, 0.664, 0.664), (7.17, 0.39, 0.39), (7.88, 0, 0)], [stone, gold])
        if near:
            for j in range(8):
                z = 1.02 + 0.73 * j
                rect(X, -3.16 + 0.02 * z, z, 0.138, 0.038, 0.27, ochre)
        X = 3.26 * s
        post(X, -2.02, 0, 8.49, 0.073, wood, 5 if near else 4)
        if near:
            ball(X, -2.02, 8.52, 0.125, gold)
        skin(
            [
                [(X + s * u, v - 2.02, t) for u, v in [(0, 0), (0.43, 0.14), (0.91, -0.03), (1.27, 0.12)]]
                for t in [7.4, 8.28]
            ],
            lapis,
            False,
        )
        if near:
            for t in [7.45, 8.22]:
                rod((X, -2.04, t), (X + s * 0.43, -1.91, t), 0.045, gold)
                rod((X + s * 0.43, -1.91, t), (X + s * 0.91, -2.07, t), 0.045, gold)
        rect(3.57 * s, 1.94, 0, 0.43, 3.95, 3.36 if near else 2.28, stone)
        for j in range(3):
            if near:
                papyrus(2.75 * s, 1.04 + j * 1.14, 0, 3.46)
        rect(2.91 * s, 2.04, 3.32 if near else 2.24, 1.66, 3.73, 0.3, sand)
    rect(0, 3.75, 0, 7.1, 0.41, 2.34, sand)
    if near:
        rect(0, 3.75, 2.29, 7.17, 0.53, 0.22, trim)
        for s in [-1, 1]:
            for i in range(3):
                rect(s * (2.1 + i * 0.49), 3.96, 0.14, 0.21, 0.14, 1.98, ochre)
        rect(0, 2.85, 3.81, 3.53, 1.96, 0.21, lapis)
        rect(0, 2.85, 4.02, 3.71, 2.09, 0.19, sand)
        disk(0, 3.71, 3.19, 0.35, gold, -0.13)
        for s in [-1, 1]:
            rect(s * 3.81, 1.94, 2.94, 0.1, 3.6, 0.2, lapis)
            for i in range(4):
                rect(s * 3.81, 0.59 + i * 0.9, 0.14, 0.13, 0.26, 2.6, ochre)
            for z in [2.6, 4.3]:
                rect(s * (4.08 - 0.06 * z), -0.51, z, 0.16, 0.24, 0.62, ink)
            rect(s * 2.42, 0.5, 4.7, 0.24, 0.16, 0.62, ink)
    rect(0, 2.85, 0, 3.41, 1.78, 3.91, stone, 0.1)
    rect(0, 1.93, 0, 1.41, 0.18, 2.69, ink)
    rect(0, 1.81, 0.04, 0.84, 0.1, 2.2, glow)
    for s in [-1, 1]:
        rect(0.92 * s, -0.8, 0, 0.42, 2.41, 4.24, trim)
        # Ombreira de pedra escura para a passagem não sumir no tom de areia.
        rect(0.717 * s, -0.8, 0.04, 0.063, 2.38, 4.03, "805339")
        rect(0.92 * s, -2.17, 1.96, 0.38, 0.41, 0.14, lapis)
        lathe(0.92 * s, -2.31, [(2.1, 0.15), (2.36, 0.18), (2.61, 0.035)], glow, 6 if near else 4)
        if near:
            rect(0.92 * s, -2.04, 0.38, 0.21, 0.08, 3.66, lapis)
            for z in [1.03, 2.94, 3.67]:
                rect(0.92 * s, -2.09, z, 0.21, 0.05, 0.12, gold)
    taper(0, -0.8, [(4.05, 2.37, 2.47), (4.81, 2.37, 2.47), (5.02, 2.7, 2.82)], [ochre, trim])
    wing(-2.05, 4.47, 2.19)
    if near:
        for k in range(3):
            rect(0, -2.48, 0.077 * k, 1.66, 1.71 - 0.45 * k, 0.089, stone)


def capela():
    # Pátio aberto, caixa caiada e pequena pirâmide sobre o santuário.
    rect(0, 0, 0, 5.76, 7.05, 0.22, sand, 0.08)
    for s in [-1, 1]:
        x = 2.67 * s
        rect(x, 0, 0.21, 0.38, 6.9, 1.79, stone, 0.09)
        rect(x, 0, 1.96, 0.44, 6.97, 0.16, cream)
        rect(1.86 * s, -3.2, 0.21, 1.62, 0.47, 1.83, sand)
        rect(s * 1.01, -3.68, 1.46, 0.23, 0.13, 0.45, glow)
        taper(s * 1.01, -3.22, [(0.2, 0.62, 0.9), (2.82, 0.48, 0.72), (3.09, 0.63, 0.92)], [alabaster, ochre])
        if near:
            for j in range(4):
                x = s * 2.43
                rect(x, -2.44 + 1.43 * j, 0.2, 0.55, 0.41, 1.83, sand, 0.08)
            papyrus(s * 1.68, -0.78, 0.22, 3.09)
        else:
            post(s * 1.68, -0.78, 0.22, 3.09, 0.24, sand, 4)
    rect(0, -3.22, 2.53, 2.67, 0.87, 0.57, trim)
    if near:
        wing(-3.67, 2.79, 2.08)
    rect(0, 1.48, 0.2, 4.62, 3.81, 3.44, alabaster, 0.17)
    if near:
        for s in [-1, 1]:
            rect(s * 1.93, 3.37, 0.2, 0.22, 0.18, 3.31, stone)
        rect(0, 3.36, 2.72, 4.16, 0.14, 0.18, ochre)
        rect(0, 3.38, 2.93, 4.16, 0.16, 0.1, lapis)
        arch(0, 3.38, 0.42, 0.72, 2.04, ochre, pi, 0.1)
        arch(0, 3.46, 0.56, 0.56, 1.74, cream, pi, 0.06)
        disk(0, 3.5, 1.82, 0.23, gold, -0.08)
        for z in [0.78, 1.12]:
            rect(0, 3.53, z, 0.74, 0.05, 0.14, lapis)
        for s in [-1, 1]:
            rect(s * 2.87, 0, 0.34, 0.06, 6.4, 0.3, ochre)
            for i in range(4):
                rect(s * 2.9, -2.44 + 1.43 * i, 0.2, 0.18, 0.46, 1.72, sand)
    rect(0, -0.47, 0.23, 1.91, 0.18, 2.79, ochre)
    rect(0, -0.59, 0.23, 1.43, 0.14, 2.58, ink)
    rect(0, -0.69, 0.27, 0.85, 0.12, 2.05, glow)
    rect(0, -0.59, 3.22, 4.39, 1.11, 0.36, sand)
    taper(0, 1.48, [(3.5, 4.66, 3.99), (3.86, 4.96, 4.33), (4.04, 4.91, 4.28)], [stone, cream])
    taper(0, 1.48, [(4, 4.49, 3.91), (8.35, 0.57, 0.49), (9, 0, 0)], [cal, gold])
    if near:
        for j in range(1, 9):
            t = j / 10
            taper(
                0,
                1.48,
                [
                    (4 + t * 4.35, 4.51 - 3.92 * t, 3.94 - 3.42 * t),
                    (4.05 + t * 4.35, 4.46 - 3.92 * t, 3.9 - 3.42 * t),
                ],
                "efdab8",
            )
        for s in [-1, 1]:
            for j in range(3):
                rect(2.31 * s, 0.35 + j * 1.1, 2.39, 0.101, 0.26, 0.65, lapis)
            rect(0.58 * s, 0.43, 5.21, 0.15, 0.32, 1.22, stone)
        rect(0, 0.37, 5.14, 1.16, 0.36, 1.39, ochre)
        rect(0, 0.13, 5.33, 0.65, 0.18, 0.84, lapis)
        disk(0, 0.03, 5.79, 0.19, gold)
        for j in range(4):
            rect(0, -1.9, 0.215, 1.3, 2.09 - j * 0.42, 0.03 + j * 0.025, trim)


def onion(x, y, z, r, h, c):
    profile = [
        (0, 0.55),
        (0.07, 0.72),
        (0.28, 1),
        (0.45, 0.96),
        (0.58, 0.77),
        (0.72, 0.41),
        (0.83, 0.19),
        (1, 0.077),
    ]
    if not near:
        profile = [profile[i] for i in [0, 2, 4, 6, 7]]
    lathe(x, y, [(z + t * h, r * w) for t, w in profile], c, 12 if near else 6)
    if near:
        for j in range(6):
            a = j * pi / 3
            ribs = [(x + cos(a) * w * r, y + sin(a) * w * r, z + h * t) for t, w in profile]
            for u, v in zip(ribs, ribs[1:]):
                rod(u, v, 0.038, gold if c != copper else "609986")
        ball(x, y, z + h + 0.06, 0.165, gold)


def stair(y, w, n, c=stone):
    for i in range(n if near else 1):
        rect(
            0,
            y + 0.11 * i,
            0.101 * i if near else 0,
            w - i * 0.12,
            1.12 - 0.22 * i,
            0.11 if near else 0.1 * n,
            c,
            0.04,
        )


def nave(w, d, h, y, c, paint, trim):
    rect(0, y, 0, w, d, h, c, 0.15)
    endwall(0, y, h - 0.05, w, d, 1.48, c)
    gable(0, y, h - 0.16, w + 0.5, d + 0.44, 1.76, paint, brick)
    if near:
        window(0, y + d / 2 - 0.02, h - 2.62, 0.72, 1.84, stone, pi)
        for s in [-1, 1]:
            rect(s * (w / 2 - 0.08), y + d / 2 - 0.08, 0.3, 0.34, 0.34, h - 0.42, trim)
        rect(0, y + d / 2, h - 0.2, w + 0.1, 0.2, 0.18, trim)
        disk(0, y + d / 2, h + 0.52, 0.36, trim, -0.1)
        disk(0, y + d / 2, h + 0.52, 0.23, glow, -0.16)
        rect(0, y, 0, w + 0.18, d + 0.12, 0.37, basalt, 0.09)
        for s in [-1, 1]:
            for j in range(3):
                window(s * w / 2, y + d * 0.27 * (j - 1), h - 2.37, 0.61, 1.68, stone, s * pi / 2)
            for i in range(11):
                Y = y + (i - 5) * d / 11
                rod((0, Y, h + 1.8), (s * (w / 2 + 0.25), Y, h + 0.04), 0.063, "db7244")


def matriz():
    nave(4.55, 6.51, 4.61, 0.61, cal, tile, stone)
    # A empena se eleva em duas volutas, com o óculo emoldurado no centro.
    p = [
        (-2.28, 4.18),
        (2.28, 4.18),
        (2.28, 5.43),
        (1.73, 5.47),
        (1.38, 5.72),
        (1.22, 6.33),
        (0.86, 6.86),
        (0.36, 7.02),
        (0, 7.4),
        (-0.36, 7.02),
        (-0.86, 6.86),
        (-1.22, 6.33),
        (-1.38, 5.72),
        (-1.73, 5.47),
        (-2.28, 5.43),
    ]
    skin([[(x, y, z) for x, z in p] for y in [-2.99, -2.35]], cal)
    rect(0, -2.74, 0, 4.59, 0.55, 4.37, cal)
    if near:
        for (x, z), (X, Z) in zip(p[2:], p[3:]):
            rod((x, -3.03, z), (X, -3.03, Z), 0.136, basalt)
        for s in [-1, 1]:
            window(s * 1.24, -3.005, 3.42, 0.61, 1.36, cobalt)
            rect(s * 1.87, -3.06, 0, 0.22, 0.19, 5.31, stone)
            disk(s * 0.93, -3.12, 5.53, 0.22, gold)
        rect(0, -3.03, 5, 4.61, 0.26, 0.18, basalt)
    disk(0, -2.98, 5.95, 0.74, basalt, 0.135)
    disk(0, -3.08, 5.95, 0.51, glow)
    if near:
        for i in range(4):
            x = 0.5 * cos(i * pi / 4)
            z = 0.5 * sin(i * pi / 4)
            rod((-x, -3.17, 5.95 - z), (x, -3.17, 5.95 + z), 0.056, cobalt)
    cross(0, -2.82, 7.24, 0.89, basalt)
    door(0, -3.02, 0.29, 1.38, 2.51, basalt)
    stair(-3.62, 2.99, 3)
    for s in [-1, 1]:
        x = s * 2.69
        y = -1.59
        lathe(
            x,
            y,
            [(0, 1.24), (6.48, 1.16), (6.64, 1.31), (6.85, 1.2), (7.25, 0.92)],
            [cal, basalt, stone, tile],
            12 if near else 6,
        )
        if near:
            for z in [0.18, 4.58, 6.35]:
                lathe(x, y, [(z, 1.25), (z + 0.21, 1.23)], basalt, 12)
            for i in range(4):
                a = i * pi / 2
                X, Y, _ = turn((0, -1.13, 0), a, x, y)
                window(X, Y, 4.89, 0.55, 1.21, stone, a, ink)
                X, Y, _ = turn((0, -1.18, 0), a, x, y)
                window(X, Y, 2.85, 0.33, 1.08, basalt, a)
            for i in range(4):
                a = i * pi / 2 + pi / 4
                post(x + 1.12 * cos(a), y + 1.12 * sin(a), 6.74, 0.7, 0.103, stone)
        else:
            rect(x, y - 1.04, 4.93, 0.58, 0.14, 1.13, ink)
        onion(x, y, 7.17, 1.01, 2.25, basalt)
        cross(x, y, 9.39, 0.68)
    if near:
        for s in [-1, 1]:
            rect(s * 2.52, -3.44, 0, 1.98, 0.31, 0.62, cal, 0.04)
            rect(s * 2.52, -3.44, 0.62, 2.04, 0.37, 0.12, basalt)
        cross(-3.28, -3.45, 0.72, 1.8, wood)


def ermida():
    nave(4.88, 6.56, 4.32, 0.1, cal, tile, cobalt)
    for s in [-1, 1]:
        window(s * 1.16, -3.18, 2.74, 0.58, 1.18, cobalt)
        if near:
            rect(s * 2.33, -3.21, 0.02, 0.24, 0.22, 4.15, cobalt)
            rect(s * 1.15, -3.39, 2.62, 0.94, 0.31, 0.15, cobalt)
    door(0, -3.18, 0.31, 1.32, 2.02, cobalt)
    stair(-3.69, 2.53, 3)
    disk(0, -3.2, 4.75, 0.35, cobalt)
    disk(0, -3.28, 4.75, 0.24, glow)
    cross(0, -3.24, 6, 0.83, wood)
    x = 2.4
    y = -1.72
    rect(x, y, 0, 2.26, 2.26, 6.59, cal, 0.11)
    for i in range(4):
        a = pi * i / 2
        X, Y, _ = turn((0, -1.13, 0), a, x, y)
        window(X, Y, 4.7, 0.78, 1.52, cobalt, a, ink)
    for z in [4.32, 6.39]:
        rect(x, y, z, 2.54, 2.54, 0.22, cobalt, 0.07)
    hip(x, y, 6.6, 2.89, 2.89, 2.25, 0, tile, True)
    cross(x, y, 8.73, 0.79, wood)
    if near:
        for i in range(4):
            a = pi / 4 + i * pi / 2
            X = x + 1.48 * cos(a)
            Y = y + 1.48 * sin(a)
            post(X, Y, 6.55, 0.59, 0.093, stone)
            ball(X, Y, 7.19, 0.14, cream)
        window(x + 1.13, y, 1.9, 0.34, 1.1, cobalt, pi / 2)
        window(x + 0.55, y + 1.13, 1.9, 0.34, 1.1, cobalt, pi)
    rect(-2.75, -3.49, 0, 0.75, 0.74, 0.47, stone, 0.12)
    cross(-2.75, -3.49, 0.46, 2.63, wood)


def bulbo():
    ivory = "f7e5bd"
    ocher = "d09851"
    rect(0, 0.86, 0, 4.76, 6.37, 3.82, ivory, 0.18)
    endwall(0, 0.86, 3.77, 4.76, 6.35, 1.7, ivory)
    gable(0, 0.86, 3.66, 5.23, 6.78, 1.85, slate, wood)
    if near:
        for s in [-1, 1]:
            for i in range(3):
                window(s * 2.38, -1.18 + i * 1.95, 1.03, 0.83, 2.21, ocher, s * pi / 2)
                rect(s * 2.38, -2.12 + i * 1.95, 0, 0.19, 0.26, 3.72, cream)
            rect(1.97 * s, -2.35, 0.86, 0.44, 0.19, 2.1, ocher)
    x = 0
    y = -2.69
    rect(x, y, 0, 2.67, 2.63, 7.84, ivory, 0.13)
    for z in [0, 4.81, 6.5, 7.79]:
        rect(x, y, z, 2.98, 2.95, 0.18, stone, 0.05)
    for i in range(4):
        a = pi * i / 2
        X, Y, _ = turn((0, -1.3, 0), a, x, y)
        if near or i == 0:
            window(X, Y, 5.03, 0.7, 1.26, ocher, a, ink)
        if near:
            for s in [-1, 1]:
                X1, Y1, _ = turn((1.18 * s, -1.28, 0), a, x, y)
                rect(X1, Y1, 0.18, 0.18, 0.18, 7.57, ocher, 0.04)
        if near or i == 0:
            for r, v, c in [(0.59, 1.45, copper), (0.487, 1.555, cream)]:
                rod((X, Y, 7.24), turn((0, -v, 7.24), a, x, y), r, c, n=12 if near else 6)
            if near:
                for j in range(12):
                    u = 0.39 * cos(j * pi / 6)
                    v = 0.39 * sin(j * pi / 6)
                    rod(
                        turn((u, -1.54, 7.24 + v), a, x, y),
                        turn((1.19 * u, -1.54, 7.24 + 1.19 * v), a, x, y),
                        0.038,
                        ink,
                    )
                for u, v in [(-0.24, 0.1), (0.1, 0.34)]:
                    rod(turn((0, -1.57, 7.24), a, x, y), turn((u, -1.57, 7.24 + v), a, x, y), 0.068, ink)
    if near:
        for s in [-1, 1]:
            window(s * 0.94, 4.03, 0.84, 0.66, 1.77, ocher, pi)
    door(0, -4, 0.16, 1.09, 2.03, stone)
    window(0, -4, 2.91, 0.59, 1.39, ocher)
    hip(x, y, 7.92, 3.31, 3.31, 0.87, 1.59, copper, True)
    onion(x, y, 8.63, 1.49, 2.64, copper)
    lathe(x, y, [(11.26, 0.14), (11.54, 0.21), (11.88, 0.13), (12.13, 0.034)], gold, 8 if near else 4)
    cross(x, y, 12.01, 0.71)


def campanile():
    rock = "c8af92"
    darkstone = "988574"
    rect(-0.96, 0.32, 0, 3.69, 5.34, 3.33, rock, 0.17)
    endwall(-0.96, 0.32, 3.19, 3.7, 5.34, 1.59, stone)
    gable(-0.96, 0.32, 3.18, 4.22, 5.81, 1.86, basalt, slate)
    lathe(
        -0.96,
        2.77,
        [(0, 1.54), (2.63, 1.54), (2.71, 1.72), (3.81, 0)],
        [rock, stone, basalt],
        10 if near else 6,
    )
    door(-0.96, -2.36, 0.09, 1.12, 2.14, darkstone)
    disk(-0.96, -2.37, 3.51, 0.42, darkstone)
    disk(-0.96, -2.47, 3.51, 0.29, glow)
    if near:
        window(-0.96, 4.19, 0.71, 0.49, 1.29, cream, pi)
        for i in range(3):
            window(-2.79, -1.4 + i * 1.72, 0.88, 0.47, 1.64, stone, -pi / 2)
            rect(-2.82, -2.25 + i * 1.72, 0, 0.24, 0.31, 3.24, darkstone)
    y = -1.67
    x = 1.73
    rect(x, y, 0, 2.35, 2.35, 9.09, rock, 0.09)
    for z in [0, 3.6, 5.16, 7.02, 8.91]:
        rect(x, y, z, 2.61, 2.61, 0.22, darkstone, 0.07)
    for i in range(4):
        a = i * pi / 2
        if near:
            for j in range(2):
                X, Y, _ = turn((0, -1.16, 0), a, x, y)
                window(X, Y, 1.1 + 2.83 * j, 0.29, 1.04, stone, a)
            for k in [-1, 1]:
                for j in range(7):
                    X, Y, _ = turn((k * 1.025, -1.17, 0), a, x, y)
                    rect(X, Y, 0.47 * j + 0.36, 0.27, 0.126, 0.24, darkstone, 0, a)
        for j in range(2):
            for k in [-1, 1]:
                X, Y, _ = turn((k * 0.39, -1.17, 0), a, x, y)
                if near:
                    window(X, Y, 5.62 + j * 1.77, 0.46, 1.14, cream, a, ink)
                elif j:
                    rect(X, Y, 7.39, 0.43, 0.14, 1.14, ink, 0, a)
    hip(x, y, 9.12, 2.88, 2.88, 3.38, 0, basalt)
    cross(x, y, 12.41, 0.73, wood)
    if near:
        for i in range(4):
            X, Y, _ = turn((1.16, -1.16, 0), pi * i / 2, x, y)
            post(X, Y, 9.09, 0.44, 0.15, darkstone)
            lathe(X, Y, [(9.51, 0.29), (10.34, 0)], slate, 4)
        for j in range(8):
            w = 2.91 * (1 - (j + 0.2) / 8)
            z = 9.12 + 3.38 * (j + 0.2) / 8
            taper(x, y, [(z, w, w), (z + 0.057, w - 0.05, w - 0.05)], slate)


def eaves(x, y, z, w, d, h, tip, c):
    # Cantos arrebitados no contorno. A linha central do beiral desce suavemente.
    perimeter = []
    cuts = 4 if near else 2
    for i in range(4):
        for j in range(cuts):
            u, v, _ = turn((j * 2 / cuts - 1, -1, 0), i * pi / 2, 0, 0)
            perimeter.append((u, v))
    rings = []
    for t in [0, 0.07, 0.24, 0.59, 1] if near else [0, 0.13, 1]:
        W = (w * (1 - t) + tip * t) / 2
        D = (d * (1 - t) + (tip + d - w) * t) / 2
        rings.append(
            [
                (
                    x + u * W,
                    y + v * D,
                    z + h * (t**1.55) + 0.11 * min(1, t * 10) + w * 0.069 * (1 - t) ** 2 * (u * v) ** 2,
                )
                for u, v in perimeter
            ]
        )
    skin(rings, [bark, c, c, c])
    if near:
        for i, p in enumerate(rings[1]):
            rod(p, rings[1][i - 1], 0.052, slate)
        for i in range(0, len(perimeter), cuts):
            for a, b in zip(rings[1:], rings[2:]):
                rod(a[i], b[i], 0.079, slate)
            post(*rings[1][i], 0.106, 0.075, gold, 5)


def gojunoto():
    rect(0, 0, 0, 5.66, 5.66, 0.51, basalt, 0.15)
    stair(-2.97, 2.41, 4)
    for level in range(5):
        z = 0.49 + level * 1.91
        w = 4.48 - level * 0.493
        r = w / 2
        rect(0, 0, z, w, w, 1.93 if level < 4 else 1.41, lacquer)
        eaves(
            0,
            0,
            z + 1.18,
            w + 2.11,
            w + 2.11,
            1.19 if level == 4 else 0.94,
            0.22 if level == 4 else w - 0.62,
            roof,
        )
        if near:
            rect(0, 0, z + 0.97, w + 0.32, w + 0.32, 0.18, cream)
            for i in range(4):
                a = i * pi / 2
                X, Y, _ = turn((0, -r, 0), a, 0, 0)
                rect(X, Y, z + 0.16, w * 0.86, 0.08, 0.73, bark, 0, a)
                X, Y, _ = turn((0, -r - 0.053, 0), a, 0, 0)
                rect(X, Y, z + 0.28, w * 0.73, 0.052, 0.54, glow, 0, a)
                for k in [-1, 0, 1]:
                    X, Y, _ = turn((w * k * 0.22, -r - 0.11, 0), a, 0, 0)
                    rect(X, Y, z + 0.03, 0.11, 0.14, 1, lacquer, 0, a)
                X, Y, _ = turn((r, -r, 0), a, 0, 0)
                post(X, Y, z, 1.23, 0.127, lacquer, 5)
                rod((X, Y, z + 0.77), (X * 1.26, Y * 1.26, z + 1.37), 0.118, lacquer)
        else:
            rect(0, -r, z + 0.24, w * 0.68, 0.05, 0.6, glow)
    if near:
        rect(0, -2.34, 0.48, 1.46, 0.15, 1.14, bark)
        for s in [-1, 1]:
            rect(s * 0.29, -2.43, 0.51, 0.51, 0.081, 1.01, red)
    top = 10.46
    post(0, 0, top, 3.35, 0.094, gold, 6 if near else 4)
    if near:
        lathe(0, 0, [(10.47, 0.66), (10.87, 0.55), (11.05, 0.36)], gold)
        for i in range(9):
            r = 0.523 - i * 0.036
            z = 11.22 + 0.244 * i
            lathe(0, 0, [(z, r), (z + 0.07, r), (z + 0.12, 0.105)], gold)
        ball(0, 0, 13.82, 0.21, gold)
    else:
        lathe(0, 0, [(11, 0.52), (13.3, 0.16)], gold, 4)
        post(0, 0, 13.7, 0.33, 0.17, gold, 4)


def jinja():
    # Eixo livre entre o torii e a escadaria do salão.
    rect(0, 1.04, 0, 5.8, 4.18, 0.66, basalt, 0.1)
    stair(-1.48, 2.91, 5)
    rect(0, 1.04, 0.61, 5.77, 4.14, 0.32, bark)
    rect(0, 1.21, 0.92, 4.68, 3.02, 2.93, cal, 0.12)
    for s in [-1, 1]:
        rect(s * 1.47, -0.34, 1.56, 0.98, 0.12, 1.45, glow)
        rect(s * 2.32, 1.17, 1.47, 0.16, 1.94, 1.64, glow)
        for k in [-1, 1]:
            post(s * 2.42, 1.07 + k * 1.57, 0.88, 3.32, 0.164, lacquer, 6 if near else 4)
        if near:
            for j in range(4):
                rect(s * (1.12 + 0.23 * j), -0.418, 1.51, 0.066, 0.08, 1.61, bark)
                rect(2.44 * s, 0.54 + 0.42 * j, 1.41, 0.12, 0.089, 1.79, bark)
            for z in [1.24, 3.17]:
                rect(0, -0.465, z, 4.91, 0.18, 0.21, lacquer)
            for j in range(5):
                post(2.74 * s, -0.78 + 0.89 * j, 0.92, 0.83, 0.067, lacquer)
            rect(s * 2.74, 1, 1.67, 0.161, 3.87, 0.14, lacquer)
    rect(0, -0.37, 0.87, 1.84, 0.23, 2.51, lacquer)
    if near:
        rect(0, -0.51, 0.96, 1.52, 0.11, 2.23, bark)
        rect(0, -0.62, 1, 0.078, 0.12, 2.18, gold)
        for s in [-1, 1]:
            disk(s * 0.24, -0.555, 2.03, 0.12, gold, 0.095)
    rect(0, 1.11, 3.53, 5.27, 3.55, 0.36, lacquer)
    # Duas águas côncavas terminam junto às tesouras da cumeeira.
    profile = [
        (-2.76, 3.86),
        (-1.69, 4.15),
        (-0.79, 4.93),
        (0, 5.98),
        (0.79, 4.93),
        (1.69, 4.15),
        (2.76, 3.86),
    ]
    skin([[(x, 1.11 + u, z) for u, z in profile] for x in [-2.56, 2.56]], bark)
    for s in [-1, 1]:
        if near:
            for i in range(3):
                u, z = profile[i]
                U, Z = profile[i + 1]
                for edge in [-3.47, 3.47]:
                    rod((edge, 1.11 + s * u, z + 0.11), (edge, 1.11 + s * U, Z + 0.11), 0.11, oak)
        skin(
            [
                [
                    (x, 1.11 + s * u, z + v + 0.11 * (abs(x) / 3.47) ** 4)
                    for x, v in [(-3.47, 0), (-3.47, 0.15), (3.47, 0.15), (3.47, 0)]
                ]
                for u, z in profile[:4]
            ],
            bark,
        )
        if near:
            for k in range(-6, 7):
                X = 0.51 * k
                rod((X, 1.11 + s * 2.66, 3.92), (X, 1.11 + s * 2.11, 4.11), 0.083, oak)
            X = 2.55 * s
            rod((X, 1.11, 3.86), (X, 1.11, 5.97), 0.138, lacquer)
            rod((X, -0.43, 4.21), (X, 2.65, 4.21), 0.14, lacquer)
            disk(s * 0.96, 2.7, 2.72, 0.35, gold, -0.12)
    if near:
        rect(0, 2.74, 2.06, 4.81, 0.11, 0.16, lacquer)
    rect(0, 1.12, 5.92, 7.14, 0.42, 0.32, bark)
    for s in [-1, 1]:
        for u in [-1, 1]:
            rod((s * 1.84, 1.12 - u * 0.78, 5.37), (s * 1.84, 1.12 + u * 0.93, 6.84), 0.135, gold)
        if near:
            for j in range(2):
                rod((s * (0.42 + 0.8 * j), 0.37, 6.18), (s * (0.42 + 0.8 * j), 1.86, 6.18), 0.155, wood, n=6)
        x = 2.58 * s
        y = -1.98
        if near:
            lathe(x, y, [(0, 0.45), (0.21, 0.33), (0.39, 0.17), (1.32, 0.17), (1.53, 0.46)], basalt, 6)
            rect(x, y, 1.5, 0.52, 0.52, 0.51, glow)
            hip(x, y, 2, 0.99, 0.99, 0.42, 0.09, slate, True)
            ball(x, y, 2.49, 0.108, gold)
        x = 1.47 * s
        y = -3.17
        post(x, y, 0, 3.48, 0.196, lacquer, 8 if near else 4)
        if near:
            post(x, y, 0, 0.48, 0.23, ink)
    rect(0, y, 2.76, 4.22, 0.26, 0.22, lacquer)
    rect(0, y, 3.34, 4.47, 0.38, 0.27, lacquer)
    rect(0, y - 0.04, 2.97, 0.37, 0.24, 0.46, ink)
    for s in [-1, 1]:
        rod((0, y, 3.64), (s * 1.73, y, 3.64), 0.213, ink)
        rod((s * 1.73, y, 3.64), (s * 2.58, y, 3.87), 0.213, ink)


def pigeonnier():
    # Pombal de torre do campo provençal (pigeonnier com telhado de uma água, séculos XVII a XIX): torre quadrada de pedra,
    # mais alta que larga, com base em talude; a faixa de azulejo vidrado (a "randière") sob uma pedra saliente impede os ratos
    # de subir; acima dela, a grade de voo com o poleiro. A água do telhado cai para a frente (o sol) entre paredes mais altas,
    # escalonadas, que a abrigam do mistral, com génoise no beiral e pinhas vidradas no alto (inventários regionais de Provença).
    x = -0.5
    a = 1.75  # meia largura
    b = 1.7  # meia profundidade
    taper(x, 0, [(0, 2 * a + 0.5, 2 * b + 0.5), (1.0, 2 * a, 2 * b)], "a8946e")
    rect(x, 0, 1.0, 2 * a, 2 * b, 5.6, stone)
    # Randière: azulejo vidrado em volta, a pedra de pouso por cima.
    rect(x, 0, 4.3, 2 * a + 0.2, 2 * b + 0.2, 0.46, teal)
    if near:
        rect(x, 0, 4.76, 2 * a + 0.46, 2 * b + 0.46, 0.16, cream)
    # Água do telhado, a parede do fundo e as duas de lado, escalonadas.
    skin(
        [[(x + u * (a - 0.3), y, z) for y, z in [(-b, 6.59), (b - 0.3, 6.59), (b - 0.3, 7.85)]] for u in [-1, 1]],
        stone,
    )
    skin(
        [
            [(x + u * (a - 0.28), y, z) for y, z in [(-b - 0.45, 6.45), (b - 0.3, 7.83), (b - 0.3, 8.04), (-b - 0.45, 6.66)]]
            for u in [-1, 1]
        ],
        tile,
    )
    rect(x, b - 0.16, 6.6, 2 * a, 0.32, 2.0, stone)
    if near:
        rect(x, b - 0.16, 8.6, 2 * a + 0.2, 0.52, 0.18, tile)
    for s in [-1, 1]:
        X = x + s * (a - 0.16)
        if near:
            for j, top in enumerate([7.5, 8.05, 8.6]):
                y = -b + (j + 0.5) * 2 * b / 3
                rect(X, y, 6.6, 0.32, 2 * b / 3, top - 6.6, stone)
                rect(X, y - 0.04, top, 0.52, 2 * b / 3 + 0.08, 0.18, tile)
        else:
            skin(
                [[(X + u * 0.2, y, z) for y, z in [(-b, 6.6), (b, 6.6), (b, 8.7), (-b, 7.45)]] for u in [-1, 1]],
                stone,
            )
        # Pinhas vidradas nos cantos do fundo.
        if near:
            lathe(X, b - 0.16, [(8.78, 0.09), (8.92, 0.2), (9.08, 0.15), (9.4, 0)], teal, 6)
        else:
            rect(X, b - 0.16, 8.78, 0.22, 0.22, 0.62, teal)
    # O fundo é o que a vista de abertura mostra: tem a sua grade de voo menor, para a torre não ler como caixa.
    rect(x, b + 0.06, 5.02, 1.7, 0.16, 1.1, cream)
    if near:
        for u in [-0.5, 0, 0.5]:
            arch(x + u, b + 0.12, 5.3, 0.15, 0.55, ink, pi)
        rect(x, b + 0.14, 5.02, 1.9, 0.32, 0.1, tile)
        rect(x, b + 0.02, 7.55, 2 * a, 0.14, 0.14, cream)
        rect(x, b + 0.05, 7.69, 2 * a, 0.2, 0.09, tile)
        window(x, b + 0.01, 2.3, 0.36, 1.05, cream, pi)
    else:
        rect(x, b + 0.16, 5.22, 1.25, 0.08, 0.66, ink)
    # Grade de voo: a placa de pedra clara com os buracos em arco.
    rect(x, -b - 0.06, 5.02, 2.3, 0.16, 1.26, cream)
    if near:
        for j, xs in enumerate([[-0.75, -0.25, 0.25, 0.75], [-0.5, 0, 0.5]]):
            for u in xs:
                arch(x + u, -b - 0.12, 5.12 + j * 0.66, 0.12, 0.32, ink)
        rect(x, -b - 0.2, 5.6, 2.46, 0.4, 0.09, cream)
        rect(x, -b - 0.12, 6.28, 2.5, 0.34, 0.11, tile)
        # Génoise: duas fiadas de telha em balanço sob o beiral.
        for k, z in enumerate([6.42, 6.54]):
            rect(x, -b - 0.06 - 0.07 * k, z, 2 * a - 0.6, 0.14 + 0.12 * k, 0.05, cream)
            for i in range(8):
                rect(x - 1.19 + 0.34 * i + 0.08 * k, -b - 0.08 - 0.1 * k, z + 0.05, 0.19, 0.2 + 0.14 * k, 0.07, "ce6336")
        # Canais da telha.
        for t in range(8):
            X = x - 1.26 + 0.36 * t
            rod((X, -b - 0.47, 6.71), (X, b - 0.32, 8.08), 0.09, "ce6336", n=4)
        # Cunhais alternados e pedras à vista no reboco gasto.
        for sx in [-1, 1]:
            for sy in [-1, 1]:
                for j in range(8):
                    if 4.2 < 1.08 + 0.69 * j < 4.9:
                        continue
                    w = 0.62 if j % 2 == 0 else 0.36
                    d = 0.36 if j % 2 == 0 else 0.62
                    rect(x + sx * (a + 0.02 - w / 2), sy * (b + 0.02 - d / 2), 1.08 + 0.69 * j, w, d, 0.42, cream)
        for u, z, w in [(-0.9, 1.6, 0.5), (0.75, 2.35, 0.38), (-0.72, 3.5, 0.36), (0.95, 3.85, 0.46), (0.62, 1.2, 0.42)]:
            rect(x + u, -b - 0.01, z, w, 0.07, 0.24, "bd9f74")
            rect(x + u * 0.8, b + 0.01, z + 0.3, w, 0.07, 0.24, "bd9f74")
            for s in [-1, 1]:
                rect(x + s * (a + 0.01), u, z + 0.15 * s, 0.07, w, 0.24, "bd9f74")
        # Frestas: sobre a porta e dos lados.
        window(x, -b - 0.01, 2.85, 0.3, 0.9, cream)
        door(x, -b - 0.01, 0.12, 0.82, 1.7, cream)
    else:
        rect(x, -b - 0.16, 5.25, 1.6, 0.08, 0.7, ink)
        door(x, -b - 0.2, 0.12, 0.82, 1.7, cream)
    for s in [-1, 1]:
        if near:
            window(x + s * (a + 0.01), 0, 2.2, 0.28, 1.0, cream, s * pi / 2)
        window(x + s * (a + 0.01), 0, 5.2, 0.4, 0.75, cream, s * pi / 2)
    rect(x, -b - 0.18, 2.95 if near else 2.6, 0.18, 0.08, 0.5, glow)
    post(2.66, -1.32, 0, 1.6, 0.162, wood)
    lathe(
        2.66,
        -1.32,
        [(0.73, 0.34), (1.56, 0.79), (4.35, 0.58), (6.82, 0)],
        ["2c4934", "345e37", "547338"],
        9 if near else 5,
    )
    if near:
        for j in range(5):
            X = 2.66 + 0.39 * cos(2 * pi * j / 5)
            Y = -1.32 + 0.39 * sin(2 * pi * j / 5)
            lathe(X, Y, [(1.44, 0.23), (2.36, 0.44), (4.87 + j * 0.26, 0)], green, 5)


def schoolhouse():
    white = "fff1d4"
    rect(0, 0, 0, 5.37, 6.51, 0.31, basalt, 0.14)
    rect(0, 0, 0.3, 5.24, 6.34, 3.82, red)
    endwall(0, 0, 4.08, 5.23, 6.34, 1.97, red)
    gable(0, 0, 4.01, 5.85, 7.07, 2.27, slate, white)
    rect(0, 0, 3.88, 5.59, 6.73, 0.23, white)
    for s in [-1, 1]:
        X = s * 1.2
        rect(X, -3.22, 0.28, 1.52, 0.2, 2.46, white)
        rect(X, -3.35, 0.29, 1.18, 0.15, 2.31, green)
        rect(X, -3.44, 1.64, 0.83, 0.09, 0.68, glow)
        for i in range(3):
            y = -1.94 + 1.94 * i
            if near:
                rect(2.64 * s, y, 1.24, 0.21, 1.33, 1.98, white)
                rect(2.76 * s, y, 1.39, 0.11, 1.06, 1.68, glow)
                rect(2.83 * s, y, 1.39, 0.07, 0.069, 1.68, white)
                for j in range(2):
                    rect(2.83 * s, y, 1.94 + j * 0.51, 0.07, 1.11, 0.08, white)
            else:
                rect(2.62 * s, y, 1.39, 0.16, 1, 1.68, glow)
        if near:
            for k in [-1, 1]:
                rect(2.54 * s, 3.14 * k, 0.3, 0.238, 0.25, 3.66, white)
            for j in range(2):
                rect(X, -3.43, 0.48 + j * 0.51, 0.91, 0.08, 0.41, teal)
            ball(X - 0.42 * s, -3.48, 1.48, 0.066, gold)
            rect(X, -3.38, 2.72, 1.72, 0.49, 0.124, white)
            for j in range(8):
                rect(2.61 * s, 0, 0.49 + 0.413 * j, 0.071, 6.21, 0.057, "93301f")
    stair(-3.69, 4.41, 3)
    if near:
        for s in [-1, 1]:
            window(1.22 * s, 3.15, 1.18, 0.87, 1.92, white, pi)
    disk(0, -3.21, 4.96, 0.59, white)
    disk(0, -3.32, 4.96, 0.423, green)
    if near:
        for i in range(4):
            rect(0, -3.42, 4.7 + i * 0.155, 0.65, 0.11, 0.06, white)
    y = -1.88
    rect(0, y, 5.28, 1.86, 1.86, 1.14, white, 0.08)
    rect(0, y, 6.39, 2.21, 2.21, 0.18, slate)
    for s in [-1, 1]:
        for k in [-1, 1]:
            post(s * 0.81, y + k * 0.81, 6.56, 1.6, 0.145, white, 4)
    lathe(0, y, [(6.81, 0.63), (7.07, 0.39), (7.68, 0.24), (7.74, 0.12)], gold, 10 if near else 5)
    post(0, y, 7.65, 0.49, 0.108, dark, 4)
    if near:
        ball(0, y, 6.71, 0.118, wood)
    rect(0, y, 8.08, 2.07, 2.07, 0.21, white)
    hip(0, y, 8.26, 2.58, 2.58, 1.48, 0, slate, True)
    ball(0, y, 9.76, 0.152, gold)


bpy.context.preferences.filepaths.save_version = 0
# A versão distante reutiliza a escala da detalhada para que a troca preserve a silhueta.
allmeta = {}
mats = {}


def material(c):
    if c not in mats:
        m = bpy.data.materials.new(("janela_" if c == glow else "cor_") + c)
        m.diffuse_color = (*linear(c), 1)
        if not m.node_tree:
            m.use_nodes = True
        node = m.node_tree.nodes.get("Principled BSDF")
        node.inputs["Base Color"].default_value = m.diffuse_color
        node.inputs["Roughness"].default_value = 0.94
        mats[c] = m
    return mats[c]


plan = [
    ("egito", pilone, "e6bd80", 1.78),
    ("egito", capela, "fff3d7", 1.62),
    ("brasil", matriz, "b8472c", 1.78),
    ("brasil", ermida, "2f6687", 1.62),
    ("chamonix", bulbo, "41827c", 1.79),
    ("chamonix", campanile, "64606a", 1.66),
    ("oriental", gojunoto, "b33521", 1.91),
    ("oriental", jinja, "b33521", 1.62),
    ("provenca", pigeonnier, "d6ba8e", 1.61),
    ("novainglaterra", schoolhouse, "ae492b", 1.61),
]
for near in [True, False]:
    group = bpy.data.collections.new("Perto" if near else "Longe")
    bpy.context.scene.collection.children.link(group)
    for idx, (theme, fn, primary, ratio) in enumerate(plan):
        key = fn.__name__
        name = key + ("" if near else "-far")
        house = HOUSE[theme]
        verts = []
        cache = {}
        faces = []
        colors = []
        fn()
        r = max(math.hypot(x, y) for x, y, z in verts)
        h = max(z for x, y, z in verts)
        H = ratio * house
        if near:
            unit = min(0.412 / r, H / h)
            allmeta[key] = dict(theme=theme, primary=primary, unit=unit, house=house)
        meta = allmeta[key]
        unit = meta["unit"]
        lift = H / h
        vs = [(x * unit, y * unit, z * lift) for x, y, z in verts]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vs, [], faces)
        pal = sorted(set(colors))
        for c in pal:
            mesh.materials.append(material(c))
        for poly, c in zip(mesh.polygons, colors):
            poly.material_index = pal.index(c)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        # A triangulação pode repetir faces nas junções. Antecipe a limpeza do
        # exportador glTF para que cena, contagens e arquivos usem a mesma malha.
        mesh.validate()
        if mesh.validate(verbose=True):
            raise ValueError(f"Malha inválida em {name}")
        obj = bpy.data.objects.new(name, mesh)
        group.objects.link(obj)
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        dest = out / (name + ".glb")
        result = bpy.ops.export_scene.gltf(
            filepath=str(dest),
            export_format="GLB",
            export_yup=True,
            use_selection=True,
            export_materials="EXPORT",
        )
        if "FINISHED" not in result:
            raise RuntimeError(f"Falhou a exportação de {name}")
        stats = dict(
            triangles=len(mesh.polygons),
            radius=r * unit,
            height=h * lift,
            sha256=sha256(dest.read_bytes()).hexdigest(),
            glow=glow if glow in pal else None,
        )
        top = h * lift
        low, high = (1000, 6000) if near else (1, 500)
        if not (
            low <= stats["triangles"] <= high
            and stats["radius"] <= 0.42
            and top >= 1.6 * house
            and abs(min(z for _, _, z in vs)) < 1e-6
            and glow in pal
            and primary in pal
        ):
            raise ValueError(f"{name} fora do orçamento ou sem as cores previstas: {stats}")
        meta["near" if near else "far"] = stats
        print("A7", name, len(mesh.polygons), round(r * unit, 4), round(top / house, 3), stats["glow"])
        obj.location = ((idx % 5 - 2) * 1.2, (idx // 5 - 0.5) * 1.65, 0)
        obj.select_set(False)
    if not near:
        group.hide_viewport = True
        group.hide_render = True
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type == "VIEW_3D":
        space = area.spaces.active
        space.shading.color_type = "MATERIAL"
        space.overlay.show_overlays = False
        space.region_3d.view_distance = 5.4
        space.region_3d.view_rotation = (0.82, 0.56, 0.07, 0.11)
        space.region_3d.view_location = (0, 0, 0.56)
(out / "medidas.json").write_text(json.dumps(allmeta, indent=2), encoding="utf8")
bpy.ops.wm.save_as_mainfile(filepath=str(out / "Paisagens.blend"), compress=True)
