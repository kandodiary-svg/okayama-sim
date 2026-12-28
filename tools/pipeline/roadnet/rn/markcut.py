"""前は面の上にあって、今は上下 0.35m に面が無く宙に残った白線の三角形を消す: python3 markcut.py ND S0.npz S1.npz [fix]"""
import sys,os,numpy as np; ND,A,B=sys.argv[1:4]; ND=os.path.abspath(ND); sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn","/tmp/w/rv/w"]; import marksio; from hit import S as Sc
s=Sc(B); M=np.where(s.m==4)[0]; V=s.v[M].astype(float); C=V.mean(1); qi,ti,y=s.q(C[:,[0,2]]); ok=np.zeros(len(C),bool); g=(s.m[ti]!=4)&(np.abs(y-C[qi,1])<.35); ok[qi[g]]=True; top=np.zeros(len(C),bool); g=(s.m[ti]!=4)&(y>C[qi,1]+.35)&(y<C[qi,1]+3); top[qi[g]]=True; f=np.nonzero(~ok&~top)[0]
s0=Sc(A); qi,ti,y=s0.q(C[f][:,[0,2]]); had=np.zeros(len(f),bool); g=(s0.m[ti]!=4)&(np.abs(y-C[f][qi,1])<.8); had[qi[g]]=True; f=f[had]; ar=np.abs(np.cross(V[f,1]-V[f,0],V[f,2]-V[f,0])[:,1])/2; print("宙に残った白線",len(f),"面積 %.1f"%ar.sum(),[(round(x),round(z)) for x,_,z in C[f][::max(1,len(f)//14)]])
if "fix" in sys.argv and len(f):
    T=marksio.load(ND); key=lambda c:np.round(c[:,0]*20).astype(np.int64)*4000003+np.round(c[:,2]*20).astype(np.int64); K=key(C[f]); K=np.unique(np.concatenate([K+a*4000003+b for a in(-1,0,1) for b in(-1,0,1)])); m=np.isin(key(T.mean(1)),K); marksio.save(ND,T[~m]); print("消した",int(m.sum()))
