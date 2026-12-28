"""高さの違う 2 本の車線の間を、上の道の路肩と、下の道の横の板（roadfix.json の kq）でふさぐ: python3 lanefill.py ND 上の線 下の線 x0 x1 [路肩の幅] [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,a,b,x0,x1=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),float(sys.argv[5]); w=float(sys.argv[6]) if len(sys.argv)>6 and sys.argv[6]!="fix" else 2.6
T=ln.load(ND); A=T["lanes"]+T["conns"]
def rs(p): s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,s[-1]+.01,2.); return np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1)
P,Q=rs(A[a]["p"]),rs(A[b]["p"]); P=P[(P[:,0]>=x0)&(P[:,0]<=x1)]; R=[]
for i,p in enumerate(P):
    q=Q[np.hypot(Q[:,0]-p[0],Q[:,2]-p[2]).argmin()]; d=(q-p)[[0,2]]; L=np.hypot(*d)
    if not 3.2<L<14 or not .25<p[1]-q[1]<4: R.append(None); continue
    d=d/L; e=min(w,L-2.2); at=lambda r,y: np.array([p[0]+d[0]*r,y,p[2]+d[1]*r]); R.append((at(.6,p[1]-.07),at(max(e,L-1.45),p[1]-.07),at(L-2.9,q[1]-.05),at(L-1.3,q[1]-.05)))
F=json.load(open(ND+"/roadfix.json")); n=0; un=int(sys.argv[sys.argv.index("undo")+1]) if "undo" in sys.argv else 0   # undo N: 前に足した最後の N 枚を外す
if un:
    t_="road@%d_%d"%(P[0][0]//800,P[0][2]//800); F["kq"][t_]=F["kq"][t_][:-12*un]
for u,v in zip(R[:-1],R[1:]):
    if not u or not v: continue
    for k in(0,2):
        c=[u[k],v[k],v[k+1],u[k+1]]; m,l,r=c[0],c[1]-c[0],c[2]-c[0]
        if l[2]*r[0]-l[0]*r[2]>0: c=[c[3],c[2],c[1],c[0]]
        ox,oz=int(c[0][0]//800)*800+400,int(c[0][2]//800)*800+400; t="road@%d_%d"%(c[0][0]//800,c[0][2]//800); e=[(int(round((x-ox)*100)),int(round(y*1000)),int(round((z-oz)*100))) for x,y,z in c]; F["kq"].setdefault(t,[]).extend(list(e[0])+[g-f for s in e[1:] for f,g in zip(e[0],s)]); n+=1
print("板",n)
if "fix" in sys.argv: json.dump(F,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
