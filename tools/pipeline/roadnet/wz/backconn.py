"""前より悪くなった交差点の線を、前の段階の形へ戻す: backconn.py ND 段階のND（audnew.json の番号）。端が合わない物は、端のずれをならして合わせる（0.6m まで）"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,lnio
N,O=sys.argv[1:3]; J=json.load(open("/tmp/w/audnew.json")); ids={int(x[2]) for k,v in J.items() if "交差点の線が歩道" in k or "つなぎ目で" in k or "曲がりがきつすぎる" in k for x in v}
A=ln.load(O); B=ln.load(N); new={}; sk=[]
for i in ids:
    p=A["conns"][i]["p"].copy(); q=B["conns"][i]["p"]; e0=q[0]-p[0]; e1=q[-1]-p[-1]
    if max(np.hypot(e0[0],e0[2]),np.hypot(e1[0],e1[2]))>.6: sk.append(i); continue
    s=lnio.al(p); w=(s/max(s[-1],1e-6))[:,None]; new["conns",i]=p+e0*(1-w)+e1*w
print("戻す",len(new),"端が離れている",len(sk)); lnio.save(N,json.load(open(N+"/traffic.json")),new)
