"""go8.sh の後の仕上げ: python3 post.py DATA   直進の合流のつなぎ直し・歩行者信号・短い区間の信号のずれ"""
import sys,json,subprocess,os
D=os.path.abspath(sys.argv[1]); R="/home/claude/tl/rn/"
J=json.load(open(D+"/scene.json")); I=J["isects"]
# 東山: 手前の交差点（38m 西）の 2 つの青の両方から、間の短い区間へ車が来る。青を両方の境目に合わせる
for x,z,o in((1730.0,1024.3,70),):
    q=min(I,key=lambda i:(i["x"]-x)**2+(i["z"]-z)**2); q["off"]=o; print("ずれ",q["x"],q["z"],q["off"])
json.dump(J,open(D+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
for a in(["unmerge.py",D,"fix"],["rturn.py",D,"fix"],["dupstub.py",D],["pedsig.py",D],["tight.py",D]): print(subprocess.run([sys.executable,R+a[0]]+a[1:],capture_output=True,text=True).stdout[-300:])
# 停止点が横断歩道の中にある短い車線（始まって 1m までに停止線）: 信号を手前の車線の終わりへ移す
sys.path.insert(0,'/home/claude/tl'); import ln,numpy as np
T=json.load(open(D+"/traffic.json")); Q=ln.load(D); L,C=T["lanes"],T["conns"]; inn={}
for c in C: inn.setdefault(c["b"],[]).append(c["a"])
for i,l in enumerate(L):
    s=l.get("sig"); a=inn.get(i,[])
    if s and s["s"]<1 and len(a)==1 and sum(c["a"]==a[0] for c in C)==1 and not L[a[0]].get("sig"):
        n=float(np.hypot(*np.diff(Q["lanes"][a[0]]["p"][:,[0,2]],axis=0).T).sum())
        if n>10: L[a[0]]["sig"]=dict(s,s=round(n-1.5,2)); l["sig"]=None; print("信号を手前の車線へ",i,a[0])
# 直進もする車線で、灯器に右折の矢印がある所: 右折する車だけが使える矢印の現示 a2
A=json.load(open(D+"/signals.json")); A=A["approaches"] if isinstance(A,dict) else A; ar={(a["g"],a["ph"]):a["ar"] for a in A if a.get("ar") is not None}; rt={c["a"] for c in C if c["k"]=="r"}; n=m=0
for i,l in enumerate(L):
    s=l.get("sig")
    if not s: continue
    s.pop("a2",None)
    if s.get("ar") is None and (s["g"],s["ph"]) in ar and i in rt: s["a2"]=ar[s["g"],s["ph"]]; n+=1
    if s.get("ar") is not None and (s["g"],s["ph"]) not in ar: m+=1
print("矢印で右折もできる直進の車線",n,"灯の無い矢印",m); json.dump(T,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
for a in(['split4.py',D],['pedmx.py',D]): print(subprocess.run([sys.executable,R+a[0]]+a[1:],capture_output=True,text=True).stdout[-300:])
