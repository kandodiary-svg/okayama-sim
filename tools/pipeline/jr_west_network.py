"""Generate selectable JR West conventional railway graphs from MLIT N02-25."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import zipfile
import numpy as np
from shinkansen_extension import project, Raster, merc

LABELS = {'山陽線':'山陽本線','東海道線':'東海道本線（JR京都線・JR神戸線・琵琶湖線）',
          '山陰線':'山陰本線（嵯峨野線を含む）','紀勢線':'紀勢本線（きのくに線）',
          '福知山線':'福知山線（JR宝塚線）','関西線':'関西本線（大和路線を含む）',
          '北陸線':'北陸本線','片町線':'片町線（学研都市線）','桜島線':'桜島線（JRゆめ咲線）',
          '高山線':'高山本線','吉備線':'吉備線（桃太郎線）','桜井線':'桜井線（万葉まほろば線）'}
DIESEL = set('山陰線 芸備線 姫新線 木次線 因美線 境線 福塩線 津山線 吉備線 小浜線 越美北線 城端線 氷見線 高山線 大糸線 山口線 岩徳線 美祢線'.split())
# Mixed traction lines use a safe stock fallback; these are not claimed as current diagrams.

def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf8')

def rows(z, name):
    fname=next(n for n in z.namelist() if n.endswith('_'+name+'.geojson'))
    return [r for r in json.loads(z.read(fname))['features']
            if (r['properties']['N02_004'], str(r['properties']['N02_002'])) == ('西日本旅客鉄道','2')]

def coordinates(row):
    geom=row['geometry']
    if geom['type'] != 'LineString':
        raise ValueError(geom['type'])
    return [tuple(p[:2]) for p in geom['coordinates']]

def build(archive, out, cache):
    with zipfile.ZipFile(archive) as z:
        rail=defaultdict(list)
        station=defaultdict(list)
        for r in rows(z,'RailroadSection'): rail[r['properties']['N02_003']].append(coordinates(r))
        for r in rows(z,'Station'): station[r['properties']['N02_003']].append((r['properties']['N02_005'], coordinates(r)))
    dem = Raster(cache, 'dem_png', 10, 'png')
    coords = project([p for lines in rail.values() for pts in lines for p in pts])
    # Surround the track with enough DEM for the in-cab view.
    offsets = [(0,0), (8000,0), (-8000,0), (0,8000), (0,-8000), (8000,8000),(-8000,-8000),(8000,-8000),(-8000,8000)]
    for dx,dz in offsets:
        tx, ty=merc(coords[:,0]+dx,coords[:,1]+dz,dem.zoom)
        dem.ensure(zip(tx.astype(int),ty.astype(int)))
    if not any(img is not None for img in dem.images.values()):
        raise RuntimeError('Could not download GSI elevation tiles')
    out.mkdir(parents=True,exist_ok=True)
    manifest=[]
    for i,k in enumerate(sorted(rail)):
        segments={}; edges=set()
        for coords in rail[k]:
            for a,b in zip(coords,coords[1:]):
                if a != b: edges.add(tuple(sorted((a,b))))
        stops=defaultdict(set)
        for name,coords in station[k]:
            pts=project(coords)
            ds=np.linalg.norm(np.diff(pts,axis=0),axis=1)
            accum=np.r_[0,np.cumsum(ds)]
            halfway=accum[-1]/2
            j=max(0,min(len(ds)-1,int(np.searchsorted(accum,halfway,side='right')-1)))
            a,b=coords[j:j+2]
            edge=tuple(sorted((a,b)))
            if edge in edges and ds[j]>2:
                t=(halfway-accum[j])/ds[j]
                if 0.015<t<0.985:
                    p=tuple(a[v]+(b[v]-a[v])*t for v in (0,1))
                    segments.setdefault(edge,set()).add(p)
                else: p=a if t<=0.015 else b
            else:
                nodes={p for edge in edges for p in edge}
                matches=[(abs(halfway-accum[j]),q) for j,q in enumerate(coords) if q in nodes]
                if not matches: raise ValueError(f'Unmatched station {k} {name}')
                p=min(matches)[1]
            stops[name].add(p)
        graph=defaultdict(set)
        for a,b in sorted(edges):
            mid=sorted(segments.get((a,b),()),key=lambda x:sum((x[i]-a[i])**2 for i in (0,1)))
            for x,y in zip([a,*mid],[*mid,b]):
                graph[x].add(y); graph[y].add(x)
        parts={}
        for p in sorted(graph):
            if p in parts:continue
            number=len(parts); parts[p]=number; work=[p]
            for a in work:
                for b in graph[a]:
                    if b not in parts:parts[b]=number;work.append(b)
        nodes=sorted(graph); nids={p:j for j,p in enumerate(nodes)}; ends=sorted({parts[p] for pp in stops.values() for p in pp})
        group={c:j for j,c in enumerate(ends)}
        srows=[[name, sorted(nids[p] for p in pp),sorted({group[parts[p]] for p in pp})] for name,pp in sorted(stops.items())]
        counts=[sum(g in rr[2] for rr in srows) for g in group.values()]
        if min(counts)<2: raise ValueError(f'{k} has a component with fewer than two stations')
        xy=project(nodes); heights=dem.heights(*xy.T)
        good=np.isfinite(heights)
        if not np.any(good): raise ValueError(f'Missing elevation for {k}')
        if k!='本四備讃線' and good.mean()<0.85: print(f'{k}: elevation coverage {good.mean():.1%}')
        heights=np.where(good,heights,0)
        packed=np.rint(np.c_[xy,heights]*10).astype(int)
        dump(out/f'{i}.json',{'nodes':packed.tolist(), 'edges':[[nids[a],nids[b]] for a in nodes for b in sorted(graph[a]) if a<b],
                              'stations':srows,'components':[group.get(parts[p],-1) for p in nodes]})
        manifest.append({'id':i,'name':LABELS.get(k,k),'source':k,'diesel':k in DIESEL,'stations':[[a,c] for a,b,c in srows]})
    # Regional DEM tiles, quantized to signed 16-bit metres. Load lazily by route, not at app startup.
    tdir=out/'dem'; tdir.mkdir(exist_ok=True)
    present=[]
    for (x,y),img in dem.images.items():
        if img is None: continue
        np.where(np.isfinite(img),np.rint(img),0).astype('<i2').tofile(tdir/f'{x}_{y}.bin')
        present.append([int(x),int(y)])
    dump(out/'index.json',{'lines':manifest,'dem':sorted(present),'zoom':dem.zoom})
    print(f'{len(manifest)} named lines; {sum(len(r["stations"]) for r in manifest)} line/station records; {len(present)} DEM tiles')

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('archive',type=Path)
    ap.add_argument('--out',type=Path,default=Path('data/jr_west'))
    ap.add_argument('--cache',type=Path,default=Path('/tmp/jr-west-cache'))
    a=ap.parse_args(); build(a.archive,a.out,a.cache)
