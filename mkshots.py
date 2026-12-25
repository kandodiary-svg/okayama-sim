import json,sys
T={"sedan":0,"compact":0,"kei":0,"kei2":0,"minivan":0,"suv":0,"taxi":0,"truckP":0}
E={"sedan":[-.37,1.19,-.14],"compact":[-.36,1.185,-.09],"kei":[-.33,1.335,.05],"kei2":[-.33,1.15,-.08],"minivan":[-.40,1.415,.08],"suv":[-.395,1.345,-.05],"taxi":[-.36,1.275,-.08],"truckP":[-.45,1.985,1.56]}
which=sys.argv[1].split(",") if len(sys.argv)>1 and sys.argv[1]!="all" else list(T); views=sys.argv[2].split(",") if len(sys.argv)>2 else ["d","w"]
S=[]
C={"v":11,"rpm":2100,"wheel":0.25,"thr":.3}
for t in which:
  e=E[t]; h=e[2]+(.55 if t!="truckP" else .42)
  tx={"state":"賃走","fare":1300,"night":False} if t=="taxi" else None
  V={"o":dict(old=1,t="sedan" if t=="compact" else t,eye="drv",inside=1,C=C),
     "d":dict(t=t,eye="drv",inside=1,C=C),"n":dict(t=t,eye="drv",inside=1,C=C,env="night"),"e":dict(t=t,eye="drv",inside=1,C=C,env="evening"),
     "w":dict(t=t,eye=[e[0]+.02,e[1]+.02,e[2]-.12],at=[.28,e[1]-.36,e[2]+.85],fov=68,C=C),
     "s":dict(t=t,eye=[0,e[1]+.05,h-.05],at=[0,e[1]-.45,e[2]-1.1],fov=70,C=C,env="back"),
     "r":dict(t=t,eye=[(.36 if t=="taxi" else -.4),e[1]+.01,-1.1] if t!="truckP" else [.5,1.98,1.45],at=[0,e[1]-.22,e[2]+.7],fov=66,C=C),
     "x":dict(t=t,eye=[-4.2,1.75,3.6] if t!="truckP" else [-4.6,2.3,6],at=[0,.95,.1] if t!="truckP" else [0,1.6,1.9],fov=36,C=C),
     "l":dict(t=t,eye=[1.9,e[1]+.1,e[2]+.2],at=[-.3,e[1]-.35,e[2]+.1],fov=52,C=C)}
  for v in views:
    q=dict(V[v]); q["id"]=f"{t}_{v}"
    if tx: q["tx"]=tx
    S.append(q)
json.dump({"w":960,"h":600,"shots":S},open("shots.json","w"))
print(len(S))
