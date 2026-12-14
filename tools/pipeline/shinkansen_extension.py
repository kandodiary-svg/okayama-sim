"""Extend the playable Shinkansen from Fukuyama to Hiroshima and Himeji to Shin-Kobe.
Input: MLIT National Land Numerical Information railway dataset N02-25 (zip),
existing jr.json and jr_himeji.json, GSI DEM tiles. Existing in-game alignments are kept.
Track height, double-track spacing, structures and platform extents beyond the seams
are estimates, not survey measurements.
"""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import math
import urllib.error
import urllib.request
import zipfile

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, percentile_filter
from scipy.spatial import cKDTree

LAT, LON = 34.66551000032155, 133.91967999999633
KX, KZ = math.cos(math.radians(LAT)) * 111320, 110540
GSI = "https://cyberjapandata.gsi.go.jp/xyz"
SOURCE = "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html"
STEP = 10

def project(coords):
    p = np.asarray(coords)[:, :2]
    return (p - [LON, LAT]) * [KX, -KZ]

def fetch(url, path):
    if not path.exists():
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url, timeout=12) as r:
                    path.write_bytes(r.read())
                break
            except urllib.error.HTTPError as error:
                if error.code == 404:
                    raise
                if attempt == 2:
                    raise
            except OSError:
                if attempt == 2:
                    raise
    return path

def merc(x, z, zoom):
    lat = np.radians(LAT - z / KZ)
    return (LON + x / KX + 180) * 2**zoom / 360, (1 - np.arcsinh(np.tan(lat)) / np.pi) * 2**zoom / 2

class Raster:
    def __init__(self, cache, layer, zoom, suffix):
        self.cache, self.layer, self.zoom, self.suffix = cache, layer, zoom, suffix
        self.images = {}
        cache.mkdir(parents=True, exist_ok=True)

    def ensure(self, keys):
        def tile(key):
            x, y = key
            path = self.cache / f"{self.layer}-{self.zoom}-{x}-{y}.{self.suffix}"
            try:
                fetch(f"{GSI}/{self.layer}/{self.zoom}/{x}/{y}.{self.suffix}", path)
                with Image.open(path) as im:
                    a = np.asarray(im.convert("RGB"))
                if self.layer == "dem_png":
                    a = a.astype(np.int32)
                    v = a[:, :, 0] * 65536 + a[:, :, 1] * 256 + a[:, :, 2]
                    a = np.where(v < 8388608, v, v - 16777216) / 100
                    a[v == 8388608] = np.nan
                return key, a
            except OSError:
                return key, None
        with ThreadPoolExecutor(max_workers=24) as pool:
            self.images.update(pool.map(tile, sorted(set(keys) - self.images.keys())))

    def pixels(self, x, z):
        x, y = merc(x, z, self.zoom)
        return x * 256, y * 256

    def gather(self, ix, iy):
        a, b = ix // 256, iy // 256
        photo = self.layer != "dem_png"
        out = np.zeros((*ix.shape, 3), np.uint8) if photo else np.full(ix.shape, np.nan)
        if photo:
            out[:] = [102, 129, 145] # water outside the photo coverage
        for key in set(zip(a.ravel(), b.ravel())):
            im = self.images.get(key)
            if im is None:
                continue
            m = (a == key[0]) & (b == key[1])
            out[m] = im[iy[m] % 256, ix[m] % 256]
        return out

    def heights(self, x, z):
        px, py = self.pixels(x, z)
        px, py = px - 0.5, py - 0.5
        ix, iy = np.floor(px).astype(int), np.floor(py).astype(int)
        u, v = px - ix, py - iy
        num, den = np.zeros(x.shape), np.zeros(x.shape)
        for dx, dy, w in ((0,0,(1-u)*(1-v)), (1,0,u*(1-v)), (0,1,(1-u)*v), (1,1,u*v)):
            h = self.gather(ix+dx, iy+dy)
            ok = np.isfinite(h)
            num += np.where(ok, h, 0)*w
            den += ok*w
        return np.where(den > 0, num/np.maximum(den, 1e-9), np.nan)

def railway(archive):
    with zipfile.ZipFile(archive) as z:
        def read(name):
            suffix = '_' + name + '.geojson'
            path = next(f for f in z.namelist() if f.endswith(suffix))
            return [a for a in json.loads(z.read(path))["features"]
                    if a["properties"]["N02_003"] == "山陽新幹線"]
        segments = [[tuple(p[:2]) for p in e["geometry"]["coordinates"]] for e in read("RailroadSection")]
        station = {e["properties"]["N02_005"]: e["geometry"]["coordinates"] for e in read("Station")}
    # The main line is topologically connected, except for two alternative Hiroshima
    # station tracks. Traverse each orientation towards the endpoint, skipping visited nodes.
    g = defaultdict(list)
    for seg in segments:
        g[seg[0]].append(seg); g[seg[-1]].append(seg[::-1])
    def walk(p, end, seen):
        if p == end:
            return [p]
        for seg in sorted(g[p], key=lambda s: (abs(s[-1][0]-end[0]), s[-1])):
            if seg[-1] in seen:
                continue
            later = walk(seg[-1], end, seen | {seg[-1]})
            if later:
                return seg[:-1] + later
        return None
    configs = [("hw", (133.37239,34.49158), (132.47351,34.39948), ["福山","新尾道","三原","東広島","広島"]),
               ("he", (134.68858,34.82667), (135.49446,34.73191), ["姫路","西明石","新神戸"])]
    for key, p, q, names in configs:
        line = project(walk(p, q, {p}))
        ar = np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))]
        ss = np.arange(0, ar[-1], STEP)
        xy = np.column_stack([np.interp(ss,ar,line[:,j]) for j in range(2)])
        tree = cKDTree(xy)
        stops = {}
        for name in names:
            polyline = project(station[name])
            mid = np.mean(polyline[[0,-1]], axis=0)
            offset, k = tree.query(mid)
            assert offset < 30, (name, offset)
            stops[name] = k
        end = stops[names[-1]]
        yield key, xy[:end+76], stops

def dec(row, dim):
    return np.cumsum(row[dim]) / 10

def enc(a):
    return np.diff(np.r_[0,np.rint(np.asarray(a)*10).astype(int)]).tolist()

def regions(flag, ss, minimum):
    starts = np.flatnonzero(np.diff(np.r_[False, flag, False].astype(int))==1)
    ends = np.flatnonzero(np.diff(np.r_[False, flag, False].astype(int))==-1)-1
    return [[round(float(ss[a]),1),round(float(ss[b]),1)] for a,b in zip(starts,ends) if ss[b]-ss[a]>=minimum]

def shape_height(G, stopidx, y0, step):
    # Estimate a grade-limited profile from low terrain rather than following hills
    # above tunnels, with level segments at stations.
    good = np.flatnonzero(np.isfinite(G))
    assert len(good) > len(G)*.95, 'Incomplete GSI height coverage'
    G = np.interp(np.arange(len(G)), good, G[good])
    h = gaussian_filter1d(percentile_filter(G, 25, size=115, mode='nearest')+4, 20)
    slope = .021*step
    k = np.arange(len(h))
    lo = y0-slope*k
    hi = y0+slope*k
    last_y, last_end = float(y0), 0
    for p in sorted(stopidx):
        a,b=max(1,p-21),min(len(h)-1,p+21)
        station_y = float(np.percentile(G[max(0,p-20):p+21],35))+5
        delta=slope*(a-last_end)
        station_y=float(np.clip(station_y,last_y-delta,last_y+delta))
        dist = np.maximum(0,np.maximum(a-k,k-b))
        lo=np.maximum(lo,station_y-slope*dist)
        hi=np.minimum(hi,station_y+slope*dist)
        last_y,last_end=station_y,b
    h = np.clip(h,lo,hi)
    for i in range(len(h)-2,-1,-1):
        h[i] = np.clip(h[i],h[i+1]-slope,h[i+1]+slope)
    for i in range(1,len(h)):
        h[i] = np.clip(h[i],h[i-1]-slope,h[i-1]+slope)
    return h, G

def vec(dxz):
    return dxz / np.linalg.norm(dxz,axis=-1,keepdims=True)

def offs(xy):
    tang = vec(np.gradient(xy,axis=0))
    return tang[:,::-1] * [-1,1]

def make(data_dir, archive, cache):
    old_e = json.loads((data_dir/'jr_himeji.json').read_text())
    old = [l for l in json.loads((data_dir/'jr.json').read_text())["lines"] if l["key"]=="shinkansen"]
    dem = Raster(cache,'dem_png',14,'png')
    cfg = list(railway(archive))
    tail = {l["ti"]: np.asarray(l["p"]).reshape((-1,3)) for l in old}
    ends = [tail[1][0],tail[0][0]]
    xe = old_e["branches"][0]
    E = np.column_stack([dec(xe,'x'),dec(xe,'z')])
    requests = [merc(*(xy.T),14) for _,xy,_ in cfg]
    keys = {(int(x)+a,int(y)+b) for tx,ty in requests for x,y in zip(tx[::20],ty[::20]) for a in (-1,0,1) for b in (-1,0,1)}
    dem.ensure(keys)
    print('DEM tiles',sum(a is not None for a in dem.images.values()),'of',len(keys),flush=True)
    result=[]
    terrain=[]
    for k,xy,st in cfg:
        if k=="he":
            anchor=E[-1]
            y0=dec(xe,'y')[-1]
        else:
            anchor=(ends[0][[0,2]]+ends[1][[0,2]])/2
            y0=(ends[0][1]+ends[1][1])/2
        d, ix=cKDTree(xy).query(anchor)
        assert d<50,(k,d,anchor)
        xy=xy[ix:].copy()
        st={n:i-ix for n,i in st.items() if i-ix>0}
        # Retain existing seam position, smooth both tangent and lateral errors.
        t=np.arange(len(xy))*STEP
        w=np.maximum(0,1-t/450)**2
        tangent=vec(E[-1]-E[-5]) if k=="he" else vec(tail[1][0,[0,2]]-tail[1][10,[0,2]])
        shift=anchor-xy[0]
        shift_curve=(t[:,None]*(tangent-vec(xy[3]-xy[0])))*np.maximum(0,1-t[:,None]/220)**3
        xy+=shift*w[:,None]+shift_curve
        h,G=shape_height(dem.heights(*xy.T),st.values(),y0,STEP)
        stn=[dict(name=n,s=round(float(t[i]),1),plat=420,own=1) for n,i in st.items()]
        tn=G-h>10
        bg=G-h < -5
        for p in st.values():
            # New platforms are an open-air station model, not surveyed buildings.
            tn[p-23:p+24]=False
        t0=float(dec(xe,'s')[-1]) if k=="he" else 0
        tun=regions(tn,t+t0,80); brg=regions(bg&~tn,t+t0,45)
        terrain.append((xy,h,tn,bg))
        half=np.full(len(t),2.2)
        normals=offs(xy)
        lanes=[]
        if k=="he":
            for side,l in zip((-1,1),old_e["lanes"]):
                xy_l=xy+side*half[:,None]*normals
                last=np.array([dec(l,'x')[-1],dec(l,'z')[-1]])
                xy_l+=(last-xy_l[0])*w[:,None]
                ly=h+(dec(l,'y')[-1]-h[0])*w
                ll={**l,'L':float(t0+t[-1]),'stations':l["stations"]+[{**q,'s':q['s']+t0} for q in stn],
                    'tun':l['tun']+tun,'brg':l['brg']+brg}
                for dim,a in [('x',xy_l[:,0]),('z',xy_l[:,1]),('y',ly),('g',G),('s',t+t0)]:
                    ll[dim]=enc(np.r_[dec(l,dim),a[1:]])
                lanes.append(ll)
            b={**xe,'name':'山陽新幹線（姫路・新神戸）','L':float(t0+t[-1]),
               'stations':xe['stations']+[{**q,'s':q['s']+t0} for q in stn],
               'half':xe['half']+[22]*(len(t)-1),'tun':xe['tun']+tun,'brg':xe['brg']+brg,'lanes':lanes}
            for dim,a in [('x',xy[:,0]),('z',xy[:,1]),('y',h),('g',G),('s',t+t0)]:
                b[dim]=enc(np.r_[dec(xe,dim),a[1:]])
        else:
            # Avoid cutting through the existing Fukuyama platform. This seam is
            # about 1.3 km beyond the original station centre.
            for side,e in zip((-1,1),ends):
                lane=xy+side*half[:,None]*normals
                lane+=(e[[0,2]]-lane[0])*w[:,None]
                ly=h+(e[1]-h[0])*w
                lanes.append(dict(s=enc(t),x=enc(lane[:,0]),z=enc(lane[:,1]),y=enc(ly),stations=stn))
            b=dict(key=k,name="山陽新幹線（福山・広島）",hs=True,el=1,parent=None,rs=0,ps=0,join=0,r0=0,
                   L=float(t[-1]),s=enc(t),x=enc(xy[:,0]),z=enc(xy[:,1]),y=enc(h),g=enc(G),
                   half=[22]*len(t),tun=tun,brg=brg,stations=stn,lanes=lanes)
        print(k,d,b['L'],[(q['name'],q['s']) for q in b['stations']],flush=True)
        result.append(b)
    out=dict(source=SOURCE,note='国土交通省「国土数値情報（鉄道データ）」（2025年度）を加工。縦断・ホーム・構造物は推定。地形は国土地理院。',step=STEP,branches=result)
    (data_dir/'jr_shinkansen_extension.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
    return terrain,dem

def make_terrain(data_dir, cache, terrain, dem):
    """Add lazily loaded 2 km terrain tiles without changing the existing manifest."""
    man = json.loads((data_dir/'outer.json').read_text())
    d = data_dir/'outer'
    d.mkdir(exist_ok=True)
    old = {(q['i'],q['j']):q for q in man['tiles'] if q['kind'] in ('W','F')}
    raw = np.fromfile(data_dir/'outer_h.bin', dtype='<i2')
    def terrain_samples(xy,h,tn,bg):
        portal = np.zeros(len(tn),bool)
        for a,b in regions(tn,np.arange(len(tn))*STEP,80):
            i,j=int(a/STEP),int(b/STEP)
            portal[i:min(i+4,j+1)]=True
            portal[max(i,j-3):j+1]=True
        return np.column_stack((xy,h,tn,bg,portal))
    P = np.concatenate([terrain_samples(*part) for part in terrain])
    tree = cKDTree(P[:,:2])
    cell, N, W = 2000,101,256
    keys=set()
    for x,z in P[::8,:2]:
        i,j=np.floor([x/cell,z/cell]).astype(int)
        keys.update((i+a,j+b) for a in (-1,0,1) for b in (-1,0,1))
    keys={ (i,j) for i,j in keys if (i,j) not in old and
          tree.query(np.array(np.meshgrid((i+np.linspace(0,1,5))*cell,
                                          (j+np.linspace(0,1,5))*cell)).reshape(2,-1).T)[0].min()<2000 }
    photo = Raster(cache,'seamlessphoto',14,'jpg')
    rkeys=set()
    for i,j in keys:
        px,py=merc(np.array([i,i+1])*cell,np.array([j,j+1])*cell,14)
        rkeys.update((a,b) for a in range(int(px[0]),int(px[1])+1)
                           for b in range(int(py[0]),int(py[1])+1))
    dem.ensure(rkeys)
    photo.ensure(rkeys)
    if sum(photo.images[k] is not None for k in rkeys)<len(rkeys)*.9:
        raise RuntimeError('Incomplete GSI aerial coverage')
    tiles=[]
    ed={(0,-1):((0,slice(None)),(-1,slice(None))), (0,1):((-1,slice(None)),(0,slice(None))),
        (-1,0):((slice(None),0),(slice(None),-1)),(1,0):((slice(None),-1),(slice(None),0))}
    for i,j in sorted(keys):
        i,j=int(i),int(j)
        x,z=np.meshgrid((i+np.linspace(0,1,N))*cell,(j+np.linspace(0,1,N))*cell)
        h=np.nan_to_num(dem.heights(x,z))
        dist,ind=tree.query(np.stack((x,z),axis=-1),distance_upper_bound=100)
        close=np.isfinite(dist)
        samples=P[np.minimum(ind,len(P)-1)]
        # Small cuttings align the mesh to the track; preserve ground over tunnels.
        cut=close & (((samples[:,:,3]==0) & (samples[:,:,4]==0)) | (samples[:,:,5]==1))
        h=np.where(cut,np.minimum(h,samples[:,:,2]-0.8+np.maximum(0,dist-25)*.65),h)
        for (a,b),(dst,src) in ed.items():
            q=old.get((i+a,j+b))
            if not q:
                continue
            n=q['nh']
            if q.get('hf'):
                H=np.fromfile(d/(q['key']+'.h'),dtype='<i2').reshape(n,n)
            else:
                H=raw[q['k']:q['k']+n*n].reshape(n,n)
            h[dst]=np.interp(np.linspace(0,1,N),np.linspace(0,1,n),H[src]/10)
        key=f'hs_{i}_{j}'
        np.rint(h*10).astype('<i2').tofile(d/(key+'.h'))
        u=(np.arange(W)+.5)/W
        x,z=np.meshgrid((i+u)*cell,(j+u)*cell)
        px,py=photo.pixels(x,z)
        rgb=photo.gather(px.astype(int),py.astype(int))
        Image.fromarray(rgb).save(d/(key+'.jpg'),quality=84,optimize=True)
        tiles.append(dict(i=i,j=j,x0=i*cell,z0=j*cell,key=key,kind='W',k=-1,s=cell,nh=N,px=W,hf=1))
    (data_dir/'jr_shinkansen_terrain.json').write_text(json.dumps(tiles,separators=(',',':')))
    print('Extension terrain tiles:',len(tiles),flush=True)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive',type=Path)
    parser.add_argument('--data-dir',type=Path,required=True)
    parser.add_argument('--cache',type=Path,default=Path('/tmp/okayama-shinkansen-rasters'))
    parser.add_argument('--terrain',action='store_true')
    cfg=parser.parse_args()
    terrain,dem=make(cfg.data_dir,cfg.archive,cfg.cache)
    if cfg.terrain:
        make_terrain(cfg.data_dir,cfg.cache,terrain,dem)
