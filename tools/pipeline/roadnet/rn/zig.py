"""書き出した traffic の、交差点の線に残る小さなギザギザ（3m の中で右左へ折れ返す所）を丸める: python3 zig.py DATA   点の数は変えない。repx の前後どちらでもよい"""
import sys,json,zlib,base64,numpy as np
D=sys.argv[1]; J=json.load(open(D+"/traffic.json")); N=J["pts"]["n"]; F=D+"/"+J["pts"]["file"].split("/")[-1]; b=np.frombuffer(zlib.decompress(base64.b64decode(open(F).read().strip())),np.uint8)
raw=b.copy(); A=np.zeros((N,3),np.int64)
for c in range(3):
    o=c*4*N; v=b[o:o+N].astype(np.int64)|(b[o+N:o+2*N].astype(np.int64)<<8)|(b[o+2*N:o+3*N].astype(np.int64)<<16)|(b[o+3*N:o+4*N].astype(np.int64)<<24); A[:,c]=np.where(v>=2**31,v-2**32,v)
print(J["pts"],A[:2]); E=J["lanes"]+J["conns"]; n=0; hit=[]; scl=J["pts"].get("scale",J["pts"].get("s",.01))
def zz(p):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
    if d[-1]<2: return 0,0
    s=np.arange(0,d[-1],.25); q=np.stack([np.interp(s,d,p[:,k]) for k in(0,2)],1); u=np.diff(q,axis=0); h=np.unwrap(np.arctan2(u[:,1],u[:,0])); w=12; best=(0,0)
    dh=np.diff(h)
    for i in range(0,max(1,len(dh)-w)):
        x=dh[i:i+w]; z=np.abs(x).sum()-abs(x.sum())
        if z>best[0]: best=(z,s[min(i+w//2,len(s)-1)])
    return np.degrees(best[0]),best[1]
P=[]
for i,e in enumerate(E): 
    q=np.cumsum(A[e["o"]:e["o"]+e["m"]],0).astype(float)*scl; P.append(q)
big=set("tps"); nl=len(J["lanes"])
for i,e in enumerate(E):
    if len(P[i])<4: continue
    z,s=zz(P[i])
    if z>45: hit.append((round(z),i,P[i][len(P[i])//2][[0,2]].round().tolist(),J["lanes"][e["a"]]["c"] if i>=nl else e["c"]))
hit.sort(reverse=True); print(len(hit),[h for h in hit if h[3] in big][:30],sum(h[1]<nl for h in hit))
def herm(a,b,ta,tb,m):
    L=np.hypot(*(b-a)); t=np.linspace(0,1,m)[:,None]; return (2*t**3-3*t**2+1)*a+(t**3-2*t**2+t)*ta*L+(-2*t**3+3*t**2)*b+(t**3-t**2)*tb*L
if len(sys.argv)>2:
    ok=0; mv=0
    for z0,i,_,c in hit:
        p=P[i].copy(); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; z,s=zz(p); best=(z,None,0)
        for W in (3,4,6,8,11,15,20):
            lo=max(0,s-W); hi=min(d[-1],s+W); g=lambda x:np.array([np.interp(x,d,p[:,0]),np.interp(x,d,p[:,2])])
            # 端の向き: 端なら隣の車線の向き、中なら 3m の割線
            def tan(x,side):
                e=E[i]
                if x<=0 and i>=nl: q=P[e["a"]][-4:][:,[0,2]]; v=q[-1]-q[0]
                elif x>=d[-1] and i>=nl: q=P[e["b"]][:4][:,[0,2]]; v=q[-1]-q[0]
                else: v=g(min(d[-1],x+(1 if side else .0)))-g(max(0,x-(0 if side else 1.5))) if side else g(x)-g(max(0,x-1.5))
                if side and 0<x<d[-1]: v=g(min(d[-1],x+1.5))-g(x)
                return v/max(1e-9,np.hypot(*v))
            k=np.nonzero((d>=lo-1e-6)&(d<=hi+1e-6))[0]
            if len(k)<3: continue
            ta,tb=tan(lo,0),tan(hi,1); a,b=g(lo),g(hi); H=herm(a,b,ta,tb,200); hd=np.r_[0,np.cumsum(np.hypot(*np.diff(H,axis=0).T))]
            q=p.copy(); f=(d[k]-lo)/(hi-lo)*hd[-1]; q[k,0]=np.interp(f,hd,H[:,0]); q[k,2]=np.interp(f,hd,H[:,1]); q[0]=p[0]; q[-1]=p[-1]
            z2,_s=zz(q); m=np.hypot(*(q-p)[:,[0,2]].T).max()
            if m<1.6 and z2<best[0]-3: best=(z2,q,m)
            if best[0]<15: break
        if best[1] is not None: P[i]=best[1]; ok+=1; mv=max(mv,best[2]); e=E[i]; r=np.round(best[1]/scl).astype(np.int64); A[e["o"]:e["o"]+e["m"]]=np.vstack([r[:1],np.diff(r,axis=0)])
        print(z0,'→',round(best[0]),i,_,c,round(best[2],2))
    v=(A.astype(np.int64)%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
    print("直した",ok,"最大の動き",round(mv,2),"変わった字",(out!=raw).sum()); open(F,"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode())
