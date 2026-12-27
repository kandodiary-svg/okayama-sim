"""下げた停止位置に、描いてある停止線を合わせる。同じ口の車線は一緒に下げ、新しい線より先に残る車線の線は切る。線の無い信号の車線には停止線を描く: python3 stopmove.py DATA stop.json"""
import sys,json; _a=sys.argv; sys.path[:0]=["/home/claude/tl","/home/claude/tl/rn"]; import ln,numpy as np,marksio; from collections import defaultdict
D=_a[1]; J=json.load(open(D+"/traffic.json")); T=ln.load(D); L=T["lanes"]; mv=json.load(open(_a[2])); A=marksio.load(D)
al=lambda p:np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]
def pt(i,s):
    p=L[i]["p"]; d=al(p); q=np.array([np.interp(s,d,p[:,k]) for k in range(3)]); a=np.array([np.interp(max(0,s-1.5),d,p[:,k]) for k in range(3)]); v=(q-a)[[0,2]]; n=np.hypot(*v)
    if n<.1: v=(p[-1]-p[0])[[0,2]]; n=np.hypot(*v)
    return q,v/n
ap=defaultdict(list)
for i,l in enumerate(L):
    if l.get("sig") and not l.get("na"): ap[(l["fr"],l["to"],l["sig"]["g"])].append(i)
sh=defaultdict(float)
for m in mv: sh[m[0]]+=m[1]
E=np.roll(A,-1,1)-A; el=np.hypot(E[...,0],E[...,2]); k=el.argmax(1); r=np.arange(len(A)); ML=el[r,k]; ar=np.abs(E[:,0,0]*E[:,1,2]-E[:,0,2]*E[:,1,0]); wd=ar/np.maximum(ML,1e-6); dr=E[r,k][:,[0,2]]/np.maximum(ML,1e-6)[:,None]; ce=A.mean(1)
cell=defaultdict(list)
for i,(a,b) in enumerate((ce[:,[0,2]]//10).astype(int)): cell[(a,b)].append(i)
def around(x,z,R): return np.array([i for u in range(int((x-R)//10),int((x+R)//10)+1) for w in range(int((z-R)//10),int((z+R)//10)+1) for i in cell.get((u,w),())],int)
drop=np.zeros(len(A),bool); add=[]; nb=nc=no=0; miss=[]
def quad(a,b,v,y): h=v*.225; q=[a-h,b-h,b+h,a+h]; P=[np.array([c[0],y,c[1]]) for c in q]; return [np.stack([P[0],P[1],P[2]]),np.stack([P[0],P[2],P[3]])]
def up(t): a=t[1]-t[0]; b=t[2]-t[0]; return t if a[2]*b[0]-a[0]*b[2]>0 else t[[0,2,1]]
G={}
for i in sh:
    l=L[i]; G.setdefault((l["fr"],l["to"],l["sig"]["g"]),[]).append(i)
for key,I in G.items():
    d=max(sh[i] for i in I); al_=ap.get(key) or I
    if d<.25: continue
    # ほかの車線も同じだけ下げる
    old={}
    for i in al_:
        s=J["lanes"][i]["sig"]; o=s["s"]+sh.get(i,0); old[i]=o; n=o-d
        if n<3 and i not in sh: continue
        if i not in sh or n<s["s"]: s["s"]=round(max(n,.5),2)
    # 前の線の位置は元の車線の上（切った後の車線の延長）
    m=max(I,key=lambda i:sh[i]); m=next(x for x in mv if x[0]==m); q0=np.array(m[2:4]); lead=m[0]; q1,v=pt(lead,J["lanes"][lead]["sig"]["s"]); n_=np.array([-v[1],v[0]]); C_=around(*q0,14)
    c2=ce[C_][:,[0,2]]-q0; s_=c2@v; t_=c2@n_; bar=(ML[C_]>1.2)&(wd[C_]>.25)&(wd[C_]<.62)&(np.abs(dr[C_]@v)<.5)&(np.abs(s_-.35)<1.6)&(np.abs(ce[C_][:,1]-q1[1])<2)
    lat=[float((pt(i,min(J["lanes"][i]["sig"]["s"],al(L[i]["p"])[-1]))[0][[0,2]]-q0)@n_) for i in al_]; lo,hi=min(lat)-2.6,max(lat)+2.6; bar&=(t_>lo)&(t_<hi); B=C_[bar]
    if not len(B): miss.append((lead,np.round(q0).tolist(),round(d,1))); continue
    dy=q1[1]-float(L[lead]["p"][-1,1]); A[B]+=np.array([-v[0]*d,0,-v[1]*d]); 
    yb=A[B][...,1]; nb+=1
    # 新しい線から先、前の線までに残る、車線と車線の間の線を切る
    front=-d+.35+.25; ln_=(~bar)&(wd[C_]<.26)&(np.abs(dr[C_]@v)>.9)&(s_>front-6)&(s_<1.5)&(t_>min(lat)+.3)&(t_<max(lat)-.3)
    for j in C_[ln_]:
        tr=A[j]; sv=(tr[:,[0,2]]-q0)@v-front
        if sv.max()<=0: continue
        drop[j]=True; nc+=1
        if sv.min()>=0: continue
        P=[]
        for a in range(3):
            b=(a+1)%3
            if sv[a]<=0: P.append(tr[a])
            if sv[a]*sv[b]<0: f=sv[a]/(sv[a]-sv[b]); P.append(tr[a]+(tr[b]-tr[a])*f)
        for a in range(1,len(P)-1): add.append(up(np.stack([P[0],P[a],P[a+1]])))
print("動かした停止線",nb,"見つからない",len(miss),miss[:6],"切った線の三角形",nc)
# 停止線の無い車線
M=[]
for key,I in ({} if len(_a)>3 and _a[3]=='nodraw' else ap).items():
    need=[]
    for i in I:
        q,v=pt(i,J["lanes"][i]["sig"]["s"]); C_=around(*q[[0,2]],8)
        if len(C_)==0: need.append(i); continue
        c2=ce[C_][:,[0,2]]-q[[0,2]]; s_=c2@v; n_=np.array([-v[1],v[0]]); V=A[C_][:,:,[0,2]]-q[[0,2]]; tt=V@n_; bar=(ML[C_]>1.2)&(wd[C_]>.25)&(wd[C_]<.62)&(np.abs(dr[C_]@v)<.6)&(np.abs(ce[C_][:,1]-q[1])<2)
        # 車線の上を通る線があるか
        S=V@v; ok=bar&(tt.min(1)<.3)&(tt.max(1)>-.3)&(S.max(1)>-1.5)&(S.min(1)<4.5)
        if not ok.any(): need.append(i)
    for i in need:
        q,v=pt(i,J["lanes"][i]["sig"]["s"]); n_=np.array([-v[1],v[0]]); c=q[[0,2]]+v*.35; w=1.5
        for t in quad(c-n_*w,c+n_*w,v,q[1]+.013): add.append(up(t))
        M.append((i,L[i]["c"],np.round(q[[0,2]]).tolist()))
print("停止線を描いた車線",len(M),M)
A=np.concatenate([A[~drop],np.array(add).reshape(-1,3,3)]) if add else A[~drop]; marksio.save(D,A); json.dump(J,open(D+"/traffic.json","w"),ensure_ascii=False,separators=(",",":"))
