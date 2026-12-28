"""車線の高さと、見える路面のちがい（いちばん近い面・上にかぶる面）を数える: python3 laneface.py ND SHOWN.npz [OUT.npz] [x0,z0,r]"""
import sys,os,subprocess,json,numpy as np; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=["/home/claude/tl"]; import ln
D,S=sys.argv[1:3]; W="/tmp/w/lf%d"%os.getpid(); os.makedirs(W); T=ln.load(D); L=T["lanes"]; P=[];I=[];K=[]
for kind,off in(("lanes",0),("conns",len(L))):
    for i,l in enumerate(T[kind]):
        c=l.get("c") or L[l["a"]]["c"]
        if l.get("na"): continue
        p=l["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if s[-1]<1: continue
        t=np.arange(0,s[-1]+.01,1.); q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.gradient(q[:,[0,2]],axis=0) if len(q)>1 else np.zeros((1,2)); v/=np.hypot(*v.T)[:,None]+1e-9
        for o in(-.75,0,.75): r=q.copy(); r[:,0]+=v[:,1]*o; r[:,2]-=v[:,0]*o; P.append(r); I+=[i+off]*len(t); K+=[c in "tps"]*len(t)
P=np.vstack(P);I=np.array(I);K=np.array(K); z=np.load(S); V=z["v"][(z["m"]<=3)].reshape(-1,3,3); V.astype("f4").tofile(W+"/t"); P.astype("f4").tofile(W+"/p")
subprocess.run(["gcc","-O3","-w","-o",W+"/s",H+"/laneface.c","-lm"],check=True); subprocess.run([W+"/s",str(len(V)),str(len(P)),W+"/t",W+"/p",W+"/o"],check=True); b=open(W+"/o","rb").read(); B=np.frombuffer(b[:8*len(P)],"f4").reshape(-1,2); subprocess.run(["rm","-r",W])
no=B[:,0]>50
for nm,m in(("大通り",K),("細い道",~K)):
    d=np.abs(B[m,0]); print(nm,"点",int(m.sum()),"面なし",int(no[m].sum()),"いちばん近い面が 0.15/0.3/0.6m 超ちがう",[int(((d>t)&(d<50)).sum()) for t in(.15,.3,.6)],"上にかぶる 0.12/0.3/0.6m 超",[int((B[m,1]>t).sum()) for t in(.12,.3,.6)])
if len(sys.argv)>3: np.savez(sys.argv[3],P=P,I=I,K=K,B=B)
