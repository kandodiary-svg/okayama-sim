"""大通りの車線の幅の中で、両わきに車道があるのに間が細く空いている所（中央の線の上だけを見る slit.py では見つからない）を探し、車線の中央に沿って帯を足す: python3 latslit.py DATA SHOWN.npz [fix]"""
import sys,os,json,subprocess,numpy as np; _a=sys.argv; sys.path[:0]=["/home/claude/tl"]; import ln
D,NP_=_a[1:3]; W="/tmp/w/sl"; H=os.path.dirname(os.path.abspath(__file__)); T=ln.load(D); L=T["lanes"]; Q=[]
for i,q in enumerate(L):
    if q.get("na") or q["c"] not in "tps": continue
    p=q["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,d[-1]+.1,.5); P=np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1); v=np.gradient(P[:,[0,2]],axis=0) if len(P)>1 else np.array([[1.,0]]); v/=np.hypot(*v.T)[:,None]+1e-9; Q.append(np.c_[np.full(len(t),i),t,P,v])
Q=np.vstack(Q); z=np.load(NP_); V=[z["v"][z["m"]<=3].astype(np.float32)]; z["v"][(z["m"]==0)|(z["m"]==3)].astype(np.float32).tofile(W+"/tr.f32"); del z; F=json.load(open(D+"/roadfix.json")); hw=F.get("hw") or 1.6
for f,A in F["files"].items():
    if f.startswith("road@"):
        for a in A:
            q=np.array(a,float).reshape(-1,3)
            if len(q)<2: continue
            t=np.gradient(q[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; l=np.c_[q[:,0]-t[:,1]*hw,q[:,1],q[:,2]+t[:,0]*hw]; r=np.c_[q[:,0]+t[:,1]*hw,q[:,1],q[:,2]-t[:,0]*hw]; V+=[np.stack([l[:-1],r[:-1],r[1:]],1).astype(np.float32),np.stack([l[:-1],r[1:],l[1:]],1).astype(np.float32)]
np.concatenate(V).tofile(W+"/tl.f32"); del V; subprocess.run(["gcc","-O2","-o",W+"/slitl",H+"/slit.c","-lm"],check=True)
def look(q,off,tf='tl'):
    O=np.concatenate([np.c_[q[:,0],q[:,1],q[:,2]-q[:,6]*o,q[:,3],q[:,4]+q[:,5]*o] for o in off]); O.tofile(W+"/pl.f64"); subprocess.run([W+"/slitl",W+"/"+tf+".f32",W+"/pl.f64",W+"/ol.u8"],check=True); return np.fromfile(W+"/ol.u8",np.uint8).reshape(len(off),-1)
o=look(Q,(-1.3,-.8,-.3,.3,.8,1.3)); k=(o==1).any(0); q=Q[k]; off=np.arange(-3.6,3.61,.3); w=look(q,off)==0; wr=look(q,off,'tr')==0; bad=[]
for i in range(len(q)):
    c=w[:,i]; e=wr[:,i]; g=[j for j in range(len(off)) if not c[j] and abs(off[j])<1.45]; bad.append(any(e[:j].any() and e[j+1:].any() for j in g))
bad=np.array(bad); q=q[bad]; print("見た点",len(Q),"端まで含めて路面が無い",int(k.sum()),"両わきに車道がある",len(q))
R=[]; 
for r in q:
    if R and R[-1][0]==r[0] and r[1]-R[-1][2]<1.6: R[-1][2]=r[1]
    else: R.append([r[0],r[1],r[1]])
print("区間",len(R),"長さ m",round(sum(b-a+.5 for _,a,b in R)))
if len(_a)>3:
    n=0; sys.path[:0]=["/home/claude/tl/rn"]; import rawroad; RL=rawroad.Lv(np.fromfile(W+"/tl.f32",np.float32).reshape(-1,3,3)); cut=0
    for i,a,b in R:
        p=L[int(i)]["p"]; d=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; s0=max(0,a-.8); s1=min(d[-1],b+.8)
        if s1-s0<.5: continue
        t=np.linspace(s0,s1,max(2,int(np.ceil((s1-s0)/.8))+1)); r=[]
        PP=np.stack([np.interp(t,d,p[:,k]) for k in range(3)],1); v=np.gradient(PP[:,[0,2]],axis=0); v/=np.hypot(*v.T)[:,None]+1e-9; Yy=[]
        for (x,y,zz),(vx,vz) in zip(PP,v):      # 今ある路面より上に出ない高さにする
            m=y-.03
            for f in(-.8,-.4,0,.4,.8):
                for g in(-1.55,-1.1,-.6,0,.6,1.1,1.55):
                    H_=RL.at(x+vx*f-vz*g,zz+vz*f+vx*g); H_=H_[np.abs(H_-y)<.7] if len(H_) else H_
                    if len(H_): m=min(m,float(H_.max())-.02)
            Yy.append(m)
        if min(Yy)<PP[:,1].min()-.35: cut+=1; continue      # 段のある所は足さない（下の道へ斜めの板になる）
        # 足す帯の面を細かく見て、今の路面より 4cm 以上上に出る所が残るなら足さない
        up_=0
        for q in range(len(PP)-1):
            for f in(.17,.5,.83):
                X=PP[q]*(1-f)+PP[q+1]*f; yy=Yy[q]*(1-f)+Yy[q+1]*f; vv=v[q]
                for g in(-1.5,-1.,-.5,0,.5,1.,1.5):
                    H_=RL.at(X[0]-vv[1]*g,X[2]+vv[0]*g); H_=H_[np.abs(H_-yy)<.6] if len(H_) else H_
                    if len(H_): up_=max(up_,yy-float(H_.max()))
        if up_>.04: cut+=1; continue
        for (x,y,zz),m in zip(PP,Yy): r+=[round(float(x),2),round(m,2),round(float(zz),2)]
        F["files"].setdefault(f"road@{int(r[0]//800)}_{int(r[2]//800)}",[]).append(r); n+=1
    json.dump(F,open(D+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":")); print("足した帯",n,"段があって足さない",cut)
json.dump([[float(v) for v in r] for r in R],open("/tmp/w/latslit.json","w"))
