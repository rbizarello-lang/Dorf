# Baixa as pegadas de prédios do centro de Chamonix da Overture Maps (release 2026-11-18.0, origem quase toda OpenStreetMap)
# para cham.parquet. Precisa de pyarrow. Os dados são ODbL: o parquet não vai para o repositório, só os números agregados.
import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq
s3=fs.S3FileSystem(anonymous=True, region='us-west-2')
d=ds.dataset('overturemaps-us-west-2/release/2026-11-18.0/theme=buildings/type=building/', filesystem=s3, format='parquet')
f=(pc.field('bbox','xmin')>6.855)&(pc.field('bbox','xmax')<6.885)&(pc.field('bbox','ymin')>45.915)&(pc.field('bbox','ymax')<45.932)
cols=['id','geometry','height','num_floors','roof_shape','roof_material','roof_color','facade_color','facade_material','subtype','class','sources','names']
t=d.to_table(filter=f, columns=cols)
pq.write_table(t,'cham.parquet'); print(t.num_rows)
