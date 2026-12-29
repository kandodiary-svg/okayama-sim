"""車線のわきのすき間へ、坂になった舗装の板（kq）を敷く
python3 strip.py ND a b xa,za xb,zb [fix]          … 向かい合う車線 a・b の間（それぞれの真ん中から 1.4m の所どうしを結ぶ。高さが違えば坂になる）
python3 strip.py ND a side:外側m:下げm xa,za xb,zb [fix] … 車線 a の片側（side=L|R、進む向き）へ、1.4m の所から外側m まで"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND,a,b=sys.argv[1:4]; e0,e1=[np.array(list(map(float,v.split(",")))) for v in sys.argv[4:6]]; T=ln.load(ND); A=T["lanes"]+T["conns"]; IN=1.4
def rs(i): p=A[int(i)]["p"]; u=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,u[-1]+.01,.5); return np.stack([np.interp(t,u,p[:,k]) for k in range(3)],1)
q=rs(a); i,j=sorted(int(np.hypot(q[:,0]-e[0],q[:,2]-e[1]).argmin()) for e in(e0,e1)); q=q[i:j+1]; t=np.gradient(q[:,[0,2]],axis=0); t/=np.hypot(*t.T)[:,None]; left=np.c_[t[:,1],-t[:,0]]   # x 東・z 南なので、進む向きの左
if ":" in b: s,o,d=b.split(":"); n=left if s=="L" else -left; P=np.c_[q[:,0]+n[:,0]*IN,q[:,1]-.03,q[:,2]+n[:,1]*IN]; Q=np.c_[q[:,0]+n[:,0]*float(o),q[:,1]-float(d),q[:,2]+n[:,1]*float(o)]; ok=np.ones(len(q),bool)
else:
    r=rs(b); k=np.hypot(q[:,None,0]-r[None,:,0],q[:,None,2]-r[None,:,2]); m=k.argmin(1); D=k[np.arange(len(q)),m]; v=(r[m]-q)[:,[0,2]]/np.maximum(D,.01)[:,None]; P=np.c_[q[:,0]+v[:,0]*IN,q[:,1]-.03,q[:,2]+v[:,1]*IN]; Q=np.c_[r[m,0]-v[:,0]*IN,r[m,1]-.03,r[m,2]-v[:,1]*IN]; ok=(D>2*IN+.1)&(D<9)
J=json.load(open(ND+"/roadfix.json")); n_=0; S=3
for i in range(0,len(q)-1,S):
    j=min(i+S,len(q)-1)
    if not(ok[i] and ok[j]): continue
    c=[P[i],P[j],Q[j],Q[i]]; ar=sum(c[k][0]*c[(k+1)%4][2]-c[(k+1)%4][0]*c[k][2] for k in range(4))
    if ar<0: c=[c[0],c[3],c[2],c[1]]
    c=[c[0],c[3],c[2],c[1]]; tx,tz=int(q[i,0]//800),int(q[i,2]//800); e=[(int(round((x-tx*800-400)*100)),int(round(y*1000)),int(round((z-tz*800-400)*100))) for x,y,z in c]; J["kq"].setdefault("road@%d_%d"%(tx,tz),[]).extend(list(e[0])+[v-w for s in e[1:] for v,w in zip(s,e[0])]); n_+=1
print("板",n_,"段 m",np.round(np.abs(P[ok,1]-Q[ok,1]).max(),2) if ok.any() else "")
if "fix" in sys.argv: json.dump(J,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
