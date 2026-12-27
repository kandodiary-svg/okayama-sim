from net7 import *
import view; from PIL import Image,ImageDraw
G=pickle.load(open("/home/claude/tl/g6.pkl","rb")); phases(G); pickle.dump(as_T(G),open("/home/claude/tl/t5.pkl","wb")); T=as_T(G)
for l,q in zip(T["lanes"],G.L): l["sig"]=dict(q["sig"],s=0.5) if q["sig"] else None
ap=defaultdict(set)
for d,(g,ph) in G.apP.items(): ap[G.cl[G.nto(d)]].add(ph)
ks=[k for k in ap if len(ap[k])>=3]; print(len(ks)); import random; random.seed(int(sys.argv[1])); ks=random.sample(ks,12)
W=460; S=Image.new("RGB",(W*4,W*3))
COLS=[(255,0,0),(0,255,255),(255,160,0),(255,0,255),(255,255,0),(0,255,0),(255,255,255)]
for i,k in enumerate(ks):
    x,z=G.cen[k]
    def ex(d,f,s): pass
    view.view(T,x,z,45,"/tmp/_v.png",W=W); im=Image.open("/tmp/_v.png"); d=ImageDraw.Draw(im); d.text((4,4),f"{x:.0f},{z:.0f} {G.iscs[G.sigK[k]]['phs']}",fill=(255,255,0))
    for dd,(g,ph) in G.apP.items():
        if G.cl[G.nto(dd)]!=k: continue
        for a in G.inL[dd]: p=G.L[a]["p"][-1]; q=((p[0]-x+45)*W/90,(p[1]-z+45)*W/90); d.ellipse([q[0]-6,q[1]-6,q[0]+6,q[1]+6],fill=COLS[ph%7])
    S.paste(im,((i%4)*W,(i//4)*W))
S.save("/home/claude/tl/out/p3.png")
