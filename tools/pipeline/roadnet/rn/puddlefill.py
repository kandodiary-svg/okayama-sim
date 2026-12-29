"""道に切られて残った、小さな水の切れ端（見える所が LIM m2 未満）の地面を、まわりの乾いた地面の高さまで埋めて、水面を消す: python3 puddlefill.py REPO/data pud3.npz [LIM=60] [fix]
pud3.npz は pud3.py（描く地面と水面をくらべ、舗装・橋の下を除いた 1m 升のかたまり）で作る"""
import sys,os,json,zlib,base64,numpy as np
R,PZ=sys.argv[1:3]; LIM=float(next((a for a in sys.argv[3:] if a.replace(".","").isdigit()),60)); sys.path[:0]=[os.path.dirname(os.path.abspath(R))+"/tools/pipeline"]
_s=open(sys.path[0]+"/rail_clearance.py").read(); ns0=dict(os=os,json=json,zlib=zlib,base64=base64,np=np,DATA=R,OUT=R,rd=lambda f: zlib.decompress(base64.b64decode(open(R+"/"+f).read().strip()))); exec(_s[_s.index("def load_drive"):_s.index("def ground_at")],ns0)
D=ns0["load_drive"](); g=D["g"]; nx,nz=g["nx"],g["nz"]; N=nx*nz; H=D["Hc"].copy()
raw=bytearray(zlib.decompress(base64.b64decode(open(R+"/geo_ground.txt").read().strip()))); WL=np.frombuffer(bytes(raw[N*5:N*7]),np.int16).reshape(nz,nx).copy(); WA=np.frombuffer(bytes(raw[N*2:N*3]),np.uint8).reshape(nz,nx).copy()
z=np.load(PZ); r,c,inv,cnt=z["r"],z["c"],z["inv"],z["cnt"]; sm=(cnt[inv]<LIM)&z["cut"][inv]; J,I=r//4,c//4
S=np.zeros((nz,nx),bool); B=S.copy(); S[J[sm],I[sm]]=True; B[J[~sm],I[~sm]]=True      # 小さい切れ端の升・残す水の升
F=S&~B; lowq=np.zeros((nz,nx),bool); keep=lowq.copy()
for a in(0,1):
    for b in(0,1): lowq[a:,b:]|=F[:nz-a,:nx-b]; keep[a:,b:]|=B[:nz-a,:nx-b]
wy=np.full((nz,nx),-99999)                                                              # 節点のまわりの水位（いちばん高い物）
W0=np.where(WL==-32768,-99999,WL.astype(np.int64))
for a in(0,1):
    for b in(0,1): wy[a:,b:]=np.maximum(wy[a:,b:],W0[:nz-a,:nx-b])
low=lowq&(H<wy+2); up=low&~keep                                                          # 水面より低い節点のうち、残す水に触れない物を上げる
print("切れ端の升",int(F.sum()),"低い節点",int(low.sum()),"上げる",int(up.sum()))
dry=~((H<wy+2)&(wy>-90000)); V=np.where(dry,H,0).astype(float); ok=dry.copy(); todo=up.copy()
for it in range(6):                                                                     # まわりの乾いた節点の低い方（25%）を内へ伝える
    ys,xs=np.nonzero(todo)
    if not len(ys): break
    q=np.stack([np.where((ys+a>=0)&(ys+a<nz)&(xs+b>=0)&(xs+b<nx)&ok[np.clip(ys+a,0,nz-1),np.clip(xs+b,0,nx-1)],V[np.clip(ys+a,0,nz-1),np.clip(xs+b,0,nx-1)],np.nan) for a in(-1,0,1) for b in(-1,0,1) if a or b]); f=np.isfinite(q).sum(0)>=2
    v=np.nanpercentile(q[:,f],30,axis=0); V[ys[f],xs[f]]=v; ok[ys[f],xs[f]]=True; todo[ys[f],xs[f]]=False
fin=up&ok; nh=np.maximum(np.round(V),wy+4); dH=np.where(fin,nh-H,0); fin&=(dH<500); H1=np.where(fin,nh,H).astype(np.int64); print("上げた",int(fin.sum()),"上げ幅 cm",np.percentile((H1-H)[fin],[5,50,95,100]).round())
DRY="DRY" in sys.argv      # 地面が前の水面より低いままでも、1.2m までなら水を消す（浅いくぼみになる）。舗装を隠さない事を先にする
LOW=next((a[4:] for a in sys.argv if a.startswith("LOW=")),None)      # 舗装の上に出た分だけ、上げた節点を下げ直す（poke.py の結果、cm）
if LOW: l_=np.load(LOW)["low"]; q=fin&(l_>0); H1[q]=np.maximum(H1[q]-l_[q],H[q] if DRY else np.maximum(wy[q]+4,H[q])); print("下げ直した節点",int(q.sum()))
EXC=[tuple(map(float,a[4:].split(","))) for a in sys.argv if a.startswith("EXC=")]      # この円の中は埋めない: EXC=x,z,r
for x_,z_,r_ in EXC:
    jj,ii=np.mgrid[0:nz,0:nx]; q=np.hypot(g["x0"]+ii*g["step"]-x_,g["z0"]+jj*g["step"]-z_)<r_; H1[q]=H[q]; F&=~q; fin&=~q
LOW2=next((a[5:] for a in sys.argv if a.startswith("LOW2=")),None)      # 張り直した路面の縁が隠れないように、まわりの地面を少し下げる（sunkjudge.py の結果、cm）。水面の近くは下げない
if LOW2: l_=np.load(LOW2)["low"]; q=(l_>0)&(H1-l_>wy+3); H1[q]-=l_[q]; print("縁の節点を下げた",int(q.sum()),"/",int((l_>0).sum()))
cl=F.copy()                                                                             # 升の 4 つの角が全部水面より上になった升だけ、水を消す
for a in(0,1):
    for b in(0,1): t=np.zeros((nz,nx),bool); t[:nz-a,:nx-b]=H1[a:,b:]>W0[:nz-a,:nx-b]-(120 if DRY else 1); cl&=t
print("水を消す升",int(cl.sum()),"残る切れ端の升",int((F&~cl).sum()))
if "fix" in sys.argv:
    WL[cl]=-32768; near=np.zeros((nz,nx),bool)
    for a in(0,1):
        for b in(0,1): near[a:,b:]|=(WL!=-32768)[:nz-a,:nx-b]
    WA[fin&~near]=0
    import importlib.util,re; src=open(os.path.dirname(os.path.abspath(R))+"/tools/pipeline/ground_raise.py").read(); ns={"np":np}; exec(src[src.index("def ground_pred"):src.index("LIFT_MAX =")],ns)
    s=D["s"]; P1=ns["ground_pred"](H1,s["nx"],s["nz"]); P0=D["pred"]; K=D["K"]; D["Hc"]=H1; D["pred"]=P1; mv=(P1!=P0)&(K!=1)&(K!=2); print("走行格子の升",int(mv.sum()),"種類",np.unique(K[P1!=P0],return_counts=True)); Ho=D["H"]; ne=np.abs(Ho.astype(np.int64)-P0)<=12; D["H"]=np.where((K==1)|(K==2),Ho,np.where(ne,Ho+(P1-P0),np.where(P1>P0,np.maximum(Ho,P1),Ho))).astype(Ho.dtype); print("地面に沿って動かした升",int((mv&ne).sum()),"面のままにした升",int((mv&~ne).sum())); ns0["save_drive"](D)
    raw[:2*N]=ns["grad_encode"](H1); raw[N*2:N*3]=WA.tobytes(); raw[N*5:N*7]=WL.astype(np.int16).tobytes(); open(R+"/geo_ground.txt","w").write(base64.b64encode(zlib.compress(bytes(raw),9)).decode())
    sc=json.load(open(R+"/scene.json")); print("scene",sc["files"]["ground"],sc["files"].get("drive"))
