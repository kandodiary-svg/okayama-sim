"""大通りの車線で、左右どちらの縁にも白線が無い所: python3 nomark.py ND SHOWN.npz"""
import sys,numpy as np; sys.path[:0]=["/home/claude/tl"]; import ln; from collections import Counter
D=ln.load("/home/claude/tl/"+sys.argv[1]); z=np.load(sys.argv[2]); A=z["v"][z["m"]==4].astype(np.float64); W=np.array([[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3]*3]); Q=(A[:,None]*W[None,:,:,None]).sum(2).reshape(-1,3); C={}
S=set(zip((Q[:,0]//.5).astype(int).tolist(),(Q[:,2]//.5).astype(int).tolist(),(Q[:,1]//2).astype(int).tolist()))
P=[]
for i,q in enumerate(D["lanes"]):
    if q.get("na") or q.get("c") not in("t","p","s"): continue
    p=q["p"]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p[:,[0,2]],axis=0).T))]; t=np.arange(2,s[-1]-2,2.)
    if len(t)<6: continue
    a=np.stack([np.interp(t,s,p[:,k]) for k in range(3)],1); v=np.stack([np.interp(t+.5,s,p[:,k]) for k in(0,2)],1)-np.stack([np.interp(t-.5,s,p[:,k]) for k in(0,2)],1); v/=np.maximum(np.hypot(*v.T),1e-6)[:,None]; h=np.zeros((len(t),2),bool)
    for si,sg in enumerate((-1,1)):
        for o in np.arange(1.,2.6,.25):
            x=a[:,0]-v[:,1]*o*sg; w=a[:,2]+v[:,0]*o*sg
            for e in(-1,0,1): h[:,si]|=np.array([(int(u//.5),int(g//.5),int(y//2)+e) in S for u,g,y in zip(x,w,a[:,1])])
    r=np.ones(11); f=lambda b:np.convolve(b,r,"full")[5:5+len(b)]>0
    n=~f(h[:,0])&~f(h[:,1])
    for u in a[n]: P.append((i,*u))
P=np.array(P); print("大通りの車線で、前後10mの左右どちらにも白線が無い所 m",2*len(P),"本",len(set(P[:,0].astype(int))))
c=Counter((int(x//100)*100+50,int(w//100)*100+50) for _,x,_,w in P); print(c.most_common(30)); np.save("/tmp/w/nomark.npy",P)
