"""車が走る帯（車線の中心から ±1.3m）で、舗装でなく歩道や橋の床の面が見えている所を並べ、舗装の板で埋める: python3 lanehole.py ND SHOWN [fix]"""
import sys,json,re,collections,numpy as np; sys.path[:0]=["/tmp/w","/home/claude/tl"]; import ln
D,S_=sys.argv[1:3]; T=ln.load(D); P=[];O=[];N=[]
for k0 in("lanes","conns"):
    for i,q in enumerate(T[k0]):
        if q.get("na") or k0=="conns" and (T["lanes"][q["a"]].get("na") or T["lanes"][q["b"]].get("na")): continue
        p=q["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
        if d[-1]<.5: continue
        t=np.arange(0,d[-1],1.); c=np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1); g=np.stack([np.interp(t+.5,d,p[:,k])-np.interp(t-.5,d,p[:,k]) for k in(0,2)],1); g/=np.hypot(*g.T)[:,None]+1e-9
        for o in(-.88,0.,.88): P.append(c+np.c_[-g[:,1]*o,0*o*t,g[:,0]*o]); O.append(np.c_[np.full(len(t),i+(k0=="conns")*1000000),t,np.full(len(t),o)]); N.append(g)
P=np.vstack(P);O=np.vstack(O);N=np.vstack(N); z=np.load(S_); V=z["v"];M=z["m"]
import subprocess,os; w=f"/tmp/w/pf/pn{os.getpid()}"; K=z["k"]
if len(sys.argv)>3 and sys.argv[3]!="fix":   # 橋の床版の材質（0 舗装 1 歩道 3 ほか）: bk.js が書く
    a=np.fromfile(sys.argv[3][:-4].replace("_tag","_x")+".f32","f4").reshape(-1,10); g=np.fromfile(sys.argv[3],"u1"); a,g=a[a[:,9]==3],g[a[:,9]==3]; q=lambda t:np.round(t.reshape(-1,3,3).mean(1)*50).astype(np.int64)@np.array([1,1000003,1000033*77]); kk=q(a[:,:9].astype(float)); o_=np.argsort(kk); kk=kk[o_]; g=g[o_]; i3=np.nonzero(M==3)[0]; w3=q(V[i3].astype(float)); j3=np.searchsorted(kk,w3).clip(0,len(kk)-1); hit=kk[j3]==w3; M=M.copy(); M[i3[hit]]=np.where(g[j3[hit]]==0,0,np.where(g[j3[hit]]==1,1,3)); print("床版の三角形",len(i3),"見つけた",int(hit.sum()),"舗装",int((g[j3[hit]]==0).sum()))
M=np.where((M==2)&(K==2),0,M)   # かさ上げの床版の上面は舗装
m=M<=4; c=np.where((M[m]==0)|(M[m]==4),0,1).astype("u1"); f=open(w+"i","wb"); f.write(V[m].astype("f8").tobytes()); f.write(c.tobytes()); f.write(P.astype("f8").tobytes()); f.close()
subprocess.run(["/home/claude/tl/rn/ptnear",str(int(m.sum())),str(len(P)),"2",w+"i",w+"o"],check=True); X=np.fromfile(w+"o","f4").reshape(-1,2); os.remove(w+"i"); os.remove(w+"o"); A,B=X[:,0],X[:,1]
bad=(np.abs(B)<.7)&((np.abs(A)>.9)|(A<B-.02)); hole=bad&(np.abs(A)>.9)
cl=np.array([(T["lanes"][int(i)]["c"] if i<1e6 else T["lanes"][T["conns"][int(i-1e6)]["a"]]["c"]) in "tps" for i in O[:,0]])
print("点",len(P),"舗装が無く床だけ見える",int(hole.sum()),"大通り",int((hole&cl).sum()),"床が舗装の上に出る",int((bad&~hole).sum()),"大通り",int((bad&~hole&cl).sum()), "上に出る高さ",np.percentile((B-A)[bad&~hole],[10,50,90]).round(3))
G=lambda m:collections.Counter(map(tuple,(P[m][:,[0,2]]//30*30+15).astype(int).tolist())).most_common(40)
print("穴",len(G(hole)) and G(hole)); print("上",G(bad&~hole)); np.savez("/tmp/w/pf/lh.npz",P=P,O=O,N=N,A=A,B=B,bad=bad,hole=hole)
if "fix" in sys.argv:
    import zlib,base64
    # 1) 舗装の上に出る歩道の三角形のうち、車の走る帯の中だけにある小さい物を消す
    over=bad&~hole; Z=P[over]; g=collections.defaultdict(list); [g[(int(q[0]//4),int(q[2]//4))].append(q) for q in np.r_[Z,P[hole&(np.abs(B)<.7)]]]
    s_=json.load(open(D+"/scene.json")); F=s_["files"]; by=collections.defaultdict(list); [by[q["file"]].append(q) for q in s_["chunks"] if q["file"].startswith("road@") and q["layer"]=="road" and q["mat"] in("paving","island")]; nk=0; ak=0.
    LN=P[np.abs(O[:,2])<.1]; lk=(np.floor(LN[:,0]/2)*100000+np.floor(LN[:,2]/2)).astype(np.int64); od=np.argsort(lk); lk=lk[od]; LN=LN[od]
    def ld(q):
        b=9.
        for a in(-1,0,1):
            k0=(int(q[0]//2)+a)*100000+int(q[2]//2)-1; e=LN[np.searchsorted(lk,k0):np.searchsorted(lk,k0+2,"right")]
            if len(e): b=min(b,np.where(np.abs(e[:,1]-q[1])<1.2,np.hypot(e[:,0]-q[0],e[:,2]-q[2]),9.).min())
        return b
    for f,Q in by.items():
        fn=D+"/"+F[f]["file"]; X=None; ch=False
        for q in Q:
            if X is None: X=bytearray(zlib.decompress(base64.b64decode(open(fn).read().strip())))
            W0=np.frombuffer(X,np.int16,q["count"]*3,q["pos"]).reshape(-1,3,3).copy(); W=W0*q["scale"]+np.array(q["origin"]); lo=W[:,:,[0,2]].min(1); hi=W[:,:,[0,2]].max(1); m=np.zeros(len(W),bool)
            for i in np.nonzero((hi-lo).max(1)<9)[0]:
                c=[r for a in range(int(lo[i,0]//4),int(hi[i,0]//4)+1) for b in range(int(lo[i,1]//4),int(hi[i,1]//4)+1) for r in g.get((a,b),())]
                if not c: continue
                a_,b_,c_=W[i]; d=(b_[2]-c_[2])*(a_[0]-c_[0])+(c_[0]-b_[0])*(a_[2]-c_[2])
                if abs(d)<1e-9: continue
                r=np.array(c); u=((b_[2]-c_[2])*(r[:,0]-c_[0])+(c_[0]-b_[0])*(r[:,2]-c_[2]))/d; v=((c_[2]-a_[2])*(r[:,0]-c_[0])+(a_[0]-c_[0])*(r[:,2]-c_[2]))/d
                if ((u>-.01)&(v>-.01)&(u+v<1.01)&(np.abs(r[:,1]-W[i,:,1].mean())<2.5)).any() and ld(W[i].mean(0))<1.3: m[i]=1
            if m.any(): W0[m,1]=W0[m,0]; W0[m,2]=W0[m,0]; X[q["pos"]:q["pos"]+q["count"]*6]=W0.astype("<i2").tobytes(); nk+=int(m.sum()); ch=True
        if ch: open(fn,"w").write(base64.b64encode(zlib.compress(bytes(X),9)).decode())
    # 2) 舗装の無い所へ、車線の高さに合わせた板を敷く
    J=json.load(open(D+"/roadfix.json")); np_=0; seen=set(); HI=np.nonzero(hole)[0]; key=O[HI]
    for l,t in sorted({(int(a),float(b)) for a,b,_ in key}):
        m=HI[(key[:,0]==l)&(key[:,1]==t)]; h=float(np.where(np.abs(B[m])<.7,B[m],0).max()); c=[i for i in np.nonzero((O[:,0]==l)&(O[:,1]==t)&(O[:,2]==0))[0]] if len(m)<1 else None
        i=m[0]; gx,gz=N[i]; o=O[i,2]; cx=P[i,0]+gz*o; cz=P[i,2]-gx*o; y=P[i,1]+max(h,0)+.02; k=(round(cx),round(cz),round(y))
        if k in seen: continue
        seen.add(k); q=np.array([[cx+gx*a-gz*b,y,cz+gz*a+gx*b] for a,b in((-.65,-1.25),(-.65,1.25),(.65,1.25),(.65,-1.25))])
        ix,iz=int(cx//800),int(cz//800); e=f"road@{ix}_{iz}"
        if e not in J["kq"]: continue
        r=q.copy(); r[1:]-=r[0]; r[0]-=[ix*800+400,0,iz*800+400]; J["kq"][e]+=[int(round(v)) for v in (r*[100,1000,100]).ravel()]; np_+=1
    json.dump(J,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("消した歩道の三角形",nk,"足した板",np_)
