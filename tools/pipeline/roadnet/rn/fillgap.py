"""動かした線の下で路面が欠けている所に帯を足す: python3 fillgap.py 前のDATA DATA [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
M=np.memmap("/home/claude/tl/mask2.u8",np.uint8,"r"); NX=45440
def bits(x,z): return np.asarray(M[((z+4692)*4).astype(np.int64)*NX+((x+4048)*4).astype(np.int64)])
A,B=ln.load(_a[1]),ln.load(_a[2]); F=json.load(open(_a[2]+"/roadfix.json")); E0=A["lanes"]+A["conns"]; E1=B["lanes"]+B["conns"]
def ev(p):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; m=max(3,int(d[-1]/.5)+1); s=np.linspace(0,d[-1],m); q=np.stack([np.interp(s,d,p[:,k]) for k in range(3)],1); t=np.gradient(q[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9
    b=np.stack([bits(q[:,0]-t[:,1]*w,q[:,2]+t[:,0]*w) for w in(-.9,-.45,0,.45,.9)],1); return q,((b&7)==0).any(1),((b&5)>0).any(1)
ms0=ms1=pv0=pv1=0; n=0; seen=set(); ad=0; ch=0
import itertools
n0,n1=len(A['lanes']),len(B['lanes']); PAD_=dict(p=np.array([[-4000.,0,-4600],[-4000.,0,-4600]])); E0=A['lanes']+[PAD_]*(n1-n0)+A['conns']   # 足した車線は、比べる相手なし
for a,b in itertools.zip_longest(E0,E1,fillvalue=dict(p=np.array([[-4000.,0,-4600],[-4000.,0,-4600]]))):
    if b.get('na') or a["p"].shape==b["p"].shape and np.abs(a["p"]-b["p"]).max()<.03 or len(b["p"])<2: continue
    ch+=1; _,m0,v0=ev(a["p"]); q,m1,v1=ev(b["p"]); ms0+=m0.sum(); ms1+=m1.sum(); pv0+=v0.sum(); pv1+=v1.sum()
    k=np.r_[0,m1.astype(int),0]; st=np.nonzero(np.diff(k)==1)[0]; en=np.nonzero(np.diff(k)==-1)[0]
    for i,j in zip(st,en):
        if j-i<4: continue
        i=max(0,i-1); j=min(len(q),j+1); c={(int(x),int(z)) for x,_,z in q[i:j]}
        if len(c-seen)<.35*len(c): continue
        seen|=c; r=[]
        idx=sorted(set(range(i,j,3))|{j-1})
        for u in idx: r+=[round(float(q[u][0]),1),round(float(q[u][1]),2),round(float(q[u][2]),1)]
        mid=q[(i+j)//2]; F["files"].setdefault(f"road@{int(mid[0]//800)}_{int(mid[2]//800)}",[]).append(r); n+=1; ad+=(j-i)*.5
print("動いた線",ch,"路面の欠け(m)",ms0/2,"→",ms1/2,"歩道にかかる(m)",pv0/2,"→",pv1/2,"足す帯",n,"m",ad)
if len(_a)>3: json.dump(F,open(_a[2]+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
