"""確認役が見つけた細い道の線を直す: 12011（本線へふくらむ）・37022/37023（路面の外）を、前のデータの線の位置へ戻す。
路面の外を 6m 以上続けて通る線の下へ帯を足す（MASK=路面 0.25m 格子の npy がある時）: python3 last.py DATA 前のDATA REPO"""
import sys,json,os; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln,numpy as np,zlib,base64
D,O,R=_a[1:4]; F=D+"/traffic.json"; J=json.load(open(F)); T=ln.load(D); L,C=T["lanes"],T["conns"]; n=len(L); OL=ln.load(O)["lanes"]
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; sm=lambda t:t*t*(3-2*t)
def rs(p,st=2.): d=al(p); k=max(2,int(d[-1]/st)+1); u=np.linspace(0,d[-1],k); return np.stack([np.interp(u,d,p[:,c]) for c in range(3)],1)
new={}
def snap(i,ref,ax,lo,hi,bl):   # ref の線の ax 座標（0=x,2=z）へ、もう一方の座標が lo〜hi の間だけ寄せる。端は bl m でなじませる
    o=2-ax; q=np.concatenate([OL[r]["p"] for r in ref]); q=q[np.argsort(q[:,o])]; p=rs(L[i]["p"]); t=np.interp(p[:,o],q[:,o],q[:,ax]); w=sm(np.clip(np.minimum(p[:,o]-lo,hi-p[:,o])/bl,0,1)); p0=p.copy(); p[:,ax]+=(t-p[:,ax])*w; new[("lanes",i)]=p
    for j,c in enumerate(C):
        for e,m,s in((c["a"],-1,0),(c["b"],0,-1)):
            if e!=i: continue
            dd=p[m]-L[i]["p"][m]
            if np.hypot(dd[0],dd[2])<.02: continue
            g=new.get(("conns",j),c["p"].copy()); d=al(g); f=(1-d/d[-1]) if s==0 else d/d[-1]; g=g+dd[None]*sm(np.clip(f*1.0,0,1))[:,None]; new[("conns",j)]=g
snap(12011,[49518],0,-20,75,12)
for i in(37022,37023): snap(i,[5115,5117],2,-1e4 if i==37023 else -1e4,1e4,1)
for (g,i),q in new.items(): (L if g=="lanes" else C)[i]["p"]=q
M=J["pts"]["n"]; bt=np.frombuffer(zlib.decompress(base64.b64decode(open(D+"/"+J["pts"]["file"]).read().strip())),np.uint8); A=np.zeros((M,3),np.int64)
for c in range(3):
    o=c*4*M; A[:,c]=sum(bt[o+k*M:o+(k+1)*M].astype(np.uint32)<<np.uint32(8*k) for k in range(4)).astype(np.uint32).view(np.int32)
add=[]; pos=M
for (g,i),q in new.items(): r=np.round(q*100).astype(np.int64); J[g][i]["o"]=pos; J[g][i]["m"]=len(r); add.append(np.vstack([r[:1],np.diff(r,axis=0)])); pos+=len(r); print("動かした",g,i,q[[0,-1]][:,[0,2]].round(1).tolist())
A=np.vstack([A]+add); J["pts"]["n"]=len(A); v=(A%2**32).astype(np.uint32); out=np.concatenate([((v[:,c]>>(8*k))&255).astype(np.uint8) for c in range(3) for k in range(4)])
open(D+"/"+J["pts"]["file"],"w").write(base64.b64encode(zlib.compress(out.tobytes(),9)).decode()); json.dump(J,open(F,"w"),ensure_ascii=False,separators=(",",":"))
f=R+"/data/roadfix.json"; Q=json.load(open(f)); b=len(Q["files"]["road@0_1"]); Q["files"]["road@0_1"]=[s for s in Q["files"]["road@0_1"] if not(len(s)==6 and abs(s[0]-29.7)<.1 and abs(s[2]-1204.3)<.1)]; print("使わない帯を消す",b-len(Q["files"]["road@0_1"]))
if os.environ.get("MASK"):
    M=np.load(os.environ["MASK"],mmap_mode="r"); K=set()
    for vv in Q["files"].values():
        for a in vv:
            q=np.asarray(a,float).reshape(-1,3); q=rs(q,.5) if len(q)>1 else q
            for x,z in np.floor(q[:,[0,2]]*2).astype(int): K.update((x+i,z+j) for i in range(-3,4) for j in range(-3,4) if i*i+j*j<=9)
    m=0; tot=0; big=0
    for i,e in enumerate(L+C):
        r=J["lanes"][i] if i<n else J["conns"][i-n]
        if r.get("na") or i>=n and(J["lanes"][r["a"]].get("na") or J["lanes"][r["b"]].get("na")): continue
        q=rs(e["p"].astype(float),1.); x=((q[:,0]+4048)*4).astype(int); z=((q[:,2]+4692)*4).astype(int); ok=(x>=0)&(z>=0)&(x<M.shape[1])&(z<M.shape[0]); off=np.zeros(len(q),bool); off[ok]=(M[z[ok],x[ok]]&3)==0
        off&=np.array([(int(a),int(b)) not in K for a,b in np.floor(q[:,[0,2]]*2)]); k=np.r_[0,off.astype(int),0]
        for s,t in zip(np.nonzero(np.diff(k)==1)[0],np.nonzero(np.diff(k)==-1)[0]):
            if t-s<6: continue
            s=max(0,s-1); t=min(len(q),t+1); st=[]; [st.extend([round(float(q[u][0]),1),round(float(q[u][1])-.01,2),round(float(q[u][2]),1)]) for u in sorted(set(range(s,t,3))|{t-1})]; c=q[(s+t)//2]
            Q["files"].setdefault(f"road@{int(c[0]//800)}_{int(c[2]//800)}",[]).append(st); m+=1; tot+=t-s
            for w in q[s:t]: X,Z=int(np.floor(w[0]*2)),int(np.floor(w[2]*2)); K.update((X+a,Z+b) for a in range(-3,4) for b in range(-3,4) if a*a+b*b<=9)
    print("帯を足す",m,"本",round(tot),"m")
json.dump(Q,open(f,"w"),ensure_ascii=False,separators=(",",":"))
