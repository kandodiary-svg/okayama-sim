"""交差点の線が、関係の無い車線（待っている車がいる所）に近すぎる所を数える: chl.py t5.pkl|dir"""
import numpy as np, sys
from collections import defaultdict,Counter
def scan(L,C,lim=1.95,st=.8,layer=None):
    X=[];I=[];K=[];Y=[]
    for i,l in enumerate(L):
        p=np.asarray(l["p"],float); y=p[:,1] if p.shape[1]==3 else np.asarray(l["y"]); q=p[:,[0,2]] if p.shape[1]==3 else p; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=np.arange(0,s[-1]+st/2,st); 
        X.append(np.c_[np.interp(t,s,q[:,0]),np.interp(t,s,q[:,1])]); Y.append(np.interp(t,s,y)); I.append(np.full(len(t),i)); K.append(np.minimum(t,s[-1]-t)*np.where(t<s[-1]-t,-1,1))
    X=np.concatenate(X);Y=np.concatenate(Y);I=np.concatenate(I);K=np.concatenate(K); W=2.0; key=lambda q:(np.floor(q[:,0]/W).astype(np.int64)+100000)*400000+np.floor(q[:,1]/W).astype(np.int64)+100000
    k=key(X); o=np.argsort(k); k=k[o]; H=defaultdict(lambda:9.0); G={}
    P=[];J=[];YP=[]
    for j,c in enumerate(C):
        if c["k"]=="u": continue
        p=np.asarray(c["p"],float); y=p[:,1] if p.shape[1]==3 else np.asarray(c["y"]); q=p[:,[0,2]] if p.shape[1]==3 else p; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; t=np.arange(0,s[-1]+st/2,st); P.append(np.c_[np.interp(t,s,q[:,0]),np.interp(t,s,q[:,1])]); YP.append(np.interp(t,s,y)); J.append(np.full(len(t),j))
    P=np.concatenate(P);J=np.concatenate(J);YP=np.concatenate(YP); A=np.array([c["a"] for c in C]);B=np.array([c["b"] for c in C]); R=[]
    for u in(-1,0,1):
        for v in(-1,0,1):
            kk=key(P+np.array([u*W,v*W])); a=np.searchsorted(k,kk,"left"); b=np.searchsorted(k,kk,"right"); n=b-a; pi=np.repeat(np.arange(len(P)),n); 
            if not len(pi): continue
            off=np.arange(n.sum())-np.repeat(np.cumsum(n)-n,n); m=o[np.repeat(a,n)+off]; d=np.hypot(*(P[pi]-X[m]).T); g=(d<lim)&(I[m]!=A[J[pi]])&(I[m]!=B[J[pi]])&(np.abs(YP[pi]-Y[m])<2.4); R.append(np.c_[J[pi][g],I[m][g],d[g],K[m][g],P[pi][g]])
    return np.concatenate(R)
if __name__=="__main__":
    import pickle
    for f in sys.argv[1:]:
        T=pickle.load(open(f,"rb")) if f.endswith("pkl") else __import__("ln").load(f); L=T["lanes"];C=T["conns"]; R=scan(L,C); big=lambda i:L[int(i)]["c"] in "tps"; D={}
        for r in R:
            q=(int(r[0]),int(r[1])); 
            if q not in D or r[2]<D[q][0]: D[q]=(r[2],r[3],r[4],r[5])
        sib=lambda i,c:L[i]["fr"]==L[c["a"]]["fr"] and L[i]["to"]==L[c["a"]]["to"] or L[i]["fr"]==L[c["b"]]["fr"] and L[i]["to"]==L[c["b"]]["to"]
        n=Counter((("大" if big(i) or big(C[j]["a"]) else "細"),("となり" if sib(i,C[j]) else "ほか"),("1.2未満" if v[0]<1.2 else "")) for (j,i),v in D.items()); print(f,len(D),dict(n)); 
        print([(round(v[0],1),round(v[1],1),[round(float(v[2])),round(float(v[3]))],C[j]["k"],i) for (j,i),v in list(D.items()) if big(i) and not sib(i,C[j])][:400:25])
