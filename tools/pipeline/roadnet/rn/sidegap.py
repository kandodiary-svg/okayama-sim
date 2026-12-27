"""車道の舗装と歩道（または隣の車道）の間の、下が低い細長い穴を、街全体で探して舗装の板（roadfix.json の kq）でふさぐ: python3 sidegap.py DATA SHOWN.npz GROUND [fix]
（旭川沿いの道で、穴の縁の壁が、道へ出た段の角に見えていた）。最後に、数と場所を書く"""
import sys,os,json,subprocess,collections,numpy as np; A=sys.argv; H=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[H+"/..",H]; import ln
D,N,G=A[1:4]; W="/tmp/w/sg"; os.makedirs(W,exist_ok=True); T=ln.load(D); L=T["lanes"]; S=[]; R=[]
z=np.load(N); V=z["v"]; K=z["k"]; M=z["m"]; u=(M<=3)&(K!=3); X=np.c_[V[u].reshape(-1,9),np.where((M[u]==1)|(M[u]==2)&(K[u]==1),1,0)].astype("f4"); X.tofile(W+"/t.bin")
n=0
for i,q in enumerate(L):
    if q.get("na"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.01,.5)
    if len(t)<2: continue
    a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.gradient(a[:,[0,2]],axis=0); v/=np.hypot(*v.T)[:,None]+1e-9
    for sd in(1,-1): S.append(np.c_[a[:,0],a[:,2],a[:,1],-v[:,1]*sd,v[:,0]*sd].astype("f4")); R.append((n,n+len(t),i,sd,q["c"] in "tps")); n+=len(t)
S=np.vstack(S); S.tofile(W+"/s.bin"); J=json.load(open(G+".json")); subprocess.run(["gcc","-O3","-w","-o",W+"/sg",H+"/sidegap.c","-lm"],check=True)
print(subprocess.run([W+"/sg",W+"/t.bin",W+"/s.bin",G+".i16",str(J["nx"]),str(J["nz"]),str(J["x0"]),str(J["z0"]),str(J["step"]),W+"/o.bin"],capture_output=True,text=True).stdout.strip())
o=np.fromfile(W+"/o.bin","f4").reshape(-1,8); w=o[:,3]-o[:,1]; k=np.where(o[:,5]==1,w<4.0,w<1.5)&(np.abs(o[:,4]-o[:,2])<.45); o=o[k]; w=w[k]; by=collections.defaultdict(list)
for r in o: by[int(r[0])].append(r)
Q=[]; rn=[]
for a,b,i,sd,big in R:
    act=[]
    for m in range(a,b+1):
        now=by.get(m,[]) if m<b else []; nx=[]
        for r in act:
            c=[q for q in now if q[5]==r[-1][5] and q[1]<r[-1][3]-.05 and q[3]>r[-1][1]+.05 and abs(q[2]-r[-1][2])<.15]
            if c: r.append(c[0]); now=[q for q in now if q is not c[0]]; nx.append(r)
            else: rn.append((r,big))
        act=nx+[[q] for q in now]
# 下が 12cm より低い所と、その前後 3m まで（穴の端は地面が上がっていて浅い）
r2=[]
for r,b in rn:
    dp=np.array([q[6]>.12 for q in r]); 
    if not dp.any(): continue
    kp=np.convolve(dp,np.ones(13),"same")>.5; i=0
    while i<len(r):
        if not kp[i]: i+=1; continue
        j=i
        while j+1<len(r) and kp[j+1]: j+=1
        if j>i: r2.append((r[i:j+1],b))
        i=j+1
rn=r2
tot=lambda f:(sum(1 for r,b in rn if f(r,b)),round(sum(len(r)*.5 for r,b in rn if f(r,b))))
print("穴（向かい・となりの車線から見た重なりを含む） 大通り・歩道側",tot(lambda r,b:b and r[0][5]==1),"大通り・車道側",tot(lambda r,b:b and r[0][5]==0),"細い道",tot(lambda r,b:not b))
rn.sort(key=lambda q:-sum(r[3]-r[1] for r in q[0])); done=set(); out=[]
for r,b in rn:   # 同じ穴を 2 本の車線から見た物は 1 つに
    mid=[]; 
    for q in r: s=S[int(q[0])]; d=(q[1]+q[3])/2; mid.append((s[0]+s[3]*d,s[1]+s[4]*d,q[2]))
    c=[(int(x//.5),int(z//.5),int(y//1.5)) for x,z,y in mid]
    if sum(any((e[0]+i,e[1]+j,e[2]) in done for i in(-1,0,1) for j in(-1,0,1)) for e in c)>len(c)*.6: continue
    wd=[]
    for q in r:
        s=S[int(q[0])]
        for d in np.arange(q[1],q[3],.4): done.add((int((s[0]+s[3]*d)//.5),int((s[1]+s[4]*d)//.5),int(q[2]//1.5)))
    out.append((r,b))
print("別々の穴",len(out),"大通り",sum(b for r,b in out),"面積 m2",round(sum(sum(q[3]-q[1] for q in r)*.5 for r,b in out)))
json.dump([[round(float(S[int(r[0][0])][0]),1),round(float(S[int(r[0][0])][1]),1),len(r)*.5,round(float(np.mean([q[3]-q[1] for q in r])),2),int(r[0][5]),bool(b)] for r,b in out],open(W+"/list.json","w"))
F=json.load(open(D+"/roadfix.json")); KP=F.setdefault("kq",{}); nq=0
def pts(q,e,ex):   # ex: 端をのばす長さ
    s=S[int(q[0])]; t=(s[4],-s[3]) ; g=[]
    for d,y in((q[1]-.08,q[2]),(q[3]+.08,q[4] if q[5]==0 else q[2])): g.append([s[0]+s[3]*d+e[0]*ex,y-.02,s[1]+s[4]*d+e[1]*ex])
    return np.array(g)
for r,b in out:
    s0,s1=S[int(r[0][0])],S[int(r[-1][0])]; dv=np.array([s1[0]-s0[0],s1[1]-s0[1]]); dv=dv/(np.hypot(*dv)+1e-9); P=[pts(q,dv,-.3 if m==0 else .3 if m==len(r)-1 else 0) for m,q in enumerate(r)]
    i=0
    while i<len(P)-1:
        j=i+1
        while j+1<len(P) and j-i<40:
            c=j+1; ok=True
            for m in range(i+1,c):
                f=(m-i)/(c-i); e=np.abs(P[i]*(1-f)+P[c]*f-P[m])
                if e[:,1].max()>.012 or np.hypot(e[:,0],e[:,2]).max()>.06: ok=False; break
            if not ok: break
            j=c
        q=np.array([P[i][0],P[j][0],P[j][1],P[i][1]]); fx,fz=int(q[0,0]//800),int(q[0,2]//800); f=f"road@{fx}_{fz}"; i=j
        if f not in F["trib"] and f not in F["files"]: continue
        I=np.c_[np.round((q[:,0]-fx*800-400)*100),np.round(q[:,1]*1000),np.round((q[:,2]-fz*800-400)*100)].astype(int); I[1:]-=I[0]; KP.setdefault(f,[]).extend(I.ravel().tolist()); nq+=1
print("板",nq)
if "fix" in A: json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
