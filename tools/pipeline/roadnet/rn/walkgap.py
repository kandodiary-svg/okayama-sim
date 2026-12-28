"""歩道が 2〜14m だけ途切れている所のうち、横道も車線も無い所を数え、歩道の板でつなぐ: python3 walkgap.py ND SHOWN.npz OUT.json"""
import sys,os,json,collections,numpy as np; H_=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=["/home/claude/tl",H_]; import ln
D,S_,OUT=sys.argv[1:4]; src=open(H_+"/platefix.py").read(); exec("import subprocess,os\nP2='/tmp/w/pf/plate2'\ndef probe"+src.split("def probe")[1].split("def edges")[0]); z=np.load(S_); V=z["v"];M=z["m"]; near=M<=3; V=V[near].astype(float); M=np.where(M[near]==1,1,0); TT=ln.load(D); T=TT["lanes"]
def stat(i,st):
    p=T[i]["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1],st); a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.gradient(a[:,[0,2]],axis=0) if len(a)>1 else np.zeros((1,2)); v/=np.hypot(*v.T)[:,None]+1e-9; return np.c_[a,v[:,1],-v[:,0]]
def scan(I,st,off):
    A=[stat(i,st) for i in I]; n=[len(a) for a in A]; A=np.vstack(A); P=np.stack([A[:,None,0]+A[:,None,3]*off,np.broadcast_to(A[:,None,1]+.6,(len(A),len(off))),A[:,None,2]+A[:,None,4]*off],2); hi,lo=probe(V,M,P.reshape(-1,3)); lo=lo.reshape(len(A),len(off),5); return A,n,lo[...,1]+.6,lo[...,0]+.6
_c=OUT+'.npz'
if os.path.exists(_c): _q=np.load(_c); J,n,A,w,r=_q['J'].tolist(),_q['n'].tolist(),_q['A'],_q['w'],_q['r']; off=np.arange(1,12.1,.5)
else:
  I=[i for i,q in enumerate(T) if not q.get("na") and np.hypot(*np.diff(q["p"][:,[0,2]],axis=0).T).sum()>12];   A,n,w,r=scan(I,5.,np.arange(2,9.1,1.)); f=(w>-.8).any(1); k=0; J=[]
  for i,m in zip(I,n): J+= [i] if 0<f[k:k+m].sum()<m else []; k+=m
  print("歩道が切れる所のある車線",len(J)); off=np.arange(1,12.1,.5); A,n,w,r=scan(J,1.,off)
  np.savez(_c,J=J,n=n,A=A,w=w,r=r)
W=w>-.8; R=r>-.9; cp=[]
for kk in("lanes","conns"):
    for q in TT[kk]:
        if q.get("na"): continue
        p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+1,1.); cp.append(np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1))
cp=np.vstack(cp); G=collections.defaultdict(list); [G[(a,b)].append(m) for m,(a,b) in enumerate(np.floor(cp[:,[0,2]]/4).astype(int).tolist())]
inn=np.where(W.any(1),W.argmax(1),-1); k=0; BAD=[]; out=[]; why=collections.Counter(); seen=set()
def width(m):
    a=inn[m]; b=a
    while b+1<len(off) and W[m,b+1]: b+=1
    return off[a]-.25,off[b]+.25,np.median(w[m,a:b+1])
for i,m in zip(J,n):
    s=k; e=k+m; k=e; a=s
    while a<e:
        if inn[a]>=0: a+=1; continue
        b=a
        while b+1<e and inn[b+1]<0: b+=1
        g=b-a+1; c=a; a=b+1
        if c==s or b==e-1 or not 2<=g<=14: continue
        p,q=c-1,b+1; d0,d1,y0=width(p); e0,e1,y1=width(q)
        if abs(d0-e0)>max(1.2,.35*g) or abs(d1-e1)>max(1.8,.45*g) or min(d1-d0,e1-e0)<.45 or abs(y0-y1+A[p,1]-A[q,1])>max(.35,.08*g): why["両はしが合わない"]+=1; BAD.append((round(A[p,0]),round(A[p,2]),g,d0,d1,e0,e1,round(y0-y1+A[p,1]-A[q,1],2))); continue
        mid=range(c,b+1); bo=[int((max(d1,e1)+x-1)/.5) for x in(1.,2.,3.)]; side=sum(any(R[u,x] for x in bo if x<len(off)) for u in mid)
        if side>g*.34: why["横道の路面がある"]+=1; continue
        cx=[]; 
        for u in mid:
            t=(u-p)/(q-p)
            for o in(d0*(1-t)+e0*t+.2,d1*(1-t)+e1*t-.2): cx.append((A[u,0]+A[u,3]*o,A[u,1],A[u,2]+A[u,4]*o))
        if any(np.hypot(cp[v,0]-x,cp[v,2]-zz)<1.3 and abs(cp[v,1]-y)<1.5 for x,y,zz in cx for o1 in(-1,0,1) for o2 in(-1,0,1) for v in G.get((int(x//4)+o1,int(zz//4)+o2),())): why["車線が通る"]+=1; continue
        key=(int(cx[len(cx)//2][0]//3),int(cx[len(cx)//2][2]//3)); 
        if key in seen: continue
        seen|={(key[0]+u,key[1]+v) for u in(-1,0,1) for v in(-1,0,1)}; pts=[]
        for u in range(p,q+1):
            t=(u-p)/(q-p); a0=d0*(1-t)+e0*t; a1=d1*(1-t)+e1*t; y=(A[p,1]+y0)*(1-t)+(A[q,1]+y1)*t; rr=[r[u,x]+A[u,1] for x in range(len(off)) if a0-.3<off[x]<a1+.3 and R[u,x]]; y=max([y]+[v+.1 for v in rr if v<y+.3]); pts+= [A[u,0]+A[u,3]*a0,A[u,2]+A[u,4]*a0,A[u,0]+A[u,3]*a1,A[u,2]+A[u,4]*a1,y]
        out.append((i,g,pts))
print("つなぐ所",len(out),"長さ m",sum(g for _,g,_ in out),"つながない理由",dict(why)); print([(round(o[2][0]),round(o[2][1]),o[1]) for o in out if 990<o[2][0]<1060 and 2250<o[2][1]<2450],[(round(o[2][0]),round(o[2][1]),o[1]) for o in out[:14]])
json.dump({"p":[[int(round(v*100)) for v in o[2]] for o in out]},open(OUT,"w"),separators=(",",":"))

print([b for b in BAD if 990<b[0]<1060 and 2250<b[1]<2450],BAD[:12])
