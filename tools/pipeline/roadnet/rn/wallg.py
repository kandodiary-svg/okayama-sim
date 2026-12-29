"""擁壁の下の側に、地面の斜面が顔を出さないように、まわりの節点を下げる。上の側は舗装の下なので見えない: python3 wallg.py DATA WALL.json G.json G.g [fix]"""
import sys,json,os,zlib,base64,numpy as np
R,WJ,GJ,GG=sys.argv[1:5]; j=json.load(open(GJ)); nx,nz,x0,z0=j["nx"],j["nz"],j["x0"],j["z0"]; N=nx*nz; G=np.fromfile(GG,"<i2").reshape(nz,nx)/100.
raw=bytearray(zlib.decompress(base64.b64decode(open(R+"/geo_ground.txt").read().strip()))); src=open(os.path.dirname(os.path.abspath(R))+"/tools/pipeline/ground_raise.py").read(); 
_s=open(os.path.dirname(os.path.abspath(R))+"/tools/pipeline/rail_clearance.py").read(); ns0=dict(os=os,json=json,zlib=zlib,base64=base64,np=np,DATA=R,OUT=R,rd=lambda f: zlib.decompress(base64.b64decode(open(R+"/"+f).read().strip()))); exec(_s[_s.index("def load_drive"):_s.index("def ground_at")],ns0)
D=ns0["load_drive"](); H=D["Hc"].copy(); H1=H.copy().astype(np.int64); n=0
for w in json.load(open(WJ)):
    c=np.array(w["c"]); L=np.array(w["L"]); hl=np.array(w["hl"]); lo=np.minimum(c.min(0),L.min(0))-6; hi=np.maximum(c.max(0),L.max(0))+6
    for a in range(int((lo[1]-z0)//4),int((hi[1]-z0)//4)+2):
        for b in range(int((lo[0]-x0)//4),int((hi[0]-x0)//4)+2):
            p=np.array([x0+4*b,z0+4*a]); best=(99,0)
            for i in range(len(c)-1):     # 壁から下の側の端までの帯との近さ
                for A,B in((c[i],c[i+1]),(L[i],L[i+1])):
                    e=B-A; f=np.clip((p-A)@e/(e@e),0,1); d=np.hypot(*(p-A-f*e)); best=min(best,(d,hl[i]+(hl[i+1]-hl[i])*f))
            if best[0]<5.9:
                q=G[a,b]-(best[1]-.25)
                if q>0: H1[a,b]-=int(np.ceil(q*100)); n+=1
print("下げる節点",n,"幅 cm",int((H-H1).max()))
if "fix" in sys.argv:
    _g=open(os.path.dirname(os.path.abspath(R))+"/tools/pipeline/ground_raise.py").read(); ns={"np":np}; exec(_g[_g.index("def ground_pred"):_g.index("LIFT_MAX =")],ns)
    s=D["s"]; P1=ns["ground_pred"](H1,s["nx"],s["nz"]); P0=D["pred"]; K=D["K"].copy(); Ho=D["H"]; ne=np.abs(Ho.astype(np.int64)-P0)<=12; Hn=np.where((K==1)|(K==2)|~ne,Ho,Ho+(P1-P0)).astype(Ho.dtype); m=0
    for w in json.load(open(WJ)):      # 帯の中の走行格子は、上の道・下の道の高さにする
        c,U,L=np.array(w["c"]),np.array(w["U"]),np.array(w["L"]); hu,hl=np.array(w["hu"]),np.array(w["hl"]); st=s["step"]; al=np.vstack([c,U,L]); lo,hi=al.min(0),al.max(0)
        for a in range(int((lo[1]-s["z0"])//st),int((hi[1]-s["z0"])//st)+1):
            for b in range(int((lo[0]-s["x0"])//st),int((hi[0]-s["x0"])//st)+1):
                p=np.array([s["x0"]+(b+.5)*st,s["z0"]+(a+.5)*st])
                for i in range(len(c)-1):
                    for E,h in((U,hu),(L,hl)):
                        q=np.array([c[i],c[i+1],E[i+1],E[i]]); r=np.roll(q,-1,0)-q; t=r[:,0]*(p-q)[:,1]-r[:,1]*(p-q)[:,0]
                        if (t>=0).all() or (t<=0).all():
                            e=c[i+1]-c[i]; f=np.clip((p-c[i])@e/(e@e),0,1); Hn[a,b]=int(round((h[i]+(h[i+1]-h[i])*f)*100)); K[a,b]=1; m+=1
    print("走行格子の升",m); D["Hc"]=H1; D["pred"]=P1; D["H"]=Hn; rr=bytearray(D["raw"]); n_=D["n"]; rr[2*n_:3*n_]=K.astype(np.uint8).tobytes(); D["raw"]=bytes(rr); ns0["save_drive"](D)
    raw[:2*N]=ns["grad_encode"](H1); open(R+"/geo_ground.txt","w").write(base64.b64encode(zlib.compress(bytes(raw),9)).decode()); sc=json.load(open(R+"/scene.json"))
    for k in("ground","drive"): f=sc["files"][k]; f["size"]=os.path.getsize(R+"/"+f["file"])
    json.dump(sc,open(R+"/scene.json","w"),ensure_ascii=False,separators=(",",":"))
