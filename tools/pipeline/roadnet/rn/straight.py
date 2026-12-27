"""直進の線が、元の版より曲がってしまった所を戻す（元の形・両端の向きでつないだ滑らかな線のうち、いちばんまっすぐな物）: python3 straight.py DATA 元のDATA [fix]"""
import sys,os,json,numpy as np; sys.path[:0]=["/home/claude/tl",os.path.dirname(os.path.abspath(__file__))]; import ln; from lnio import save
D,D0=sys.argv[1:3]; T,T0=ln.load(D),ln.load(D0); L,C=T["lanes"],T["conns"]; n=len(L); C0=T0["conns"]
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def rs(p,h=1.): d=al(p); u=np.linspace(0,d[-1],max(3,int(d[-1]/h)+1)); return np.c_[np.interp(u,d,p[:,0]),np.interp(u,d,p[:,2])]
def turn(p): x=rs(p); a=np.unwrap(np.arctan2(*np.diff(x,axis=0).T[::-1])); return float(np.degrees(np.abs(np.diff(a)).sum()))
def rad(p):
    x=rs(p,.8); k=2
    if len(x)<2*k+1: return 99.
    a,b,c=x[:-2*k],x[k:-k],x[2*k:]; A,B,CC=[np.hypot(*v.T) for v in(b-a,c-b,c-a)]; s=np.abs((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])/2; return float((A*B*CC/np.maximum(4*s,1e-9)).min())
cap=lambda p,v:min(v,max(11,(2*rad(p))**.5*3.6))
def hd(p,e):
    d=al(p); q=lambda s:np.array([np.interp(s,d,p[:,0]),np.interp(s,d,p[:,2])]); v=q(min(4,d[-1]))-q(0) if e==0 else q(d[-1])-q(max(0,d[-1]-4)); return v/(np.hypot(*v)+1e-9)
def her(a,ha,b,hb,ya,yb,f):
    l=np.hypot(*(b-a)); m=max(4,int(l/1)+1); t=np.linspace(0,1,m)[:,None]; p1=a+ha*l*f; p2=b-hb*l*f; x=a*(1-t)**3+3*p1*(1-t)**2*t+3*p2*(1-t)*t*t+b*t**3; return x
new={}; rep=[]
for i,c in enumerate(C):
    if c["k"]!="s" or c.get("na") or L[c["a"]].get("na") or L[c["b"]].get("na"): continue
    p=c["p"]; o=C0[i]["p"] if i<len(C0) and C0[i]["a"]==c["a"] and C0[i]["b"]==c["b"] else None; t1,v1=turn(p),cap(p,c["v"])
    if o is None: t0,v0=0,c["v"]
    else: t0,v0=turn(o),cap(o,c["v"])
    if not(t1-t0>8 or v1<v0-2): continue
    a,b=p[0][[0,2]],p[-1][[0,2]]; cand=[]
    if o is not None and np.hypot(*(o[0]-p[0])[[0,2]])<.4 and np.hypot(*(o[-1]-p[-1])[[0,2]])<.4: cand.append(o[:,[0,2]].copy())
    if np.hypot(*(b-a))>1: cand+=[her(a,hd(L[c["a"]]["p"],1),b,hd(L[c["b"]]["p"],0),0,0,f) for f in(.25,.33,.42)]
    best=None
    for x in cand:
        x=x.copy(); x[0],x[-1]=a,b; q=np.c_[x[:,0],np.zeros(len(x)),x[:,1]]; d=al(q)
        if len(d)<2 or d[-1]<.3: continue
        dp=al(p); q[:,1]=np.interp(d/d[-1],dp/dp[-1],p[:,1]); t,v=turn(q),cap(q,c["v"]); k=(-round(v),t)
        if best is None or k<best[0]: best=(k,q,t,v)
    if best and (best[3]>v1+1 or best[3]>=v1-.5 and best[2]<t1-5): new[("conns",i)]=best[1]; rep.append((i+n,L[c["a"]]["c"]+L[c["b"]]["c"],round(t0),round(t1),round(best[2]),round(v0),round(v1),round(best[3]),*p[len(p)//2][[0,2]].round().astype(int).tolist()))
    else: rep.append(("そのまま",i+n,L[c["a"]]["c"]+L[c["b"]]["c"],round(t0),round(t1),round(v0),round(v1),*p[len(p)//2][[0,2]].round().astype(int).tolist()))
print("直した",len(new),"そのまま",len(rep)-len(new))
big=lambda r:r[1 if r[0]!="そのまま" else 2][0] in "tps"
for r in sorted([r for r in rep if big(r) or r[0]=="そのまま"],key=str)[:60]: print(*r)
if len(sys.argv)>3: save(D,json.load(open(D+"/traffic.json")),new)
