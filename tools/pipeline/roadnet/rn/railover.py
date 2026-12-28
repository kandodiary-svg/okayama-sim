"""線路の 0.12〜4.3m 上に、前の版には無かった面が出た所を数える: python3 railover.py JR.json S0.npz JR.json S1.npz"""
import sys,os,subprocess,json,numpy as np; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=["/home/claude/tl"]; import ln
W="/tmp/w/no%d"%os.getpid(); os.makedirs(W); src=open(H+"/laneface.c").read().replace("if(y>B[j*2+1]&&y<1.7)","if(y>B[j*2+1]&&y>.12&&y<4.3)"); open(W+"/s.c","w").write(src); subprocess.run(["gcc","-O3","-w","-o",W+"/s",W+"/s.c","-lm"],check=True)
def run(D,S):
    J=json.load(open(D))["lines"]; P=[];I=[]
    for i,l in enumerate(J):
        p=np.array(l["p"],float).reshape(-1,3); s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1],1.); q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.gradient(q[:,[0,2]],axis=0); v/=np.hypot(*v.T)[:,None]+1e-9
        for o in(-1.4,-.7,0,.7,1.4): r=q.copy(); r[:,0]+=v[:,1]*o; r[:,2]-=v[:,0]*o; P.append(r); I+=[i]*len(t)
    P=np.vstack(P); z=np.load(S); q=z["m"]<=3; V=z["v"][q].reshape(-1,3,3); V.astype("f4").tofile(W+"/t"); P.astype("f4").tofile(W+"/p"); subprocess.run([W+"/s",str(len(V)),str(len(P)),W+"/t",W+"/p",W+"/o"],check=True); b=open(W+"/o","rb").read(); B=np.frombuffer(b[:8*len(P)],"f4").reshape(-1,2)[:,1].copy(); J=np.frombuffer(b[8*len(P):],"<i4").copy(); return P,np.array(I),B,J,V,z["k"][q],z["m"][q]
P0,I0,B0,_,_,_,_=run(*sys.argv[1:3]); g=lambda P,a,b:np.round(P[:,0]/2+a).astype(np.int64)*100003+np.round(P[:,2]/2+b).astype(np.int64); had=np.unique(np.concatenate([g(P0[B0>.1],a,b) for a in(-1,0,1) for b in(-1,0,1)])); P,I,B,J,V,K,M=run(*sys.argv[3:5]); n=(B>.14)&~np.isin(g(P,0,0),had); print("線路の上の面 前",int((B0>.12).sum()),"今",int((B>.12).sum())); print("前に無かった点",int(n.sum())); G=[]
for m in np.nonzero(n)[0]:
    for q in G:
        if np.hypot(q[0]-P[m,0],q[1]-P[m,2])<15: q[3]+=1; q[2]=max(q[2],float(B[m])); q[6].add(int(J[m])); break
    else: G.append([float(P[m,0]),float(P[m,2]),float(B[m]),1,int(K[J[m]]),int(M[J[m]]),{int(J[m])}])
G.sort(key=lambda q:-q[3]); print("場所",len(G)); 
for q in G[:60]: print(round(q[0]),round(q[1]),"上",round(q[2],2),"n",q[3],"k/m",q[4],q[5],V[next(iter(q[6]))].round(1).tolist())
if len(sys.argv)>5: json.dump([q[:6] for q in G],open(sys.argv[5],"w"))
subprocess.run(["rm","-r",W])
