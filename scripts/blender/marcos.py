"""Maquetes A7. Executar com blender -b --factory-startup -P marcos.py.
Medidas finais no espaço do mundo. Eixo vertical Z. Frente em -Y.
As pás ficam fora do corpo do moinho para que o jogo possa girá-las.
"""

import json
import math
import random
from hashlib import sha256
from math import pi, sin, cos
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

# As medidas são as do ateliê aprovado (A6 em aefa179). Não dependem do jogo instalado.
HOUSE = {
    "inverno": 0.814631991147995,
    "holanda": 0.8473920249938965,
    "provenca": 0.6115200026035309,
    "novainglaterra": 0.6289919729232789,
    "capadocia": 0.35817600989341736,
}
# Altura do eixo e raio reservado às pás originais. A galeria pede mais avanço do eixo.
HUB, SPAN, FRONT = 0.392, 0.165, 0.091
if not bpy.app.background:
    raise RuntimeError("Execute com blender -b --factory-startup para preservar a cena aberta.")
out = Path(__file__).resolve().parents[2] / ".cache" / "marcos-a7"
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


def front_arc(x, y, z, r, t, d, c, n=8):
    # Arquivolta vazada. Cada aduela deixa o céu visível atrás do sino.
    for i in range(n):
        skin(
            [
                [
                    (x + R * cos(a), Y, z + R * sin(a))
                    for R, Y in [(r, y), (r + t, y), (r + t, y + d), (r, y + d)]
                ]
                for a in [i * pi / n, (i + 1) * pi / n]
            ],
            c,
        )


def stave():
    tar = "402a26"
    bark = "743929"
    shade = "272737"
    rect(0, 0, 0, 5.6, 6.9, 0.5, "807b77", 0.27)
    for i, (z, w, d, h) in enumerate(
        [
            (0.44, 5.38, 6.55, 2.03),
            (3.58, 4.12, 5.15, 1.49),
            (6.18, 2.72, 3.65, 1.18),
            (8.56, 1.44, 2.11, 1.25),
        ]
    ):
        rect(0, 0, z, w, d, h, bark, 0.12)
        for side in [-1, 1]:
            for end in [-1, 1]:
                if near:
                    post(side * (w / 2 - 0.05), end * (d / 2 - 0.05), z - 0.04, h + 0.15, 0.13, tar)
            if near:
                for j in range(1, 6 - i):
                    rect(side * w / 2, d * (j / (6 - i) - 0.5), z, 0.095, 0.086, h, tar)
                rect(0, side * d / 2, z + h - 0.25, w + 0.15, 0.17, 0.2, oak)
        if i < 3:
            W = w + 1.28
            D = d + 1.22
            H = [1.72, 1.72, 1.67][i]
            hip(0, 0, z + h, W, D, H, w - 0.98, [shade, tar, tar], True)
            hip(0, 0, z + h + 0.18, W + 0.03, D + 0.03, H - 0.01, w - 0.98, [snow, "c0d6e2", "ebf6f8"], True)
            if i > 0:
                for sx in [-1, 1]:
                    window(sx * w * 0.22, -d / 2, z + 0.12, 0.31, h - 0.4, tar)
                    if near:
                        window(w / 2, sx * 0.66, z + 0.1, 0.33, h - 0.32, oak, pi / 2)
        else:
            window(0, -d / 2, z + 0.1, 0.47, 0.98, tar)
            hip(0, 0, z + h, 2.64, 2.64, 2.65, 0, shade, True)
            hip(0, 0, z + h + 0.16, 2.5, 2.5, 2.65, 0, snow, True)
    cross(0, 0, 12.33, 0.92)
    rect(0, -4.35, 0, 2.11, 1.01, 0.19, stone, 0.06)
    if near:
        rect(0, -4.36, 0.19, 1.91, 0.86, 0.19, stone, 0.06)
    rect(0, -3.6, 0.15, 2.22, 1.48, 2.28, tar, 0.09)
    endwall(0, -3.58, 2.4, 2.25, 1.51, 1.52, bark)
    gable(0, -3.63, 2.34, 2.94, 1.92, 1.98, snow, tar)
    door(0, -4.32, 0.42, 1.27, 1.72, oak)
    for side in [-1, 1]:
        for j in [-1, 1]:
            if near:
                window(1.91 * j, -3.275, 0.88, 0.48, 1.18, tar)
                window(side * 2.69, j * 1.35, 0.81, 0.5, 1.28, tar, side * pi / 2)
        for z, y in [(4.28, 2.92), (7.02, 2.26), (9.53, 1.63)]:
            if near:
                rod((0, side * (y - 0.89), z - 0.29), (0, side * (y + 0.09), z + 0.61), 0.19, tar, 0.11)
                rod((0, side * (y + 0.09), z + 0.61), (0, side * (y + 0.4), z + 0.61), 0.14, oak, 0.07)
    if near:
        lathe(
            0,
            3.2,
            [(0, 1.3), (0.5, 1.3), (0.52, 1.18), (2.08, 1.18), (2.12, 1.46), (2.78, 0)],
            ["807b77", "807b77", bark, tar, snow],
        )
        window(0, 4.27, 0.82, 0.36, 1.02, oak, pi)
        for j in [-1, 1]:
            window(1.92 * j, 3.275, 0.86, 0.42, 1.18, oak, pi)


def kerk():
    sandstone = "efd5a7"
    copper = "44746f"
    rect(0, 1.16, 0, 4.68, 6.6, 3.19, brick, 0.18)
    endwall(0, 1.16, 3.16, 4.6, 6.6, 2.08, red)
    gable(0, 1.16, 3.11, 5.09, 6.95, 2.28, slate, copper)
    for a in [-1, 1]:
        for j in range(4):
            if not near and j in (1, 2):
                window(a * 2.34, -1.32 + j * 1.55, 0.81, 0.64, 1.98, sandstone, a * pi / 2)
            if near:
                window(a * 2.34, -1.32 + j * 1.55, 0.81, 0.64, 1.98, sandstone, a * pi / 2)
                rect(a * 2.35, -1.96 + j * 1.55, 0, 0.27, 0.26, 3, sandstone)
        if near:
            rect(a * 2.2, 4.47, 0, 0.27, 0.26, 3, sandstone)
    if near:
        window(0, 4.46, 0.81, 0.92, 2.9, sandstone, pi)
    y = -2.31
    rect(0, y, 0, 3.03, 3.04, 7, brick, 0.1)
    for z in [0, 3.1, 5.65, 6.74]:
        rect(0, y, z, 3.32, 3.32, 0.23, sandstone, 0.09)
    door(0, y - 1.52, 0.13, 1.15, 2.28, sandstone)
    for i in range(4):
        a = i * pi / 2
        x, v, _ = turn((0, -1.53, 0), a, 0, y)
        if near:
            for s in [-1, 1]:
                X, Y, _ = turn((s * 0.49, -1.53, 0), a, 0, y)
                window(X, Y, 3.59, 0.37, 1.48, sandstone, a, ink)
            for rr, dep, c in [(0.49, 0.04, gold), (0.407, 0.13, slate)]:
                rod((x, v, 6.27), (x + sin(a) * dep, v - cos(a) * dep, 6.27), rr, c, n=12)
            for xx, hh in [(0.24, 0.11), (0, 0.31)]:
                rod(turn((0, -1.68, 6.27), a, 0, y), turn((xx, -1.68, 6.27 + hh), a, 0, y), 0.042, cream)
    for j, (z, r, h) in enumerate([(6.94, 1.53, 2.11), (9.64, 1.14, 1.62)]):
        lathe(
            0,
            y,
            [(z, r * 1.21), (z + 0.36, r), (z + 0.41, r * 0.94)]
            if near
            else [(z, r * 1.21), (z + 0.41, r * 0.94)],
            sandstone,
            8 if near else 5,
        )
        for k in range(8 if near else 4):
            a = 2 * pi * k / (8 if near else 4) + pi / 8
            post(
                cos(a) * r * 0.8,
                y + sin(a) * r * 0.8,
                z + 0.3,
                h - 0.22,
                0.135 if near else 0.18,
                cream,
                5 if near else 4,
            )
        lathe(
            0,
            y,
            [(z + h, r), (z + h + 0.16, r * 1.1), (z + h + 0.48, r * 0.72), (z + h + 0.67, r * 0.69)],
            [trim, copper, slate],
            8 if near else 5,
        )
        if near:
            post(0, y, z + 1.21, h - 1.18, 0.061, dark)
        if near:
            lathe(0, y, [(z + 0.39, 0.51), (z + 0.55, 0.42), (z + 1.1, 0.26), (z + 1.24, 0.05)], gold)
    lathe(
        0,
        y,
        [(11.91, 0.71), (12.3, 1.08), (12.79, 0.81), (13.2, 0.33), (13.42, 0.16)],
        blue,
        10 if near else 6,
    )
    if near:
        for i in range(6):
            a = i * pi / 3
            for (z, r), (Z, R) in zip(
                [(11.94, 0.73), (12.3, 1.13), (12.79, 0.86)], [(12.3, 1.13), (12.79, 0.86), (13.38, 0.13)]
            ):
                rod((r * cos(a), y + r * sin(a), z), (R * cos(a), y + R * sin(a), Z), 0.058, gold)
    if near:
        ball(0, y, 13.52, 0.28, gold)
    else:
        post(0, y, 13.32, 0.45, 0.13, gold, 4)
    cross(0, y, 13.71, 0.73)


def stellingmolen():
    lathe(0, 0, [(0, 2.59), (0.37, 2.5), (4.5, 1.97), (4.79, 2.1)], ["824232", brick, stone])
    lathe(0, 0, [(4.59, 3.47), (4.91, 3.47), (4.99, 3.34)], [dark, oak])
    lathe(0, 0, [(4.91, 2.15), (5.24, 2.09), (8.65, 1.45), (9.25, 1.33)], [green, "bb8b52", "8e603b"])
    for i in range(8):
        a = i * pi / 4

        def p(u, v, z):
            return turn((u, -v, z), a, 0, 0)

        if near:
            rod(p(0, 2, 2.89), p(0, 3.19, 4.73), 0.124, wood)
            for v in [-1, 1]:
                rod(p(v * 1.29, 3.12, 4.84), p(v * 1.29, 3.12, 5.68), 0.063, cream)
            for t in [5.21, 5.68]:
                rod(p(-1.32, 3.12, t), p(1.32, 3.12, t), 0.058, cream)
            if i:
                X, Y, _ = p(0, 2.09, 1.27)
                window(X, Y, 1.27, 0.67, 1.28, cream, a)
            if i % 2 == 0:
                X, Y, _ = p(0, 1.68, 6.28)
                rect(X, Y, 6.23, 0.77, 0.37, 1.15, green, 0, a)
                X, Y, _ = p(0, 1.9, 6.28)
                rect(X, Y, 6.39, 0.54, 0.09, 0.82, glow, 0, a)
            rod(p(0.84, 1.99, 5.02), p(0.56, 1.25, 9.16), 0.05, wood)
        else:
            if i % 2 == 0:
                X, Y, _ = p(0, 1.74, 6.28)
                rect(X, Y, 6.36, 0.58, 0.14, 0.95, glow, 0, a)
            rod(p(0, 2, 3), p(0, 3.2, 4.63), 0.13, wood)
    door(0, -2.27, 0.08, 1.32, 2.24, stone)
    lathe(
        0,
        0,
        [(9, 1.67), (9.41, 1.67), (10.12, 1.49), (10.89, 0.8), (11.06, 0.28)],
        [cream, green, slate, ink],
        12 if near else 8,
    )
    rod((0, 0, 10), (0, -2.46, 10), 0.24, wood, n=8)
    if near:
        for s in [-1, 1]:
            rod((s * 1.31, 0.37, 9.38), (0, 3.37, 5.48), 0.085, cream)
            rod((s * 1.31, 0.37, 9.38), (s * 1.82, 1.76, 9.38), 0.095, green)
            rod((s * 1.82, 1.76, 9.38), (0, 3.37, 5.48), 0.081, green)
        rod((0, 1.03, 10), (0, 3.37, 5.48), 0.14, green)


def romanica():
    sand = "eac18a"
    terracotta = "ca6037"
    rect(0, 0.14, 0, 5.1, 6.53, 3.73, sand, 0.13)
    endwall(0, 0.14, 3.69, 5.09, 6.52, 1.62, sand)
    gable(0, 0.28, 3.61, 5.59, 6.95, 1.85, terracotta, "ea8951")
    lathe(0, 3.22, [(0, 1.76), (3, 1.7), (3.15, 1.89), (4.31, 0)], [stone, cream, red], 12 if near else 8)
    for s in [-1, 1]:
        h = 4.76 if s < 0 else 3.92
        if near:
            post(s * 3.06, -2.71, 0, 0.91, 0.1, wood)
            lathe(
                s * 3.06,
                -2.71,
                [(0.49, 0.21), (0.98, 0.387), (0.63 * h, 0.31), (h, 0.015)],
                ["273f31", "315739", "406042"],
                7,
            )
        else:
            lathe(s * 3.06, -2.71, [(0, 0.17), (0.98, 0.385), (h, 0.01)], "315739", 5)
        for i in range(3):
            y = -2.82 + i * 2.03
            if near:
                rect(s * 2.63, y, 0, 0.6, 0.53, 2.88, stone, 0.07)
                rect(s * 2.63, y, 2.86, 0.65, 0.59, 0.18, trim)
                window(s * 2.55, y + 0.96, 1.24, 0.58, 1.78, trim, s * pi / 2)
        if near:
            for j in range(16):
                y = -3 + j * 0.425
                rod((0, y, 5.61), (s * 2.78, y, 3.82), 0.078, "e57e48")
    rect(0, -2.94, 3.31, 4.52, 0.69, 2.9, sand, 0.06)
    rect(0, -2.94, 6.03, 4.85, 0.91, 0.26, trim, 0.06)
    for x in [-2, 0, 2]:
        rect(x, -2.94, 6.24, 0.47, 0.72, 1.24, sand)
        if near:
            rect(x, -2.94, 7.31, 0.67, 0.92, 0.18, cream)
    for x in [-1, 1]:
        front_arc(x, -3.31, 7.44, 0.77, 0.24, 0.74, trim, 10 if near else 3)
        lathe(x, -2.93, [(6.59, 0.54), (6.74, 0.38), (7.29, 0.26), (7.42, 0.09)], "836030", 8 if near else 5)
        if near:
            ball(x, -2.93, 6.5, 0.11, gold)
            post(x, -2.93, 7.39, 0.9, 0.053, dark)
    endwall(0, -2.94, 8.32, 4.52, 0.72, 0.93, sand)
    gable(0, -2.94, 8.23, 5.03, 1.06, 1.04, terracotta, red)
    cross(0, -2.93, 9.32, 0.98, dark)
    door(0, -3.13, 0.08, 1.62, 2.68, trim)
    for r, c, k in [(0.87, trim, 0.04), (0.67, wood, 0.11), (0.55, glow, 0.17)]:
        rod((0, -3.26, 4.51), (0, -3.31 - k, 4.51), r, c, n=12 if near else 6)
    if near:
        for i in range(4):
            a = i * pi / 4
            rod(
                (0.55 * cos(a), -3.5, 4.51 + 0.55 * sin(a)),
                (-0.55 * cos(a), -3.5, 4.51 - 0.55 * sin(a)),
                0.058,
                wood,
            )
        for s in [-1, 1]:
            window(s * 1.83, -3.13, 1.22, 0.39, 1.59, cream)
        for i in [-1, 0, 1]:
            a = pi + i * pi / 3
            x, y, _ = turn((0, -1.64, 0), a, 0, 3.22)
            window(x, y, 1.12, 0.36, 1.32, trim, a)
        rod((0, 3.38, 4.78), (0, 3.5, 4.78), 0.35, trim, n=8)
        rod((0, 3.38, 4.78), (0, 3.56, 4.78), 0.22, glow, n=8)


def meetinghouse():
    white = "fcf5de"
    wall = "e6dbc6"
    rect(0, 0.02, 0, 5.42, 8.19, 0.46, "918779", 0.18)
    rect(0, 0.02, 0.44, 5.22, 8, 4.37, wall, 0.09)
    endwall(0, 0.02, 4.68, 5.25, 8, 1.81, white)
    gable(0, 0.02, 4.63, 5.86, 8.67, 2.05, slate, white)
    rect(0, 0.02, 4.49, 5.68, 8.36, 0.26, white)
    for s in [-1, 1]:
        if not near:
            window(s * 1.82, -3.99, 1.24, 0.68, 2.57, white)
            for j in [-1, 1]:
                window(s * 2.61, j * 1.52, 1.24, 0.66, 2.57, white, s * pi / 2)
        if near:
            for j in range(4):
                y = -2.78 + j * 1.84
                for k in [-1, 1]:
                    rect(s * 2.64, y + 0.58 * k, 1.27, 0.15, 0.29, 2.41, green)
                window(s * 2.61, y, 1.24, 0.66, 2.57, white, s * pi / 2)
            window(s * 1.82, -3.99, 1.24, 0.68, 2.57, white)
            for end in [-1, 1]:
                rect(s * 2.54, end * 3.97, 0.39, 0.23, 0.22, 4.18, white)
            for k in [-1, 1]:
                rect(s * 1.3 + 0.58 * k, 4.05, 1.27, 0.29, 0.15, 2.41, green)
            window(s * 1.3, 4.02, 1.24, 0.66, 2.57, white, pi)
            rect(s * 0.98, -4.19, 0.31, 0.29, 0.37, 2.82, white)
            for j in range(3):
                rect(0, -4.34, 0.14 * j, 2.8 - 0.12 * j, 1.74 - 0.33 * j, 0.16, "bab2a6")
    rect(0, -3.98, 0.43, 1.65, 0.21, 2.63, green)
    if near:
        rect(0, -4.11, 0.43, 0.052, 0.075, 2.61, oak)
        for s in [-1, 1]:
            for z in [0.66, 1.75]:
                rect(s * 0.39, -4.12, z, 0.56, 0.05, 0.88, "336156")
            ball(s * 0.13, -4.18, 1.58, 0.06, gold)
        post(0, -2.6, 10.27, 0.7, 0.063, dark)
    endwall(0, -4.13, 3.05, 2.62, 0.61, 0.71, white)
    gable(0, -4.13, 3.03, 2.8, 0.73, 0.76, slate, white)
    y = -2.6
    rect(0, y, 5.61, 2.62, 2.57, 3.21, white, 0.05)
    for k in range(4):
        a = k * pi / 2
        x, v, _ = turn((0, -1.31, 0), a, 0, y)
        window(x, v, 6.93, 1.04, 1.4, white, a, green)
        if near:
            X, Y, _ = turn((0, -1.55, 0), a, 0, y)
            for j in range(4):
                rect(X, Y, 7.08 + j * 0.21, 0.94, 0.06, 0.083, "84a296", 0, a)
    rect(0, y, 8.62, 3.01, 3.01, 0.26, white, 0.06)
    hip(0, y, 8.88, 3.12, 3.12, 0.57, 1.72, slate)
    for j in range(8):
        a = (j + 0.5) * pi / 4
        post(cos(a) * 0.95, y + sin(a) * 0.95, 9.18, 1.79, 0.137, white, 6 if near else 4)
    if near:
        lathe(0, y, [(9.63, 0.6), (9.84, 0.4), (10.31, 0.29), (10.93, 0.09)], gold)
    lathe(0, y, [(10.87, 1.05), (11.12, 1.26), (11.56, 0.87), (15.17, 0.05)], [white, slate, "536777"])
    post(0, y, 15.11, 0.97, 0.046, gold, 4)
    if near:
        ball(0, y, 15.26, 0.18, gold)
        rod((-0.76, y, 15.78), (0.72, y, 15.78), 0.067, gold)
        rod((0.32, y, 15.78), (0.94, y, 15.78), 0.24, gold, 0)
        rect(-0.58, y, 15.62, 0.37, 0.073, 0.35, gold)


def bizantina():
    tuff = "d6a77b"
    rect(0, 0, 0, 6, 5.41, 3.28, tuff, 0.26)
    hip(0, 0, 3.18, 6.55, 6.55, 1.34, 3.22, red)
    for i in range(2):
        a = i * pi / 2
        rect(0, 0, 0, 3.42, 7, 4.69, stone, 0.15, a)
        endwall(0, 0, 4.68, 3.42, 7, 1.31, stone, a)
        gable(0, 0, 4.58, 3.93, 7.43, 1.49, brick, "db7545", a)
        if near:
            for z in [0.57, 2.86, 4.24]:
                rect(0, 0, z, 3.61, 7.06, 0.15, red, 0, a)
            for side in [-1, 1]:
                if i:
                    window(side * 3.52, 0, 1.36, 0.85, 2.34, trim, side * pi / 2)
    for x in [-1.81, 0, 1.81]:
        h = 3.76 if not x else 2.81
        lathe(
            x,
            3.01,
            [(0, 1.06), (h, 1.06), (h + 0.21, 1.21), (h + 1.15, 0)],
            [tuff, trim, red],
            10 if near else 5,
        )
        if near:
            window(x, 4, 1.13, 0.43, 1.29, cream, pi)
    lathe(
        0,
        0,
        [(5.29, 2.03), (5.81, 2.03), (6.09, 1.91), (7.74, 1.91), (7.99, 2.13)],
        [red, cream, tuff, cream],
    )
    for j in range(8):
        a = pi * j / 4
        if not near and j % 2 == 0:
            x, y, _ = turn((0, -1.77, 0), a, 0, 0)
            window(x, y, 6.16, 0.59, 1.34, red, a)
        if near:
            x, y, _ = turn((0, -1.77, 0), a, 0, 0)
            window(x, y, 6.16, 0.59, 1.34, red, a)
            X, Y, _ = turn((0.73, -1.77, 0), a, 0, 0)
            post(X, Y, 6.09, 1.69, 0.1, trim)
    lathe(
        0, 0, [(7.97, 2.24), (8.42, 2.14), (9.04, 1.62), (9.52, 0.86), (9.63, 0.15)], red, 16 if near else 8
    )
    if near:
        for j in range(8):
            a = j * pi / 4
            p = [
                (r * cos(a), r * sin(a), t)
                for t, r in [(8, 2.26), (8.5, 2.16), (9.09, 1.63), (9.55, 0.86), (9.66, 0.06)]
            ]
            for u, v in zip(p, p[1:]):
                rod(u, v, 0.062, "ed945a")
    post(0, 0, 9.55, 0.32, 0.26, gold)
    cross(0, 0, 9.79, 1.06)
    arch(0, -3.56, 1, 1.22, 3.16, blue)
    door(0, -3.64, 0.07, 1.38, 2.52, trim)
    if near:
        rod((0, -3.59, 3.64), (0, -3.79, 3.64), 0.37, gold, n=12)
        cross(0, -3.82, 3.31, 0.56, cream)
        for s in [-1, 1]:
            window(s * 2.37, -2.71, 1.01, 0.51, 1.68, cream)


def kilise():
    rng = random.Random(73)

    def chimney(x, y, w, h, lean, front=False):
        n = 16 if near else 7
        ph = [i * 2 * pi / n for i in range(n)]
        offsets = [rng.uniform(0.93, 1.06) for _ in ph]
        rings = []
        for z, r in [
            (0, 1),
            (0.18, 0.93),
            (0.46, 0.82),
            (0.56, 0.75),
            (0.69, 0.49),
            (0.82, 0.32),
            (0.855, 0.39),
            (0.91, 0.34),
            (1, 0.08),
        ]:
            ring = []
            for a, f in zip(ph, offsets):
                X = x + w * f * cos(a) * r + lean * z * z
                Y = y + w * f * sin(a) * r
                if front and z < 0.6:
                    Y = max(-1.91, Y)
                ring.append((X, Y, h * z + (rng.uniform(-0.09, 0.09) if z else 0)))
            rings.append(ring)
        if not near:
            skin([rings[i] for i in [0, 3, 5, 6, 8]], ["d5a276", "e3ba84", "714334", "92583b"])
            return
        skin(rings, ["bb805a", "d5a276", "e9bd8e", "d8ad83", "e3ba84", "714334", "92583b", "a76b49"])

    chimney(-2.32, 1.04, 1.57, 6.62, -0.41)
    chimney(1.83, 1.58, 1.73, 7.37, 0.74)
    chimney(0.12, 0, 3.42, 10.18, -0.59, True)
    # Frente talhada no tufo. Um nicho azul sobre a galeria de três arcos.
    rect(0, -1.875, 0.09, 4.31, 0.33, 3.87, "e1ab73", 0.12)
    endwall(0, -1.899, 3.94, 4.42, 0.32, 1.18, stone)
    for i in [-1, 0, 1]:
        x = i * 1.31
        if near:
            arch(x, -2.057, 0.16, 0.607, 2.81, "b97850", 0, 0.09)
        arch(x, -2.155, 0.18, 0.492, 2.54, wood, 0, 0.06)
        if i:
            window(x, -2.21, 0.99, 0.38, 1.09, "8b5036")
        else:
            arch(x, -2.23, 0.07, 0.41, 1.95, ink)
    if near:
        for i in [-1.5, -0.5, 0.5, 1.5]:
            x = i * 1.31
            lathe(
                x,
                -2.19,
                [(0.03, 0.18), (0.28, 0.13), (2.15, 0.119), (2.27, 0.19), (2.42, 0.19)],
                [stone, trim, stone, cream],
            )
        for z in [3.01, 3.29]:
            rect(0, -2.13, z, 4.35, 0.24, 0.126, "af6645")
        for i in range(8):
            rect(-1.82 + 0.52 * i, -2.14, 3.11, 0.21, 0.13, 0.21, stone)
        for s in [-1, 1]:
            rod((0, -2.1, 5.15), (s * 2.25, -2.1, 3.97), 0.13, "a55737")
            arch(s * 0.94, -2.12, 3.61, 0.19, 0.62, wood)
            for i in range(2):
                x = s * (3.41 - i * 0.14)
                window(x, 0.84, 1.4 + i * 1.91, 0.35, 0.84, wood, s * pi / 2, ink)
        for i in range(3):
            rect(0, -2.59, 0.078 * i, 1.78 - 0.15 * i, 1.1 - 0.27 * i, 0.092, stone, 0.07)
        for x, y, z in [(0.1, 3.06, 1.3), (-2.38, 2.36, 1.75), (1.92, 3, 2)]:
            window(x, y, z, 0.38, 0.9, wood, pi, ink)
        arch(0, 2.5, 3.42, 0.66, 1.52, "ecd0ab", pi, 0.4)
        for i in range(2):
            for j in range(3):
                rect((j - 1) * 0.37, 2.91, 3.62 + 0.58 * i, 0.18, 0.04, 0.3, ink)
    arch(0, -2.15, 3.54, 0.49, 1.12, blue)
    cross(0, -2.3, 3.59, 0.82, cream)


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
    ("inverno", stave, "402a26"),
    ("holanda", kerk, brick),
    ("holanda", stellingmolen, green),
    ("provenca", romanica, "ca6037"),
    ("novainglaterra", meetinghouse, slate),
    ("capadocia", kilise, "d5a276"),
    ("capadocia", bizantina, red),
]
for near in [True, False]:
    group = bpy.data.collections.new("Perto" if near else "Longe")
    bpy.context.scene.collection.children.link(group)
    for idx, (theme, fn, primary) in enumerate(plan):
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
        H = 1.72 * house
        if near:
            unit = min(0.412 / r, H / h)
            allmeta[key] = dict(theme=theme, primary=primary, unit=unit, house=house)
        meta = allmeta[key]
        unit = meta["unit"]
        lift = H / h
        if fn == stellingmolen:
            blades = H / (HUB + SPAN)
            lift = blades * HUB / 10
            unit = lift * 0.94
            meta.update(unit=unit, rotor=[blades * HUB, blades * FRONT, blades])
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
        bpy.ops.export_scene.gltf(
            filepath=str(dest),
            export_format="GLB",
            export_yup=True,
            use_selection=True,
            export_materials="EXPORT",
        )
        stats = dict(
            triangles=len(mesh.polygons),
            radius=r * unit,
            height=h * lift,
            sha256=sha256(dest.read_bytes()).hexdigest(),
            glow=glow if glow in pal else None,
        )
        # A6 mede o moinho até a ponta da pá vertical. O arquivo guarda apenas o corpo.
        top = h * lift
        if fn == stellingmolen:
            top = max(top, (HUB + 0.162) * blades)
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
        obj.location = ((idx % 4 - 1.5) * 1.2, (idx // 4 - 0.5) * 1.65, 0)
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
bpy.ops.wm.save_as_mainfile(filepath=str(out / "Marcos.blend"), compress=True)
