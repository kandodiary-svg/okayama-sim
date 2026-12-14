"""Pack adjacent extension tiles into compact static assets for deployment."""
import json
from pathlib import Path
from itertools import islice

ROOT=Path(__file__).resolve().parents[2]/'data'
source=ROOT/'jr_shinkansen_terrain.json'
tiles=json.loads(source.read_text())
tiles.sort(key=lambda t:(t['i']//4,t['j']//4,t['i'],t['j']))
group=iter(tiles)
for i in range(0,len(tiles),18):
    bunch=list(islice(group,18))
    name=f'hs_pack_{i//18:02d}.bin'
    stream=bytearray()
    for t in bunch:
        h=(ROOT/'outer'/f"{t['key']}.h").read_bytes()
        jpg=(ROOT/'outer'/f"{t['key']}.jpg").read_bytes()
        assert len(h)==t['nh']*t['nh']*2
        t.update(pack=name,hoff=len(stream),aoff=len(stream)+len(h),alen=len(jpg))
        stream+=h+jpg
    (ROOT/'outer'/name).write_bytes(stream)
source.write_text(json.dumps(tiles,separators=(',',':')))
