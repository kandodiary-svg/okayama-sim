"""前は見えていた舗装・歩道が、今は地面に隠れる所で、地面を舗装の 5cm 下まで下げる: python3 groundsurf.py ND S0.npz S1.npz DIR(描く地面の表 g_old_wt・g_rl10) [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/tmp/w/rv/w"]; from hit import S as Sc
ND,A,B,W=sys.argv[1:5]
def grid(n): j=json.load(open(W+"/"+n+".json")); return j,np.fromfile(W+"/"+n+".g","<i2").reshape(j["nz"],j["nx"]).astype(float)/100
j,G0=grid("g_old_wt"); _,G1=grid("g_rl10"); x0,z0,st,nx,nz=j["x0"],j["z0"],j["step"],j["nx"],j["nz"]
def gh(h,x,z): q=(x-x0)/st; r=(z-z0)/st; i=np.clip(q.astype(int),0,nx-2); c=np.clip(r.astype(int),0,nz-2); u,v=q-i,r-c; a,b,cc,d=h[c,i],h[c,i+1],h[c+1,i],h[c+1,i+1]; return np.where(u+v<=1,a+(b-a)*u+(cc-a)*v,d+(cc-d)*(1-u)+(b-d)*(1-v))
z=np.load(B); V=z["v"][z["m"]<=1].astype(float); m=z["m"][z["m"]<=1]; ar=np.abs(np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0])[:,1])/2; V=V[ar>.03]; m=m[ar>.03]; ar=ar[ar>.03]; ls=np.ptp(V[...,[0,2]],1).max(1)
C=np.array([[1/3]*3,[.8,.1,.1],[.1,.8,.1],[.1,.1,.8],[.5,.5,0],[0,.5,.5],[.5,0,.5],[.65,.35,0],[.35,.65,0],[0,.65,.35],[0,.35,.65],[.65,0,.35],[.35,0,.65]]); P=np.einsum("ij,njk->nik",C,V).reshape(-1,3); aw=np.repeat(ar/len(C),len(C)); mm=np.repeat(m,len(C))
d=gh(G1,P[:,0],P[:,2])-P[:,1]; k=(d>.03)&(d<1.5); P=P[k]; d=d[k]; aw=aw[k]; mm=mm[k]; s=Sc(A); qi,ti,y=s.q(P[:,[0,2]]); q=(s.m[ti]<=3)&(np.abs(y-P[qi,1])<1.6)&(y>gh(G0,P[qi,0],P[qi,2])+.02); vis=np.zeros(len(P),bool); vis[qi[q]]=True
# 今、別の面がその上に見えている所は除く
s=Sc(B); qi,ti,y=s.q(P[:,[0,2]]); q=(s.m[ti]<=3)&(y>P[qi,1]+d[qi]+.01)&(y<P[qi,1]+1.5); vis[qi[q]]=False
print("地面に隠れる点",len(P),"前は見えていた",int(vis.sum()),"面積 舗装 %.0f 歩道 %.0f"%(aw[vis&(mm==0)].sum(),aw[vis&(mm==1)].sum())); P=P[vis]; aw=aw[vis]
import collections; H=collections.Counter()
for x,z_,a in zip(P[:,0],P[:,2],aw): H[round(x/25)*25,round(z_/25)*25]+=a
print([(k,round(v,1)) for k,v in H.most_common(16)])
if "fix" in sys.argv:
    i=np.clip(np.floor((P[:,0]-x0)/st).astype(int),0,nx-2); c=np.clip(np.floor((P[:,2]-z0)/st).astype(int),0,nz-2); Q={}
    for a in(0,1):
        for b in(0,1): 
            kk=(c+b)*nx+i+a; g=G1[c+b,i+a]; ok=g>P[:,1]-.05
            for t,y_ in zip(kk[ok].tolist(),P[ok,1].tolist()): Q[t]=min(Q.get(t,1e9),y_-.05)
    J=json.load(open(ND+"/quay_ground.json")); D=J["d"]; old=dict(zip(D[0::2],D[1::2])); sc=json.load(open(ND+"/scene.json"))["ground"]; import zlib,base64
    raw=zlib.decompress(base64.b64decode(open("/home/claude/rl10/data/geo_ground.txt").read().strip())); N=nx*nz; Wa=np.frombuffer(raw,np.uint8,N,N*2); RD=np.frombuffer(raw,np.uint8,N,N*3); n=0
    for t,y_ in Q.items():
        if Wa[t]: continue
        v=int(round((y_+(.35 if RD[t] else .12))*100))
        if v<old.get(t,10**9): old[t]=v; n+=1
    J["d"]=[v for k_ in sorted(old) for v in(k_,old[k_])]; json.dump(J,open(ND+"/quay_ground.json","w"),ensure_ascii=False,separators=(",",":")); print("下げる地面の点",n)
