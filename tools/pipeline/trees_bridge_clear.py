"""v113d: 橋（BridgeKit の床版）の上・脇に立ち、樹冠が床版・高欄にかかる木を trees.json から除く（桜橋 (1028,1645) で川の木の樹冠が橋の上に出ていた）。
使い方: python3 tools/pipeline/trees_bridge_clear.py write   （リポジトリの直下で。write なしは一覧だけ。何度かけても同じ）
"""
import json,numpy as np,sys
T=json.load(open('data/trees.json')); B=json.load(open('data/bridges.json'))['b']
segs=[]
for b in B:
  P=np.array(b['p']).reshape(-1,3); wl=np.array(b['wl'])/100; wr=np.array(b['wr'])/100
  for i in range(len(P)-1): segs.append((P[i,0],P[i,2],P[i+1,0],P[i+1,2],max(wl[i],wl[i+1])+0.6,max(wr[i],wr[i+1])+0.6,(P[i,1]+P[i+1,1])/2,b['n']))
S=np.array([s[:7] for s in segs]); names=[s[7] for s in segs]
from scipy.spatial import cKDTree
sys.path.insert(0,'tools/pipeline'); import rail_clearance as RC; RC.DATA='data'; D0=RC.load_drive()
def gnd(x,z): return float(RC.ground_at(D0,x,z))
mid=np.c_[(S[:,0]+S[:,2])/2,(S[:,1]+S[:,3])/2]; K=cKDTree(mid)
hits=[]; keep_tiles={}
for k,arr in T['tiles'].items():
  out=[]
  for t in arr:
    x,z=t[0]/10,t[1]/10; on=False
    for j in K.query_ball_point([x,z],14):
      ax,az,bx,bz,wl,wr,y=S[j]; ab=np.array([bx-ax,bz-az]); L=np.linalg.norm(ab); u=ab/L; v=np.array([x-ax,z-az]); s=v@u
      if s<-0.5 or s>L+0.5: continue
      la=u[0]*v[1]-u[1]*v[0]   # left positive? 
      nm=np.array([-u[1],u[0]]); la=v@nm
      R=(t[4]/20 if t[4]>0 else 2.0); h=(t[3]/10 if t[3]>0 else 7.0)
      gy=t[2]/100 if t[2]>-99999 else gnd(x,z)
      inside=-wr<=la<=wl
      over=(-wr-R-0.8<=la<=wl+R+0.8) and gy+h > y-1.0 and y-gy > 3.0   # 樹冠が床版・高欄にかかる（高い橋の脇の木）
      if inside and gy < y-3 and gy+h < y-1.0: continue   # 橋の下の低い木は残す
      if inside or over:
        on=True; hits.append((k,round(x,1),round(z,1),t[2],names[j],round(y,1))); break
    if not on: out.append(t)
  keep_tiles[k]=out
print(len(hits)); 
for h in hits: print(h)
if len(sys.argv)>1 and sys.argv[1]=='write':
  T['tiles']=keep_tiles; json.dump(T,open('data/trees.json','w'),separators=(",",":")); print('written')
