# Mede os três tipos de casa (chalé, hospedaria, anexo) nas pegadas: participação, área, razão comprido/largo do
# retângulo mínimo, preenchimento e altura (quartis). Uso: python3 medir.py cham.parquet > medidas.json
# Precisa de pyarrow, shapely e pyproj. Projeção Lambert-93 (EPSG:2154) para medir em metros.
import pyarrow.parquet as pq, collections, shapely.wkb as W, pyproj, statistics as st, math, json, sys
from shapely import transform
P=pyproj.Transformer.from_crs(4326,2154,always_xy=True)
fn=sys.argv[1]
t=pq.read_table(fn).to_pylist()
ANNEX={'garage','garages','shed','hut','roof','outbuilding','shelter','carport','barn','farm_auxiliary'}
BIG={'apartments','hotel','commercial','retail','office','civic','school'}
SMALL={'house','detached','bungalow','residential','chalet','semidetached_house','farm'}
out=collections.defaultdict(list)
for r in t:
  g=transform(W.loads(r['geometry']), lambda c: __import__('numpy').column_stack(P.transform(c[:,0],c[:,1])))
  a=g.area
  if a<15 or a>3000: continue
  m=g.minimum_rotated_rectangle; xs=list(m.exterior.coords)
  e=sorted(math.dist(xs[i],xs[i+1]) for i in range(2)); ratio=e[1]/e[0] if e[0]>0 else 1
  fill=a/m.area
  c=r['class']
  if c in ANNEX or (c is None and a<45): k='anexo'
  elif c in BIG or (c is None and a>=260): k='hospedaria'
  elif c in SMALL or (c is None and 45<=a<260): k='chale'
  else: continue
  out[k].append(dict(a=a,ratio=ratio,fill=fill,h=r['height'],f=r['num_floors'],shape=r['roof_shape']))
res={}
tot=sum(len(v) for v in out.values())
for k,v in out.items():
  q=lambda xs:[round(x,2) for x in (st.quantiles(xs,n=4) if len(xs)>3 else [0,0,0])]
  hs=[x['h'] for x in v if x['h']]
  res[k]=dict(n=len(v),share=round(len(v)/tot,3),area_q=q([x['a'] for x in v]),ratio_q=q([x['ratio'] for x in v]),fill_q=q([x['fill'] for x in v]),
     h_n=len(hs),h_q=q(hs),roof=collections.Counter(x['shape'] for x in v if x['shape']).most_common(3))
print(json.dumps(res,indent=1))
