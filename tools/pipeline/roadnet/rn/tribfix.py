"""穴埋めの三角形（roadfix_tri.bin）で、下げた（上げた）車線について行かず、高さがずれて残った頂点を、前の版での車線との差のまま動かす: python3 tribfix.py ND OLD [fix]"""
import sys,json,zlib,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; ND,OD=sys.argv[1:3]
def rd(D):
    r=open(D+"/roadfix_tri.bin","rb").read()
    try: return zlib.decompress(r),1
    except zlib.error: return r,0
b,cz=rd(ND); b0,_=rd(OD); t=np.frombuffer(b,"<i2").copy(); t0=np.frombuffer(b0,"<i2"); assert len(t)==len(t0); R=json.load(open(ND+"/roadfix.json"))["trib"]; A,B=ln.load(OD),ln.load(ND); P=[];Y=[]
for kd in("lanes","conns"):
    for l,m in zip(A[kd],B[kd]):
        p,q=l["p"],m["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; u=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,[0,2]],axis=0).T))]
        if s[-1]<.3: continue
        f=np.linspace(0,1,max(2,int(s[-1])+1)); P.append(np.stack([np.interp(f*s[-1],s,p[:,k]) for k in range(3)],1)); Y.append(np.interp(f*u[-1],u,q[:,1]))
P=np.concatenate(P);Y=np.concatenate(Y); mv=np.abs(Y-P[:,1])>.1; g=lambda x,z:np.floor(x/6).astype(np.int64)*100003+np.floor(z/6).astype(np.int64); K=g(P[:,0],P[:,2]); o=np.argsort(K,kind="stable"); K=K[o];P=P[o];Y=Y[o]; n=0; W=[]
for f,(off,c) in R.items():
    m=f.split("@")[1].split("_"); ox,oz=int(m[0])*800+400,int(m[1])*800+400; a=t[off//2:off//2+c*3].reshape(-1,3); a0=t0[off//2:off//2+c*3].reshape(-1,3); x=a[:,0]*.025+ox; z=a[:,2]*.025+oz; y0=a0[:,1]/100.; bd=np.full(c,9e9); ny=np.full(c,np.nan)
    for i in(-1,0,1):
        for j in(-1,0,1):
            k=g(x+i*6,z+j*6); lo=np.searchsorted(K,k); hi=np.searchsorted(K,k,"right")
            for q in range(int((hi-lo).max())):
                w=np.nonzero(lo+q<hi)[0]; e=lo[w]+q; d=np.hypot(P[e,0]-x[w],P[e,2]-z[w]); dy=y0[w]-P[e,1]; h=d+2*np.abs(dy); r=(d<6)&(np.abs(dy)<.6)&(h<bd[w]); bd[w[r]]=h[r]; ny[w[r]]=(Y[e]+dy)[r]
    k=np.isfinite(ny)&(np.abs(ny-a[:,1]/100.)>.25); n+=int(k.sum()); W+=[(round(float(u)),round(float(v))) for u,v in zip(x[k],z[k])]; a[k,1]=np.round(ny[k]*100)
print("ずれた頂点",n,W[::max(1,len(W)//12)])
if "fix" in sys.argv: o_=t.tobytes(); open(ND+"/roadfix_tri.bin","wb").write(zlib.compress(o_,9) if cz else o_)
