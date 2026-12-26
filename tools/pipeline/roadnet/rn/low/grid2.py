import numpy as np
def pairs(X,r,Y=None):
    """index pairs (a,b) within r. self (a<b) or X-Y"""
    S=Y is None; Y=X if S else Y
    kx=np.floor(X/r).astype(np.int64);ky=np.floor(Y/r).astype(np.int64);B=1<<20
    key=(ky[:,0]+B//2)*B+ky[:,1]+B//2;o=np.argsort(key,kind='stable');sk=key[o];A=[];Bb=[]
    for dx in(-1,0,1):
        for dz in(-1,0,1):
            q=(kx[:,0]+dx+B//2)*B+kx[:,1]+dz+B//2;lo=np.searchsorted(sk,q);hi=np.searchsorted(sk,q,'right');c=hi-lo;a=np.repeat(np.arange(len(X)),c)
            off=np.arange(c.sum())-np.repeat(np.cumsum(c)-c,c);b=o[np.repeat(lo,c)+off]
            m=np.hypot(*(X[a]-Y[b]).T)<r
            if S: m&=a<b
            A.append(a[m]);Bb.append(b[m])
    return np.c_[np.concatenate(A),np.concatenate(Bb)]
