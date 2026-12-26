"""岡山駅の東: 路面電車・駅前広場のバス（現示0）と、東から右折する車（現示3を足す）の青を分ける: python3 split4.py DATA"""
import sys,json,os
D=os.path.abspath(sys.argv[1]); ld=lambda f:json.load(open(D+"/"+f)); sv=lambda f,o:json.dump(o,open(D+"/"+f,"w"),ensure_ascii=False,separators=(",",":"))
PH=[int(v) for v in sys.argv[2].split(",")] if len(sys.argv)>2 else [26,40,13,21]
S=ld("scene.json"); I=S["isects"]; g=min(range(len(I)),key=lambda i:(I[i]["x"]+47.4)**2+(I[i]["z"]+3.7)**2); q=I[g]
if len(q["phs"])==3 or len(sys.argv)>2:
    assert sum(PH)==100; o3=list(q["phs"]); q["phs"]=PH
    # 南北の青の真ん中を動かさない
    if len(o3)==3: q["off"]=round((q["off"]+(PH[0]+5+PH[1]/2)-(o3[0]+5+o3[1]/2)))%120
    T=ld("traffic.json"); n=0
    for l in T["lanes"]:
        s=l.get("sig")
        if s and s["g"]==g and s["ph"]==0 and l["c"]=="p": s["ph"]=3; n+=1
    A=ld("signals.json"); a=A["approaches"] if isinstance(A,dict) else A; m=0
    for v in a:
        if v["g"]==g and v["ph"]==0: v["ph"]=3; m+=1
    k=0
    for v in S["signal_lamps"]:
        if v["g"]==g and v["ph"]==0: v["ph"]=3; k+=1
    sv("scene.json",S); sv("traffic.json",T); sv("signals.json",A); print("4つの組に分けた",g,q["phs"],q["off"],"車線",n,"向き",m,"灯",k)
