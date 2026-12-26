"""chk(L,C,E?) 折れ・つなぎ目・きつい曲がりを速く数える（途中の段の見張り用）"""
import numpy as np
from collections import Counter
def rs(p,st):
    p=np.asarray(p,float); p=p[:,[0,2]] if p.shape[1]==3 else p; d=np.hypot(*np.diff(p,axis=0).T); k=np.r_[True,d>.01]; p=p[k]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if s[-1]<st: return p[:1],s[-1]
    t=np.linspace(0,s[-1],max(2,int(s[-1]/st)+1)); return np.c_[np.interp(t,s,p[:,0]),np.interp(t,s,p[:,1])],s[-1]
def hd(p):
    u=np.diff(p,axis=0); return np.arctan2(u[:,1],u[:,0])
def turn(p,w=2,st=1.0):
    q,L=rs(p,st)
    if len(q)<w+2: return 0.0
    h=np.unwrap(hd(q)); return float(np.degrees(np.abs(h[w:]-h[:-w]).max())) if len(h)>w else 0.0
def chk(L,C,big,tag=""):
    lk=Counter(); 
    for i,l in enumerate(L):
        a=turn(l["p"]); 
        if a>12 and big(i): lk["big>12"]+=1
        if a>25 and big(i): lk["big>25"]+=1
        if a>40: lk["any>40"]+=1
    ck=Counter()
    for c in C:
        a,b,p=np.asarray(L[c["a"]]["p"],float),np.asarray(L[c["b"]]["p"],float),np.asarray(c["p"],float); A,_=rs(a,1);B,_=rs(b,1);P,ln=rs(p,.5)
        g=max(np.hypot(*(A[-1]-P[0])),np.hypot(*(B[0]-P[-1]))); B_=big(c["a"]) or big(c["b"]); 
        if g>.3: ck["cut"]+=1
        if len(P)<3 or c["k"]=="u": continue
        h=hd(P); 
        for q,x in((A,0),(B,1)):
            if len(q)<3: continue
            y=hd(q)[-1] if x==0 else hd(q)[0]; z=h[0] if x==0 else h[-1]; t=abs((y-z+np.pi)%(2*np.pi)-np.pi)
            if t>.35: ck["joint"+("B" if B_ else "")]+=1
        if turn(p,4,.5)>50: ck["tight"+("B" if B_ else "")]+=1
    print("chk",tag,dict(lk),dict(ck),flush=True)
if __name__=="__main__":
    import sys,pickle
    for f in sys.argv[1:]:
        T=pickle.load(open(f,"rb")) if f.endswith("pkl") else __import__("ln").load(f); L=T["lanes"]; chk(L,T["conns"],lambda i:L[i]["c"] in "tps",f)
