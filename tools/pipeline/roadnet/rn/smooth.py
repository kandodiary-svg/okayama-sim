"""残った急な折れ・ふらつきを、その場所の前後だけならす: python3 smooth.py（audit_t5.json の場所を使う）→ g6.pkl"""
from net6 import *
import subprocess,re
o=subprocess.run("python3 refine.py audit_t5.json all",shell=True,capture_output=True,text=True,cwd="/home/claude/tl").stdout; J=[]
for l in o.split("\n"):
    if "大通りの急な折れ" in l: J+=[(q,16) for q in json.loads(l[l.index("[["):])]
    if "ふらつき" in l and "[[" in l: J+=[(q,28) for q in json.loads(l[l.index("[["):])]
G=pickle.load(open("/home/claude/tl/g6.pkl","rb"))
def kink(p,s=4.0):
    a=arc(p); 
    if a[-1]<2*s: return 0
    m=np.arange(s,a[-1]-s,.5); f=lambda t:np.stack([np.interp(t,a,p[:,k]) for k in (0,1)],1); u=f(m)-f(m-s); v=f(m+s)-f(m); h=np.abs((np.arctan2(v[:,1],v[:,0])-np.arctan2(u[:,1],u[:,0])+np.pi)%(2*np.pi)-np.pi); return round(float(np.degrees(h.max())),1) if len(h) else 0
n=0
for (x,z,i),w in J:
    if i>=len(G.L): continue
    p=G.L[i]["p"]; a=arc(p); k0=kink(p); N=max(3,int(np.ceil(a[-1]))+1); t=np.linspace(0,a[-1],N); q=np.stack([np.interp(t,a,p[:,k]) for k in range(p.shape[1])],1); o0=q.copy()
    c=t[np.hypot(q[:,0]-x,q[:,1]-z).argmin()]; b=np.clip(1.4-np.abs(t-c)/w,0,1)[:,None]; b[:2]=0; b[-2:]=0
    for _ in range(int(w*w*.6)): m=q.copy(); m[1:-1]=(q[:-2]+q[2:])/2; q=q+(m-q)*b*.9
    d=float(np.hypot(*(q-o0)[:,[0,1]].T).max()); k1=kink(q); print(i,"折れ",k0,"→",k1,"ずれ",round(d,2))
    if d<0.9 and k1<k0: G.L[i]["p"]=q; n+=1
print("ならした",n,"/",len(J)); heights(G); pickle.dump(G,open("/home/claude/tl/g6s.pkl","wb"),4); log("saved")
