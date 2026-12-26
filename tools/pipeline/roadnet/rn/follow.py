"""同じ車線へ入る線どうしが、いちど寄ってからまた離れ、最後にもう一度寄る所を直す: 寄った後は、直進の線（無ければ長い方）と同じ道筋をたどらせる   python3 follow.py DATA [fix]"""
import sys; _a=sys.argv; sys.argv=[_a[0],_a[1]]; src=open("/home/claude/tl/rn/zig.py").read().split("def zz(")[0]; exec(src); fix=len(_a)>2
E=J["lanes"]+J["conns"]; nl=len(J["lanes"]); L=J["lanes"]
P={i:np.cumsum(A[e["o"]:e["o"]+e["m"]],0).astype(float)*scl for i,e in enumerate(E) if i>=nl}
B={}
for i in P: B.setdefault(E[i]["b"],[]).append(i)
def rs(p,h=.5):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; n=max(2,int(d[-1]/h)+1); s=np.linspace(0,d[-1],n); return np.stack([np.interp(s,d,p[:,k]) for k in range(3)],1),s
n=0; hit=[]
for b,I in B.items():
    if len(I)<2: continue
    I.sort(key=lambda i:(E[i]["k"]!="s",-L[E[i]["a"]]["n"],i)); R={i:rs(P[i]) for i in I}
    for x in range(1,len(I)):
        p,s=R[I[x]]; best=None
        for y in range(x):
            q,t=R[I[y]]; D=np.hypot(p[:,None,0]-q[None,:,0],p[:,None,2]-q[None,:,2]); k=D.argmin(1); m=D[np.arange(len(p)),k]
            up=np.gradient(p[:,[0,2]],axis=0); uq=np.gradient(q[:,[0,2]],axis=0)[k]; cs=(up*uq).sum(1)/np.maximum(1e-9,np.hypot(*up.T)*np.hypot(*uq.T))
            w=np.nonzero((m<1.5)&(cs>.9))[0]
            if not len(w): continue
            i0=w[0]
            if s[-1]-s[i0]<10: continue
            mx=m[i0:].max()
            if 1.9<mx<=3.3 and (best is None or i0<best[0]): best=(i0,mx,y,k)
        if best:
            i0,mx,y,k=best; q,t=R[I[y]]; hit.append((round(mx,1),I[x],I[y],p[i0][[0,2]].round().astype(int).tolist(),E[I[x]]["k"],L[E[I[x]]["a"]]["c"],L[b]["c"]))
            if fix:
                j0=k[i0]; Lq=t[-1]-t[j0]; w=min(8.0,Lq*.5); nq=q[j0:]; tq=t[j0:]-t[j0]; o=p[i0]-q[j0]; g=np.clip(1-tq/w,0,1); g=g*g*(3-2*g); nq=nq+o*g[:,None]; r=np.vstack([p[:i0],nq]); e=E[I[x]]; m=e["m"]
                d=np.r_[0,np.cumsum(np.hypot(*np.diff(r[:,[0,2]],axis=0).T))]; s2=np.linspace(0,d[-1],m); r=np.stack([np.interp(s2,d,r[:,c]) for c in range(3)],1); r[0]=P[I[x]][0]; r[-1]=P[I[x]][-1]; P[I[x]]=r; R[I[x]]=rs(r); n+=1
                v=np.round(r/scl).astype(np.int64); A[e["o"]:e["o"]+m]=np.vstack([v[:1],np.diff(v,axis=0)])
hit.sort(reverse=True); print(len(hit),"大通りの車線から",sum(h[5] in "tps" for h in hit),hit[:12])
if fix:
    v=(A.astype(np.int64)%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)]); open(F,"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); print("直した",n)
