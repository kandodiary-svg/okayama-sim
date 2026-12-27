"""soft.py の線と、端の高さが変わった車線に、つなぎ線を合わせる: python3 softapply.py DATA SHOWN.npz"""
import sys,json,glob,pickle,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w"]; import ln,lnio,surf
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; V,M,K=surf.load(sys.argv[2]); N={}; [N.update(pickle.load(open(f,"rb"))) for f in glob.glob("/tmp/w/soft[012].pkl")]
ids=list(N); P=np.vstack([N[i] for i in ids]); h=surf.near(V,(M<=3)&(M!=1),P); off=0; new={}; n1=0
for i in ids:
    q=N[i].copy(); hh=h[off:off+len(q)]; off+=len(q); g=np.nan_to_num(np.where(np.abs(hh)<.35,hh,0)); g=np.convolve(np.pad(g,4,mode="edge"),np.ones(9)/9,"valid"); k=np.arange(len(q)); w=np.clip(np.minimum(k,len(q)-1-k)/4,0,1); q[:,1]+=g*w; new["conns",i]=q
for i,c in enumerate(C):
    q=new.get(("conns",i),c["p"]).copy(); a,b=L[c["a"]]["p"][-1],L[c["b"]]["p"][0]; da,db=a[1]-q[0,1],b[1]-q[-1,1]
    if np.hypot(*(a-q[0])[[0,2]])>.3 or np.hypot(*(b-q[-1])[[0,2]])>.3 or max(abs(da),abs(db))>1.5: continue
    if max(abs(da),abs(db))>.03: s=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,[0,2]],axis=0).T))]; s/=max(s[-1],1e-6); q[:,1]+=da*(1-s)+db*s; new["conns",i]=q; n1+=1
print("ならした線",len(ids),"端の高さを合わせた線",n1); J=json.load(open(D+"/traffic.json")); lnio.save(D,J,new)
