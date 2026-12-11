import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import sys, json, pickle, re, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pois import load as loadp, xy
from shapely.geometry import Point, LineString, Polygon
from shapely.strtree import STRtree
F=pickle.load(open(os.path.join(SFD,'facades.pkl'),'rb'))
F=[f for f in F if f['cov']>=1.5]
# 同じ壁が少しずれた面として何本もある（建物の種類違い・ビンの境目）→ 向き 3° 以内・前後 0.6m 以内で重なる・つながる面を 1 本にまとめる（いちばん手前の面に置く）
def _merge(F):
    n=len(F); par=list(range(n))
    def fd(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    G=[np.array(f['n']) for f in F]; M=[(np.array(f['p0'])+np.array(f['p1']))/2 for f in F]
    T=STRtree([LineString([f['p0'],f['p1']]).buffer(0.7) for f in F])
    for i,f in enumerate(F):
        for j in T.query(LineString([f['p0'],f['p1']])):
            if j<=i or G[i]@G[j]<0.9986: continue
            if abs(F[i]['y0']-F[j]['y0'])>1.5: continue   # 低層の壁と、手前の低い棟の上に立つ高層の壁はつなげない
            u=np.array([-G[i][1],G[i][0]]); dc=abs((M[j]-M[i])@G[i])
            if dc>0.6: continue
            a0,a1=sorted([np.array(f['p0'])@u,np.array(f['p1'])@u]); b0,b1=sorted([np.array(F[j]['p0'])@u,np.array(F[j]['p1'])@u])
            if min(a1,b1)-max(a0,b0)<-0.4: continue
            par[fd(j)]=fd(i)
    from collections import defaultdict
    grp=defaultdict(list)
    for i in range(n): grp[fd(i)].append(i)
    out=[]
    for L in grp.values():
        if len(L)==1: out.append(F[L[0]]); continue
        nn=np.mean([G[i] for i in L],0); nn/=np.linalg.norm(nn); u=np.array([-nn[1],nn[0]])
        c=max(M[i]@nn for i in L)   # いちばん手前
        ts=[np.array(F[i][k])@u for i in L for k in ('p0','p1')]
        t0,t1=min(ts),max(ts)
        out.append(dict(p0=list(u*t0+nn*c),p1=list(u*t1+nn*c),n=list(nn),y0=min(F[i]['y0'] for i in L),y1=max(F[i]['y1'] for i in L),cov=max(F[i]['cov'] for i in L)))
    return out
_n0=len(F); F=_merge(F); print('merged facades',_n0,'->',len(F))
# 前を別の建物の壁がふさいでいる面（低い棟の奥に立つ高層棟の壁など）は店の面にしない
from block import blocked as _blk
def _hidden(f):
    p0=np.array(f['p0']); p1=np.array(f['p1']); D=np.array([f['n'][0],0,f['n'][1]])
    k=0
    for s in (0.2,0.5,0.8):
        m=p0+(p1-p0)*s
        if _blk(m[0],m[1],f['y0']+2.6,D): k+=1
    return k>=2
_n0=len(F); F=[f for f in F if not _hidden(f)]; print('hidden facades',_n0-len(F))
FL=[LineString([f['p0'],f['p1']]) for f in F]; FT=STRtree(FL)
# roads
R=[]; RI=[]
for w in json.load(open(os.path.join(SFD,'roads.json')))['elements']:
    hw=w['tags'].get('highway')
    if hw in('steps','corridor','elevator','proposed','construction','platform','bus_stop'): continue
    if w['tags'].get('tunnel') or w['tags'].get('layer','0').startswith('-'): continue
    if w['tags'].get('bridge') and hw in('footway',): continue
    pts=[((p['lon']-133.91968)*91545,(34.66551-p['lat'])*110540) for p in w['geometry']]
    if len(pts)>1: R.append(LineString(pts)); RI.append(hw)
RT=STRtree(R)
# facade front clearance + street
for i,f in enumerate(F):
    p0=np.array(f['p0']); p1=np.array(f['p1']); n=np.array(f['n']); m=(p0+p1)/2; L=np.linalg.norm(p1-p0)
    f['len']=L
    # clearance: ray from m+0.2n outwards 40m; nearest other facade hit
    ray=LineString([m+n*0.2, m+n*40]); clr=40
    for k in FT.query(ray):
        if k==i: continue
        g=ray.intersection(FL[k])
        if not g.is_empty:
            d=Point(*(m+n*0.2)).distance(g); clr=min(clr,d+0.2)
    f['clr']=clr
    # street: nearest road whose nearest point is in front (dot>0) within clearance+3 and 30
    best=None
    for k in RT.query(Point(*m).buffer(32)):
        q=R[k].interpolate(R[k].project(Point(*m))); v=np.array([q.x,q.y])-m; d=np.linalg.norm(v)
        if d>32: continue
        if d>0.1 and v@n/d<0.5: continue
        if d>clr+4: continue
        if best is None or d<best[0]: best=(d,RI[k])
    f['road']=best
pickle.dump(F,open(os.path.join(SFD,'facades2.pkl'),'wb'))
st=[f for f in F if f['road'] and f['clr']>2.2]
print('facades',len(F),'street-facing',len(st))
