"""Despejo dos marcos da A7 para a conferência do porte em TypeScript (`node scripts/marcos.mjs`).

Executa só as definições de `marcos.py` e `paisagens.py` (sem exportar nada) e grava, por marco e distância, em
`.cache/marcos-a7/despejo/<kit>[-far].json`: os polígonos como o script os monta (vértices, faces, cores) e os triângulos que
o Blender deixa depois de triangular, acertar as normais e validar a malha (o mesmo caminho da exportação), cada um com o
polígono de origem. Rode com o Python do Blender: `blender -b --factory-startup --python-exit-code 1 -P scripts/blender/despejo.py`
ou com o módulo `bpy` do PyPI na mesma versão (5.2.2).
"""

import json
import sys
from pathlib import Path

import bpy  # antes do bmesh: no módulo do PyPI o bmesh só existe depois do bpy
import bmesh

root = Path(__file__).resolve().parents[2]
out = root / ".cache" / "marcos-a7" / "despejo"
out.mkdir(parents=True, exist_ok=True)
CUT = "bpy.context.preferences.filepaths.save_version"
for script in ["marcos.py", "paisagens.py"]:
    src = root / "scripts" / "blender" / script
    text = src.read_text(encoding="utf8")
    head, tail = text.split(CUT)
    # Só as definições: a cena de fábrica e a exportação ficam de fora.
    head = head.replace("bpy.ops.wm.read_factory_settings(use_empty=True)", "")
    ns = {"__file__": str(src), "__name__": "a7"}
    exec(compile(head, str(src), "exec"), ns)
    exec(tail[tail.index("plan = [") : tail.index("]\nfor near") + 1], ns)
    for near in [True, False]:
        for entry in ns["plan"]:
            fn = entry[1]
            ns.update(near=near, verts=[], cache={}, faces=[], colors=[])
            fn()
            verts, faces, colors = ns["verts"], ns["faces"], ns["colors"]
            mesh = bpy.data.meshes.new("despejo")
            mesh.from_pydata(verts, [], faces)
            bm = bmesh.new()
            bm.from_mesh(mesh)
            lay = bm.faces.layers.int.new("src")
            for i, f in enumerate(bm.faces):
                f[lay] = i
            bmesh.ops.triangulate(bm, faces=list(bm.faces))
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()
            mesh.validate()
            srcs = mesh.attributes["src"].data
            tris = [[srcs[p.index].value, *p.vertices] for p in mesh.polygons]
            name = fn.__name__ + ("" if near else "-far")
            doc = dict(verts=verts, faces=faces, colors=colors, tris=tris, coords=[list(v.co) for v in mesh.vertices])
            (out / (name + ".json")).write_text(json.dumps(doc), encoding="utf8")
            bpy.data.meshes.remove(mesh)
            print("despejo", name, len(faces), "polígonos", len(tris), "triângulos")
sys.stdout.flush()
