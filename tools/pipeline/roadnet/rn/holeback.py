"""穴埋めの板のうち、道の縁の長さ（途切れ）が増えた升の物を外して、前の形へ戻す: python3 holeback.py 埋める前のND ND openedge.json [fix] [SKIP=x0,z0,x1,z1]"""
import sys,json,numpy as np
A,D,J=sys.argv[1:4]; ra=json.load(open(A+"/roadfix.json"))["kq"]; R=json.load(open(D+"/roadfix.json")); G=[g for g in json.load(open(J)) if g[0]>float(__import__("os").environ.get("TH","1.5"))]; SK=[tuple(map(float,a[5:].split(","))) for a in sys.argv if a.startswith("SKIP=")]
G=np.array([[g[3],g[4]] for g in G if not any(s[0]<=g[3]<=s[2] and s[1]<=g[4]<=s[3] for s in SK)]); n=k=0
for t,v in R["kq"].items():
    a,b=t[5:].split("_"); ox,oz=int(a)*800+400,int(b)*800+400; o={tuple(ra.get(t,[])[i:i+12]) for i in range(0,len(ra.get(t,[])),12)}; w=[]
    for i in range(0,len(v),12):
        q=v[i:i+12]; new=tuple(q) not in o; x=ox+(q[0]+(q[3]+q[6]+q[9])/4)/100; z=oz+(q[2]+(q[5]+q[8]+q[11])/4)/100; n+=new
        if new and (np.abs(G-[x,z]).max(1)<11.5).any(): k+=1; continue
        w+=q
    R["kq"][t]=w
print("足した板",n,"外す",k,"升",len(G))
if "fix" in sys.argv: json.dump(R,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
