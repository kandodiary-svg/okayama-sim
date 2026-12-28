"""前の版では橋の床の下に隠れていて、床をつめたために車線の上へ見えてきた島・帯の板を消す: python3 islandcut.py ND S0.npz S1.npz [fix]"""
import sys,os,json,zlib,base64,numpy as np; sys.path[:0]=["/home/claude/tl","/tmp/w/rv/w"]; import ln
ND,A,B=sys.argv[1:4]
def ld(f): z=np.load(f); return z["v"],z["m"]
v1,m1=ld(B); t=v1[m1==2].astype(float); T=ln.load(ND); P=[]
for kd in("lanes","conns"):
    for l in T[kd]:
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]>.5: q=np.arange(0,s[-1],1.); P.append(np.stack([np.interp(q,s,p[:,k]) for k in range(3)],1))
P=np.vstack(P); g=lambda x,z:np.floor(x/3).astype(np.int64)*200003+np.floor(z/3).astype(np.int64); o=np.argsort(g(P[:,0],P[:,2]),kind="stable"); P=P[o]; pk=g(P[:,0],P[:,2])
W=np.array([[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3]*3]); S=np.einsum("ij,njk->nik",W,t); n=len(t); X=S.reshape(-1,3); hit=np.zeros(len(X),bool)
for a in(-1,0,1):
    for b in(-1,0,1):
        k=g(X[:,0]+a*3,X[:,2]+b*3); lo=np.searchsorted(pk,k); hi=np.searchsorted(pk,k,"right")
        for j in range(int((hi-lo).max())): m=np.nonzero(lo+j<hi)[0]; r=P[lo[m]+j]; d=X[m,1]-r[:,1]; hit[m]|=(d>.22)&(d<1.9)&(np.hypot(X[m,0]-r[:,0],X[m,2]-r[:,2])<float(os.environ.get("IR","1.4")))
c=np.nonzero(hit.reshape(n,-1).any(1))[0]
from hit import S as Sc
s0=Sc(A); C=t[c].mean(1); qi,ti,y=s0.q(C[:,[0,2]]); up=np.zeros(len(c),bool); own=np.full(len(c),-99.); is2=(s0.m[ti]==2)&(np.abs(y-C[qi,1])<2.6); np.maximum.at(own,qi[is2],y[is2]); h=(s0.m[ti]<=3)&(s0.m[ti]!=2)&(y>own[qi]+.01)&(y<own[qi]+3)&(own[qi]>-90); up[qi[h]]=True; h=(s0.m[ti]<=3)&(s0.m[ti]!=2)&(own[qi]<-90)&(np.abs(y-C[qi,1])<1.2); up[qi[h]]=True
s1=Sc(B); qi,ti,y=s1.q(C[:,[0,2]]); cov=np.zeros(len(c),bool); h=(s1.m[ti]<=3)&(s1.m[ti]!=2)&(y>C[qi,1]+.01)&(y<C[qi,1]+3); cov[qi[h]]=True
u=c[up&~cov]; print("車線の上の島",len(c),"前は隠れていて今は見える",len(u)); G=[]
for p in t[u].mean(1):
    for q in G:
        if np.hypot(q[0]-p[0],q[1]-p[2])<25: q[2]+=1; break
    else: G.append([round(p[0]),round(p[2]),1])
print(G[:30])
FO=[tuple(map(float,v.split(","))) for v in sys.argv if v.count(",")==2]; bad=np.zeros(len(t),bool); bad[u]=True; cc=t.mean(1)
for x,zz,r in FO: bad|=np.hypot(cc[:,0]-x,cc[:,2]-zz)<r
if "fix" in sys.argv:   # 描く時に細かく割られるので、元の三角形の中の、悪い所の割合で決める
    w=t[bad]; wc=w.mean(1); wa=np.abs(np.cross(w[:,1]-w[:,0],w[:,2]-w[:,0])[:,1])/2; s=json.load(open(ND+"/scene.json")); F=s["files"]; k=0; by={}; ka=0
    for ch in s["chunks"]:
        if ch["file"].startswith("road@") and ch["layer"]=="road" and ch["mat"]=="island": by.setdefault(ch["file"],[]).append(ch)
    for f,cs in by.items():
        b=bytearray(zlib.decompress(base64.b64decode(open(ND+"/"+F[f]["file"]).read().strip()))); hit_=0
        for ch in cs:
            a=np.frombuffer(b,np.int16,ch["count"]*3,ch["pos"]).reshape(-1,3,3).copy(); v=a*ch["scale"]+np.array(ch["origin"]); m=np.zeros(len(a),bool); lo=v.min(1);hi=v.max(1); q=np.nonzero((wc[:,0]>lo[:,0].min())&(wc[:,0]<hi[:,0].max())&(wc[:,2]>lo[:,2].min())&(wc[:,2]<hi[:,2].max()))[0]; S=np.zeros(len(a))
            A_,B_,C_=v[:,0],v[:,1],v[:,2]; dd=(B_[:,2]-C_[:,2])*(A_[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A_[:,2]-C_[:,2]); g_=np.abs(dd)>1e-6; dd=np.where(g_,dd,1)
            for i_ in q:
                x_,z_=wc[i_,0],wc[i_,2]; al=((B_[:,2]-C_[:,2])*(x_-C_[:,0])+(C_[:,0]-B_[:,0])*(z_-C_[:,2]))/dd; be=((C_[:,2]-A_[:,2])*(x_-C_[:,0])+(A_[:,0]-C_[:,0])*(z_-C_[:,2]))/dd; S[g_&(al>=-1e-3)&(be>=-1e-3)&(al+be<=1.001)]+=wa[i_]
            m=S>.5*np.maximum(np.abs(dd)/2,.01)
            if m.any(): a[m,1:]=a[m,:1]; b[ch["pos"]:ch["pos"]+a.nbytes]=a.tobytes(); k+=int(m.sum()); ka+=float(S[m].sum()); hit_=1
        if hit_: z=base64.b64encode(zlib.compress(bytes(b),9)); open(ND+"/"+F[f]["file"],"wb").write(z); F[f]["size"]=len(z)
    json.dump(s,open(ND+"/scene.json","w"),ensure_ascii=False,separators=(",",":")); print("消した三角形",k,"面積 %.0f"%ka)
