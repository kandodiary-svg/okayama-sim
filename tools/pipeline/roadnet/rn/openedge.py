"""路面・歩道の面が、上から見て途切れる（穴・段・裂け）縁の長さ。20m の升ごと。2 つの絵を比べる: python3 openedge.py NEW.npz OLD.npz [OUT.json]"""
import sys,json,ctypes,subprocess,numpy as np
subprocess.run(["gcc","-O3","-w","-shared","-fPIC","-o","/tmp/w/tearsee.so","/home/claude/tl/rn/tearsee.c","-lm"],check=True); C=ctypes.CDLL("/tmp/w/tearsee.so"); ip=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def run(f):
    z=np.load(f); V=z["v"].reshape(-1,3,3); M=z["m"]; S=np.ascontiguousarray(V[M<=3],dtype="f4"); T=V[M<=1].astype("f8"); E=[]
    for a,b in((0,1),(1,2),(2,0)): E.append(np.c_[(T[:,a]+T[:,b])/2,T[:,b]-T[:,a]])
    E=np.concatenate(E); L=np.hypot(E[:,3],E[:,5]); s=L>.25; E,L=E[s],L[s]; n=np.maximum(np.ceil(L/1.5),1).astype(int); i=np.repeat(np.arange(len(E)),n); fr=(np.arange(len(i))-np.repeat(np.cumsum(n)-n,n)+.5)/n[i]-.5
    P=E[i,:3]+E[i,3:]*fr[:,None]; l=(L/n)[i]; nx=np.c_[E[i,5],-E[i,3]]/L[i][:,None]*.1; k=np.round(P[:,0]*5).astype(np.int64)*10**10+np.round(P[:,2]*5).astype(np.int64)*10**4+np.round(P[:,1]*2).astype(np.int64); _,u=np.unique(k,return_index=True); P,l,nx=P[u],l[u],nx[u]
    q=np.ascontiguousarray(np.concatenate([P+np.c_[nx[:,0],0*l,nx[:,1]],P-np.c_[nx[:,0],0*l,nx[:,1]]])); r=np.zeros(len(q)); C.top(ctypes.c_long(len(S)),ip(S),ctypes.c_long(len(q)),ip(q),ip(r)); a,b=r[:len(P)],r[len(P):]; ma=a<-1e8; mb=b<-1e8
    y=P[:,1]; top=np.maximum(a,b); s=(ma!=mb)|(~ma&~mb&(np.abs(a-b)>.15)); s&=top<y+.2   # 自分が見えている縁だけ
    return P[s],l[s],(ma|mb)[s]
A={}
for nm,f in(("new",sys.argv[1]),("old",sys.argv[2])): A[nm]=run(f); print(nm,"途切れ km",round(A[nm][1].sum()/1000,1),"うち片側に面が無い",round(A[nm][1][A[nm][2]].sum()/1000,1))
g=lambda P:np.round(P[:,0]/20).astype(int)*10000+np.round(P[:,2]/20).astype(int)+5000
D={}
for nm,s in(("new",1),("old",-1)):
    for k,w in zip(*(lambda u,i:(u,np.bincount(i,A[nm][1])))(*np.unique(g(A[nm][0]),return_inverse=True))): D.setdefault(int(k),[0,0])[0 if s>0 else 1]+=w
R=sorted(((a-b,a,b,(k-5000+5000)//10000*20,((k)%10000-5000)*20) for k,(a,b) in D.items()),reverse=True); d=np.array([r[0] for r in R]); print("増えた升(+5m 以上)",int((d>5).sum()),"計",round(d[d>5].sum()),"減った升",int((d<-5).sum()),"計",round(d[d<-5].sum()))
print([(int(r[3]),int(r[4]),round(r[0]),round(r[1])) for r in R[:40]])
if len(sys.argv)>3: json.dump([[float(x) for x in r] for r in R],open(sys.argv[3],"w"))
