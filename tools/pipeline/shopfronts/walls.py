import os
SFD=os.environ.get('SFW','/tmp/sf'); REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
import sys, json, pickle, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from load import load
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
T,ids=load()
n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); l=np.linalg.norm(n,axis=1)+1e-9; ny=n[:,1]/l
bl=ids>0
V=T[(abs(ny)<0.2)&(l>1e-4)&bl]
R=T[(ny>0.8)&bl]
print('vert',len(V),'roof',len(R))
roofs=[]
for t in R:
    p=Polygon([(t[0,0],t[0,2]),(t[1,0],t[1,2]),(t[2,0],t[2,2])])
    if p.area>0.05: roofs.append((p,float(t[:,1].min())))
RT=STRtree([r[0] for r in roofs]); print('roofs',len(roofs))
segs=[]
for t in V:
    P=t[:,[0,2]].astype(float); best=0
    for i in range(3):
        for j in range(i+1,3):
            q=np.linalg.norm(P[i]-P[j])
            if q>best: best=q; a,b=P[i],P[j]
    if best<0.05: continue
    u=(b-a)/best; th=np.arctan2(u[1],u[0])
    if th<0: th+=np.pi; u=-u
    if th>=np.pi-1e-9: th-=np.pi; u=-u
    nn=np.array([-u[1],u[0]]); c=float(nn@a)
    t0=float(u@a); t1=float(u@b); t0,t1=min(t0,t1),max(t0,t1)
    segs.append((th,c,t0,t1,float(t[:,1].min()),float(t[:,1].max())))
S=np.array(segs); print('segs',len(S))
thb=np.round(S[:,0]/np.radians(0.6)).astype(int); cb=np.round(S[:,1]/0.25).astype(int)
from collections import defaultdict
G=defaultdict(list)
for i,(a,b) in enumerate(zip(thb,cb)): G[(a,b)].append(i)
walls=[]
for (a,b),L in G.items():
    # a bin of (angle, offset) can hold parallel lines up to ~2 m apart far from the origin
    # (0.6 deg bins * distance), so a segment joins a wall only when it lies on that wall's line
    L=sorted(L,key=lambda i:S[i,2]); act=[]
    for i in L:
        th,c,t0,t1,y0,y1=S[i]
        u=np.array([np.cos(th),np.sin(th)]); nn=np.array([-u[1],u[0]]); pa=u*t0+nn*c; pb=u*t1+nn*c
        hit=None
        for cur in act:
            cu=np.array([np.cos(cur[0]),np.sin(cur[0])]); cn=np.array([-cu[1],cu[0]])
            if abs(cn@pa-cur[1])<0.3 and abs(cn@pb-cur[1])<0.3:
                ta,tb=sorted((float(cu@pa),float(cu@pb)))
                if ta<=cur[3]+0.25: hit=(cur,ta,tb); break
        if hit:
            cur,ta,tb=hit; cur[3]=max(cur[3],tb); cur[4]=min(cur[4],y0); cur[5]=max(cur[5],y1); cur[6].append((ta,tb,y0,y1))
        else:
            act.append([th,c,t0,t1,y0,y1,[(t0,t1,y0,y1)]])
    walls+=act
print('walls',len(walls))
out=[]
for th,c,t0,t1,y0,y1,parts in walls:
    if t1-t0<1.2: continue
    u=np.array([np.cos(th),np.sin(th)]); nn=np.array([-u[1],u[0]])
    p0=u*t0+nn*c; p1=u*t1+nn*c; m=(p0+p1)/2
    cov=sum(max(0,min(e,t1)-max(s,t0)) for s,e,a,b in parts if a<=y0+0.6 and b>=y0+2.8)
    side=0
    for sg in (1,-1):
        q=Point(*(m+nn*0.35*sg)); hit=False
        for k in RT.query(q):
            if roofs[k][0].contains(q) and roofs[k][1]>y0+1.8: hit=True; break
        if hit: side-=sg
    if side==0: continue
    on=nn*(1 if side>0 else -1)
    out.append(dict(p0=[float(p0[0]),float(p0[1])],p1=[float(p1[0]),float(p1[1])],n=[float(on[0]),float(on[1])],y0=y0,y1=y1,cov=float(cov)))
print('facades',len(out))
pickle.dump(out,open(os.path.join(SFD,'facades.pkl'),'wb'))
