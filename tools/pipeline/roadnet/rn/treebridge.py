"""橋の床版の中に立つ木を消し、橋のすぐ脇の木（高さの記録が無く、橋の上の高さに置かれていた物）は下の地面へ下ろす: python3 treebridge.py DATA TREES.json GROUND [fix]"""
import json,sys,numpy as np
D,TJ,G=sys.argv[1:4]; J=json.load(open(TJ)); B=json.load(open(D+"/bridges.json"))["b"]; g=json.load(open(G+".json")); H=np.fromfile(G+".i16","<i2").reshape(g["nz"],g["nx"])/100
gr=lambda x,z:float(H[int((z-g["z0"])/g["step"]),int((x-g["x0"])/g["step"])]); rm=[];dn=[]
for k,l in J["tiles"].items():
    for i,q in enumerate(l):
        x,z=q[0]/10,q[1]/10
        for b in B:
            p=b.setdefault("_P",np.array(b["p"]).reshape(-1,3)) if False else b.get("_P")
            if p is None:
                p=b["_P"]=np.array(b["p"]).reshape(-1,3); t=np.gradient(p[:,[0,2]],axis=0); b["_t"]=t/(np.hypot(*t.T)[:,None]+1e-9); b["_w"]=np.array([b["wl"],b["wr"]])/100
            if x<p[:,0].min()-12 or x>p[:,0].max()+12 or z<p[:,2].min()-12 or z>p[:,2].max()+12: continue
            d=np.array([x,z])-p[:,[0,2]]; j=int(np.hypot(*d.T).argmin()); al=d[j]@b["_t"][j]; la=d[j]@np.array([-b["_t"][j,1],b["_t"][j,0]])
            if abs(al)>2: continue
            y=gr(x,z)
            if p[j,1]-y<1.5: continue
            if q[2]>-99999 and q[2]/100<p[j,1]-1.5: continue
            w=b["_w"][:,j]
            if -w[0]-.4<la<w[1]+.4: rm.append((k,i,b.get("n"),round(x),round(z))); break
            if -w[0]-3<la<w[1]+3: dn.append((k,i,y,b.get("n"),round(x),round(z))); break
print("消す木",len(rm),rm[:12],"地面へ下ろす木",len(dn),dn[:4])
if "fix" in sys.argv:
    for k,i,y,*_ in dn: J["tiles"][k][i][2]=int(round(y*100))
    R={(k,i) for k,i,*_ in rm}
    for k in J["tiles"]: J["tiles"][k]=[q for i,q in enumerate(J["tiles"][k]) if (k,i) not in R]
    json.dump(J,open(TJ,"w"),ensure_ascii=False,separators=(",",":"))
