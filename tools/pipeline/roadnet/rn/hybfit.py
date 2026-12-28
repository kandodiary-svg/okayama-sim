"""残ったきつい曲がり: 舗装の中だけを通り、決めた半径より急に曲がらない道があるかを 1 本ずつ探す（hybrid A*、hyb.c）。見つかれば置きかえ、無ければ「道の形のため」と数える
python3 hybfit.py ND SHOWN.npz part=k/n → /tmp/w/tr_k.pkl（trim.py の apply で入れる）"""
import sys,os,json,pickle,subprocess,collections,numpy as np; from PIL import Image,ImageDraw,ImageFilter
H_=os.path.dirname(os.path.abspath(__file__)); SRC=s=open(H_+"/arcfit.py").read(); _a=s.index("PT,NP=["); _b=s.index("def endp("); PRE=s[:_a]; exec(PRE.split('if "apply" in sys.argv:')[0]); exec(s[_a:_b])
CE=.25; HALF=36.; cc_=V[:,:,[0,2]].mean(1); GI=collections.defaultdict(list); ext=np.ptp(V[:,:,0],axis=1)+np.ptp(V[:,:,2],axis=1); bigt=np.nonzero(RD&(ext>30))[0]; use=np.nonzero(RD&(ext<=30))[0]; ck=np.floor(cc_[use]/20).astype(int); od=np.lexsort((ck[:,1],ck[:,0])); use=use[od]; ck=ck[od]; kk_=ck[:,0]*100000+ck[:,1]
def tris(x,z):
    a,b=int(x//20),int(z//20); R=[]
    for i in range(-3,4): k0=(a+i)*100000+b-3; k1=(a+i)*100000+b+3; R.append(use[np.searchsorted(kk_,k0,"left"):np.searchsorted(kk_,k1,"right")])
    return np.r_[np.concatenate(R),bigt]
ow=lambda q:np.arctan2(*np.gradient(q[:,[0,2]],axis=0).T[::-1])
prob=[];META=[]
for i,k in todo:
    c=C[i]; ra,rb=room(c); 
    if c["a"] in X_ or c["b"] in X_: ra=rb=0
    pa=cut(L[c["a"]]["p"],max(0,LL[c["a"]]-ra),LL[c["a"]]) if ra>.3 else None; pb=cut(L[c["b"]]["p"],0,rb) if rb>.3 else None; q0,_=rs(c["p"]); ctr=q0[len(q0)//2]; ox,oz=ctr[0]-HALF,ctr[2]-HALF; n=int(2*HALF/CE); lim=4.5 if big(c) else 3.
    tr=tris(ctr[0],ctr[2]); t=V[tr]; y0,y1=q0[:,1].min(),q0[:,1].max(); t=t[(t[:,:,1].max(1)>y0-.7)&(t[:,:,1].min(1)<y1+.7)&(t[:,:,0].max(1)>ox)&(t[:,:,0].min(1)<ox+2*HALF)&(t[:,:,2].max(1)>oz)&(t[:,:,2].min(1)<oz+2*HALF)]
    I=Image.new("L",(n,n),0); d=ImageDraw.Draw(I)
    for q in t: d.polygon([((q[j,0]-ox)/CE,(q[j,2]-oz)/CE) for j in range(3)],fill=255,outline=255)
    I=I.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MinFilter(int(os.environ.get("HM","7")))); F=Image.new("L",(n,n),0); d=ImageDraw.Draw(F); pl=np.vstack([x for x in(pa,q0,pb) if x is not None]); d.line([((x-ox)/CE,(z-oz)/CE) for x,_,z in pl],fill=255,width=3); free=(np.array(I)>0)|(np.array(F)>0); cost=np.where(free,0.,-1.)
    # 向かいの車線・となりの線に近い所は高く、車線（この線と関係ないもの）の 1.4m 以内は通らない。元の線の上は通ってよい
    N_=Image.new("L",(n,n),0); d=ImageDraw.Draw(N_); M_=Image.new("L",(n,n),0); e=ImageDraw.Draw(M_); g=lambda x,z:((x-ox)/CE,(z-oz)/CE); seen_={}
    for a_ in range(int((ctr[0]-30)//3),int((ctr[0]+30)//3)+1):
        for b_ in range(int((ctr[2]-30)//3),int((ctr[2]+30)//3)+1):
            for key,a,b,x,y,z in nb.get((a_,b_),()):
                if key==("c",i) or abs(y-ctr[1])>2: continue
                if a in(c["a"],c["b"]) or b in(c["a"],c["b"]): continue
                u,w=g(x,z); r=1.4/CE; (d if key[0]=="l" else e).ellipse((u-r,w-r,u+r,w+r),fill=255)
    lb=(np.array(N_)>0)&~(np.array(F)>0); cost[lb]=-1; m=np.array(M_)>0; cost[m&(cost>=0)]+=float(os.environ.get("HC","1.2"))
    # 元の線から離れるほど少し高い
    D_=np.zeros((n,n)); gx,gz=np.meshgrid((np.arange(n)+.5)*CE+ox,(np.arange(n)+.5)*CE+oz); dm=np.full((n,n),99.); 
    for x,_,z in pl[::max(1,len(pl)//40)]: dm=np.minimum(dm,np.hypot(gx-x,gz-z))
    cost=np.where(cost>=0,cost+.08*np.clip(dm-.5,0,6),cost); cost[(dm>7)]=-1
    def pose(p,end):
        q,_=rs(p); h=ow(q); 
        return np.c_[q[:,0]-ox,q[:,2]-oz,h].astype("f4")
    A=pose(pa,1) if pa is not None and len(pa)>1 else None; B=pose(pb,0) if pb is not None and len(pb)>1 else None

    la=L[c["a"]]["p"]; lb_=L[c["b"]]["p"]; ea=cut(la,max(0,LL[c["a"]]-2.5),LL[c["a"]]); eb=cut(lb_,0,min(2.5,LL[c["b"]])); 
    e1=np.array([[la[-1,0]-ox,la[-1,2]-oz,np.arctan2(ea[-1,2]-ea[0,2],ea[-1,0]-ea[0,0])]],"f4"); e2=np.array([[lb_[0,0]-ox,lb_[0,2]-oz,np.arctan2(eb[-1,2]-eb[0,2],eb[-1,0]-eb[0,0])]],"f4")
    A=np.vstack([A[:-1],e1]) if A is not None else e1; B=np.vstack([e2,B[1:]]) if B is not None else e2
    for f_ in(1.07,.95,.85) if 1/k<lim*.8 else (1.07,): prob.append((n,A,B,lim*f_,cost.astype("f4"))); META.append((i,k,lim*f_,ox,oz,A,B,ra,rb))
fn=f"/tmp/w/pf/hy{PT}"
with open(fn+".in","wb") as f:
    f.write(np.int32(len(prob)).tobytes())
    for n,A,B,R,cost in prob: f.write(np.int32([n,n]).tobytes()+np.float32([CE,R]).tobytes()+np.int32(len(A)).tobytes()+A.tobytes()+np.int32(len(B)).tobytes()+B.tobytes()+cost.tobytes())
subprocess.run([H_+"/hyb",fn+".in",fn+".out"],check=True); os.remove(fn+".in"); buf=open(fn+".out","rb").read(); o=0; cand=[]; got=collections.defaultdict(list)
for (i,k,R,ox,oz,A,B,ra,rb) in META:
    Ln,gi=np.frombuffer(buf,"<i4",2,o); o+=8; P=np.frombuffer(buf,"<f4",2*Ln,o).reshape(-1,2).astype(float); o+=8*Ln
    if not Ln: continue
    c=C[i]; P=P+[ox,oz]; k0=int(np.argmin(np.hypot(A[:,0]+ox-P[0,0],A[:,1]+oz-P[0,1]))); st=np.hypot(*(A[-1,:2]-A[k0,:2])); da=0. if k0==len(A)-1 else round(float(np.hypot(*np.diff(A[k0:,:2],axis=0).T).sum()),2); db=0. if gi==0 else round(float(np.hypot(*np.diff(B[:gi+1,:2],axis=0).T).sum()),2); g=B[gi,:2]+[ox,oz]
    # 終わりの点へ、残りのずれを後ろの 5m でならして合わせる
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; w=np.clip(1-(s[-1]-s)/6,0,1); w=w*w*(3-2*w); P=P+(g-P[-1])*w[:,None]
    P0=np.vstack([cut(L[c["a"]]["p"],LL[c["a"]]-da,LL[c["a"]])[:-1] if da>.05 else np.zeros((0,3)),c["p"],cut(L[c["b"]]["p"],0,db)[1:] if db>.05 else np.zeros((0,3))]); s0=al(P0) if "al" in globals() else np.r_[0,np.cumsum(np.hypot(*np.diff(P0[:,[0,2]],axis=0).T))]
    q=np.c_[P[:,0],np.interp(s/max(s[-1],1e-6)*s0[-1],s0,P0[:,1]),P[:,1]]; q[0]=P0[0]; q[-1]=P0[-1]; q=rs(q)[0]
    for _ in range(6): x=q.copy(); x[1:-1]=(q[:-2]+2*q[1:-1]+q[2:])/4; q=x
    kn=kap(q)
    if kn<k*.95: cand.append((i,k,kn,q,rs(P0)[0],da,db)); got[i].append(R)
found=set(got); stt=collections.Counter(); [stt.update([("大通り " if big(C[i]) else "細い道 ")+("道が見つかった" if i in found else "舗装の中に道が無い")]) for i,k in todo]
s2=SRC[SRC.index("P=[];ix=[]"):]; s2=s2.replace("    if da+db>0 and kn>lim*1.15: continue\n","").replace("    if (i in new) and da+db>0 and kn>lim: continue\n",""); 
if not cand: print(dict(stt)); pickle.dump({},open(f"/tmp/w/tr_{PT}.pkl","wb")); sys.exit()
def rival(q,q0,i,c):       # 2.3m 以上あいていた線へ、1.3m 未満まで近づく（新しく交わる）か
    def mins(q):
        R={}
        for x in q:
            cx=cell(x[0],x[2])
            for dx in(-1,0,1):
                for dz in(-1,0,1):
                    for key,a,b,u,y,w in nb.get((cx[0]+dx,cx[1]+dz),()):
                        if key[0]!='c' or key[1]==i or a==c["a"] or b==c["b"] or abs(y-x[1])>2: continue
                        e=np.hypot(u-x[0],w-x[2]); R[key]=min(R.get(key,9.),e)
        return R
    A=mins(q); B=mins(q0); return any(e<1.45 and B.get(k,9.)>2.2 for k,e in A.items())
s2=s2.replace("if ro or cl:","if ro or cl or rival(q,q0,i,C[i]):"); exec(s2)
