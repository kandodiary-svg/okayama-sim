"""となり合う信号の青の時刻（off）を、車の着く時刻に合わせて決め直す（座標降下。待ち時間 × 車の量 を最小に）: python3 offsetopt.py DATA [fix] [重み]
青の長さ・現示は変えない。車線を信号から次の信号までたどり（途中の交差点は 2 つまで）、上流の青で出た車が、下流に着いた時の待ち時間を見る。短い区間では、下流が赤のうちに区間がいっぱいになって交差点をふさぐ分も数える"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln
from collections import defaultdict
D=sys.argv[1]; T=ln.load(D); L,C=T["lanes"],T["conns"]; sc=json.load(open(D+"/scene.json")); I=sc["isects"]; src=open("/home/claude/rl10/tools/app/app.js").read(); import re
g=lambda n:float(re.search(r"\b%s\s*=\s*([\d.]+)"%n,src).group(1)); Y,AR,CY=g("Y_T"),g("AR"),g("CYCLE"); print("黄",Y,"全赤",AR,"周期",CY)
def win(i,p): P=I[i].get("phs") or [62,48]; b=sum(P[k]+Y+AR for k in range(p)); return b,(P[p] if p<len(P) else 0)
ll=lambda e:float(np.hypot(*np.diff(e["p"][:,[0,2]],axis=0).T).sum()); LL=[ll(l) for l in L]; CL=[ll(c) for c in C]; nx=defaultdict(list); [nx[c["a"]].append(k) for k,c in enumerate(C) if not c.get("na") and c["k"]!="u"]
SH=dict(s=.72,l=.14,r=.14); links=[]
for a,l in enumerate(L):
    if l.get("na") or not l.get("sig") or l["c"]=="r": continue
    ks=nx[a]; tot=sum(SH[C[k]["k"]] for k in ks) or 1
    for k in ks:
        w=SH[C[k]["k"]]/tot*(l.get("imp") or 1); q=[(C[k]["b"],CL[k]+LL[a]-l["sig"]["s"],w,0)]
        while q:
            b,d,w1,dep=q.pop(); m=L[b]
            if m.get("sig"):
                if m["sig"]["g"]!=l["sig"]["g"] and d+m["sig"]["s"]<520: links.append((l["sig"]["g"],l["sig"]["ph"],m["sig"]["g"],m["sig"]["ph"],d+m["sig"]["s"],min(m["v"],l["v"])/3.6*.85,w1,a,b))
                continue
            if dep<2 and d+LL[b]<520:
                kk=nx[b]; t2=sum(SH[C[j]["k"]] for j in kk) or 1; q+= [(C[j]["b"],d+LL[b]+CL[j],w1*SH[C[j]["k"]]/t2,dep+1) for j in kk]
print("信号",len(I),"つながり",len(links))
off=np.array([i["off"] for i in I],float); TT=np.arange(0,CY,1.); N=len(TT); cost=[]; by=defaultdict(list)
# 差 x=off2-off1（0..119 秒）ごとの費用の表
PR=defaultdict(lambda:np.zeros(int(CY)))
for g1,p1,g2,p2,d,v,w,a,b in links:
    b1,G1=win(g1,p1); b2,G2=win(g2,p2)
    if G1<=0 or G2<=0: continue
    n=max(3,int(min(G1,45)/2.2*.55)); dep=np.arange(n)*2.2+2; arr=b1+dep+d/v+1.5; dist=max(.15,1-d/650)   # 台の車が 2.2 秒おきに出る。離れるほど車群がくずれる
    x=np.arange(int(CY)); ph=(arr[None,:]+x[:,None]-b2)%CY   # x=off2-off1: 下流の時計は x 秒進んでいる
    red=ph>G2-3; wait=np.where(red,CY-ph,0); qn=red.sum(1); room=d/6.8; sp=np.clip(qn-room,0,None)*25; same=wait.mean(1)+sp/n
    PR[g1,g2]+=w*n*dist*same
key=list(PR); nb=defaultdict(list)
for k in key: nb[k[0]].append((k,1)); nb[k[1]].append((k,-1))
def tot(o): return sum(PR[k][int(round(o[k[1]]-o[k[0]]))%120] for k in key)
W0=tot(off); best=off.copy(); rng=np.random.default_rng(1)
def local(i,o):
    c=np.zeros(int(CY)); x=np.arange(int(CY))
    for k,s in nb[i]:
        if s==1: c+=PR[k][(np.round(o[k[1]])-x).astype(int)%120]
        else: c+=PR[k][(x-np.round(o[k[0]])).astype(int)%120]
    return c
bw=W0
for tr in range(6):
    o=best.copy()
    if tr: m=rng.random(len(o))<.25; o[m]=rng.integers(0,120,m.sum())
    for it in range(30):
        ch=0
        for i in rng.permutation(len(I)):
            if not nb[i]: continue
            c=local(i,o); j=int(c.argmin())
            if c[int(round(o[i]))%120]-c[j]>1e-6*abs(c[j])+.5: o[i]=j; ch+=1
        if not ch: break
    w=tot(o)
    if w<bw: bw=w; best=o.copy()
print("待ちの見積もり 前",round(W0),"後",round(bw),"比",round(bw/W0,3),"変えた信号",int((np.abs((best-off+60)%120-60)>2).sum()))
if "fix" in sys.argv:
    for i,e in enumerate(I): e["off"]=int(round(best[i]))%120
    json.dump(sc,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
