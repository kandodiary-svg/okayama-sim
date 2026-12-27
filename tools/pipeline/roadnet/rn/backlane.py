"""端を詰めた車線を元の長さへ戻し、つながる線も元の形へ戻す（ほかの端が動いていれば、その分だけ寄せる）:
python3 backlane.py 元のND ND "short 25" | "at x,z,半径 ..." | "ids 車線の番号 ..." [fix]    short: 信号や停止線の間の短い車線（長さ m 未満）で 0.5m 以上詰めた物"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio; from trackpath import track,hy
O,D,W=sys.argv[1:4]; A=ln.load(O); B=ln.load(D); JA=json.load(open(O+"/traffic.json")); J=json.load(open(D+"/traffic.json")); al=lnio.al; LA,LB=A["lanes"],B["lanes"]; n=len(LB)
w=W.split(); S=set()
for i,(a,b) in enumerate(zip(LA,LB)):
    p,q=a["p"],b["p"]; e=max(np.hypot(*(p[0]-q[0])[[0,2]]),np.hypot(*(p[-1]-q[-1])[[0,2]])); dl=al(p)[-1]-al(q)[-1]
    if w[0]=="ids":
        if str(i) in w[1:]: S.add(i)
        continue
    if e<.3 or abs(dl)<.3: continue
    if w[0]=="short":
        if al(p)[-1]<float(w[1]) and dl>.5: S.add(i)
    else:
        for t in w[1:]:
            x,z,r=map(float,t.split(","))
            if min(np.hypot(q[0][0]-x,q[0][2]-z),np.hypot(q[-1][0]-x,q[-1][2]-z))<r: S.add(i)
new={("lanes",i):LA[i]["p"] for i in S}
for i in S:
    J["lanes"][i]["sig"]=JA["lanes"][i].get("sig")
    if J["lanes"][i]["sig"] is None: J["lanes"][i].pop("sig")
end=lambda i:LA[i]["p"] if i in S else LB[i]["p"]
for j,(a,b) in enumerate(zip(A["conns"],B["conns"])):
    if b["a"] not in S and b["b"] not in S: continue
    u=a["p"]; e0,e1=end(b["a"])[-1],end(b["b"])[0]
    if hy(b["p"][0],LB[b["a"]]["p"][-1])>.1 or hy(b["p"][-1],LB[b["b"]]["p"][0])>.1: e0,e1=u[0],u[-1]
    new["conns",j]=track(LA[b["a"]]["p"],u,LA[b["b"]]["p"],e0,e1)
print("戻す車線",len(S),"合わせる線",len(new)-len(S),sorted(S)[:12]); 
if "fix" in sys.argv: J.pop("wz",None); lnio.save(D,J,new)
