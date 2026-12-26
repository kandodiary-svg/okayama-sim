"""となり合う直進の車線が、出口の車線が空いているのに同じ車線へ集まる所を、別々の車線へつなぎ直す   python3 unmerge.py DATA [fix]   （go8.sh の最後）"""
import sys; _a=sys.argv; sys.argv=[_a[0],_a[1]]; src=open("/home/claude/tl/rn/zig.py").read().split("def zz(")[0]; exec(src); fix=len(_a)>2
from collections import defaultdict
L=J["lanes"]; C=J["conns"]; nl=len(L); P=[np.cumsum(A[e["o"]:e["o"]+e["m"]],0).astype(float)*scl for e in L+C]
M=np.memmap("/home/claude/tl/mask2.u8",np.uint8,"r"); NX=45440
S0=np.array([p[0][[0,2]] for p in P[:nl]]); G=defaultdict(list); BY=defaultdict(list)
for i,c in enumerate(C):
    BY[c["a"]].append(i)
    if not c.get("na") and c["k"]=="s": G[c["b"]].append(i)
tg=lambda p,e:(lambda v:v/(np.hypot(*v)+1e-9))((p[min(len(p)-1,3)]-p[0])[[0,2]] if e else (p[-1]-p[max(0,len(p)-4)])[[0,2]])
n=0; add=[]
for b,v in list(G.items()):
    lb=L[b]
    if lb["n"]<2 or len(v)<2: continue
    for x in range(len(v)):
        for y in range(x):
            i,j=v[x],v[y]; a,q=C[i]["a"],C[j]["a"]
            if L[a]["n"]!=L[q]["n"] or L[a]["n"]<2 or np.hypot(*(P[a][-1]-P[q][-1])[[0,2]])>4.6: continue
            sib=[k for k in np.nonzero(np.hypot(*(S0-S0[b]).T)<4.6)[0] if k!=b and L[k]["n"]==lb["n"] and abs(L[k]["k"]-lb["k"])==1]
            mouth=[k for k in range(nl) if np.hypot(*(P[k][-1]-P[a][-1])[[0,2]])<4.6*L[a]["n"] and L[k]["n"]==L[a]["n"]]; used={C[t]["b"] for k in mouth for t in BY[k]}
            for k in sib:
                if k in used: continue
                mv=i if (L[a]["k"]<L[q]["k"])==(L[k]["k"]<lb["k"]) else j; p0,p1=P[C[mv]["a"]],P[k]; s,e=p0[-1],p1[0]; t0,t1=tg(p0,0),tg(p1,1); d=np.hypot(*(e-s)[[0,2]]); u=np.linspace(0,1,max(8,int(d/2)))[:,None]
                if t0@t1<.6: continue
                for sc_ in(1.0,.7,.45,.25,1.4):
                  r=np.zeros((len(u),3)); h=(2*u**3-3*u*u+1,u**3-2*u*u+u,-2*u**3+3*u*u,u**3-u*u); r[:,[0,2]]=h[0]*s[[0,2]]+h[1]*d*sc_*t0+h[2]*e[[0,2]]+h[3]*d*sc_*t1; o=P[nl+mv]; so=np.r_[0,np.cumsum(np.hypot(*np.diff(o[:,[0,2]],axis=0).T))]; r[:,1]=np.interp(u[:,0]*so[-1],so,o[:,1])+u[:,0]*(e[1]-o[-1][1])
                  q=M[((r[:,2]+4692)/.25).astype(int)*NX+((r[:,0]+4048)/.25).astype(int)]; off=(((q&2)==0)|((q&5)>0)).sum(); bad=lambda r:int((((lambda q:((q&2)==0)|((q&5)>0))(M[((r[:,2]+4692)/.25).astype(int)*NX+((r[:,0]+4048)/.25).astype(int)])).sum())); oq=np.stack([np.interp(np.linspace(0,so[-1],len(r)),so,o[:,c]) for c in range(3)],1); off=max(0,int(off)-bad(oq))
                  if not off: break
                print("口",P[a][-1][[0,2]].round(),"つなぎ",mv,"先",b,"→",k,"路面の外の点",int(off))
                if off or not fix: continue
                C[mv]["b"]=int(k); w=np.round(r/scl).astype(np.int64); C[mv]["o"]=len(A)+sum(map(len,add)); C[mv]["m"]=len(w); add.append(np.vstack([w[:1],np.diff(w,axis=0)])); used.add(k); n+=1; break
if fix and n:
    A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A.astype(np.int64)%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)]); open(F,"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
print("つなぎ直した",n)
