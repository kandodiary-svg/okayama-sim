"""離した線（spread.py）の波打ちをならし、新しく交わった組を戻す: python3 wavefix.py 公開中のND 離す前のND ND [th=10] [fix]
むだな曲がり = 向きの変わりの合計 − 端から端までの向きの差（1m 刻み）。離す前より 10° を超えて増えた線は、ずらす量をなめらかな山にし、だめなら量を減らす。
同じ交差点で、離す前に 2.3m 以上あいていて 1.3m 未満まで近づいた組は、両方とも離す前へ戻す"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio; from trackpath import track
from collections import defaultdict
P0,O,D=sys.argv[1:4]; TH=next((float(a[3:]) for a in sys.argv if a.startswith("th=")),10.); A=ln.load(O); P=ln.load(P0)["lanes"]; B=ln.load(D); L,C=B["lanes"],B["conns"]; al=lnio.al; n0=len(L)
def rs(p,n): s=al(p); t=np.linspace(0,s[-1],n); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
def wig(p):
    n=max(4,int(round(al(p)[-1]))+1); q=rs(p,n)[:,[0,2]]; d=np.diff(q,axis=0); a=np.unwrap(np.arctan2(d[:,1],d[:,0])); return np.degrees(np.abs(np.diff(a)).sum()-abs(a[-1]-a[0]))
def kmax(p):
    n=max(4,int(round(al(p)[-1]/2))+1); q=rs(p,n)[:,[0,2]]; d=np.diff(q,axis=0); a=np.unwrap(np.arctan2(d[:,1],d[:,0])); return (np.abs(np.diff(a))/np.hypot(*d[1:].T).clip(.3)).max()
mv={}; new={}; st=defaultdict(int); W=[]
for i,(a,b) in enumerate(zip(A["conns"],C)):
    p,q=a["p"],b["p"]
    if al(p)[-1]<.5 or al(q)[-1]<.5: continue
    n=max(5,int(al(q)[-1]/.5)+2); u,v=rs(p,n),rs(q,n)
    if np.abs(u-v)[:,[0,2]].max()<.03: continue
    base=rs(track(P[b["a"]]["p"],p,P[b["b"]]["p"],q[0],q[-1]),n); mv[i]=(base,v); st["離した線"]+=1
    g0,g1=wig(base),wig(v); k0,k1=kmax(base),kmax(v)
    if g1<=g0+TH and (TH>10 or k1<=max(k0*1.12,.09)): continue
    st["波打つ・きつい"]+=1; W.append(g1-g0); d=v-base; t=np.linspace(0,1,n); G=np.exp(-.5*((t[:,None]-t[None])/.16)**2); G/=G.sum(1,keepdims=True); sm=G@d; win=np.sin(np.pi*t)**1.0; e=(sm*win[:,None])
    m=np.abs(d[:,[0,2]]).max(); e*=m/max(1e-6,np.abs(e[:,[0,2]]).max()); e[:,1]=0; r=base
    for f in(1,.8,.6,.4,.25):
        z=base+e*f
        if wig(z)<=g0+10 and kmax(z)<=max(k0*1.12,.09): r=z; st["ならした x%s"%f]+=1; break
    else: st["戻した"]+=1
    new[i]=r
N=defaultdict(list); [N[c["node"]].append(i) for i,c in enumerate(C) if not c.get("na") and c["k"]!="u"]
cur=lambda i:new.get(i,C[i]["p"])
def dist(p,q):
    a=rs(p,max(4,int(al(p)[-1]/.4)+2)); b=rs(q,max(4,int(al(q)[-1]/.4)+2)); d=np.hypot(a[:,None,0]-b[None,:,0],a[:,None,2]-b[None,:,2]); d[np.abs(a[:,None,1]-b[None,:,1])>2.5]=99; return d.min()
for r in range(4):
    bad=set(); np_=0
    for nd,I in N.items():
        M=[i for i in I if i in mv]
        for x in M:
            for y in I:
                if y==x or y in mv and y<x: continue
                cx,cy=C[x],C[y]
                if cx["a"]==cy["a"] or cx["b"]==cy["b"]: continue
                p,q=cur(x),cur(y)
                if np.hypot(*(p[len(p)//2]-q[len(q)//2])[[0,2]])>al(p)[-1]/2+al(q)[-1]/2+2: continue
                d1=dist(p,q)
                if d1>=1.3: continue
                d0=dist(mv[x][0],mv[y][0] if y in mv else C[y]["p"])
                if d0>=2.3 or (d0>=1.3 and d1<.6): np_+=1; bad|={x}|({y} if y in mv else set())
    print("回",r,"新しく近づいた組",np_,"戻す線",len(bad)); 
    if not bad: break
    for i in bad: new[i]=mv[i][0]
print(dict(st),"変える",len(new),"波打ちの増え",np.percentile(W,[50,90,100]).round() if W else 0)
if "fix" in sys.argv: lnio.save(D,json.load(open(D+"/traffic.json")),{("conns",i):p for i,p in new.items()})
