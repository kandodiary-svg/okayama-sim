"""1m の面を足したために穴や裂けができた所のうち、車線の直りが小さい所を選ぶ: python3 fitback.py NEW.npz OLD.npz LF_NOFIT.npz OUT.json"""
import sys,json,ctypes,subprocess,collections,numpy as np
sys.argv_=sys.argv; src=open('/home/claude/tl/rn/refill.py').read(); a=src.index("# つながりごと"); NW,OL,LF,OUT=sys.argv[1:5]; sys.argv=["",".",NW,OL]; exec(src[:a])
H=H[:,[0,2,1]]; T=[(x,z,y,l) for nm,x,y,z,l,j in json.load(open(sys.argv_[5]))]; O=[(x,z) for nm,x,y,z,l,j in json.load(open(sys.argv_[6]))]
ob=set((round(x/3)+i,round(z/3)+j) for x,z in O for i in(-1,0,1) for j in(-1,0,1)); T=[t for t in T if (round(t[0]/3),round(t[1]/3)) not in ob]; print("新しい裂け m",round(sum(t[3] for t in T)))
w=collections.defaultdict(float); yy={}
for x,z,y in H: k=(int(np.floor(x/4)),int(np.floor(z/4))); w[k]+=.25; yy[k]=y
for x,z,y,l in T: k=(int(np.floor(x/4)),int(np.floor(z/4))); w[k]+=l*.4; yy[k]=y
q=np.load(LF); P,B,I=q["P"],q["B"],q["I"]; b=np.maximum(np.abs(B[:,0]),B[:,1]); m=(b>.18)&(b<5); P,b,I=P[m],b[m],I[m]; g=collections.defaultdict(list)
for i,(x,z) in enumerate(np.floor(P[:,[0,2]]/4).astype(int).tolist()): g[x,z].append(i)
import pickle; sys.path[:0]=["/home/claude/tl"]; import ln; L=ln.load("/home/claude/tl/nd_172"); A=L["lanes"]+L["conns"]; mj=np.array([l.get("c") in("t","p","s") for l in A])
R=[]
for k,v in w.items():
    if v<1: continue
    s=[i for a in(-2,-1,0,1,2) for c in(-2,-1,0,1,2) for i in g.get((k[0]+a,k[1]+c),()) if abs(P[i,1]-yy[k])<2.5]; s=np.array(s,int); R.append([k[0]*4+2,k[1]*4+2,round(float(yy[k]),1),round(v,1),round(float(b[s].max()),2) if len(s) else 0,round(float(b[s][mj[I[s]]].max()),2) if len(s) and mj[I[s]].any() else 0,len(s)])
R.sort(key=lambda r:-r[3]); z=np.array(R); print("場所",len(R),"害の計",z[:,3].sum().round())
for a,c in((0,.2),(.2,.35),(.35,.5),(.5,.8),(.8,9)): s=(z[:,4]>=a)&(z[:,4]<c); s2=(z[:,5]>=a)&(z[:,5]<c); print("車線のずれ",a,c,"場所",int(s.sum()),"害",round(z[s,3].sum()),"/ 大通りだけ",int(s2.sum()),round(z[s2,3].sum()))
print(R[:20]); json.dump(R,open(OUT,"w"))
