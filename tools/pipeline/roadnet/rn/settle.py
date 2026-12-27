"""車線とつなぎの高さを、画面に出る路面（dump.js → shown.py の npz。m=2,3 で BridgeKit の床版も入れた物）に合わせる: python3 settle.py DATA NPZ OUT [欠けた所.json]
1m ごとに、その点にある路面の高さの候補から、今の高さに近く、前後となめらかにつながる段を選ぶ（動的計画法）。路面が無い所は前後からつなぐ"""
import sys,json,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
D,NP_,OUT=_a[1:4]; T=ln.load(D); L,C=T["lanes"],T["conns"]; Q=L+C; Q0=[q['p'].copy() for q in Q]; P=[];S0=[]
def step(p): d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.linspace(0,d[-1],max(2,int(round(d[-1]))+1)); return d,t
for i,q in enumerate(Q):
    p=q["p"]; d,t=step(p); P.append(np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1))
n=np.array([len(p) for p in P]); st=np.r_[0,np.cumsum(n)]; P=np.vstack(P); z=np.load(NP_); k=z["m"]<=3; R=z["v"][k].astype(np.float64); RM=z["m"][k]
e1,e2=R[:,1]-R[:,0],R[:,2]-R[:,0]; nn=np.cross(e1,e2); ok=np.abs(nn[:,1])>.8*np.linalg.norm(nn,axis=1); R=R[ok]; RM=RM[ok]; print("点",len(P),"三角",len(R))
G=4.; x0=z0=-8300.; NX=5000; lo=np.floor((R[...,[0,2]].min(1)-[x0,z0])/G).astype(int); hi=np.floor((R[...,[0,2]].max(1)-[x0,z0])/G).astype(int)
w=hi-lo+1; c=w[:,0]*w[:,1]; I=np.repeat(np.arange(len(R)),c); kk=np.arange(len(I))-np.repeat(np.cumsum(c)-c,c); cell=(lo[I,1]+kk//w[I,0])*NX+lo[I,0]+kk%w[I,0]; o=np.argsort(cell,kind="stable"); cell=cell[o]; I=I[o]
pc=np.floor((P[:,2]-z0)/G).astype(int)*NX+np.floor((P[:,0]-x0)/G).astype(int); a=np.searchsorted(cell,pc); b=np.searchsorted(cell,pc,"right"); HP=[];HH=[];HM=[]
for j in range(int((b-a).max())):
    q=np.nonzero(a+j<b)[0]
    if not len(q): break
    r=I[a[q]+j]; t=R[r]; p=P[q]; A,B_,C_=t[:,0],t[:,1],t[:,2]; d=(B_[:,2]-C_[:,2])*(A[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(A[:,2]-C_[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); u=((B_[:,2]-C_[:,2])*(p[:,0]-C_[:,0])+(C_[:,0]-B_[:,0])*(p[:,2]-C_[:,2]))/d; v=((C_[:,2]-A[:,2])*(p[:,0]-C_[:,0])+(A[:,0]-C_[:,0])*(p[:,2]-C_[:,2]))/d; s=1-u-v
    i=(u>-.02)&(v>-.02)&(s>-.02); h=u*A[:,1]+v*B_[:,1]+s*C_[:,1]; i&=(h-p[:,1]<5.0)&(h-p[:,1]>-2.6); HP.append(q[i]);HH.append(h[i]);HM.append(RM[r[i]])
HP=np.concatenate(HP);HH=np.concatenate(HH);HM=np.concatenate(HM); o=np.lexsort((HH,HP)); HP,HH,HM=HP[o],HH[o],HM[o]; ha=np.searchsorted(HP,np.arange(len(P)+1))
def cand(i):
    h=HH[ha[i]:ha[i+1]]; m=HM[ha[i]:ha[i+1]]; o=[]
    for a_,b_ in zip(h,m):
        if b_>=2 and ((h>a_+.25)&(h<a_+2.6)&(m>=2)).any(): continue   # すぐ上に別の面がある（床版の下の面・埋もれた面）
        if o and a_-o[-1]<.12: o[-1]=a_; continue
        o.append(a_)
    return o
# 触る必要がある線だけ
near=np.full(len(P),9.); dd=np.abs(HH-P[HP,1]); np.minimum.at(near,HP,dd); from collections import Counter
bad=near>.3; Y={}; ST=Counter(); MISS=[]
def solve(i,fa=None,fb=None):
    s,e=st[i],st[i+1]; y=P[s:e,1]; N=e-s; cs=[cand(k) for k in range(s,e)]; F=[]; 
    prev=[(0.,None,None,-1)]; best=[]   # (費用, 高さのずれ, 位置)
    for k in range(N):
        opt=[(h-y[k]) for h in cs[k] if abs(h-y[k])<2.6]; 
        if k==0 and fa is not None: opt=[fa-y[0]]
        if k==N-1 and fb is not None: opt=[fb-y[-1]]
        cur=[]
        for d in opt:
            c0=.6*abs(d); m=min(((c_+1.2*max(0,abs(d-(pd if pd is not None else d))-.04*(k-pk if pk>=0 else 0))+30*max(0,abs(d-(pd if pd is not None else d))-.15*(k-pk if pk>=0 else 0)-.12),j) for j,(c_,pd,_,pk) in enumerate(prev)),key=lambda t:t[0]); cur.append((c0+m[0],d,(k,d,prev[m[1]][2]),k))
        # 飛ばす（路面が無い、または合わない点）
        skip=[(c_+.8,pd,b_,pk) for c_,pd,b_,pk in prev] if not((k==0 and fa is not None) or (k==N-1 and fb is not None)) else []
        prev=sorted(cur+skip,key=lambda t:t[0])[:8]
    b=min(prev,key=lambda t:t[0])[2]; X=[]
    while b is not None: X.append((b[0],b[1])); b=b[2]
    X=X[::-1]
    if not X: return None,np.zeros(N,bool)
    kx=np.array([x[0] for x in X]); dx=np.array([x[1] for x in X]); dl=np.interp(np.arange(N),kx,dx); sup=np.zeros(N,bool); sup[kx]=True
    if fa is not None: sup[0]=near[s]<.4
    if fb is not None: sup[-1]=near[e-1]<.4
    # ならす（端は動かさない）
    g=dl.copy(); r=3
    for _ in range(2): q_=np.r_[np.full(r,g[0]),g,np.full(r,g[-1])]; g=np.convolve(q_,np.ones(2*r+1)/(2*r+1),"valid")
    f=np.minimum(1,np.minimum(np.arange(N),np.arange(N)[::-1])/3.) if N>1 else np.zeros(1); g=dl*(1-f)+g*f
    return g,sup
def put(q,i,g):
    p=q["p"]; d,t=step(p); y0=P[st[i]:st[i+1],1]; 
    if np.abs(g).max()<.12: return 0
    # 長い直線の点の間で高さが変わる時は点を足す
    T_=np.unique(np.r_[d,t[(np.abs(np.gradient(g))>.004)|(np.abs(g)>.12)]]); T_=T_[np.r_[True,np.diff(T_)>.3]]; T_[-1]=d[-1]; T_=np.r_[0.,T_] if len(T_)<2 else T_
    if len(T_)>len(d)+0: 
        # 要る所だけ: 3m おき
        keep=np.isin(T_,d)|(np.round(T_)%3==0); T_=T_[keep]
    n_=np.stack([np.interp(T_,d,p[:,k]) for k in range(3)],1); n_[:,1]+=np.interp(T_,t,g); q["p"]=n_; return 1
def runs(i,sup,na):
    s=st[i]; N=len(sup); k=0
    while k<N:
        if sup[k]: k+=1; continue
        j=k
        while j+1<N and not sup[j+1]: j+=1
        MISS.append([i,int(k),int(j),na]); k=j+1
nl=len(L); ends={}
for i in range(nl):
    if L[i].get("na") : continue
    b_=bad[st[i]:st[i+1]]
    if not b_.any(): continue
    fa=P[st[i],1] if near[st[i]]<.3 else None; fb=P[st[i+1]-1,1] if near[st[i+1]-1]<.3 else None; g,sup=solve(i,fa,fb)
    if g is None: ST["路面がまったく無い線"]+=1; runs(i,sup,0); continue
    y0=P[st[i]:st[i+1],1]; ends[i]=(y0[0]+g[0],y0[-1]+g[-1]); ST["車線 直した"]+=put(L[i],i,g); runs(i,sup,0)
for j,c_ in enumerate(C):
    i=nl+j; A,B_=c_["a"],c_["b"]
    if c_.get("na") or L[A].get("na") or L[B_].get("na"): 
        ya,yb=L[A]["p"][-1][1],L[B_]["p"][0][1]
        if abs(ya-c_["p"][0][1])<.03 and abs(yb-c_["p"][-1][1])<.03: continue
    if not(bad[st[i]:st[i+1]].any() or abs(L[A]["p"][-1][1]-c_["p"][0][1])>.03 or abs(L[B_]["p"][0][1]-c_["p"][-1][1])>.03): continue
    g,sup=solve(i,L[A]["p"][-1][1],L[B_]["p"][0][1])
    if g is None: g=np.interp(np.arange(n[i]),[0,n[i]-1],[L[A]["p"][-1][1]-c_["p"][0][1],L[B_]["p"][0][1]-c_["p"][-1][1]])
    ST["つなぎ 直した"]+=put(c_,i,g); runs(i,sup,int(bool(c_.get("na") or L[A].get("na") or L[B_].get("na"))))
    c_["p"][0][1]=L[A]["p"][-1][1]; c_["p"][-1][1]=L[B_]["p"][0][1]
print(dict(ST),"路面が無い区間",len(MISS),"m",sum(m[2]-m[1]+1 for m in MISS)); sys.path.insert(0,"/home/claude/tl/rn"); from lnio import save; J=json.load(open(OUT+"/traffic.json")); save(OUT,J,{(("lanes",i) if i<nl else ("conns",i-nl)):q["p"] for i,q in enumerate(L+C) if len(q["p"])!=len(Q0[i]) or np.abs(q["p"]-Q0[i]).max()>.004})
if len(_a)>4: json.dump(MISS,open(_a[4],"w"))
