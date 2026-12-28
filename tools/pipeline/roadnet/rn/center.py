"""橋の上で、舗装の幅に対して片側へ寄っている車線を、向かい合う車線もまとめて真ん中へ寄せる（白線も同じだけ動かす）
python3 center.py DATA SHOWN.npz GROUND [fix]   先に sideroom.py（同じ引数）を走らせる。/tmp/w/sr/ の途中の物を使う"""
import sys,json,collections,numpy as np; sys.argv=[sys.argv[0]]+sys.argv[1:]; FIX="fix" in sys.argv
src=open(__file__.replace("center.py","sideroom.py")).read().split("bad=np.abs(")[0]; A0=list(sys.argv); sys.argv=A0[:4]; exec(src.replace("__file__","'%s'"%__file__)); sys.argv=A0
import os; MAX=2.3; GR=g; MINL=int(os.environ.get("MINL","14")); TA=float(os.environ.get("TA","14")); TB=float(os.environ.get("TB","19"))
br=np.array([onb(k) for k in range(n)]); dlt=(out[:,1]-out[:,0])/2   # 自分の右へ動かす量
w3=out[:,3]-3.1*out[:,2]   # 余りの幅の合計
cand=(br>=0)&(np.abs(dlt)>.6)&(np.abs(dlt)<=3.2)&(w3<11)&(out[:,3]<30)
import os; XF="/tmp/w/sr/ex.npy"      # v416: 寄せると横断歩道の島や歩道に車体が乗る所（下で求めて書く。2 回目の実行で、その前後 60m は寄せない）
if os.path.exists(XF): cand&=~np.load(XF)

# v417: まっすぐにつながる車線（つなぎ線 1 本どうし）を 1 本の列として扱う（橋の上で車線が短く区切られ、端を動かせずに残っていた）
C_=T["conns"]; oc=collections.defaultdict(list); ic=collections.defaultdict(list)
for j,c in enumerate(C_):
    if not c.get("na") and not L[c["a"]].get("na") and not L[c["b"]].get("na"): oc[c["a"]].append(j); ic[c["b"]].append(j)
sl=np.r_[0,np.nonzero(np.diff(I[:,0]))[0]+1,n]; blk={int(I[a,0]):(a,b) for a,b in zip(sl[:-1],sl[1:])}; NX={}; clen=lambda j:float(np.hypot(*np.diff(C_[j]["p"][:,[0,2]],axis=0).T).sum())
def hd_(p,e): q=p[-1]-p[max(0,len(p)-4)] if e else p[min(3,len(p)-1)]-p[0]; q=q[[0,2]]; return q/(np.hypot(*q)+1e-9)
for i in blk:
    k=[j for j in oc[i] if C_[j]["k"]=="s" and C_[j]["b"] in blk and hd_(L[i]["p"],1)@hd_(L[C_[j]["b"]]["p"],0)>.985]
    if len(k)!=1 or len(oc[i])!=1: continue
    b=C_[k[0]]["b"]
    if len(ic[b])==1 and not L[i].get("sig"): NX[i]=(b,k[0])
PVs={b for b,_ in NX.values()}; per=[]; CS=[]; CH=[]; done_=set(); nc=0
for i in list(blk):
    if i in PVs or i in done_: continue
    q=i; o_=0.; 
    while q is not None and q not in done_:
        done_.add(q); a,b=blk[q]; per+=range(a,b); CS+= (I[a:b,1]+o_).tolist(); CH+=[nc]*(b-a); ln_=float(np.hypot(*np.diff(L[q]["p"][:,[0,2]],axis=0).T).sum()); o_+=ln_+(clen(NX[q][1]) if q in NX else 0); q=NX[q][0] if q in NX else None
    nc+=1
for i in blk:
    if i not in done_: a,b=blk[i]; per+=range(a,b); CS+=I[a:b,1].tolist(); CH+=[nc]*(b-a); nc+=1; done_.add(i)
per=np.array(per); CS=np.array(CS); CH=np.array(CH); inv=np.empty(n,int); inv[per]=np.arange(n); S=S[per]; I=I[per]; out=out[per]; br=br[per]; dlt=dlt[per]; w3=w3[per]; cand=cand[per]; l=l[per]; r=r[per]; GR={k_:inv[np.array(v_)].tolist() for k_,v_ in GR.items()}
# 車線ごとに、続いている所（6m までの切れ目はつなぐ）。50m 以上だけ
st=np.r_[0,np.nonzero(np.diff(CH))[0]+1,n]; tp=np.zeros(n); tg=np.zeros(n)
for a,b in zip(st[:-1],st[1:]):
    sg=np.sign(dlt[a:b]); m=b-a
    for s_ in(1,-1):
        c=cand[a:b]&(sg==s_); ix=np.nonzero(c)[0]
        if len(ix)<MINL: continue
        for q,w in zip(ix[:-1],ix[1:]):
            if w-q<=7: c[q:w]=True
        k=0
        while k<m:
            if not c[k]: k+=1; continue
            j=k
            while j+1<m and c[j+1]: j+=1
            if j-k>MINL:
                v=np.where(cand[a+k:a+j+1]&(sg[k:j+1]==s_),dlt[a+k:a+j+1],np.nan); med=np.array([np.nanmedian(v[max(0,q-12):q+13]) if np.isfinite(v[max(0,q-12):q+13]).any() else 0 for q in range(len(v))]); med=np.clip(med,-MAX,MAX)
                q=np.arange(j-k+1); e=np.minimum(q,q[::-1])*2.; T_=np.maximum(TA,TB*np.abs(med)); f=np.clip(e/T_,0,1); f=f*f*(3-2*f); u=f>tp[a+k:a+j+1]; tg[a+k:a+j+1]=np.where(u,med,tg[a+k:a+j+1]); tp[a+k:a+j+1]=np.where(u,f,tp[a+k:a+j+1])
            k=j+1
# 同じ断面の車線は同じだけ動かす（一番小さい所に合わせる）
W=np.stack([S[:,3],S[:,4]],1); d2=np.zeros(n)
for k in np.nonzero(tp>0)[0]:
    a,b=int(S[k,0]//8),int(S[k,1]//8); c=np.array([q for i in(-3,-2,-1,0,1,2,3) for j in(-3,-2,-1,0,1,2,3) for q in GR.get((a+i,b+j),())])
    d=S[c,:2]-S[k,:2]; nn=W[k]; tt=np.array([nn[1],-nn[0]]); la=d@nn; al=d@tt; pr=W[c]@nn; m=(abs(al)<1.2)&(la<r[k,0]+.3)&(la>-l[k,0]-.3)&(abs(S[c,2]-S[k,2])<1.2)&(abs(pr)>.97); c=c[m]; pr=pr[m]
    if len(c): d2[k]=np.mean(tg[c]*np.sign(pr))*tp[c].min()
# 線に沿ってならす
D2=np.zeros(n)
for a,b in zip(st[:-1],st[1:]):
    if not np.any(d2[a:b]): continue
    v=np.r_[np.zeros(8),d2[a:b],np.zeros(8)]; D2[a:b]=np.convolve(v,np.hanning(17)/np.hanning(17).sum(),"same")[8:-8]
    e=np.minimum(CS[a:b]-1,CS[b-1]-CS[a:b]); D2[a:b]*=np.clip(e/10,0,1)
    # v414: 制限速度で走って横に振られない（横の加速度 1.2m/s2 まで）なめらかさになるまで、両端を 0 のままならす
    vm=(L[int(I[a,0])].get("v") or 40)/3.6; u=D2[a:b].copy(); u[0]=u[-1]=0
    for _ in range(400):
        if len(u)<4: break
        bad=np.abs(np.diff(u,2))/4*vm*vm>1.2
        if not bad.any(): break
        q=np.r_[-u[1:9][::-1],u,-u[-9:-1][::-1]] if len(u)>9 else np.r_[-u[1:][::-1],u,-u[:-1][::-1]]; m=min(8,len(u)-1); k=np.hanning(9); z=np.convolve(q,k/k.sum(),"same")[m:-m]; w=np.r_[0,bad,0].astype(float); w=np.convolve(np.r_[np.zeros(14),w,np.zeros(14)],np.ones(29),"same")[14:-14]>0; w=np.convolve(np.r_[np.zeros(6),w.astype(float),np.zeros(6)],np.ones(13)/13,"same")[6:-6]; u=u*(1-w)+z*w; u[0]=u[-1]=0
    D2[a:b]=u
def island():
    z=np.load(sys.argv[2]); V=z["v"]; M=z["m"]; K=z["k"]; V=V[(M==1)&(K!=5)].astype(float); u=np.nonzero(np.abs(D2)>.05)[0]; hot={(int(S[k,0]//8)+i,int(S[k,1]//8)+j) for k in u for i in(-1,0,1) for j in(-1,0,1)}
    c=V.mean(1); V=V[np.array([(int(a//8),int(b//8)) in hot for a,_,b in c])]; P=[]
    for t in V:
        m=int(np.ceil(max(np.hypot(*(t[1]-t[0])[[0,2]]),np.hypot(*(t[2]-t[0])[[0,2]]),np.hypot(*(t[2]-t[1])[[0,2]]))/.4))+1; m=min(m,60)
        for q in range(m+1): w=np.linspace(0,1,m+1-q); P.append(t[0]*(1-q/m)[...,None] if False else np.outer((1-q/m)*(1-w),t[0])+np.outer((1-q/m)*w,t[1])+(q/m)*t[2])
    P=np.vstack(P); h=collections.defaultdict(list); [h[int(a//4),int(b//4)].append(i) for i,(a,_,b) in enumerate(P)]; bad=np.zeros(n,bool)
    for k in u:
        x0,z0=S[k,:2]; x1=x0+W[k,0]*D2[k]; z1=z0+W[k,1]*D2[k]; q=[i for a in(-1,0,1) for b in(-1,0,1) for i in h.get((int(x1//4)+a,int(z1//4)+b),())]
        if not q: continue
        p=P[q]; p=p[np.abs(p[:,1]-S[k,2])<.6]
        if len(p): e=np.hypot(p[:,0]-x1,p[:,2]-z1).min(); f=np.hypot(p[:,0]-x0,p[:,2]-z0).min(); bad[k]=e<1.75 and e<f-.05
    ex=np.zeros(n,bool)
    for k in np.nonzero(bad)[0]:       # 同じ断面の車線も、前後 60m
        a,b=int(S[k,0]//8),int(S[k,1]//8); c=[q for i in range(-8,9) for j in range(-8,9) for q in GR.get((a+i,b+j),())]; c=np.array(c); ex[c[np.hypot(*(S[c,:2]-S[k,:2]).T)<60]]=True
    print("島・歩道に近づきすぎる所",int(bad.sum()),[S[k,:2].round().tolist() for k in np.nonzero(bad)[0][::8]][:20]); return ex
if "island" in A0: _e=np.zeros(n,bool); _e[per]=island(); np.save(XF,_e|(np.load(XF) if os.path.exists(XF) else False)); sys.exit()
mv=np.abs(D2)>.1; bs=collections.Counter(int(b) for b in br[mv]); print("動かす車線",len(set(I[mv,0].astype(int))),"長さ km",round(mv.sum()*2/1000,2),"橋",len(bs),"最大",round(float(np.abs(D2).max()),2)); print([(B[b]["n"],b,c*2) for b,c in bs.most_common(60)])
gr=[np.abs(np.diff(D2[a:b])).max()/2 for a,b in zip(st[:-1],st[1:]) if b-a>2 and np.any(D2[a:b])]; print("横へ動く急さ 最大 1:",round(1/max(gr),1) if gr else None)
left=(br>=0)&(np.abs(out[:,0]-out[:,1])>2); aft=np.abs(out[:,0]-out[:,1]+2*D2)>2; print("橋の上の片寄り(>2m) km 前",round(left.sum()*2/1000,1),"後",round((aft&(br>=0)).sum()*2/1000,1)); rs=left&aft; print(" 残り: 端のならし",round((rs&(tp>0)&(tp<1)).sum()*2/1000,1),"3.2m 超（分かれ道・広場の舗装）",round((rs&(np.abs(dlt)>3.2)).sum()*2/1000,1),"短い",round((rs&(tp==0)&(np.abs(dlt)<=3.2)).sum()*2/1000,1))
if FIX:
    import lnio,marksio; new={}
    EN={}; s2_=np.r_[0,np.nonzero(np.diff(I[:,0]))[0]+1,n]; bl2={int(I[a,0]):(a,b) for a,b in zip(s2_[:-1],s2_[1:])}
    for i,(b,j) in NX.items(): v=(D2[bl2[i][1]-1]+D2[bl2[b][0]])/2; EN[i,1]=v; EN[b,0]=v
    lf=lambda u:np.array([-u[1],u[0]])
    for i,(a,b) in bl2.items():
        if np.abs(D2[a:b]).max()<.05: continue
        p=L[i]["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.unique(np.r_[s,np.arange(4,s[-1]-2,4.)]); t=t[np.r_[True,np.diff(t)>.3]]; t[-1]=s[-1]; q=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); dd=np.interp(t,np.r_[0,I[a:b,1],s[-1]],np.r_[EN.get((i,0),0),D2[a:b],EN.get((i,1),0)])
        v=np.stack([np.interp(t+1,s,p[:,k])-np.interp(t-1,s,p[:,k]) for k in (0,2)],1); v/=np.hypot(*v.T)[:,None]+1e-9; q[:,0]+=-v[:,1]*dd; q[:,2]+=v[:,0]*dd; new["lanes",i]=q
    ncn=0
    for i,(b,j) in NX.items():
        A_=new.get(("lanes",i),L[i]["p"])[-1]; B_=new.get(("lanes",b),L[b]["p"])[0]; p=C_[j]["p"]; d0,d1=A_-p[0],B_-p[-1]
        if max(np.abs(d0[[0,2]]).max(),np.abs(d1[[0,2]]).max())<.005: continue
        s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=(s/max(s[-1],1e-6))[:,None]; d0[1]=d1[1]=0; new["conns",j]=p+d0*(1-t)+d1*t; ncn+=1
    print("一緒に動かしたつなぎ線",ncn)
    M_=marksio.load(D); c=M_.mean(1); ks=np.nonzero(np.abs(D2)>.02)[0]; h=collections.defaultdict(list)
    for k in range(n):   # 動かない車線も入れて、いちばん近い車線の量で動かす
        h[int(S[k,0]//6),int(S[k,1]//6)].append(k)
    hot={(int(S[k,0]//6)+i,int(S[k,1]//6)+j) for k in ks for i in(-1,0,1) for j in(-1,0,1)}; mvn=0; X=M_.copy()
    for t in np.nonzero(np.array([(int(x//6),int(z//6)) in hot for x,_,z in c]))[0]:
        done=0
        for vi in range(3):
            x,y,z_=M_[t,vi]; a,b=int(x//6),int(z_//6); q=np.array([k for i in(-1,0,1) for j in(-1,0,1) for k in h.get((a+i,b+j),())])
            if not len(q): continue
            dx=S[q,:2]-[x,z_]; al=np.abs(dx[:,0]*W[q,1]-dx[:,1]*W[q,0]); la=np.abs(dx[:,0]*W[q,0]+dx[:,1]*W[q,1]); ok=(np.abs(S[q,2]-y)<1.)&(al<2.5)&(la<5.5)
            if not ok.any(): continue
            q=q[ok]; la=la[ok]; al=al[ok]; m0=la.min(); q2=q[la<m0+.3]; al=al[la<m0+.3]; w=np.maximum(1e-3,2.1-al); w/=w.sum(); u=(W[q2]*D2[q2][:,None]*w[:,None]).sum(0); X[t,vi,0]+=u[0]; X[t,vi,2]+=u[1]; done|=np.abs(u).max()>.02
        mvn+=done
    lnio.save(D,json.load(open(D+"/traffic.json")),new); marksio.save(D,X); print("動かした車線",len(new),"動かした白線の三角形",mvn)
if "why" in A0:
    q=rs&(tp==0)&(np.abs(dlt)<=3.2); print("舗装が広い(>30m)",(q&(out[:,3]>=30)).sum()*2,"余りが 9m 以上",(q&(out[:,3]<30)&(w3>=9)).sum()*2,"そのほか",(q&(out[:,3]<30)&(w3<9)).sum()*2)
    for nm,qq in(("余り9m",q&(out[:,3]<30)&(w3>=9)),("ほか",q&(out[:,3]<30)&(w3<9))):
        cc=collections.Counter((int(br[k]),B[int(br[k])]["n"]) for k in np.nonzero(qq)[0]); print(nm,cc.most_common(14))
        for (bi,_),_c in cc.most_common(8): kk=np.nonzero(qq&(br==bi))[0]; k=kk[len(kk)//2]; print("  ",bi,S[k,:2].round(0).tolist(),"左右の余り",out[k,:2].round(1).tolist(),"車線",out[k,2],"幅",out[k,3].round(1))
