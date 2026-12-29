"""決めた四角の中で、本線の車線の真ん中から 1.7m 以内に、車線より 4cm 以上高くかぶる板（kq）を外す: python3 boardclip.py ND x0,z0,x1,z1 車線,車線,… [fix]"""
import sys,json,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln
ND=sys.argv[1]; x0,z0,x1,z1=map(float,sys.argv[2].split(",")); T=ln.load(ND); A=T["lanes"]+T["conns"]; P=[]
for i in map(int,sys.argv[3].split(",")):
    p=A[i]["p"]; u=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(0,u[-1]+.01,.25); P.append(np.stack([np.interp(t,u,p[:,k]) for k in range(3)],1))
P=np.vstack(P); J=json.load(open(ND+"/roadfix.json")); n=0; W=np.array([[a*b,a*(1-b),(1-a)*b,(1-a)*(1-b)] for a in np.linspace(0,1,5) for b in np.linspace(0,1,5)])
for t,v in J["kq"].items():
    a,b=t[5:].split("_"); ox,oz=int(a)*800+400,int(b)*800+400; w=[]
    for i in range(0,len(v),12):
        q=v[i:i+12]; c=np.array([q[:3]]+[[q[k]+q[m+k] for k in range(3)] for m in(3,6,9)],float)*[.01,.001,.01]+[ox,0,oz]
        if x0<c[0,0]<x1 and z0<c[0,2]<z1:
            s=W@c[[0,1,3,2]]; d=np.hypot(s[:,None,0]-P[None,:,0],s[:,None,2]-P[None,:,2]); k=d.argmin(1); r=np.arange(len(s)); h=s[:,1]-P[k,1]
            if ((d[r,k]<1.7)&(h>.04)&(h<1.5)).any(): n+=1; continue
        w+=q
    J["kq"][t]=w
print("外す板",n)
if "fix" in sys.argv: json.dump(J,open(ND+"/roadfix.json","w"),ensure_ascii=False,separators=(",",":"))
