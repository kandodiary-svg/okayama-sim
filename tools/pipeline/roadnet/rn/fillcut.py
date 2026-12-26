"""大通りの車線の下で、描いた面（路面・歩道・roadfix の帯）が何も無い所に帯を足す: python3 fillcut.py DATA NPZ roadfix.json [fix]"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np
T=ln.load(_a[1]); L,C=T["lanes"],T["conns"]; z=np.load(_a[2]); m=z["m"]; v=z["v"][np.isin(m,(0,1,2,5,6,9))].astype(float); J=json.load(open(_a[3])); hw=J.get("hw",1.6)
import os,base64,zlib; RP=os.environ.get("REPO","/home/claude/okayama-sim"); sys.path[:0]=[RP+"/tools/pipeline"]; import rfpack; JT=rfpack.load(RP+"/data")
big=lambda i:L[i]["c"] in "tps"; E=[l["p"] for i,l in enumerate(L) if big(i)]+[c["p"] for c in C if big(c["a"]) and big(c["b"])]
Q=[];B=[]
for p in E:
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; k=max(2,int(d[-1]/.5)+1); s=np.linspace(0,d[-1],k); Q.append(np.stack([np.interp(s,d,p[:,a]) for a in range(3)],1))
O=np.r_[0,np.cumsum([len(q) for q in Q])]; P=np.concatenate(Q)
def strips(LL):
    r=[]
    for a in LL:
        q=np.asarray(a,float).reshape(-1,3)
        if len(q)<2: continue
        t=np.gradient(q[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; o=np.c_[-t[:,1],0*t[:,0],t[:,0]]*hw; A,B_=q+o,q-o; r+=[np.stack([A[:-1],B_[:-1],B_[1:]],1),np.stack([A[:-1],B_[1:],A[1:]],1)]
    return r
tr=[v]+[x for LL in list(J["files"].values())+([J["stop"]] if isinstance(J.get("stop"),list) else list((J.get("stop") or {}).values())) for x in strips(LL)]+[np.asarray(a,float).reshape(-1,3,3) for a in (JT.get("tri") or {}).values() if len(a)%9==0]
v=np.concatenate(tr); W=4.0; key=lambda i,j:(j.astype(np.int64)+20000)*100000+i.astype(np.int64)+20000
ks=key(np.floor(P[:,0]/W),np.floor(P[:,2]/W)); o=np.argsort(ks,kind="stable"); kk=ks[o]; ok=np.zeros(len(P),bool); dy=np.full(len(P),99.)   # 平面では面がある時の、いちばん近い高さの差
lo=np.floor(v[:,:,[0,2]].min(1)/W); hi=np.floor(v[:,:,[0,2]].max(1)/W); n=((hi-lo+1).prod(1)).astype(int); g=n<4000; v,lo,hi,n=v[g],lo[g],hi[g],n[g]
for a in range(0,len(v),400000):
    vv,l_,h_,nn=v[a:a+400000],lo[a:a+400000],hi[a:a+400000],n[a:a+400000]; ti=np.repeat(np.arange(len(vv)),nn); f=np.arange(nn.sum())-np.repeat(np.cumsum(nn)-nn,nn); w=(h_-l_+1)[:,0].astype(int)[ti]; c=key(l_[ti,0]+f%w,l_[ti,1]+f//w); x=np.searchsorted(kk,c); y=np.searchsorted(kk,c,"right"); q=y>x; ti,x,cn=ti[q],x[q],(y-x)[q]
    for b in range(0,len(ti),150000):
        t_,x_,c_=ti[b:b+150000],x[b:b+150000],cn[b:b+150000]; T2=np.repeat(t_,c_); p=o[np.repeat(x_,c_)+np.arange(c_.sum())-np.repeat(np.cumsum(c_)-c_,c_)]; r=~ok[p]; T2,p=T2[r],p[r]; A=vv[T2]; px,pz=P[p,0],P[p,2]
        with np.errstate(all="ignore"):
            d=(A[:,1,2]-A[:,2,2])*(A[:,0,0]-A[:,2,0])+(A[:,2,0]-A[:,1,0])*(A[:,0,2]-A[:,2,2]); u=((A[:,1,2]-A[:,2,2])*(px-A[:,2,0])+(A[:,2,0]-A[:,1,0])*(pz-A[:,2,2]))/d; w=((A[:,2,2]-A[:,0,2])*(px-A[:,2,0])+(A[:,0,0]-A[:,2,0])*(pz-A[:,2,2]))/d
            g_=u*A[:,0,1]+w*A[:,1,1]+(1-u-w)*A[:,2,1]-P[p,1]; i0=(u>=-1e-3)&(w>=-1e-3)&(u+w<=1.001); i=i0&(np.abs(g_)<1.5)
            for a_ in np.nonzero(i0&~i)[0]:
                if abs(g_[a_])<abs(dy[p[a_]]): dy[p[a_]]=g_[a_]
        ok[p[i]]=1
BR=[]
for q in json.load(open(RP+"/data/bridges.json"))["b"]:
    p=np.array(q["p"],float).reshape(-1,3)
    for a,b in zip(p[:-1],p[1:]): k=max(1,int(np.hypot(*(b-a)[[0,2]])//3)); BR.append(a+(b-a)*np.linspace(0,1,k+1)[:,None])
BR=np.concatenate(BR); bi=np.nonzero(~ok)[0]; near=np.zeros(len(bi),bool)
for a in range(0,len(bi),2000):
    q=P[bi[a:a+2000]]; near[a:a+2000]=((np.hypot(q[:,None,0]-BR[None,:,0],q[:,None,2]-BR[None,:,2])<16)&(np.abs(q[:,None,1]-BR[None,:,1])<2.2)).any(1)
ok[bi[near]]=1; print("橋の床の上なので除く",int(near.sum()))
h=dy[~ok]; print("面が平面でも無い",int((h==99).sum()),"面が上だけ(+)",int(((h<99)&(h>0)).sum()),"面が下だけ(-)",int((h<0).sum()),np.percentile(h[h<99],[5,50,95]).round(1) if (h<99).any() else ""); [print("  ",P[i].round().tolist(),round(dy[i],1)) for i in np.nonzero(~ok&(dy<99))[0][::150][:16]]; ok[dy<0]=1   # 線が面より上にある所（橋・高架の取り付け）には足さない
bad=~ok; n=0; tot=0; seen=set(); LS=[]
for i in range(len(Q)):
    b=bad[O[i]:O[i+1]].copy(); q=Q[i]
    k=np.r_[0,b.astype(int),0]; st=np.nonzero(np.diff(k)==1)[0]; en=np.nonzero(np.diff(k)==-1)[0]
    for a,e in zip(st,en):
        if e-a<3: continue
        a=max(0,a-2); e=min(len(q),e+2); c={(int(x),int(z_)) for x,_,z_ in q[a:e]}
        if len(c-seen)<.35*len(c): continue
        seen|=c; r=[]
        for u in sorted(set(range(a,e,3))|{e-1}): r+=[round(float(q[u][0]),1),round(float(q[u][1])-.01,2),round(float(q[u][2]),1)]
        mid=q[(a+e)//2]; J["files"].setdefault(f"road@{int(mid[0]//800)}_{int(mid[2]//800)}",[]).append(r); n+=1; tot+=(e-a)*.5; LS.append(((e-a)*.5,mid.round().tolist()))
LS.sort(reverse=True); print("面の無い点",int(bad.sum()),"/",len(P),"足す帯",n,"m",tot,LS[:6])
if len(_a)>4: json.dump(J,open(_a[3],"w"),ensure_ascii=False,separators=(",",":"))
